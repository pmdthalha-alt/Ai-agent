/**
 * Data Validation Service
 * Validates user registration data to ensure it's genuine and not spam/fake
 * Checks email validity, phone validity, name format, password strength, etc.
 */

const logger = require('../utils/logger');

class DataValidationService {
  constructor() {
    // Common fake/temp email providers (you can expand this list)
    this.fakeEmailProviders = [
      '10minutemail.com', 'tempmail.com', 'guerrillamail.com', 'mailinator.com',
      'yopmail.com', 'throwaway.email', 'fakeinbox.com', 'temp-mail.org',
      'trashmail.com', 'sharklasers.com', 'spam4.me', 'temp-mails.com'
    ];

    // Common spam patterns
    this.spamPatterns = [
      /\d{6,}/,  // 6+ consecutive numbers
      /(.)\1{4,}/,  // 4+ repeated characters
      /123|234|345|456|567|678|789|890|111|222|333|444|555|666|777|888|999/,  // Sequential/repeating patterns
    ];

    // Minimum and maximum thresholds
    this.passwordMinLength = 8;
    this.nameMinLength = 2;
    this.nameMaxLength = 50;

    this.validationCache = new Map(); // Cache validation results
  }

  /**
   * Validate all registration data
   * @param {object} data - { fullName, email, phone, password, confirmPassword }
   * @returns {object} { valid, errors: [], warnings: [] }
   */
  validateRegistrationData(data) {
    const errors = [];
    const warnings = [];

    // Validate required fields
    if (!data.fullName) errors.push('Full name is required');
    if (!data.email) errors.push('Email is required');
    if (!data.phone) errors.push('Phone number is required');
    if (!data.password) errors.push('Password is required');
    if (!data.confirmPassword) errors.push('Password confirmation is required');

    if (errors.length > 0) {
      return { valid: false, errors, warnings };
    }

    // Validate each field
    const nameValidation = this.validateFullName(data.fullName);
    if (!nameValidation.valid) errors.push(...nameValidation.errors);
    if (nameValidation.warnings) warnings.push(...nameValidation.warnings);

    const emailValidation = this.validateEmail(data.email);
    if (!emailValidation.valid) errors.push(...emailValidation.errors);
    if (emailValidation.warnings) warnings.push(...emailValidation.warnings);

    const phoneValidation = this.validatePhoneNumber(data.phone);
    if (!phoneValidation.valid) errors.push(...phoneValidation.errors);
    if (phoneValidation.warnings) warnings.push(...phoneValidation.warnings);

    const passwordValidation = this.validatePassword(data.password);
    if (!passwordValidation.valid) errors.push(...passwordValidation.errors);
    if (passwordValidation.warnings) warnings.push(...passwordValidation.warnings);

    // Check password match
    if (data.password !== data.confirmPassword) {
      errors.push('Passwords do not match');
    }

    // Check for fake/suspicious patterns
    const suspiciousCheck = this.checkForSuspiciousPatterns(data);
    if (suspiciousCheck.isSuspicious) {
      warnings.push(`⚠️ ${suspiciousCheck.reason}`);
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
      score: this.calculateValidationScore(data, errors, warnings)
    };
  }

