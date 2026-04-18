// ================================================
// DATA ENCRYPTION SERVICE
// Encrypt/decrypt sensitive data
// ================================================

const crypto = require("crypto");
const logger = require("../utils/logger");

class DataEncryptionService {
  constructor(encryptionKey = null) {
    // Use key from env or generate one
    this.encryptionKey = encryptionKey || process.env.ENCRYPTION_KEY || this.generateKey();
    this.algorithm = "aes-256-gcm";
  }

  /**
   * Generate encryption key
   */
  generateKey() {
    return crypto.randomBytes(32);
  }

  /**
   * Encrypt data
   */
  encrypt(data) {
    try {
      const iv = crypto.randomBytes(16);
      const cipher = crypto.createCipheriv(this.algorithm, this.encryptionKey, iv);

      let encrypted = cipher.update(JSON.stringify(data), "utf8", "hex");
      encrypted += cipher.final("hex");

      const authTag = cipher.getAuthTag();

      return {
        iv: iv.toString("hex"),
        data: encrypted,
        authTag: authTag.toString("hex")
      };
    } catch (error) {
      logger.error("Encryption error", { error: error.message });
      throw error;
    }
  }

  /**
   * Decrypt data
   */
  decrypt(encryptedData) {
    try {
      const decipher = crypto.createDecipheriv(
        this.algorithm,
        this.encryptionKey,
        Buffer.from(encryptedData.iv, "hex")
      );

      decipher.setAuthTag(Buffer.from(encryptedData.authTag, "hex"));

      let decrypted = decipher.update(encryptedData.data, "hex", "utf8");
      decrypted += decipher.final("utf8");

      return JSON.parse(decrypted);
    } catch (error) {
      logger.error("Decryption error", { error: error.message });
      throw error;
    }
  }

  /**
   * Hash password
   */
  hashPassword(password) {
    const salt = crypto.randomBytes(16);
    const iterations = 100000;
    const keylen = 64;

    const hash = crypto.pbkdf2Sync(password, salt, iterations, keylen, "sha256");

    return {
      salt: salt.toString("hex"),
      hash: hash.toString("hex"),
      iterations
    };
  }

  /**
   * Verify password
   */
  verifyPassword(password, stored) {
    const hash = crypto.pbkdf2Sync(
      password,
      Buffer.from(stored.salt, "hex"),
      stored.iterations,
      64,
      "sha256"
    );

    return hash.toString("hex") === stored.hash;
  }

  /**
   * Generate encryption key from password
   */
  deriveKey(password, salt = null) {
    const iterations = 100000;
    const keylen = 32;

    if (!salt) {
      salt = crypto.randomBytes(16);
    }

    const key = crypto.pbkdf2Sync(password, salt, iterations, keylen, "sha256");

    return {
      key,
      salt: salt.toString("hex")
    };
  }

  /**
   * Mask sensitive data
   */
  maskSensitiveData(data, fields = ["password", "token", "apiKey", "ssn", "creditCard"]) {
    const masked = JSON.parse(JSON.stringify(data));

    const maskObject = (obj) => {
      for (const [key, value] of Object.entries(obj)) {
        if (fields.some(f => f.toLowerCase() === key.toLowerCase())) {
          obj[key] = "***MASKED***";
        } else if (typeof value === "object" && value !== null) {
          maskObject(value);
        }
      }
    };

    maskObject(masked);
    return masked;
  }
}

module.exports = DataEncryptionService;
