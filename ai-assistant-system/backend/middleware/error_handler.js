const logger = require("../utils/logger");

class ErrorHandler {
  static handle(error, context = {}) {
    const errorObj = {
      timestamp: new Date().toISOString(),
      message: error.message,
      code: error.code || "INTERNAL_ERROR",
      ...context,
    };

    if (error.status) errorObj.status = error.status;
    if (error.details) errorObj.details = error.details;

    logger.error(errorObj);
    return errorObj;
  }

  static async sendError(response, status, message, details = {}) {
    const errorResponse = {
      success: false,
      error: message,
      status,
      timestamp: new Date().toISOString(),
      ...details,
    };
    response.writeHead(status, { "Content-Type": "application/json" });
    response.end(JSON.stringify(errorResponse, null, 2));
  }

  static validateError(error) {
    if (!error.message) throw new Error("Error must have message");
    return true;
  }
}

module.exports = ErrorHandler;
