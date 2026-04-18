// ================================================
// CIRCUIT BREAKER - Prevent cascading failures
// ================================================

const logger = require("../utils/logger");

class CircuitBreaker {
  constructor(options = {}) {
    this.failureThreshold = options.failureThreshold || 5; // Fail after 5 errors
    this.successThreshold = options.successThreshold || 2; // Reset after 2 successes
    this.timeout = options.timeout || 60000; // 1 minute before retry
    this.services = new Map();
  }

  /**
   * Create/get circuit for service
   */
  getCircuit(serviceName) {
    if (!this.services.has(serviceName)) {
      this.services.set(serviceName, {
        state: "CLOSED", // CLOSED, OPEN, HALF_OPEN
        failures: 0,
        successes: 0,
        lastFailure: null,
        openedAt: null,
        consecutiveSuccesses: 0
      });
    }

    return this.services.get(serviceName);
  }

  /**
   * Record success
   */
  recordSuccess(serviceName) {
    const circuit = this.getCircuit(serviceName);

    if (circuit.state === "HALF_OPEN") {
      circuit.consecutiveSuccesses++;

      if (circuit.consecutiveSuccesses >= this.successThreshold) {
        circuit.state = "CLOSED";
        circuit.failures = 0;
        circuit.successCount = 0;
        logger.info(`Circuit breaker CLOSED for ${serviceName}`);
      }
    } else if (circuit.state === "CLOSED") {
      circuit.failures = 0;
    }
  }

  /**
   * Record failure
   */
  recordFailure(serviceName, error) {
    const circuit = this.getCircuit(serviceName);
    circuit.failures++;
    circuit.lastFailure = Date.now();

    if (circuit.state === "CLOSED" && circuit.failures >= this.failureThreshold) {
      circuit.state = "OPEN";
      circuit.openedAt = Date.now();
      logger.error(`Circuit breaker OPENED for ${serviceName}`, { error: error.message });
    }

    if (circuit.state === "HALF_OPEN") {
      circuit.state = "OPEN";
      circuit.openedAt = Date.now();
      logger.warn(`Circuit breaker returned to OPEN for ${serviceName}`);
    }
  }

  /**
   * Check if circuit allows request
   */
  canProceed(serviceName) {
    const circuit = this.getCircuit(serviceName);
    const now = Date.now();

    // If closed, always allow
    if (circuit.state === "CLOSED") {
      return { allowed: true, state: "CLOSED" };
    }

    // If open, check if timeout passed
    if (circuit.state === "OPEN") {
      if (now - circuit.openedAt > this.timeout) {
        circuit.state = "HALF_OPEN";
        circuit.consecutiveSuccesses = 0;
        logger.info(`Circuit breaker HALF_OPEN for ${serviceName}`);
        return { allowed: true, state: "HALF_OPEN" };
      }

      return {
        allowed: false,
        state: "OPEN",
        retryAfter: Math.ceil((circuit.timeout - (now - circuit.openedAt)) / 1000)
      };
    }

    // Half-open state allows limited requests
    return { allowed: true, state: "HALF_OPEN" };
  }

  /**
   * Get status of all circuits
   */
  getStatus() {
    const status = {};

    for (const [serviceName, circuit] of this.services.entries()) {
      status[serviceName] = {
        state: circuit.state,
        failures: circuit.failures,
        successCount: circuit.consecutiveSuccesses,
        lastFailure: circuit.lastFailure,
        timeSinceOpen: circuit.openedAt ? Date.now() - circuit.openedAt : null
      };
    }

    return status;
  }

  /**
   * Reset circuit
   */
  reset(serviceName) {
    if (serviceName) {
      this.services.delete(serviceName);
      logger.info(`Circuit breaker reset for ${serviceName}`);
    } else {
      this.services.clear();
      logger.info("All circuit breakers reset");
    }
  }

  /**
   * Wrap function with circuit breaker
   */
  wrap(serviceName, fn) {
    return async (...args) => {
      const check = this.canProceed(serviceName);

      if (!check.allowed) {
        const error = new Error(`Circuit breaker is ${check.state} for ${serviceName}`);
        error.retryAfter = check.retryAfter;
        throw error;
      }

      try {
        const result = await fn(...args);
        this.recordSuccess(serviceName);
        return result;
      } catch (error) {
        this.recordFailure(serviceName, error);
        throw error;
      }
    };
  }

  /**
   * Get statistics
   */
  getStats() {
    let openCount = 0;
    let halfOpenCount = 0;
    let closedCount = 0;

    for (const circuit of this.services.values()) {
      if (circuit.state === "OPEN") openCount++;
      else if (circuit.state === "HALF_OPEN") halfOpenCount++;
      else closedCount++;
    }

    return {
      total: this.services.size,
      open: openCount,
      halfOpen: halfOpenCount,
      closed: closedCount,
      details: this.getStatus()
    };
  }
}

module.exports = CircuitBreaker;
