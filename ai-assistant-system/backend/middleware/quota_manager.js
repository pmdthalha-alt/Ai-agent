// ================================================
// QUOTA MANAGER - Track and enforce usage limits
// ================================================

const logger = require("../utils/logger");
const fs = require("fs").promises;
const path = require("path");

class QuotaManager {
  constructor(dataPath = "./database/data/quotas.json") {
    this.dataPath = dataPath;
    this.quotas = new Map(); // userId -> quota data
    this.loadInterval = 60000; // Reload every minute
    
    // Default daily limits
    this.defaults = {
      messagesPerDay: 100,
      requestsPerMinute: 10,
      maxConcurrentChats: 5,
      maxMemorySize: 50 * 1024 * 1024, // 50MB
      maxInputLength: 5000,
      maxOutputLength: 10000,
      dailyTokenLimit: 100000,
      maxConversationSize: 100 * 1024 * 1024 // 100MB
    };

    this.init();
  }

  async init() {
    await this.load();
    setInterval(() => this.resetDaily(), 24 * 60 * 60 * 1000);
  }

  /**
   * Load quotas from file
   */
  async load() {
    try {
      const data = await fs.readFile(this.dataPath, "utf-8");
      const parsed = JSON.parse(data);
      this.quotas.clear();
      
      for (const [userId, quota] of Object.entries(parsed)) {
        this.quotas.set(userId, quota);
      }
      
      logger.info("Quotas loaded", { count: this.quotas.size });
    } catch (error) {
      logger.warn("Could not load quotas, using defaults", { error: error.message });
      this.quotas.clear();
    }
  }

  /**
   * Save quotas to file
   */
  async save() {
    try {
      const data = {};
      for (const [userId, quota] of this.quotas.entries()) {
        data[userId] = quota;
      }
      
      await fs.writeFile(this.dataPath, JSON.stringify(data, null, 2));
    } catch (error) {
      logger.error("Failed to save quotas", { error: error.message });
    }
  }

  /**
   * Get user quota
   */
  getQuota(userId) {
    if (!this.quotas.has(userId)) {
      this.quotas.set(userId, {
        userId,
        messagesUsed: 0,
        requestsUsed: 0,
        currentConcurrent: 0,
        memoryUsed: 0,
        tokensUsed: 0,
        lastReset: Date.now(),
        createdAt: Date.now()
      });
    }
    
    return this.quotas.get(userId);
  }

  /**
   * Increment message counter
   */
  async incrementMessages(userId, count = 1) {
    const quota = this.getQuota(userId);
    quota.messagesUsed += count;
    
    const exceeded = quota.messagesUsed > this.defaults.messagesPerDay;
    
    await this.save();
    
    return {
      allowed: !exceeded,
      used: quota.messagesUsed,
      limit: this.defaults.messagesPerDay,
      remaining: Math.max(0, this.defaults.messagesPerDay - quota.messagesUsed),
      resetTime: quota.lastReset + 24 * 60 * 60 * 1000
    };
  }

  /**
   * Increment request counter
   */
  async incrementRequests(userId, count = 1) {
    const quota = this.getQuota(userId);
    quota.requestsUsed += count;
    
    const exceeded = quota.requestsUsed > this.defaults.requestsPerMinute;
    
    await this.save();
    
    return {
      allowed: !exceeded,
      used: quota.requestsUsed,
      limit: this.defaults.requestsPerMinute,
      remaining: Math.max(0, this.defaults.requestsPerMinute - quota.requestsUsed)
    };
  }

  /**
   * Check if can start concurrent chat
   */
  async checkConcurrentLimit(userId) {
    const quota = this.getQuota(userId);
    const allowed = quota.currentConcurrent < this.defaults.maxConcurrentChats;
    
    return {
      allowed,
      current: quota.currentConcurrent,
      limit: this.defaults.maxConcurrentChats,
      remaining: Math.max(0, this.defaults.maxConcurrentChats - quota.currentConcurrent)
    };
  }

  /**
   * Increment concurrent chat
   */
  incrementConcurrent(userId) {
    const quota = this.getQuota(userId);
    quota.currentConcurrent++;
  }

  /**
   * Decrement concurrent chat
   */
  decrementConcurrent(userId) {
    const quota = this.getQuota(userId);
    if (quota.currentConcurrent > 0) {
      quota.currentConcurrent--;
    }
  }

