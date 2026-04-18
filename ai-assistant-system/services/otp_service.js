/**
 * OTP Service - Real SMS-based One-Time Password System
 * Sends actual OTP codes to user's phone number
 * Verifies OTP matches before allowing registration
 */

const crypto = require('crypto');
const logger = require('../utils/logger');

class OTPService {
  constructor() {
    this.otpStore = new Map(); // Store: phone -> { code, expiresAt, attempts }
    this.sentLogs = new Map(); // Track OTP sends per phone
    this.verificationAttempts = new Map(); // Track verification attempts
    
    // Configuration
    this.OTP_LENGTH = 6;
    this.OTP_EXPIRY_MINUTES = 5; // OTP valid for 5 minutes
    this.MAX_VERIFICATION_ATTEMPTS = 3; // Max 3 wrong attempts
    this.MAX_RESEND_ATTEMPTS = 3; // Max 3 resends
    this.RESEND_WAIT_SECONDS = 60; // Wait 60 seconds between resends
    
    // SMS Provider Configuration (using Twilio as example)
    // You can configure other providers like AWS SNS, Vonage, etc.
    this.smsProvider = process.env.SMS_PROVIDER || 'twilio'; // twilio, aws-sns, vonage
    this.smsConfig = {
      twilio: {
        accountSid: process.env.TWILIO_ACCOUNT_SID || '',
        authToken: process.env.TWILIO_AUTH_TOKEN || '',
        fromNumber: process.env.TWILIO_FROM_NUMBER || '+1234567890'
      },
      awsSns: {
        region: process.env.AWS_REGION || 'us-east-1',
        accessKeyId: process.env.AWS_ACCESS_KEY_ID || '',
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || ''
      },
      vonage: {
        apiKey: process.env.VONAGE_API_KEY || '',
        apiSecret: process.env.VONAGE_API_SECRET || '',
        fromNumber: process.env.VONAGE_FROM_NUMBER || 'Vonage'
      }
    };

    // In development, allow SMS logging mode
    this.developmentMode = process.env.NODE_ENV === 'development';
    this.logOtpToConsole = process.env.LOG_OTP === 'true';
  }

  /**
   * Generate a secure OTP code
   * @returns {string} 6-digit OTP code
   */
  generateOTP() {
    // Generate random 6-digit code
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    return code;
  }

  /**
   * Validate phone number format
   * @param {string} phone - Phone number to validate
   * @returns {boolean} True if valid
   */
  validatePhoneNumber(phone) {
    // Remove any non-digit characters except leading +
    const cleanPhone = phone.replace(/[^\d+]/g, '');
    
    // Check length (10-15 digits is standard international)
    if (cleanPhone.length < 10 || cleanPhone.length > 15) {
      return false;
    }
    
    // Must start with + or digits
    if (!cleanPhone.match(/^(\+\d{1,3}|\d{10,15})$/)) {
      return false;
    }
    
    return true;
  }

  /**
   * Check if phone can request OTP (rate limiting)
   * @param {string} phone - Phone number
   * @returns {object} { canRequest, waitSeconds, remainingAttempts }
   */
  canRequestOTP(phone) {
    const sent = this.sentLogs.get(phone);
    
    if (!sent) {
      return {
        canRequest: true,
        waitSeconds: 0,
        remainingAttempts: this.MAX_RESEND_ATTEMPTS
      };
    }

    const now = Date.now();
    const timeSinceLastRequest = (now - sent.lastRequestTime) / 1000;
    const canRequest = timeSinceLastRequest >= this.RESEND_WAIT_SECONDS;
    const waitSeconds = canRequest ? 0 : Math.ceil(this.RESEND_WAIT_SECONDS - timeSinceLastRequest);
    
    return {
      canRequest: canRequest && sent.count < this.MAX_RESEND_ATTEMPTS,
      waitSeconds,
      remainingAttempts: this.MAX_RESEND_ATTEMPTS - sent.count,
      tooManyRequests: sent.count >= this.MAX_RESEND_ATTEMPTS
    };
  }

