// ============================================
// INPUT SANITIZER & VALIDATOR
// Sanitize and validate all inputs
// ============================================

const { ValidationError } = require('./custom_errors');

class InputSanitizer {
  // Sanitize string - remove dangerous characters
  static sanitizeString(input) {
    if (typeof input !== 'string') return '';
    
    return input
      // Remove null bytes
      .replace(/\0/g, '')
      // Remove control characters
      .replace(/[\x00-\x1F\x7F]/g, '')
      // Trim whitespace
      .trim();
  }

  // Sanitize text - allow more characters but escape HTML
  static sanitizeText(input) {
    if (typeof input !== 'string') return '';
    
    return input
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#x27;')
      .trim();
  }

  // Sanitize email
  static sanitizeEmail(email) {
    if (typeof email !== 'string') return '';
    return email.toLowerCase().trim();
  }

  // Sanitize URL
  static sanitizeUrl(url) {
    if (typeof url !== 'string') return '';
    
    try {
      const parsed = new URL(url);
      // Only allow http and https
      if (!['http:', 'https:'].includes(parsed.protocol)) {
        return '';
      }
      return parsed.toString();
    } catch {
      return '';
    }
  }

  // Sanitize number
  static sanitizeNumber(value) {
    const num = Number(value);
    return isNaN(num) ? 0 : num;
  }

  // Sanitize boolean
  static sanitizeBoolean(value) {
    if (typeof value === 'boolean') return value;
    if (typeof value === 'string') {
      return ['true', '1', 'yes', 'on'].includes(value.toLowerCase());
    }
    return Boolean(value);
  }

  // Sanitize object/JSON
  static sanitizeObject(obj) {
    if (typeof obj !== 'object' || obj === null) return {};
    
    const sanitized = {};
    for (const key in obj) {
      if (Object.prototype.hasOwnProperty.call(obj, key)) {
        const sanitizedKey = this.sanitizeString(key);
        
        if (typeof obj[key] === 'string') {
          sanitized[sanitizedKey] = this.sanitizeText(obj[key]);
        } else if (typeof obj[key] === 'object' && obj[key] !== null) {
          sanitized[sanitizedKey] = this.sanitizeObject(obj[key]);
        } else {
          sanitized[sanitizedKey] = obj[key];
        }
      }
    }
    return sanitized;
  }