  /**
   * Check memory usage
   */
  async checkMemoryUsage(userId, additionalSize) {
    const quota = this.getQuota(userId);
    const totalSize = quota.memoryUsed + additionalSize;
    const allowed = totalSize <= this.defaults.maxMemorySize;
    
    return {
      allowed,
      used: quota.memoryUsed,
      additional: additionalSize,
      total: totalSize,
      limit: this.defaults.maxMemorySize,
      remaining: Math.max(0, this.defaults.maxMemorySize - quota.memoryUsed)
    };
  }

  /**
   * Increment memory usage
   */
  async incrementMemory(userId, size) {
    const quota = this.getQuota(userId);
    quota.memoryUsed += size;
    await this.save();
    return this.getMemoryStatus(userId);
  }

  /**
   * Check input length
   */
  checkInputLength(input) {
    const length = (input || "").toString().length;
    const allowed = length <= this.defaults.maxInputLength;
    
    return {
      allowed,
      length,
      limit: this.defaults.maxInputLength,
      remaining: Math.max(0, this.defaults.maxInputLength - length)
    };
  }

  /**
   * Check output length
   */
  checkOutputLength(output) {
    const length = (output || "").toString().length;
    const allowed = length <= this.defaults.maxOutputLength;
    
    return {
      allowed,
      length,
      limit: this.defaults.maxOutputLength,
      remaining: Math.max(0, this.defaults.maxOutputLength - length)
    };
  }

  /**
   * Get memory status
   */
  getMemoryStatus(userId) {
    const quota = this.getQuota(userId);
    return {
      used: quota.memoryUsed,
      limit: this.defaults.maxMemorySize,
      remaining: Math.max(0, this.defaults.maxMemorySize - quota.memoryUsed),
      percentage: (quota.memoryUsed / this.defaults.maxMemorySize) * 100
    };
  }

  /**
   * Get full quota status
   */
  getStatus(userId) {
    const quota = this.getQuota(userId);
    return {
      messages: {
        used: quota.messagesUsed,
        limit: this.defaults.messagesPerDay,
        remaining: Math.max(0, this.defaults.messagesPerDay - quota.messagesUsed),
        percentage: (quota.messagesUsed / this.defaults.messagesPerDay) * 100
      },
      requests: {
        used: quota.requestsUsed,
        limit: this.defaults.requestsPerMinute,
        remaining: Math.max(0, this.defaults.requestsPerMinute - quota.requestsUsed),
        percentage: (quota.requestsUsed / this.defaults.requestsPerMinute) * 100
      },
      concurrent: {
        used: quota.currentConcurrent,
        limit: this.defaults.maxConcurrentChats,
        remaining: Math.max(0, this.defaults.maxConcurrentChats - quota.currentConcurrent)
      },
      memory: {
        used: quota.memoryUsed,
        limit: this.defaults.maxMemorySize,
        remaining: Math.max(0, this.defaults.maxMemorySize - quota.memoryUsed),
        percentage: (quota.memoryUsed / this.defaults.maxMemorySize) * 100
      },
      tokens: {
        used: quota.tokensUsed,
        limit: this.defaults.dailyTokenLimit,
        remaining: Math.max(0, this.defaults.dailyTokenLimit - quota.tokensUsed),
        percentage: (quota.tokensUsed / this.defaults.dailyTokenLimit) * 100
      },
      lastReset: quota.lastReset,
      resetTime: quota.lastReset + 24 * 60 * 60 * 1000
    };
  }

  /**
   * Reset daily quotas
   */
  async resetDaily() {
    let resetCount = 0;
    const now = Date.now();
    
    for (const [userId, quota] of this.quotas.entries()) {
      if (now - quota.lastReset > 24 * 60 * 60 * 1000) {
        quota.messagesUsed = 0;
        quota.requestsUsed = 0;
        quota.tokensUsed = 0;
        quota.lastReset = now;
        resetCount++;
      }
    }
    
    if (resetCount > 0) {
      await this.save();
      logger.info("Daily quotas reset", { count: resetCount });
    }
  }

  /**
   * Override default limits
   */
  setCustomLimits(userId, limits) {
    const quota = this.getQuota(userId);
    quota.customLimits = limits;
  }

  /**
   * Get effective limits for user
   */
  getEffectiveLimits(userId) {
    const quota = this.getQuota(userId);
    return quota.customLimits || this.defaults;
  }
}

module.exports = QuotaManager;