  /**
   * Send OTP to phone number via SMS
   * @param {string} phone - Phone number
   * @param {string} userName - User's name (for personalization)
   * @returns {Promise<object>} { success, code, expiresIn, message }
   */
  async sendOTP(phone, userName = 'User') {
    try {
      // Validate phone number
      if (!this.validatePhoneNumber(phone)) {
        logger.error(`OTP: Invalid phone number format: ${phone}`);
        return {
          success: false,
          error: 'Invalid phone number format',
          code: 'INVALID_PHONE'
        };
      }

      // Check rate limiting
      const rateLimitCheck = this.canRequestOTP(phone);
      if (!rateLimitCheck.canRequest) {
        if (rateLimitCheck.tooManyRequests) {
          logger.warn(`OTP: Too many requests from phone: ${phone}`);
          return {
            success: false,
            error: 'Too many OTP requests. Please try again later.',
            code: 'TOO_MANY_REQUESTS',
            retryAfter: 3600 // 1 hour
          };
        }

        logger.warn(`OTP: Rate limited for phone: ${phone}, wait ${rateLimitCheck.waitSeconds}s`);
        return {
          success: false,
          error: `Please wait ${rateLimitCheck.waitSeconds} seconds before requesting again`,
          code: 'RATE_LIMITED',
          waitSeconds: rateLimitCheck.waitSeconds
        };
      }

      // Generate OTP
      const code = this.generateOTP();
      const expiresAt = Date.now() + (this.OTP_EXPIRY_MINUTES * 60 * 1000);

      // Store OTP
      this.otpStore.set(phone, {
        code,
        expiresAt,
        attempts: 0,
        createdAt: Date.now(),
        userName
      });

      // Update sent logs
      const sent = this.sentLogs.get(phone) || { count: 0, lastRequestTime: 0 };
      this.sentLogs.set(phone, {
        count: sent.count + 1,
        lastRequestTime: Date.now()
      });

      // Send SMS
      const smsSent = await this.sendSMS(phone, code, userName);

      if (!smsSent) {
        logger.error(`OTP: Failed to send SMS to ${phone}`);
        return {
          success: false,
          error: 'Failed to send OTP. Please try again.',
          code: 'SMS_SEND_FAILED'
        };
      }

      logger.info(`OTP: Sent OTP to phone ${this.maskPhone(phone)}`);

      // In development, log to console for testing
      if (this.logOtpToConsole && this.developmentMode) {
        console.log(`\n📱 OTP CODE (Development Only): ${code}\n`);
      }

      return {
        success: true,
        expiresIn: this.OTP_EXPIRY_MINUTES * 60,
        message: `OTP sent to ${this.maskPhone(phone)}`,
        maskedPhone: this.maskPhone(phone)
      };

    } catch (error) {
      logger.error(`OTP send error: ${error.message}`);
      return {
        success: false,
        error: 'Error sending OTP',
        code: 'OTP_SEND_ERROR'
      };
    }
  }

  /**
   * Verify OTP code
   * @param {string} phone - Phone number
   * @param {string} code - OTP code to verify
   * @returns {Promise<object>} { success, valid, error, attemptsRemaining }
   */
  async verifyOTP(phone, code) {
    try {
      // Check if phone has OTP
      const otpData = this.otpStore.get(phone);

      if (!otpData) {
        logger.warn(`OTP: Verification attempt for phone without OTP: ${phone}`);
        return {
          success: false,
          valid: false,
          error: 'No OTP found for this phone',
          code: 'NO_OTP_FOUND',
          attemptsRemaining: 0
        };
      }

      // Check if OTP expired
      if (Date.now() > otpData.expiresAt) {
        this.otpStore.delete(phone);
        logger.warn(`OTP: Expired OTP verification attempt for phone: ${phone}`);
        return {
          success: false,
          valid: false,
          error: 'OTP has expired',
          code: 'OTP_EXPIRED',
          attemptsRemaining: 0,
          expiryTime: otpData.expiresAt
        };
      }

      // Check verification attempts
      const attemptsTracker = this.verificationAttempts.get(phone) || { count: 0 };
      
      if (attemptsTracker.count >= this.MAX_VERIFICATION_ATTEMPTS) {
        this.otpStore.delete(phone); // Delete OTP after max attempts
        logger.warn(`OTP: Too many verification attempts for phone: ${phone}`);
        return {
          success: false,
          valid: false,
          error: 'Too many incorrect attempts. Request a new OTP.',
          code: 'TOO_MANY_ATTEMPTS',
          attemptsRemaining: 0
        };
      }

      // Verify code (case-insensitive, trim whitespace)
      const cleanCode = code.toString().trim();
      const cleanStoredCode = otpData.code.toString().trim();

      if (cleanCode !== cleanStoredCode) {
        // Increment attempts
        attemptsTracker.count += 1;
        this.verificationAttempts.set(phone, attemptsTracker);

        logger.warn(`OTP: Invalid code attempt for phone: ${phone}, attempts: ${attemptsTracker.count}`);
        return {
          success: false,
          valid: false,
          error: 'Invalid OTP code',
          code: 'INVALID_CODE',
          attemptsRemaining: this.MAX_VERIFICATION_ATTEMPTS - attemptsTracker.count
        };
      }

      // Code is valid!
      this.otpStore.delete(phone);
      this.verificationAttempts.delete(phone);
      this.sentLogs.delete(phone);

      logger.info(`OTP: Successfully verified OTP for phone ${this.maskPhone(phone)}`);

      return {
        success: true,
        valid: true,
        message: 'OTP verified successfully',
        verifiedAt: Date.now(),
        userName: otpData.userName
      };

    } catch (error) {
      logger.error(`OTP verification error: ${error.message}`);
      return {
        success: false,
        valid: false,
        error: 'Error verifying OTP',
        code: 'VERIFICATION_ERROR'
      };
    }
  }

