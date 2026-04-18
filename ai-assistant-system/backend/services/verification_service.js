// ============================================
// VERIFICATION SERVICE
// Handles OTP/Verification codes
// ============================================

const crypto = require('crypto');
const fs = require('fs').promises;
const path = require('path');

class VerificationService {
  constructor(logger, dataPath = './database/data') {
    this.logger = logger;
    this.dataPath = dataPath;
    this.verificationFile = path.join(dataPath, 'verifications.json');
    this.codeLength = 6;
    this.codeExpiry = 10 * 60 * 1000; // 10 minutes
    this.maxAttempts = 5;
    this.initialize();
  }

  // Initialize verification data
  async initialize() {
    try {
      await this.loadVerifications();
      this.logger?.info('✅ Verification Service initialized');
    } catch (error) {
      this.logger?.error('Verification Service init failed', error);
    }
  }

  // Load verifications from file
  async loadVerifications() {
    try {
      const data = await fs.readFile(this.verificationFile, 'utf8');
      this.verifications = JSON.parse(data);
    } catch (error) {
      this.verifications = {};
    }
  }

  // Save verifications to file
  async saveVerifications() {
    try {
      await fs.writeFile(
        this.verificationFile,
        JSON.stringify(this.verifications, null, 2),
        'utf8'
      );
    } catch (error) {
      this.logger?.error('Failed to save verifications', error);
    }
  }

  // Generate 6-digit code
  generateCode() {
    return Math.floor(100000 + Math.random() * 900000).toString();
  }

  // Send verification code (simulate with console/email in real app)
  async sendVerificationCode(phoneNumber, type = 'sms') {
    try {
      // Normalize phone number
      const normalizedPhone = this.normalizePhone(phoneNumber);

      if (!normalizedPhone) {
        throw new Error('Invalid phone number');
      }

      // Generate code
      const code = this.generateCode();
      const timestamp = Date.now();
      const expiresAt = timestamp + this.codeExpiry;

      // Store verification attempt
      this.verifications[normalizedPhone] = {
        code,
        timestamp,
        expiresAt,
        attempts: 0,
        verified: false,
        type,
        phoneNumber: normalizedPhone,
        createdAt: new Date().toISOString(),
      };

      await this.saveVerifications();

      // Simulate sending (in real app, use Twilio or similar)
      this.logger?.info(`📱 Verification code sent to ${normalizedPhone}`, {
        code: `***${code.slice(-2)}`, // Log last 2 digits only
        expiresIn: '10 minutes',
      });

      // Return success (don't expose code in production!)
      return {
        success: true,
        phoneNumber: this.maskPhone(normalizedPhone),
        message: `Verification code sent to ${this.maskPhone(normalizedPhone)}`,
        expiresIn: '10 minutes',
        // In production, don't return code!
        // code: code, // REMOVE IN PRODUCTION
      };
    } catch (error) {
      this.logger?.error('Failed to send verification code', error);
      throw error;
    }
  }

  // Verify code
  async verifyCode(phoneNumber, code) {
    try {
      const normalizedPhone = this.normalizePhone(phoneNumber);

      if (!normalizedPhone) {
        throw new Error('Invalid phone number');
      }

      const verification = this.verifications[normalizedPhone];

      if (!verification) {
        throw new Error('No verification request found');
      }

      // Check if expired
      if (Date.now() > verification.expiresAt) {
        throw new Error('Code has expired. Request a new code.');
      }

      // Check attempts
      if (verification.attempts >= this.maxAttempts) {
        throw new Error('Too many failed attempts. Request a new code.');
      }

      // Check code
      if (verification.code !== code.toString()) {
        verification.attempts += 1;
        await this.saveVerifications();

        const remaining = this.maxAttempts - verification.attempts;
        throw new Error(
          `Invalid code. ${remaining} attempts remaining.`
        );
      }

      // Code is correct
      verification.verified = true;
      verification.verifiedAt = new Date().toISOString();
      await this.saveVerifications();

      this.logger?.info(`✅ Phone verified: ${normalizedPhone}`);

      return {
        success: true,
        verified: true,
        phoneNumber: this.maskPhone(normalizedPhone),
        message: 'Phone number verified successfully!',
      };
    } catch (error) {
      this.logger?.error('Code verification failed', error);
      throw error;
    }
  }

  // Get verification status
  getStatus(phoneNumber) {
    const normalizedPhone = this.normalizePhone(phoneNumber);
    const verification = this.verifications[normalizedPhone];

    if (!verification) {
      return {
        status: 'not-found',
        message: 'No verification request',
      };
    }

    const now = Date.now();
    const isExpired = now > verification.expiresAt;
    const timeRemaining = Math.max(0, verification.expiresAt - now);

    return {
      status: verification.verified ? 'verified' : isExpired ? 'expired' : 'pending',
      verified: verification.verified,
      expired: isExpired,
      attempts: verification.attempts,
      remainingAttempts: this.maxAttempts - verification.attempts,
      timeRemaining,
      expiresIn: this.formatTimeRemaining(timeRemaining),
    };
  }

  // Resend code
  async resendCode(phoneNumber) {
    try {
      const normalizedPhone = this.normalizePhone(phoneNumber);
      const verification = this.verifications[normalizedPhone];

      if (!verification) {
        throw new Error('No previous verification found');
      }

      if (verification.verified) {
        throw new Error('Phone number already verified');
      }

      // Reset attempts and send new code
      return this.sendVerificationCode(phoneNumber, verification.type);
    } catch (error) {
      this.logger?.error('Resend code failed', error);
      throw error;
    }
  }

  // Normalize phone number
  normalizePhone(phone) {
    if (!phone) return null;

    // Remove all non-digits
    const cleaned = phone.replace(/\D/g, '');

    // Check length
    if (cleaned.length < 10) return null;

    return cleaned;
  }

  // Mask phone number for display
  maskPhone(phone) {
    if (!phone || phone.length < 4) return '****';
    return `***-***-${phone.slice(-4)}`;
  }

  // Format time remaining
  formatTimeRemaining(ms) {
    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;

    if (minutes > 0) {
      return `${minutes}m ${remainingSeconds}s`;
    }
    return `${seconds}s`;
  }

  // Clear expired verifications
  async clearExpired() {
    const now = Date.now();
    let cleared = 0;

    for (const [phone, verification] of Object.entries(this.verifications)) {
      if (now > verification.expiresAt && !verification.verified) {
        delete this.verifications[phone];
        cleared++;
      }
    }

    if (cleared > 0) {
      await this.saveVerifications();
      this.logger?.info(`Cleared ${cleared} expired verifications`);
    }

    return cleared;
  }

  // Get stats
  getStats() {
    const stats = {
      total: Object.keys(this.verifications).length,
      verified: 0,
      pending: 0,
      expired: 0,
    };

    const now = Date.now();
    for (const verification of Object.values(this.verifications)) {
      if (verification.verified) {
        stats.verified++;
      } else if (now > verification.expiresAt) {
        stats.expired++;
      } else {
        stats.pending++;
      }
    }

    return stats;
  }
}

module.exports = VerificationService;
