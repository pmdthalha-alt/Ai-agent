// ================================================
// CENTRAL LIMITS SERVICE - Unified limit management
// ================================================

const logger = require("../utils/logger");
const RateLimiter = require("./rate_limiter");
const QuotaManager = require("./quota_manager");
const SizeLimiter = require("./size_limiter");
const CircuitBreaker = require("./circuit_breaker");

class LimitsService {
  constructor(options = {}) {
    this.rateLimiter = new RateLimiter(options.rateLimiter);
    this.quotaManager = new QuotaManager(options.quotaPath);
    this.sizeLimiter = new SizeLimiter(options.sizeLimiter);
    this.circuitBreaker = new CircuitBreaker(options.circuitBreaker);
    
    this.limits = {
      // User limits
      messagesPerDay: 100,
      requestsPerMinute: 10,
      maxConcurrentChats: 5,
      
      // System limits
      maxConcurrentUsers: 1000,
      maxQueueSize: 5000,
      maxMemoryUsagePercent: 80,
      maxCPUUsagePercent: 80,
      
      // Size limits
      maxInputLength: 5000,
      maxOutputLength: 10000,
      maxMemorySize: 50 * 1024 * 1024,
      maxConversationSize: 100 * 1024 * 1024,
      
      // Timeouts
      requestTimeout: 30000,
      queryTimeout: 10000
    };
  }

  /**
   * Check all limits for a request
   */
  async checkRequestLimits(req) {
    const results = {
      valid: true,
      errors: [],
      warnings: []
    };

    const userId = req.userId || req.headers["x-user-id"];
    const ip = req.headers["x-forwarded-for"] || req.connection.remoteAddress;

    // Check rate limits
    const rateCheck = this.rateLimiter.checkUserRateLimit(userId);
    if (!rateCheck.allowed) {
      results.valid = false;
      results.errors.push(`Rate limit exceeded: ${rateCheck.waitSeconds}s wait`);
    }

    // Check quota
    if (userId) {
      const quota = this.quotaManager.getQuota(userId);
      const quotaStatus = this.quotaManager.getStatus(userId);

      if (quotaStatus.messages.percentage > 90) {
        results.warnings.push("Message quota 90% used");
      }

      if (quotaStatus.memory.percentage > 80) {
        results.warnings.push("Memory quota 80% used");
      }
    }

    return results;
  }

  /**
   * Validate request input
   */
  validateInput(data) {
    const results = {
      valid: true,
      errors: []
    };

    // Check size
    const sizeCheck = this.sizeLimiter.validateInputLength(data);
    if (!sizeCheck.valid) {
      results.valid = false;
      results.errors.push(sizeCheck.error);
    }

    return results;
  }

  /**
   * Validate request output
   */
  validateOutput(data) {
    const results = {
      valid: true,
      errors: []
    };

    // Check size
    const sizeCheck = this.sizeLimiter.validateOutputLength(data);
    if (!sizeCheck.valid) {
      results.valid = false;
      results.errors.push(sizeCheck.error);
    }

    return results;
  }

  /**
   * Get comprehensive status
   */
  getStatus() {
    return {
      rateLimiter: this.rateLimiter.getStats(),
      quotaManager: {
        loadedQuotas: this.quotaManager.quotas.size
      },
      circuitBreaker: this.circuitBreaker.getStats(),
      limits: this.limits
    };
  }

  /**
   * Middleware for checking limits
   */
  middleware() {
    return async (req, res, next) => {
      const limitCheck = await this.checkRequestLimits(req);

      if (!limitCheck.valid) {
        return res.status(429).json({
          success: false,
          error: "Limit exceeded",
          details: limitCheck.errors
        });
      }

      res.limitWarnings = limitCheck.warnings;
      next();
    };
  }

  /**
   * Get user quota status
   */
  getUserQuotaStatus(userId) {
    return this.quotaManager.getStatus(userId);
  }

  /**
   * Increment user message count
   */
  async incrementUserMessages(userId, count = 1) {
    return await this.quotaManager.incrementMessages(userId, count);
  }

  /**
   * Check concurrent limit
   */
  async checkConcurrentLimit(userId) {
    return await this.quotaManager.checkConcurrentLimit(userId);
  }

  /**
   * Get circuit breaker status
   */
  getCircuitBreakerStatus() {
    return this.circuitBreaker.getStatus();
  }

  /**
   * Reset all limits
   */
  resetAll() {
    this.rateLimiter.cleanup();
    this.circuitBreaker.reset();
    logger.info("All limits reset");
  }
}

module.exports = LimitsService;
