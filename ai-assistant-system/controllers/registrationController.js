/**
 * Registration Controller
 * Handles user registration, OTP sending, and OTP verification
 * Integrates with Data Validation Service and OTP Service
 */

const otpService = require('../services/otp_service');
const validationService = require('../services/data_validation_service');
const securityService = require('../services/security_service');
const logger = require('../utils/logger');

class RegistrationController {
  constructor() {
    // Store pending registrations (waiting for OTP verification)
    this.pendingRegistrations = new Map(); // phone -> { data, expiresAt }
    this.REGISTRATION_TIMEOUT = 15 * 60 * 1000; // 15 minutes
  }

  /**
   * Validate individual field
   * GET /api/validate/:field
   * POST /api/validate/:field
   */
  validateField(req, res, fieldName, fieldValue) {
    try {
      const validation = validationService.validateField(fieldName, fieldValue);

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        valid: validation.valid,
        error: validation.error,
        fieldName: fieldName
      }));
    } catch (error) {
      logger.error(`Validation error for ${fieldName}: ${error.message}`);
      res.writeHead(500);
      res.end(JSON.stringify({
        valid: false,
        error: 'Validation error',
        fieldName: fieldName
      }));
    }
  }

  /**
   * Validate full registration data
   * POST /api/validate/registration
   * Body: { fullName, email, phone, password, confirmPassword }
   */
  validateRegistration(req, res, body) {
    try {
      const validation = validationService.validateRegistrationData(body);

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(validation));
    } catch (error) {
      logger.error(`Registration validation error: ${error.message}`);
      res.writeHead(500);
      res.end(JSON.stringify({
        valid: false,
        errors: ['Validation error occurred'],
        warnings: []
      }));
    }
  }

  /**
   * Start registration and send OTP
   * POST /api/auth/register-start
   * Body: { fullName, email, phone, password, confirmPassword }
   */
  async registerStart(req, res, body) {
    try {
      // Validate all data first
      const validation = validationService.validateRegistrationData(body);

      if (!validation.valid) {
        logger.warn(`Registration validation failed: ${validation.errors.join(', ')}`);
        res.writeHead(400);
        res.end(JSON.stringify({
          success: false,
          error: validation.errors[0] || 'Validation failed',
          errors: validation.errors
        }));
        return;
      }

      const { fullName, email, phone, password, confirmPassword } = body;

      // Check if password matches
      if (password !== confirmPassword) {
        res.writeHead(400);
        res.end(JSON.stringify({
          success: false,
          error: 'Passwords do not match'
        }));
        return;
      }

      // Check if user already exists (implement with your database)
      // const existingUser = await userModel.findByEmail(email);
      // if (existingUser) {
      //   return res.writeHead(409), res.end(JSON.stringify({
      //     success: false,
      //     error: 'Email already registered'
      //   }));
      // }

      // Send OTP to phone
      const otpResult = await otpService.sendOTP(phone, fullName);

      if (!otpResult.success) {
        logger.warn(`Failed to send OTP: ${otpResult.error}`);
        res.writeHead(400);
        res.end(JSON.stringify({
          success: false,
          error: otpResult.error,
          code: otpResult.code
        }));
        return;
      }

      // Store pending registration
      this.pendingRegistrations.set(phone, {
        data: {
          fullName,
          email,
          phone,
          password: securityService.hashPassword(password), // Hash password
          confirmPassword: undefined // Don't store confirm password
        },
        expiresAt: Date.now() + this.REGISTRATION_TIMEOUT,
        createdAt: Date.now()
      });

      logger.info(`Registration started for ${email}, OTP sent to ${otpService.maskPhone(phone)}`);

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        success: true,
        message: 'OTP sent successfully',
        maskedPhone: otpResult.maskedPhone,
        expiresIn: otpResult.expiresIn
      }));

    } catch (error) {
      logger.error(`Registration start error: ${error.message}`);
      res.writeHead(500);
      res.end(JSON.stringify({
        success: false,
        error: 'Registration failed. Please try again.'
      }));
    }
  }

  /**
   * Verify OTP and complete registration
   * POST /api/auth/verify-otp
   * Body: { phone, code }
   */
  async verifyOTP(req, res, body) {
    try {
      const { phone, code } = body;

      if (!phone || !code) {
        res.writeHead(400);
        res.end(JSON.stringify({
          success: false,
          valid: false,
          error: 'Phone and code are required'
        }));
        return;
      }

      // Verify OTP with OTP service
      const otpVerification = await otpService.verifyOTP(phone, code);

      if (!otpVerification.valid) {
        logger.warn(`OTP verification failed for phone: ${otpService.maskPhone(phone)}`);
        res.writeHead(400);
        res.end(JSON.stringify({
          success: false,
          valid: false,
          error: otpVerification.error,
          code: otpVerification.code,
          attemptsRemaining: otpVerification.attemptsRemaining
        }));
        return;
      }

      // Get pending registration
      const pending = this.pendingRegistrations.get(phone);

      if (!pending) {
        logger.warn(`No pending registration found for phone: ${otpService.maskPhone(phone)}`);
        res.writeHead(400);
        res.end(JSON.stringify({
          success: false,
          valid: false,
          error: 'No registration found for this phone. Please start registration again.'
        }));
        return;
      }

      // Check if registration expired
      if (Date.now() > pending.expiresAt) {
        this.pendingRegistrations.delete(phone);
        res.writeHead(400);
        res.end(JSON.stringify({
          success: false,
          valid: false,
          error: 'Registration session expired. Please register again.'
        }));
        return;
      }

      // Create user in database
      const userData = pending.data;
      const userId = await this.createUser(userData);

      if (!userId) {
        logger.error(`Failed to create user: ${userData.email}`);
        res.writeHead(500);
        res.end(JSON.stringify({
          success: false,
          valid: false,
          error: 'Failed to create user account'
        }));
        return;
      }

      // Clean up pending registration
      this.pendingRegistrations.delete(phone);

      // Generate tokens
      const accessToken = securityService.generateToken(userId);
      const refreshToken = securityService.generateRefreshToken(userId);

      logger.info(`User registered successfully: ${userData.email}`);

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        success: true,
        valid: true,
        message: 'Registration completed successfully',
        user: {
          id: userId,
          email: userData.email,
          fullName: userData.fullName,
          phone: userData.phone,
          verifiedAt: new Date().toISOString()
        },
        tokens: {
          accessToken,
          refreshToken,
          expiresIn: 24 * 60 * 60 // 24 hours in seconds
        }
      }));

    } catch (error) {
      logger.error(`OTP verification error: ${error.message}`);
      res.writeHead(500);
      res.end(JSON.stringify({
        success: false,
        valid: false,
        error: 'Verification failed. Please try again.'
      }));
    }
  }

  /**
   * Resend OTP code
   * POST /api/auth/resend-otp
   * Body: { phone }
   */
  async resendOTP(req, res, body) {
    try {
      const { phone } = body;

      if (!phone) {
        res.writeHead(400);
        res.end(JSON.stringify({
          success: false,
          error: 'Phone number is required'
        }));
        return;
      }

      // Check if there's a pending registration
      const pending = this.pendingRegistrations.get(phone);

      if (!pending) {
        res.writeHead(400);
        res.end(JSON.stringify({
          success: false,
          error: 'No registration found for this phone. Please start registration again.'
        }));
        return;
      }

      // Check rate limiting on OTP sends
      const rateLimitCheck = otpService.canRequestOTP(phone);
      if (!rateLimitCheck.canRequest) {
        logger.warn(`OTP resend rate limit exceeded for phone: ${otpService.maskPhone(phone)}`);
        res.writeHead(429);
        res.end(JSON.stringify({
          success: false,
          error: rateLimitCheck.tooManyRequests ? 
            'Too many resend attempts. Please try again later.' :
            `Please wait ${rateLimitCheck.waitSeconds} seconds before resending`,
          waitSeconds: rateLimitCheck.waitSeconds,
          remainingAttempts: rateLimitCheck.remainingAttempts
        }));
        return;
      }

      // Send new OTP
      const otpResult = await otpService.sendOTP(
        phone,
        pending.data.fullName
      );

      if (!otpResult.success) {
        logger.warn(`Failed to resend OTP: ${otpResult.error}`);
        res.writeHead(400);
        res.end(JSON.stringify({
          success: false,
          error: otpResult.error,
          code: otpResult.code
        }));
        return;
      }

      // Update expiry time
      pending.expiresAt = Date.now() + this.REGISTRATION_TIMEOUT;

      logger.info(`OTP resent to phone: ${otpService.maskPhone(phone)}`);

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        success: true,
        message: 'OTP resent successfully',
        maskedPhone: otpResult.maskedPhone,
        expiresIn: otpResult.expiresIn
      }));

    } catch (error) {
      logger.error(`OTP resend error: ${error.message}`);
      res.writeHead(500);
      res.end(JSON.stringify({
        success: false,
        error: 'Failed to resend OTP. Please try again.'
      }));
    }
  }

  /**
   * Create user in database
   * @private
   * @returns {string} userId
   */
  async createUser(userData) {
    try {
      // This is a placeholder - implement with your actual database
      // 
      // Example with MongoDB:
      // const user = new User({
      //   id: crypto.randomUUID(),
      //   fullName: userData.fullName,
      //   email: userData.email,
      //   phone: userData.phone,
      //   passwordHash: userData.password,
      //   phoneVerified: true,
      //   createdAt: new Date(),
      //   status: 'active'
      // });
      // await user.save();
      // return user.id;

      // For now, generate a simple ID
      const crypto = require('crypto');
      const userId = crypto.randomBytes(16).toString('hex');

      logger.info(`Would create user with ID: ${userId}, email: ${userData.email}`);

      return userId;

    } catch (error) {
      logger.error(`Create user error: ${error.message}`);
      return null;
    }
  }

  /**
   * Clean up expired pending registrations
   * Run periodically (every 15 minutes)
   */
  cleanupExpiredRegistrations() {
    const now = Date.now();
    let cleaned = 0;

    for (const [phone, data] of this.pendingRegistrations.entries()) {
      if (now > data.expiresAt) {
        this.pendingRegistrations.delete(phone);
        cleaned++;
      }
    }

    if (cleaned > 0) {
      logger.debug(`Cleaned up ${cleaned} expired pending registrations`);
    }
  }

  /**
   * Start periodic cleanup
   */
  startCleanup() {
    setInterval(() => {
      this.cleanupExpiredRegistrations();
    }, 15 * 60 * 1000); // Every 15 minutes
  }

  /**
   * Get registration status (for debugging)
   */
  getRegistrationStatus(phone) {
    const pending = this.pendingRegistrations.get(phone);
    const otpStatus = otpService.getOTPStatus(phone);

    return {
      hasPendingRegistration: !!pending,
      expiresIn: pending ? Math.ceil((pending.expiresAt - Date.now()) / 1000) : 0,
      otp: otpStatus
    };
  }
}

// Create singleton instance
const registrationController = new RegistrationController();

// Start cleanup
registrationController.startCleanup();

module.exports = registrationController;
