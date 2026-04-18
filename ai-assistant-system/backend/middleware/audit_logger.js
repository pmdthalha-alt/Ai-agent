// ================================================
// AUDIT LOGGER - Track all user actions
// ================================================

const logger = require("../utils/logger");
const fs = require("fs").promises;
const path = require("path");

class AuditLogger {
  constructor(auditPath = "./database/data/audits.json") {
    this.auditPath = auditPath;
    this.audits = [];
    this.maxAudits = 10000;
  }

  /**
   * Log user action
   */
  async logAction(userId, action, details = {}) {
    const audit = {
      id: `${userId}-${Date.now()}-${Math.random().toString(36)}`,
      userId,
      action,
      details,
      timestamp: Date.now(),
      ip: details.ip,
      userAgent: details.userAgent
    };

    this.audits.push(audit);

    // Cleanup old audits if exceeding max
    if (this.audits.length > this.maxAudits) {
      this.audits.shift();
    }

    // Persist to file
    await this.save();

    return audit;
  }

  /**
   * Log login attempt
   */
  async logLogin(userId, ip, success = true) {
    return await this.logAction(userId, "LOGIN", {
      success,
      ip,
      timestamp: Date.now()
    });
  }

  /**
   * Log logout
   */
  async logLogout(userId) {
    return await this.logAction(userId, "LOGOUT", {
      timestamp: Date.now()
    });
  }

  /**
   * Log API call
   */
  async logApiCall(userId, endpoint, method, statusCode) {
    return await this.logAction(userId, "API_CALL", {
      endpoint,
      method,
      statusCode,
      timestamp: Date.now()
    });
  }

  /**
   * Log data access
   */
  async logDataAccess(userId, dataType, operation) {
    return await this.logAction(userId, "DATA_ACCESS", {
      dataType,
      operation,
      timestamp: Date.now()
    });
  }

  /**
   * Log error
   */
  async logError(userId, errorType, errorMessage) {
    return await this.logAction(userId, "ERROR", {
      errorType,
      errorMessage,
      timestamp: Date.now()
    });
  }

  /**
   * Get user audit log
   */
  getUserAudits(userId, limit = 100) {
    return this.audits
      .filter(a => a.userId === userId)
      .slice(-limit)
      .reverse();
  }

  /**
   * Get audits by action
   */
  getAuditsByAction(action, limit = 100) {
    return this.audits
      .filter(a => a.action === action)
      .slice(-limit)
      .reverse();
  }

  /**
   * Get audits in time range
   */
  getAuditsInRange(startTime, endTime) {
    return this.audits.filter(a => a.timestamp >= startTime && a.timestamp <= endTime);
  }

  /**
   * Save audits to file
   */
  async save() {
    try {
      await fs.writeFile(this.auditPath, JSON.stringify(this.audits, null, 2));
    } catch (error) {
      logger.error("Failed to save audits", { error: error.message });
    }
  }

  /**
   * Load audits from file
   */
  async load() {
    try {
      const data = await fs.readFile(this.auditPath, "utf-8");
      this.audits = JSON.parse(data);
      logger.info("Audits loaded", { count: this.audits.length });
    } catch (error) {
      logger.warn("Could not load audits", { error: error.message });
    }
  }

  /**
   * Get statistics
   */
  getStats() {
    const actionCounts = {};
    const userCounts = {};

    for (const audit of this.audits) {
      actionCounts[audit.action] = (actionCounts[audit.action] || 0) + 1;
      userCounts[audit.userId] = (userCounts[audit.userId] || 0) + 1;
    }

    return {
      totalAudits: this.audits.length,
      byAction: actionCounts,
      byUser: userCounts,
      lastAudit: this.audits[this.audits.length - 1]
    };
  }

  /**
   * Clear old audits
   */
  clearOlderThan(days) {
    const cutoff = Date.now() - (days * 24 * 60 * 60 * 1000);
    const before = this.audits.length;
    
    this.audits = this.audits.filter(a => a.timestamp > cutoff);
    
    logger.info("Old audits cleared", {
      removedCount: before - this.audits.length,
      days
    });
  }
}

module.exports = AuditLogger;
