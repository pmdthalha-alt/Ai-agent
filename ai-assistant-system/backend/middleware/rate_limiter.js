// ================================================
// RATE LIMITER MIDDLEWARE
// Token bucket algorithm for fair rate limiting
// ================================================

const logger = require("../utils/logger");

class RateLimiter {
  constructor(options = {}) {
    this.userLimits = new Map(); // userId -> { tokens, lastRefill }
    this.ipLimits = new Map(); // IP -> { tokens, lastRefill }
    
    // Configuration
    this.userTokensPerMinute = options.userTokensPerMinute || 10;
    this.ipTokensPerMinute = options.ipTokensPerMinute || 30;
    this.refillInterval = options.refillInterval || 60000; // 1 minute
    this.tokenRefillRate = 1; // tokens per millisecond
    
    // Cleanup old entries every 24 hours
    setInterval(() => this.cleanup(), 24 * 60 * 60 * 1000);
  }

  /**
   * Check and consume tokens for user
   */
  checkUserRateLimit(userId) {
    return this._checkTokenBucket(
      this.userLimits,
      userId,
      this.userTokensPerMinute
    );
  }

  /**
   * Check and consume tokens for IP
   */
  checkIpRateLimit(ip) {
    return this._checkTokenBucket(
      this.ipLimits,
      ip,
      this.ipTokensPerMinute
    );
  }

  /**
   * Token bucket algorithm
   */
  _checkTokenBucket(store, key, tokensPerMinute) {
    const now = Date.now();
    let bucket = store.get(key);

    if (!bucket) {
      // First request - initialize bucket
      bucket = {
        tokens: tokensPerMinute,
        lastRefill: now,
        created: now,
        requestCount: 0
      };
      store.set(key, bucket);
    }

    // Calculate tokens to add based on time elapsed
    const timePassed = now - bucket.lastRefill;
    const tokensToAdd = (timePassed / this.refillInterval) * tokensPerMinute;

    bucket.tokens = Math.min(tokensPerMinute, bucket.tokens + tokensToAdd);
    bucket.lastRefill = now;
    bucket.requestCount++;

    // Check if we have tokens
    if (bucket.tokens >= 1) {
      bucket.tokens -= 1;
      return {
        allowed: true,
        remaining: Math.floor(bucket.tokens),
        resetTime: bucket.lastRefill + this.refillInterval
      };
    }

    // Rate limit exceeded
    const resetTime = bucket.lastRefill + this.refillInterval;
    const waitTime = resetTime - now;

    return {
      allowed: false,
      remaining: 0,
      resetTime: resetTime,
      waitSeconds: Math.ceil(waitTime / 1000)
    };
  }

  /**
   * Get current limit status
   */
  getStatus(key, isUser = true) {
    const store = isUser ? this.userLimits : this.ipLimits;
    const bucket = store.get(key);

    if (!bucket) {
      const limit = isUser ? this.userTokensPerMinute : this.ipTokensPerMinute;
      return {
        remaining: limit,
        limit: limit,
        resetTime: Date.now() + this.refillInterval
      };
    }

    return {
      remaining: Math.floor(bucket.tokens),
      limit: isUser ? this.userTokensPerMinute : this.ipTokensPerMinute,
      resetTime: bucket.lastRefill + this.refillInterval,
      requestCount: bucket.requestCount
    };
  }

  /**
   * Reset limits for key
   */
  reset(key, isUser = true) {
    const store = isUser ? this.userLimits : this.ipLimits;
    store.delete(key);
  }

  /**
   * Cleanup old entries
   */
  cleanup() {
    const now = Date.now();
    const maxAge = 24 * 60 * 60 * 1000; // 24 hours

    // Cleanup user limits
    for (const [key, bucket] of this.userLimits.entries()) {
      if (now - bucket.created > maxAge) {
        this.userLimits.delete(key);
      }
    }

    // Cleanup IP limits
    for (const [key, bucket] of this.ipLimits.entries()) {
      if (now - bucket.created > maxAge) {
        this.ipLimits.delete(key);
      }
    }

    logger.info("Rate limiter cleanup completed", {
      userBuckets: this.userLimits.size,
      ipBuckets: this.ipLimits.size
    });
  }

  /**
   * Get statistics
   */
  getStats() {
    let totalUserRequests = 0;
    let totalIpRequests = 0;

    for (const bucket of this.userLimits.values()) {
      totalUserRequests += bucket.requestCount;
    }

    for (const bucket of this.ipLimits.values()) {
      totalIpRequests += bucket.requestCount;
    }

    return {
      userBuckets: this.userLimits.size,
      ipBuckets: this.ipLimits.size,
      totalUserRequests,
      totalIpRequests,
      averageUserTokens: Array.from(this.userLimits.values())
        .reduce((sum, b) => sum + b.tokens, 0) / Math.max(this.userLimits.size, 1),
      averageIpTokens: Array.from(this.ipLimits.values())
        .reduce((sum, b) => sum + b.tokens, 0) / Math.max(this.ipLimits.size, 1)
    };
  }
}

/**
 * Express middleware for rate limiting
 */
function rateLimiterMiddleware(rateLimiter) {
  return (req, res, next) => {
    const userId = req.userId || req.headers["x-user-id"];
    const ip = req.headers["x-forwarded-for"] || req.connection.remoteAddress;

    // Check IP limit first (stricter)
    const ipResult = rateLimiter.checkIpRateLimit(ip);
    if (!ipResult.allowed) {
      res.setHeader("X-RateLimit-Reset", ipResult.resetTime);
      res.setHeader("Retry-After", ipResult.waitSeconds);
      return res.status(429).json({
        success: false,
        error: "Too many requests. Please try again later.",
        retryAfter: ipResult.waitSeconds,
        resetTime: ipResult.resetTime
      });
    }

    // Check user limit if authenticated
    if (userId) {
      const userResult = rateLimiter.checkUserRateLimit(userId);
      if (!userResult.allowed) {
        res.setHeader("X-RateLimit-Remaining", 0);
        res.setHeader("X-RateLimit-Reset", userResult.resetTime);
        res.setHeader("Retry-After", userResult.waitSeconds);
        return res.status(429).json({
          success: false,
          error: "Daily request limit exceeded. Please try again tomorrow.",
          retryAfter: userResult.waitSeconds,
          resetTime: userResult.resetTime
        });
      }

      // Add limit info to response headers
      res.setHeader("X-RateLimit-Remaining", userResult.remaining);
      res.setHeader("X-RateLimit-Limit", rateLimiter.userTokensPerMinute);
      res.setHeader("X-RateLimit-Reset", userResult.resetTime);
    }

    // Add IP limit info
    res.setHeader("X-RateLimit-IP-Remaining", ipResult.remaining);
    res.setHeader("X-RateLimit-IP-Limit", rateLimiter.ipTokensPerMinute);

    next();
  };
}

module.exports = RateLimiter;
module.exports.rateLimiterMiddleware = rateLimiterMiddleware;
