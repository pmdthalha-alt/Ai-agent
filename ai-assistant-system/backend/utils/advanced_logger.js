const { readCollection, writeCollection } = require("../database/jsonStore");
const fs = require("fs").promises;
const path = require("path");

/**
 * Advanced Logger
 * Comprehensive logging for debugging, monitoring, and analysis
 */

class AdvancedLogger {
  constructor() {
    this.logDir = path.join(__dirname, "../logs");
    this.logLevel = process.env.LOG_LEVEL || "info";
    this.levels = {
      error: 0,
      warn: 1,
      info: 2,
      debug: 3
    };
  }

  /**
   * Log info message
   */
  async info(message, data = {}) {
    await this.log("info", message, data);
  }

  /**
   * Log error message
   */
  async error(message, data = {}) {
    await this.log("error", message, data);
  }

  /**
   * Log warning message
   */
  async warn(message, data = {}) {
    await this.log("warn", message, data);
  }

  /**
   * Log debug message
   */
  async debug(message, data = {}) {
    await this.log("debug", message, data);
  }

  /**
   * Main log function
   */
  async log(level, message, data = {}) {
    // Check log level
    if (this.levels[level] > this.levels[this.logLevel]) {
      return;
    }

    const logEntry = {
      timestamp: new Date().toISOString(),
      level: level.toUpperCase(),
      message,
      data,
      context: {
        memory: this.getMemoryUsage(),
        uptime: process.uptime()
      }
    };

    // Console output
    console.log(this.formatConsoleOutput(logEntry));

    // Store in database
    await this.storeInDatabase(logEntry);

    // Store in file (for persistent logging)
    await this.storeInFile(logEntry);
  }

  /**
   * Format output for console
   */
  formatConsoleOutput(entry) {
    const colors = {
      ERROR: "\x1b[31m", // Red
      WARN: "\x1b[33m", // Yellow
      INFO: "\x1b[36m", // Cyan
      DEBUG: "\x1b[35m", // Magenta
      RESET: "\x1b[0m"
    };

    const color = colors[entry.level] || colors.RESET;
    return `${color}[${entry.timestamp}] ${entry.level}: ${entry.message}${colors.RESET} ${
      Object.keys(entry.data).length > 0 ? JSON.stringify(entry.data) : ""
    }`;
  }

  /**
   * Store log in database
   */
  async storeInDatabase(entry) {
    try {
      const logs = await readCollection("logs");

      logs.push({
        id: `log_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        ...entry
      });

      // Keep only last 10000 logs
      if (logs.length > 10000) {
        logs.splice(0, logs.length - 10000);
      }

      await writeCollection("logs", logs);
    } catch (error) {
      console.error("Failed to store log in database:", error);
    }
  }

  /**
   * Store log in file
   */
  async storeInFile(entry) {
    try {
      // Create logs directory if it doesn't exist
      await fs.mkdir(this.logDir, { recursive: true });

      const date = new Date();
      const logFile = path.join(
        this.logDir,
        `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(
          date.getDate()
        ).padStart(2, "0")}.log`
      );

      const logLine = `${entry.timestamp} [${entry.level}] ${entry.message} ${
        Object.keys(entry.data).length > 0 ? JSON.stringify(entry.data) : ""
      }\n`;

      await fs.appendFile(logFile, logLine);
    } catch (error) {
      console.error("Failed to store log in file:", error);
    }
  }

  /**
   * Get memory usage
   */
  getMemoryUsage() {
    const usage = process.memoryUsage();
    return {
      heapUsed: `${Math.round(usage.heapUsed / 1024 / 1024)} MB`,
      heapTotal: `${Math.round(usage.heapTotal / 1024 / 1024)} MB`,
      rss: `${Math.round(usage.rss / 1024 / 1024)} MB`
    };
  }

  /**
   * Log AI decision
   */
  async logDecision(userId, decision, context = {}) {
    await this.info("AI Decision", {
      userId,
      decision: decision.decision,
      confidence: decision.confidence,
      reason: decision.reason,
      factors: decision.factors,
      context
    });
  }

  /**
   * Log AI response
   */
  async logResponse(userId, response, metadata = {}) {
    await this.info("AI Response", {
      userId,
      responseLength: response.length,
      responsePreview: response.substring(0, 100),
      metadata
    });
  }

  /**
   * Log error with stack trace
   */
  async logException(error, context = {}) {
    await this.error("Exception", {
      message: error.message,
      stack: error.stack,
      context
    });
  }

  /**
   * Get logs for user
   */
  async getLogsForUser(userId, limit = 100) {
    const logs = await readCollection("logs");
    return logs
      .filter((l) => l.data?.userId === userId)
      .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
      .slice(0, limit);
  }

  /**
   * Get logs by level
   */
  async getLogsByLevel(level, limit = 100) {
    const logs = await readCollection("logs");
    return logs
      .filter((l) => l.level === level.toUpperCase())
      .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
      .slice(0, limit);
  }

  /**
   * Get logs by date range
   */
  async getLogsByDateRange(startDate, endDate) {
    const logs = await readCollection("logs");
    return logs.filter((l) => {
      const logDate = new Date(l.timestamp);
      return logDate >= startDate && logDate <= endDate;
    });
  }

  /**
   * Get activity summary
   */
  async getActivitySummary() {
    const logs = await readCollection("logs");
    const lastHour = new Date(Date.now() - 60 * 60 * 1000);

    const recentLogs = logs.filter((l) => new Date(l.timestamp) > lastHour);

    const summary = {
      totalLogs: recentLogs.length,
      byLevel: {
        ERROR: recentLogs.filter((l) => l.level === "ERROR").length,
        WARN: recentLogs.filter((l) => l.level === "WARN").length,
        INFO: recentLogs.filter((l) => l.level === "INFO").length,
        DEBUG: recentLogs.filter((l) => l.level === "DEBUG").length
      },
      uniqueUsers: new Set(recentLogs.map((l) => l.data?.userId)).size,
      timestamp: new Date().toISOString()
    };

    return summary;
  }

  /**
   * Clear old logs
   */
  async clearOldLogs(daysOld = 7) {
    const logs = await readCollection("logs");
    const cutoffTime = new Date(Date.now() - daysOld * 24 * 60 * 60 * 1000);

    const filtered = logs.filter((l) => new Date(l.timestamp) > cutoffTime);
    await writeCollection("logs", filtered);

    await this.info("Old logs cleared", { daysOld, removed: logs.length - filtered.length });
  }
}

module.exports = new AdvancedLogger();
