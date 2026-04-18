// ============================================
// SCHEMA VALIDATION MIDDLEWARE
// Validates request payloads against schemas
// ============================================

const InputSanitizer = require('../utils/input_sanitizer');
const { ValidationError } = require('../utils/custom_errors');

// Request schemas for different endpoints
const SCHEMAS = {
  chat: {
    message: { type: 'string', required: true, minLength: 1, maxLength: 5000, label: 'Message' },
    conversationId: { type: 'string', required: false, label: 'Conversation ID' },
    userId: { type: 'string', required: false, label: 'User ID' },
  },

  login: {
    email: { type: 'email', required: true, label: 'Email' },
    password: { type: 'string', required: true, minLength: 6, maxLength: 128, label: 'Password' },
  },

  register: {
    email: { type: 'email', required: true, label: 'Email' },
    password: { type: 'string', required: true, minLength: 8, maxLength: 128, label: 'Password' },
    name: { type: 'string', required: true, minLength: 2, maxLength: 100, label: 'Name' },
  },

  updateProfile: {
    name: { type: 'string', required: false, minLength: 2, maxLength: 100, label: 'Name' },
    email: { type: 'email', required: false, label: 'Email' },
    preferences: { type: 'object', required: false, label: 'Preferences' },
  },

  storeMemory: {
    userId: { type: 'string', required: true, label: 'User ID' },
    type: { type: 'string', required: true, enum: ['short-term', 'long-term', 'relationship'], label: 'Memory Type' },
    content: { type: 'string', required: true, minLength: 1, maxLength: 10000, label: 'Content' },
    metadata: { type: 'object', required: false, label: 'Metadata' },
  },

  createBackup: {
    tag: { type: 'string', required: false, maxLength: 100, label: 'Backup Tag' },
  },

  restoreBackup: {
    backupName: { type: 'string', required: true, label: 'Backup Name' },
  },

  rateLimit: {
    userId: { type: 'string', required: true, label: 'User ID' },
    endpoint: { type: 'string', required: true, label: 'Endpoint' },
  },
};

class SchemaValidator {
  static validateRequest(body, schema) {
    if (!body || typeof body !== 'object') {
      throw new ValidationError('Request body must be valid JSON');
    }

    const validated = {};
    const errors = [];

    for (const [field, rules] of Object.entries(schema)) {
      const value = body[field];

      try {
        // Check if required
        if (rules.required && (value === undefined || value === null || value === '')) {
          errors.push(`${rules.label || field} is required`);
          continue;
        }

        // Skip if not provided and optional
        if (!rules.required && (value === undefined || value === null || value === '')) {
          validated[field] = rules.default !== undefined ? rules.default : null;
          continue;
        }

        // Validate type and constraints
        if (rules.type === 'string') {
          if (typeof value !== 'string') {
            errors.push(`${rules.label || field} must be a string`);
            continue;
          }

          const sanitized = InputSanitizer.sanitizeText(value);

          if (rules.minLength && sanitized.length < rules.minLength) {
            errors.push(`${rules.label || field} is too short (minimum ${rules.minLength} characters)`);
            continue;
          }

          if (rules.maxLength && sanitized.length > rules.maxLength) {
            errors.push(`${rules.label || field} is too long (maximum ${rules.maxLength} characters)`);
            continue;
          }

          validated[field] = sanitized;
        } else if (rules.type === 'email') {
          if (typeof value !== 'string') {
            errors.push(`${rules.label || field} must be a string`);
            continue;
          }

          const email = InputSanitizer.sanitizeEmail(value);
          try {
            InputSanitizer.validateEmail(email);
            validated[field] = email;
          } catch (err) {
            errors.push(`${rules.label || field} is not a valid email`);
          }
        } else if (rules.type === 'number') {
          const num = Number(value);
          if (isNaN(num)) {
            errors.push(`${rules.label || field} must be a number`);
            continue;
          }

          if (rules.min !== undefined && num < rules.min) {
            errors.push(`${rules.label || field} must be at least ${rules.min}`);
            continue;
          }

          if (rules.max !== undefined && num > rules.max) {
            errors.push(`${rules.label || field} must be at most ${rules.max}`);
            continue;
          }

          validated[field] = num;
        } else if (rules.type === 'boolean') {
          validated[field] = InputSanitizer.sanitizeBoolean(value);
        } else if (rules.type === 'array') {
          if (!Array.isArray(value)) {
            errors.push(`${rules.label || field} must be an array`);
            continue;
          }

          if (rules.minItems && value.length < rules.minItems) {
            errors.push(`${rules.label || field} must have at least ${rules.minItems} items`);
            continue;
          }

          if (rules.maxItems && value.length > rules.maxItems) {
            errors.push(`${rules.label || field} must have at most ${rules.maxItems} items`);
            continue;
          }

          validated[field] = value;
        } else if (rules.type === 'object') {
          if (typeof value !== 'object' || value === null || Array.isArray(value)) {
            errors.push(`${rules.label || field} must be an object`);
            continue;
          }

          validated[field] = InputSanitizer.sanitizeObject(value);
        }

        // Validate enum
        if (rules.enum && !rules.enum.includes(validated[field])) {
          errors.push(`${rules.label || field} must be one of: ${rules.enum.join(', ')}`);
        }
      } catch (err) {
        errors.push(`Error validating ${rules.label || field}: ${err.message}`);
      }
    }

    if (errors.length > 0) {
      throw new ValidationError('Validation failed', { errors });
    }

    return validated;
  }

  // Middleware function
  static middleware(schemaName) {
    return (req, res, next) => {
      try {
        const schema = SCHEMAS[schemaName];
        if (!schema) {
          return res.status(500).json({
            success: false,
            error: `Schema '${schemaName}' not found`,
          });
        }

        // Validate and sanitize
        req.validatedBody = SchemaValidator.validateRequest(req.body, schema);
        next();
      } catch (error) {
        if (error instanceof ValidationError) {
          return res.status(400).json({
            success: false,
            error: {
              type: 'VALIDATION_ERROR',
              message: error.message,
              details: error.details,
            },
          });
        }

        res.status(500).json({
          success: false,
          error: 'Validation error',
        });
      }
    };
  }

  // Register schema
  static registerSchema(name, schema) {
    SCHEMAS[name] = schema;
  }

  // Get schema
  static getSchema(name) {
    return SCHEMAS[name];
  }

  // List all schemas
  static listSchemas() {
    return Object.keys(SCHEMAS);
  }
}

module.exports = SchemaValidator;
