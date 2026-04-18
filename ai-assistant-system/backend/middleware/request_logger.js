// ================================================
// REQUEST LOGGER - Structured request logging
// ================================================

const logger = require("../utils/logger");

/**
 * Structured request logging middleware
 */
function requestLoggerMiddleware(req, res, next) {
  const startTime = Date.now();
  const startMemory = process.memoryUsage();

  // Override res.json to log responses
  const originalJson = res.json.bind(res);
  res.json = function(data) {
    const duration = Date.now() - startTime;
    const endMemory = process.memoryUsage();
    const memoryDelta = {
      heapUsed: Math.round((endMemory.heapUsed - startMemory.heapUsed) / 1024),
      external: Math.round((endMemory.external - startMemory.external) / 1024)
    };

    const logData = {
      correlationId: req.correlationId,
      method: req.method,
      path: req.path,
      query: req.query,
      userId: req.userId,
      status: res.statusCode,
      duration: `${duration}ms`,
      memoryDelta: `${memoryDelta.heapUsed}KB`,
      ip: req.headers["x-forwarded-for"] || req.connection.remoteAddress,
      userAgent: req.headers["user-agent"]?.substring(0, 100)
    };

    // Log based on status code
    if (res.statusCode >= 500) {
      logger.error("Request error", logData);
    } else if (res.statusCode >= 400) {
      logger.warn("Request warning", logData);
    } else {
      logger.info("Request success", logData);
    }

    return originalJson(data);
  };

  next();
}

/**
 * Log detailed request body (without sensitive data)
 */
function logRequestBody(req, res, next) {
  if (req.body && typeof req.body === "object") {
    // Remove sensitive fields
    const sanitized = JSON.parse(JSON.stringify(req.body));
    delete sanitized.password;
    delete sanitized.token;
    delete sanitized.apiKey;
    delete sanitized.secret;

    logger.debug("Request body", {
      correlationId: req.correlationId,
      body: sanitized
    });
  }

  next();
}

module.exports = {
  requestLoggerMiddleware,
  logRequestBody
};
