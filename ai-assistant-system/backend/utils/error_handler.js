// ============================================
// CENTRALIZED ERROR HANDLER
// Handles all errors with logging and recovery
// ============================================

const {
  AppError,
  ValidationError,
  AuthenticationError,
  RateLimitError,
  TimeoutError,
  AIProviderError,
} = require('./custom_errors');

class ErrorHandler {
  static init(logger) {
    this.logger = logger;
  }

  // Handle error and return standardized response
  static handle(error, context = {}) {
    // Log the error
    this.logError(error, context);

    // Determine response based on error type
    let response = this.getErrorResponse(error);

    // Add context info
    response.context = {
      timestamp: new Date().toISOString(),
      requestId: context.requestId,
      userId: context.userId,
      endpoint: context.endpoint,
    };

    return response;
  }

  // Log error to logger
  static logError(error, context = {}) {
    if (!this.logger) return;

    const errorInfo = {
      name: error.name,
      message: error.message,
      code: error.code,
      statusCode: error.statusCode,
      stack: error.stack,
      context,
      timestamp: new Date().toISOString(),
    };

    if (error.statusCode >= 500) {
      this.logger.error(`[ERROR] ${error.message}`, errorInfo);
    } else if (error.statusCode >= 400) {
      this.logger.warn(`[WARN] ${error.message}`, errorInfo);
    } else {
      this.logger.info(`[INFO] ${error.message}`, errorInfo);
    }
  }

  // Get standardized error response
  static getErrorResponse(error) {
    if (error instanceof ValidationError) {
      return {
        success: false,
        statusCode: 400,
        error: {
          type: 'VALIDATION_ERROR',
          message: error.message,
          details: error.details,
        },
      };
    }

    if (error instanceof AuthenticationError) {
      return {
        success: false,
        statusCode: 401,
        error: {
          type: 'AUTHENTICATION_ERROR',
          message: error.message,
        },
      };
    }

    if (error instanceof RateLimitError) {
      return {
        success: false,
        statusCode: 429,
        error: {
          type: 'RATE_LIMIT_ERROR',
          message: error.message,
          retryAfter: error.retryAfter,
        },
      };
    }

    if (error instanceof TimeoutError) {
      return {
        success: false,
        statusCode: 504,
        error: {
          type: 'TIMEOUT_ERROR',
          message: error.message,
        },
      };
    }

    if (error instanceof AIProviderError) {
      return {
        success: false,
        statusCode: 502,
        error: {
          type: 'AI_PROVIDER_ERROR',
          message: error.message,
          provider: error.provider,
          details: error.details,
        },
      };
    }

    if (error instanceof AppError) {
      return {
        success: false,
        statusCode: error.statusCode,
        error: {
          type: error.code,
          message: error.message,
        },
      };
    }

    // Unknown error
    return {
      success: false,
      statusCode: 500,
      error: {
        type: 'INTERNAL_ERROR',
        message: process.env.NODE_ENV === 'production'
          ? 'An unexpected error occurred'
          : error.message,
      },
    };
  }

  // Retry logic with exponential backoff
  static async retryWithBackoff(fn, options = {}) {
    const {
      maxAttempts = 3,
      initialDelay = 1000,
      maxDelay = 10000,
      backoffMultiplier = 2,
      onRetry = () => {},
    } = options;

    let lastError;
    let delay = initialDelay;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        return await fn();
      } catch (error) {
        lastError = error;

        // Don't retry on certain errors
        if (
          error instanceof ValidationError ||
          error instanceof AuthenticationError ||
          error.statusCode === 404
        ) {
          throw error;
        }

        if (attempt < maxAttempts) {
          onRetry(attempt, delay, error);
          
          // Wait before retrying
          await new Promise(resolve => setTimeout(resolve, delay));
          
          // Increase delay for next attempt
          delay = Math.min(delay * backoffMultiplier, maxDelay);
        }
      }
    }

    throw lastError;
  }

  // Graceful degradation - try primary, fall back to secondary
  static async tryWithFallback(primary, fallback, context = '') {
    try {
      return await primary();
    } catch (primaryError) {
      this.logger?.warn(`Primary operation failed (${context}), trying fallback`, {
        primaryError: primaryError.message,
      });

      try {
        return await fallback();
      } catch (fallbackError) {
        this.logger?.error(`Both primary and fallback failed (${context})`, {
          primaryError: primaryError.message,
          fallbackError: fallbackError.message,
        });

        throw new AppError(
          `Operation failed in both primary and fallback (${context})`
        );
      }
    }
  }

  // Extract meaningful error message from various error types
  static getErrorMessage(error) {
    if (typeof error === 'string') return error;

    if (error instanceof Error) {
      if (error.response?.data?.message) return error.response.data.message;
      if (error.response?.data?.error) return error.response.data.error;
      return error.message;
    }

    if (typeof error === 'object') {
      return error.message || JSON.stringify(error);
    }

    return 'Unknown error occurred';
  }

  // Safe JSON parse with error handling
  static safeJsonParse(jsonString, defaultValue = {}) {
    try {
      return JSON.parse(jsonString);
    } catch (error) {
      this.logger?.warn('JSON parse failed', {
        error: error.message,
        input: jsonString?.substring(0, 100),
      });
      return defaultValue;
    }
  }
}

module.exports = ErrorHandler;