  /**
   * Validate full name
   * @param {string} fullName - User's full name
   * @returns {object} { valid, errors, warnings }
   */
  validateFullName(fullName) {
    const errors = [];
    const warnings = [];

    // Trim and normalize
    const name = fullName.trim();

    // Check length
    if (name.length < this.nameMinLength) {
      errors.push(`Full name must be at least ${this.nameMinLength} characters`);
    }
    if (name.length > this.nameMaxLength) {
      errors.push(`Full name cannot exceed ${this.nameMaxLength} characters`);
    }

    // Check for required space (should have at least 2 parts)
    const nameParts = name.split(/\s+/).filter(part => part.length > 0);
    if (nameParts.length < 2) {
      warnings.push('Full name should include both first and last name');
    }

    // Check for valid characters (letters, spaces, hyphens, apostrophes)
    if (!/^[a-zA-Z\s\-\']+$/.test(name)) {
      errors.push('Full name can only contain letters, spaces, hyphens, and apostrophes');
    }

    // Check for suspicious patterns
    if (/\d/.test(name)) {
      errors.push('Full name cannot contain numbers');
    }

    if (/(.)\1{2,}/.test(name)) {
      errors.push('Full name contains suspicious repeated characters');
    }

    return { valid: errors.length === 0, errors, warnings };
  }

  /**
   * Validate email address
   * @param {string} email - Email address
   * @returns {object} { valid, errors, warnings }
   */
  validateEmail(email) {
    const errors = [];
    const warnings = [];

    const trimmedEmail = email.trim().toLowerCase();

    // Basic email format validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmedEmail)) {
      errors.push('Invalid email format');
      return { valid: false, errors, warnings };
    }

    // Additional comprehensive validation
    const extendedEmailRegex = /^[a-zA-Z0-9._%-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    if (!extendedEmailRegex.test(trimmedEmail)) {
      errors.push('Email format is not valid');
    }

    // Check for common typos (domains with 2+ dots)
    const domainParts = trimmedEmail.split('@')[1].split('.');
    if (domainParts.length > 3) {
      warnings.push('Email domain seems unusual');
    }

    // Check against known disposable email providers
    const domain = trimmedEmail.split('@')[1];
    if (this.fakeEmailProviders.includes(domain.toLowerCase())) {
      errors.push('Temporary or disposable email addresses are not allowed');
    }

    // Check for suspicious patterns in local part
    const localPart = trimmedEmail.split('@')[0];
    if (this.containsSpamPattern(localPart)) {
      warnings.push('Email address contains unusual patterns');
    }

    // Check length
    if (trimmedEmail.length > 254) {
      errors.push('Email address is too long');
    }

    return { valid: errors.length === 0, errors, warnings };
  }

  /**
   * Validate phone number
   * @param {string} phone - Phone number
   * @returns {object} { valid, errors, warnings }
   */
  validatePhoneNumber(phone) {
    const errors = [];
    const warnings = [];

    // Remove common separators and spaces
    const cleaned = phone.replace(/[\s\-().]/g, '').replace(/^0+/, '');

    // Check if starts with country code or not
    const startsWithPlus = phone.trim().startsWith('+');
    let digitsOnly = cleaned.replace(/\D/g, '');

    // For international format
    if (startsWithPlus) {
      digitsOnly = phone.replace(/\D/g, '');
    }

    // Check length (should be 10-15 digits for valid phone numbers)
    if (digitsOnly.length < 10) {
      errors.push('Phone number is too short (minimum 10 digits)');
    }
    if (digitsOnly.length > 15) {
      errors.push('Phone number is too long (maximum 15 digits)');
    }

    // Check if it's all zeros or fake pattern
    if (/^0+$/.test(digitsOnly) || /^1+$/.test(digitsOnly)) {
      errors.push('Invalid phone number (contains only zeros or ones)');
    }

    // Check for sequential patterns that are too obvious
    if (/1234|2345|3456|4567|5678|6789|7890|0123|123456|1111|2222|3333|4444|5555|6666|7777|8888|9999|0000/.test(digitsOnly)) {
      warnings.push('Phone number contains suspicious patterns');
    }

    // Validate country code format if present
    if (startsWithPlus) {
      const countryCode = phone.match(/^\+(\d{1,3})/);
      if (!countryCode || countryCode[1].length > 3) {
        warnings.push('Country code format may be invalid');
      }
    }

    return { valid: errors.length === 0, errors, warnings };
  }

  /**
   * Validate password strength
   * @param {string} password - Password to validate
   * @returns {object} { valid, errors, warnings, strength }
   */
  validatePassword(password) {
    const errors = [];
    const warnings = [];
    let strength = 0; // 0-100

    // Check minimum length
    if (password.length < this.passwordMinLength) {
      errors.push(`Password must be at least ${this.passwordMinLength} characters`);
    } else {
      strength += 20;
    }

    // Check for uppercase letters
    if (!/[A-Z]/.test(password)) {
      warnings.push('Add uppercase letters for stronger password');
      strength += 10;
    } else {
      strength += 20;
    }

    // Check for lowercase letters
    if (!/[a-z]/.test(password)) {
      warnings.push('Add lowercase letters for stronger password');
      strength += 10;
    } else {
      strength += 20;
    }

    // Check for numbers
    if (!/\d/.test(password)) {
      warnings.push('Add numbers for stronger password');
      strength += 10;
    } else {
      strength += 15;
    }

    // Check for special characters
    if (!/[!@#$%^&*()_\-+=\[\]{};:'",.<>?/\\|`~]/.test(password)) {
      warnings.push('Add special characters for stronger password');
      strength += 5;
    } else {
      strength += 25;
    }

    // Check for repeated characters
    if (/(.)\1{3,}/.test(password)) {
      errors.push('Password contains too many repeated characters');
    }

    // Check for common patterns
    if (/^(pass|user|admin|123|password)/.test(password.toLowerCase())) {
      errors.push('Password is too common');
    }

    // Calculate final strength (max 100)
    strength = Math.min(100, strength);

    return {
      valid: errors.length === 0,
      errors,
      warnings,
      strength,
      strengthLevel: this.getPasswordStrengthLevel(strength)
    };
  }

  /**
   * Get password strength level description
   * @private
   */
  getPasswordStrengthLevel(score) {
    if (score < 20) return 'Very Weak';
    if (score < 40) return 'Weak';
    if (score < 60) return 'Fair';
    if (score < 80) return 'Strong';
    return 'Very Strong';
  }

  /**
   * Check if string contains spam patterns
   * @private
   */
  containsSpamPattern(str) {
    return this.spamPatterns.some(pattern => pattern.test(str));
  }

  /**
   * Check for suspicious patterns in registration data
   * @private
   */
  checkForSuspiciousPatterns(data) {
    const reasons = [];

    // Same text in different fields
    if (data.email && data.fullName && data.email.includes(data.fullName.split(' ')[0])) {
      // This is actually normal, so don't flag
    }

    // Check if email looks like it's from a corporation/fake
    const emailDomain = data.email?.split('@')[1]?.toLowerCase() || '';
    if (emailDomain.includes('corp') || emailDomain.includes('bot') || emailDomain.includes('fake')) {
      reasons.push('Email domain appears suspicious');
    }

    // Check for generic/fake names
    const commonFakeNames = ['test', 'admin', 'user', 'demo', 'test123', 'noname', 'john doe'];
    if (commonFakeNames.includes(data.fullName?.toLowerCase())) {
      reasons.push('Name appears to be a test account');
    }

    return {
      isSuspicious: reasons.length > 0,
      reason: reasons[0] || ''
    };
  }

  /**
   * Calculate overall validation score (0-100)
   * @private
   */
  calculateValidationScore(data, errors, warnings) {
    let score = 100;

    // Deduct for errors
    score -= errors.length * 25;

    // Deduct slightly for warnings
    score -= warnings.length * 5;

    // Check data completeness
    const fields = ['fullName', 'email', 'phone', 'password', 'confirmPassword'];
    const filledFields = fields.filter(f => data[f] && data[f].trim().length > 0).length;
    score = Math.max(0, score * (filledFields / fields.length));

    return Math.max(0, Math.floor(score));
  }

  /**
   * Validate individual field and return specific error
   * @param {string} fieldName - Name of the field ('email', 'phone', etc.)
   * @param {string} value - Value to validate
   * @returns {object} { valid, error }
   */
  validateField(fieldName, value) {
    switch (fieldName.toLowerCase()) {
      case 'email':
        const emailVal = this.validateEmail(value);
        return { valid: emailVal.valid, error: emailVal.errors[0] || '' };

      case 'phone':
      case 'phonenumber':
        const phoneVal = this.validatePhoneNumber(value);
        return { valid: phoneVal.valid, error: phoneVal.errors[0] || '' };

      case 'fullname':
      case 'name':
        const nameVal = this.validateFullName(value);
        return { valid: nameVal.valid, error: nameVal.errors[0] || '' };

      case 'password':
        const passVal = this.validatePassword(value);
        return { valid: passVal.valid, error: passVal.errors[0] || '' };

      default:
        return { valid: true, error: '' };
    }
  }
}

// Create singleton instance
const validationService = new DataValidationService();

module.exports = validationService;
