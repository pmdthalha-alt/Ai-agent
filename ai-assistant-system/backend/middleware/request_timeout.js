// ================================================
// REQUEST TIMEOUT MIDDLEWARE
// Prevent hanging requests and memory leaks
// ================================================

const logger = require("../utils/logger");

class RequestTimeoutHandler {
  constructor(options = {}) {
    this.defaultTimeout = options.defaultTimeout || 30000; // 30 seconds
    this.queryTimeout = options.queryTimeout || 10000; // 10 seconds
    this.uploadTimeout = options.uploadTimeout || 5 * 60 * 1000; // 5 minutes
    this.websocketTimeout = options.websocketTimeout || 5 * 60 * 1000; // 5 minutes
    this.timeouts = new Map();
  }

  /**
   * Get timeout for request type
   */
  getTimeout(req) {
    const path = req.path || req.url;
    
    if (path.includes("/upload") || path.includes("/file")) {
      return this.uploadTimeout;
    }
    if (path.includes("/query") || path.includes("/search")) {
      return this.queryTimeout;
    }
    if (path.includes("/ws") || path.includes("/websocket")) {
      return this.websocketTimeout;
    }
    
    return this.defaultTimeout;
  }

  /**
   * Express middleware for request timeout
   */
  middleware() {
    return (req, res, next) => {
      const timeout = this.getTimeout(req);
      const requestId = req.id || Math.random().toString(36);

      // Set timeout
      const timeoutHandle = setTimeout(() => {
        if (!res.headersSent) {
          const message = `Request timeout after ${timeout}ms`;
          logger.warn(message, { requestId, path: req.path });
          
          res.status(408).json({
            success: false,
            error: "Request timeout. Please try again.",
            requestId
          });
        }
        
        // Cleanup
        this.timeouts.delete(requestId);
      }, timeout);

      // Store timeout reference
      this.timeouts.set(requestId, timeoutHandle);

      // Cleanup on response finish
      res.on("finish", () => {
        clearTimeout(timeoutHandle);
        this.timeouts.delete(requestId);
      });

      res.on("close", () => {
        clearTimeout(timeoutHandle);
        this.timeouts.delete(requestId);
      });

      next();
    };
  }

  /**
   * Manually clear timeout
   */
  clear(requestId) {
    if (this.timeouts.has(requestId)) {
      clearTimeout(this.timeouts.get(requestId));
      this.timeouts.delete(requestId);
    }
  }

  /**
   * Get active timeouts
   */
  getActiveTimeouts() {
    return this.timeouts.size;
  }
}

module.exports = RequestTimeoutHandler;
