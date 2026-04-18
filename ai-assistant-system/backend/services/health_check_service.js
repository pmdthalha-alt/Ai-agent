// ================================================
// HEALTH CHECK SERVICE - System health monitoring
// ================================================

const logger = require("../utils/logger");

class HealthCheckService {
  constructor(options = {}) {
    this.checks = new Map();
    this.checkInterval = options.checkInterval || 30000; // 30 seconds
    this.lastCheck = null;
    this.isHealthy = true;
    
    this.startHealthChecks();
  }

  /**
   * Register health check
   */
  registerCheck(name, checkFn) {
    this.checks.set(name, {
      fn: checkFn,
      status: "unknown",
      lastCheck: null,
      error: null
    });
  }

  /**
   * Run all health checks
   */
  async runChecks() {
    const results = {};
    let allHealthy = true;

    for (const [name, check] of this.checks.entries()) {
      try {
        const result = await check.fn();
        check.status = result ? "healthy" : "unhealthy";
        check.lastCheck = Date.now();
        check.error = null;

        if (!result) allHealthy = false;
        results[name] = { status: check.status };
      } catch (error) {
        check.status = "error";
        check.lastCheck = Date.now();
        check.error = error.message;
        allHealthy = false;

        results[name] = { status: "error", error: error.message };
        logger.error(`Health check failed: ${name}`, { error: error.message });
      }
    }

    this.isHealthy = allHealthy;
    this.lastCheck = Date.now();

    return {
      healthy: allHealthy,
      timestamp: this.lastCheck,
      checks: results
    };
  }

  /**
   * Start periodic checks
   */
  startHealthChecks() {
    // Run immediately
    this.runChecks().catch(err => logger.error("Health check error", err));

    // Run periodically
    setInterval(() => {
      this.runChecks().catch(err => logger.error("Health check error", err));
    }, this.checkInterval);
  }

  /**
   * Get current health status
   */
  getStatus() {
    const checks = {};

    for (const [name, check] of this.checks.entries()) {
      checks[name] = {
        status: check.status,
        lastCheck: check.lastCheck,
        error: check.error
      };
    }

    return {
      healthy: this.isHealthy,
      timestamp: this.lastCheck,
      checks
    };
  }

  /**
   * Add default system checks
   */
  addDefaultChecks() {
    // Memory check
    this.registerCheck("memory", async () => {
      const memory = process.memoryUsage();
      const heapPercent = (memory.heapUsed / memory.heapTotal) * 100;
      return heapPercent < 85; // Healthy if < 85%
    });

    // Event loop check
    this.registerCheck("eventLoop", async () => {
      const start = Date.now();
      await new Promise(resolve => setImmediate(resolve));
      const delay = Date.now() - start;
      return delay < 100; // Healthy if < 100ms
    });

    // File system check
    this.registerCheck("fileSystem", async () => {
      try {
        const fs = require("fs").promises;
        await fs.access("./database");
        return true;
      } catch {
        return false;
      }
    });
  }
}

module.exports = HealthCheckService;
