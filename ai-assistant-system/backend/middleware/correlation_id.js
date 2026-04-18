// ================================================
// CORRELATION ID MIDDLEWARE
// Track requests across services
// ================================================

const { v4: uuid } = require("uuid");
const logger = require("../utils/logger");

/**
 * Add correlation ID to all requests and responses
 */
function correlationIdMiddleware(req, res, next) {
  // Get or create correlation ID
  const correlationId = req.headers["x-correlation-id"] || uuid();

  // Attach to request
  req.correlationId = correlationId;
  req.id = correlationId;

  // Attach to response headers
  res.setHeader("X-Correlation-ID", correlationId);

  // Log request start
  const start = Date.now();
  
  res.on("finish", () => {
    const duration = Date.now() - start;
    
    logger.info("Request completed", {
      correlationId,
      method: req.method,
      path: req.path,
      status: res.statusCode,
      duration: `${duration}ms`
    });
  });

  next();
}

/**
 * Pass correlation ID to service calls
 */
function addCorrelationIdToContext(req) {
  return {
    correlationId: req.correlationId,
    userId: req.userId,
    timestamp: Date.now()
  };
}

module.exports = {
  correlationIdMiddleware,
  addCorrelationIdToContext
};
