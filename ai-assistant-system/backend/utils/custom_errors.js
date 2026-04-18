// ============================================
// CUSTOM ERROR CLASSES
// Standardized error handling
// ============================================

class AppError extends Error {
  constructor(message, statusCode = 500, code = 'INTERNAL_ERROR') {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.timestamp = new Date();
    this.name = this.constructor.name;
    Error.captureStackTrace(this, this.constructor);
  }
}

class ValidationError extends AppError {
  constructor(message, details = {}) {
    super(message, 400, 'VALIDATION_ERROR');
    this.details = details;
  }
}

class AuthenticationError extends AppError {
  constructor(message = 'Authentication failed') {
    super(message, 401, 'AUTH_ERROR');
  }
}

class AuthorizationError extends AppError {
  constructor(message = 'Access denied') {
    super(message, 403, 'FORBIDDEN');
  }
}

class NotFoundError extends AppError {
  constructor(message = 'Resource not found') {
    super(message, 404, 'NOT_FOUND');
  }
}

class ConflictError extends AppError {
  constructor(message = 'Resource already exists') {
    super(message, 409, 'CONFLICT');
  }
}

class RateLimitError extends AppError {
  constructor(message = 'Too many requests', retryAfter = 60) {
    super(message, 429, 'RATE_LIMIT');
    this.retryAfter = retryAfter;
  }
}

class AIProviderError extends AppError {
  constructor(message, provider, details = {}) {
    super(message, 502, 'AI_PROVIDER_ERROR');
    this.provider = provider;
    this.details = details;
  }
}

class TimeoutError extends AppError {
  constructor(message = 'Request timeout') {
    super(message, 504, 'TIMEOUT');
  }
}

class DatabaseError extends AppError {
  constructor(message, operation = 'unknown') {
    super(message, 500, 'DATABASE_ERROR');
    this.operation = operation;
  }
}

class BackupError extends AppError {
  constructor(message, action = 'backup') {
    super(message, 500, 'BACKUP_ERROR');
    this.action = action;
  }
}

class ConfigurationError extends AppError {
  constructor(message) {
    super(message, 500, 'CONFIG_ERROR');
  }
}

module.exports = {
  AppError,
  ValidationError,
  AuthenticationError,
  AuthorizationError,
  NotFoundError,
  ConflictError,
  RateLimitError,
  AIProviderError,
  TimeoutError,
  DatabaseError,
  BackupError,
  ConfigurationError,
};