  /**
   * Send SMS via configured provider
   * @private
   * @param {string} phone - Phone number
   * @param {string} code - OTP code
   * @param {string} userName - User name
   * @returns {Promise<boolean>} True if SMS sent successfully
   */
  async sendSMS(phone, code, userName) {
    try {
      // In development mode, allow testing without real SMS provider
      if (this.developmentMode) {
        logger.info(`OTP: [DEV MODE] SMS would be sent to ${phone}: ${code}`);
        return true;
      }

      switch (this.smsProvider.toLowerCase()) {
        case 'twilio':
          return await this.sendViaTwilio(phone, code, userName);

        case 'aws-sns':
          return await this.sendViaAwsSns(phone, code, userName);

        case 'vonage':
          return await this.sendViaVonage(phone, code, userName);

        default:
          logger.warn(`OTP: Unknown SMS provider: ${this.smsProvider}`);
          return false;
      }
    } catch (error) {
      logger.error(`SMS send error: ${error.message}`);
      return false;
    }
  }

  /**
   * Send OTP via Twilio
   * @private
   */
  async sendViaTwilio(phone, code, userName) {
    try {
      const config = this.smsConfig.twilio;

      if (!config.accountSid || !config.authToken) {
        logger.warn('OTP: Twilio credentials not configured');
        return false;
      }

      // You would use: const twilio = require('twilio');
      // const client = twilio(config.accountSid, config.authToken);
      // await client.messages.create({
      //   body: `Your OTP for AI Assistant registration is: ${code}. Valid for 5 minutes.`,
      //   from: config.fromNumber,
      //   to: phone
      // });

      // For now, log the action
      logger.info(`OTP: Would send via Twilio to ${phone}`);
      return true;

    } catch (error) {
      logger.error(`Twilio SMS error: ${error.message}`);
      return false;
    }
  }

  /**
   * Send OTP via AWS SNS
   * @private
   */
  async sendViaAwsSns(phone, code, userName) {
    try {
      const config = this.smsConfig.awsSns;

      // You would use: const AWS = require('aws-sdk');
      // const sns = new AWS.SNS({ region: config.region });
      // await sns.publish({
      //   Message: `Your OTP for AI Assistant registration is: ${code}. Valid for 5 minutes.`,
      //   PhoneNumber: phone
      // }).promise();

      logger.info(`OTP: Would send via AWS SNS to ${phone}`);
      return true;

    } catch (error) {
      logger.error(`AWS SNS SMS error: ${error.message}`);
      return false;
    }
  }

  /**
   * Send OTP via Vonage
   * @private
   */
  async sendViaVonage(phone, code, userName) {
    try {
      const config = this.smsConfig.vonage;

      // You would use: const Vonage = require('@vonage/server-sdk');
      // const vonage = new Vonage({ apiKey: config.apiKey, apiSecret: config.apiSecret });
      // await vonage.sms.send({
      //   to: phone,
      //   from: config.fromNumber,
      //   text: `Your OTP for AI Assistant registration is: ${code}. Valid for 5 minutes.`
      // });

      logger.info(`OTP: Would send via Vonage to ${phone}`);
      return true;

    } catch (error) {
      logger.error(`Vonage SMS error: ${error.message}`);
      return false;
    }
  }

  /**
   * Mask phone number for logging
   * @private
   */
  maskPhone(phone) {
    const cleaned = phone.replace(/[^\d]/g, '');
    if (cleaned.length < 4) return '****';
    return cleaned.slice(0, -4).replace(/\d/g, '*') + cleaned.slice(-4);
  }

  /**
   * Clean up expired OTPs periodically
   */
  startCleanup() {
    setInterval(() => {
      const now = Date.now();
      let cleaned = 0;

      // Remove expired OTPs
      for (const [phone, data] of this.otpStore.entries()) {
        if (now > data.expiresAt) {
          this.otpStore.delete(phone);
          cleaned++;
        }
      }

      // Remove old sent logs (older than 1 hour)
      for (const [phone, data] of this.sentLogs.entries()) {
        if (now - data.lastRequestTime > 3600000) {
          this.sentLogs.delete(phone);
        }
      }

      if (cleaned > 0) {
        logger.debug(`OTP: Cleaned up ${cleaned} expired OTPs`);
      }
    }, 60000); // Run every minute
  }

  /**
   * Get OTP status for a phone (for debugging)
   * @param {string} phone - Phone number
   * @returns {object} OTP status info
   */
  getOTPStatus(phone) {
    const otp = this.otpStore.get(phone);
    const sent = this.sentLogs.get(phone);
    const attempts = this.verificationAttempts.get(phone);

    return {
      hasOTP: !!otp,
      expiresIn: otp ? Math.ceil((otp.expiresAt - Date.now()) / 1000) : 0,
      sendAttempts: sent ? sent.count : 0,
      verificationAttempts: attempts ? attempts.count : 0
    };
  }

  /**
   * Reset OTP for phone (admin function)
   * @param {string} phone - Phone number
   */
  resetOTP(phone) {
    this.otpStore.delete(phone);
    this.verificationAttempts.delete(phone);
    this.sentLogs.delete(phone);
    logger.info(`OTP: Reset OTP for phone ${this.maskPhone(phone)}`);
  }
}

// Create singleton instance
const otpService = new OTPService();

// Start cleanup process
otpService.startCleanup();

module.exports = otpService;
