// ================================================
// SIZE LIMITER - Validate request/response sizes
// ================================================

const logger = require("../utils/logger");

class SizeLimiter {
  constructor(options = {}) {
    this.maxJsonSize = options.maxJsonSize || "10mb";
    this.maxRequestSize = options.maxRequestSize || "5mb";
    this.maxResponseSize = options.maxResponseSize || "50mb";
    this.maxInputLength = options.maxInputLength || 5000;
    this.maxOutputLength = options.maxOutputLength || 10000;
    this.maxArrayItems = options.maxArrayItems || 1000;
  }

  /**
   * Parse size string (e.g., "10mb") to bytes
   */
  parseSize(size) {
    if (typeof size === "number") return size;
    
    const match = size.match(/^(\d+)(b|kb|mb|gb)$/i);
    if (!match) throw new Error(`Invalid size: ${size}`);
    
    const [, num, unit] = match;
    const multipliers = { b: 1, kb: 1024, mb: 1024 ** 2, gb: 1024 ** 3 };
    
    return parseInt(num) * multipliers[unit.toLowerCase()];
  }

  /**
   * Get size of object in bytes
   */
  getObjectSize(obj) {
    return Buffer.byteLength(JSON.stringify(obj), "utf8");
  }

  /**
   * Get size of string in bytes
   */
  getStringSize(str) {
    return Buffer.byteLength(str, "utf8");
  }

  /**
   * Validate request body size
   */
  validateRequestSize(body) {
    const maxSize = this.parseSize(this.maxRequestSize);
    const bodySize = this.getStringSize(JSON.stringify(body));
    
    if (bodySize > maxSize) {
      return {
        valid: false,
        error: `Request size exceeds limit (${Math.round(bodySize / 1024)}KB > ${Math.round(maxSize / 1024)}KB)`,
        size: bodySize,
        limit: maxSize
      };
    }

    return { valid: true, size: bodySize, limit: maxSize };
  }

  /**
   * Validate input length
   */
  validateInputLength(input) {
    const length = (input || "").toString().length;
    
    if (length > this.maxInputLength) {
      return {
        valid: false,
        error: `Input exceeds maximum length (${length} > ${this.maxInputLength})`,
        length,
        limit: this.maxInputLength
      };
    }

    return { valid: true, length, limit: this.maxInputLength };
  }

  /**
   * Validate output length
   */
  validateOutputLength(output) {
    const length = (output || "").toString().length;
    
    if (length > this.maxOutputLength) {
      return {
        valid: false,
        error: `Output exceeds maximum length (${length} > ${this.maxOutputLength})`,
        length,
        limit: this.maxOutputLength
      };
    }

    return { valid: true, length, limit: this.maxOutputLength };
  }

  /**
   * Validate array size
   */
  validateArraySize(arr) {
    if (!Array.isArray(arr)) {
      return { valid: true, count: 0, limit: this.maxArrayItems };
    }

    if (arr.length > this.maxArrayItems) {
      return {
        valid: false,
        error: `Array exceeds maximum items (${arr.length} > ${this.maxArrayItems})`,
        count: arr.length,
        limit: this.maxArrayItems
      };
    }

    return { valid: true, count: arr.length, limit: this.maxArrayItems };
  }

  /**
   * Sanitize object - remove or truncate oversized fields
   */
  sanitizeObject(obj, depth = 0, maxDepth = 10) {
    if (depth > maxDepth) return null;
    
    if (obj === null || obj === undefined) return obj;
    
    if (typeof obj === "string") {
      return obj.length > this.maxInputLength ? obj.substring(0, this.maxInputLength) : obj;
    }
    
    if (Array.isArray(obj)) {
      return obj.slice(0, this.maxArrayItems).map(item => this.sanitizeObject(item, depth + 1, maxDepth));
    }
    
    if (typeof obj === "object") {
      const result = {};
      for (const [key, value] of Object.entries(obj)) {
        result[key] = this.sanitizeObject(value, depth + 1, maxDepth);
      }
      return result;
    }
    
    return obj;
  }

  /**
   * Middleware for checking request size
   */
  middleware() {
    return (req, res, next) => {
      if (!req.body) return next();

      const validation = this.validateRequestSize(req.body);
      
      if (!validation.valid) {
        logger.warn("Request size exceeded", {
          path: req.path,
          size: validation.size,
          limit: validation.limit
        });

        return res.status(413).json({
          success: false,
          error: validation.error
        });
      }

      next();
    };
  }
}

module.exports = SizeLimiter;