  // Remove SQL injection patterns
  static removeSqlInjection(input) {
    if (typeof input !== 'string') return input;
    
    const sqlPatterns = [
      /(\b(UNION|SELECT|INSERT|UPDATE|DELETE|DROP|CREATE|ALTER|EXEC|EXECUTE|SCRIPT|JAVASCRIPT|ONCLICK)\b)/gi,
      /(-{2}|\/\*|\*\/|xp_|sp_)/gi,
      /(;|'|"|\||&&)/gi,
    ];
    
    let sanitized = input;
    sqlPatterns.forEach(pattern => {
      sanitized = sanitized.replace(pattern, '');
    });
    
    return sanitized;
  }

  // Validate string length
  static validateLength(value, min = 1, max = 10000, fieldName = 'Field') {
    if (typeof value !== 'string') {
      throw new ValidationError(
        `${fieldName} must be a string`,
        { field: fieldName, expected: 'string', received: typeof value }
      );
    }
    
    if (value.length < min) {
      throw new ValidationError(
        `${fieldName} is too short (minimum ${min} characters)`,
        { field: fieldName, minimum: min, received: value.length }
      );
    }
    
    if (value.length > max) {
      throw new ValidationError(
        `${fieldName} is too long (maximum ${max} characters)`,
        { field: fieldName, maximum: max, received: value.length }
      );
    }
    
    return true;
  }

  // Validate email
  static validateEmail(email) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      throw new ValidationError('Invalid email format', { field: 'email', value: email });
    }
    return true;
  }

  // Validate URL
  static validateUrl(url) {
    try {
      new URL(url);
      return true;
    } catch {
      throw new ValidationError('Invalid URL format', { field: 'url', value: url });
    }
  }

  // Validate required fields
  static validateRequired(obj, requiredFields) {
    const missing = [];
    
    requiredFields.forEach(field => {
      if (!(field in obj) || obj[field] === null || obj[field] === undefined || obj[field] === '') {
        missing.push(field);
      }
    });
    
    if (missing.length > 0) {
      throw new ValidationError(
        `Missing required fields: ${missing.join(', ')}`,
        { missing, provided: Object.keys(obj) }
      );
    }
    
    return true;
  }

  // Validate enum (allowed values)
  static validateEnum(value, allowedValues, fieldName = 'Field') {
    if (!allowedValues.includes(value)) {
      throw new ValidationError(
        `${fieldName} must be one of: ${allowedValues.join(', ')}`,
        { field: fieldName, allowed: allowedValues, received: value }
      );
    }
    return true;
  }

  // Validate array
  static validateArray(value, minLength = 0, maxLength = 1000, fieldName = 'Field') {
    if (!Array.isArray(value)) {
      throw new ValidationError(
        `${fieldName} must be an array`,
        { field: fieldName, expected: 'array', received: typeof value }
      );
    }
    
    if (value.length < minLength) {
      throw new ValidationError(
        `${fieldName} has too few items (minimum ${minLength})`,
        { field: fieldName, minimum: minLength, received: value.length }
      );
    }
    
    if (value.length > maxLength) {
      throw new ValidationError(
        `${fieldName} has too many items (maximum ${maxLength})`,
        { field: fieldName, maximum: maxLength, received: value.length }
      );
    }
    
    return true;
  }

  // Complete request validation
  static validateRequest(body, schema) {
    if (!body || typeof body !== 'object') {
      throw new ValidationError('Request body must be valid JSON', { received: typeof body });
    }

    const validated = {};

    for (const [field, rules] of Object.entries(schema)) {
      const value = body[field];

      // Check if required
      if (rules.required && (value === undefined || value === null || value === '')) {
        throw new ValidationError(
          `${rules.label || field} is required`,
          { field, required: true }
        );
      }

      // Skip if not provided and optional
      if (!rules.required && (value === undefined || value === null)) {
        validated[field] = rules.default || null;
        continue;
      }

      // Validate type
      if (rules.type === 'string') {
        if (typeof value !== 'string') {
          throw new ValidationError(
            `${rules.label || field} must be a string`,
            { field, expected: 'string', received: typeof value }
          );
        }
        validated[field] = this.sanitizeText(value);

        if (rules.minLength && value.length < rules.minLength) {
          throw new ValidationError(
            `${rules.label || field} is too short`,
            { field, minimum: rules.minLength }
          );
        }

        if (rules.maxLength && value.length > rules.maxLength) {
          throw new ValidationError(
            `${rules.label || field} is too long`,
            { field, maximum: rules.maxLength }
          );
        }
      } else if (rules.type === 'email') {
        this.validateEmail(value);
        validated[field] = this.sanitizeEmail(value);
      } else if (rules.type === 'number') {
        if (typeof value !== 'number') {
          throw new ValidationError(
            `${rules.label || field} must be a number`,
            { field, expected: 'number', received: typeof value }
          );
        }
        validated[field] = value;
      } else if (rules.type === 'boolean') {
        validated[field] = this.sanitizeBoolean(value);
      } else if (rules.type === 'array') {
        if (!Array.isArray(value)) {
          throw new ValidationError(
            `${rules.label || field} must be an array`,
            { field, expected: 'array', received: typeof value }
          );
        }
        validated[field] = value;
      }

      // Validate enum
      if (rules.enum && !rules.enum.includes(validated[field])) {
        throw new ValidationError(
          `${rules.label || field} must be one of: ${rules.enum.join(', ')}`,
          { field, allowed: rules.enum }
        );
      }
    }

    return validated;
  }
}

module.exports = InputSanitizer;
