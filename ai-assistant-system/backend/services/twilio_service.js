const { createHttpError } = require("../utils/http");
const logger = require("../utils/logger");
const config = require("../config");
const crypto = require("crypto");
const { readCollection, writeCollection } = require("../database/jsonStore");

/**
 * Twilio Service - Handles SMS and voice calls
 * Integrates with Twilio API for communication
 */

class TwilioService {
  constructor() {
    this.accountSid = config.twilio?.accountSid;
    this.authToken = config.twilio?.authToken;
    this.phoneNumber = config.twilio?.phoneNumber;
  }

  /**
   * Verify Twilio is configured
   */
  isConfigured() {
    return !!(this.accountSid && this.authToken && this.phoneNumber);
  }

  /**
   * Generate Twilio auth header
   */
  getTwilioAuth() {
    const credentials = Buffer.from(`${this.accountSid}:${this.authToken}`).toString("base64");
    return `Basic ${credentials}`;
  }

  /**
   * Receive incoming SMS and route to AI
   */
  async handleIncomingSms(payload) {
    const { From, To, Body, MessageSid } = payload;

    if (!From || !Body) {
      throw createHttpError("Invalid SMS payload", 400);
    }

    try {
      // Normalize phone number
      const senderPhone = this.normalizePhoneNumber(From);
      
      // Store SMS event
      const smsEvent = {
        id: crypto.randomUUID(),
        type: "sms",
        from: senderPhone,
        to: To,
        body: Body,
        twilioSid: MessageSid,
        receivedAt: new Date().toISOString()
      };

      const logs = await readCollection("logs");
      logs.push(smsEvent);
      await writeCollection("logs", logs);

      await logger.info("Incoming SMS received", {
        from: senderPhone,
        messageLength: Body.length,
        messageId: MessageSid
      });

      return {
        success: true,
        messageId: smsEvent.id,
        processed: true
      };
    } catch (error) {
      await logger.error("Failed to handle incoming SMS", {
        from: From,
        error: error.message
      });
      throw error;
    }
  }

  /**
   * Send SMS reply
   */
  async sendSms(toPhone, message) {
    if (!this.isConfigured()) {
      throw createHttpError("Twilio not configured", 500);
    }

    if (!toPhone || !message) {
      throw createHttpError("Phone number and message required", 400);
    }

    const url = `https://api.twilio.com/2010-04-01/Accounts/${this.accountSid}/Messages.json`;
    const body = new URLSearchParams({
      From: this.phoneNumber,
      To: toPhone,
      Body: message
    });

    return new Promise((resolve, reject) => {
      const https = require("https");
      const postData = body.toString();

      const options = {
        hostname: "api.twilio.com",
        path: `/2010-04-01/Accounts/${this.accountSid}/Messages.json`,
        method: "POST",
        headers: {
          Authorization: this.getTwilioAuth(),
          "Content-Type": "application/x-www-form-urlencoded",
          "Content-Length": Buffer.byteLength(postData)
        }
      };

      const req = https.request(options, (res) => {
        let data = "";
        res.on("data", (chunk) => {
          data += chunk;
        });
        res.on("end", () => {
          if (res.statusCode === 201) {
            const result = JSON.parse(data);
            resolve({
              success: true,
              messageSid: result.sid,
              status: result.status
            });
          } else {
            reject(createHttpError(`SMS send failed: ${res.statusCode}`, 500));
          }
        });
      });

      req.on("error", reject);
      req.write(postData);
      req.end();
    });
  }

  /**
   * Handle incoming voice call
   */
  async handleIncomingCall(payload) {
    const { From, To, CallSid } = payload;

    if (!From) {
      throw createHttpError("Invalid call payload", 400);
    }

    const senderPhone = this.normalizePhoneNumber(From);

    try {
      const callEvent = {
        id: crypto.randomUUID(),
        type: "call",
        from: senderPhone,
        to: To,
        twilioCallSid: CallSid,
        receivedAt: new Date().toISOString(),
        status: "incoming"
      };

      const logs = await readCollection("logs");
      logs.push(callEvent);
      await writeCollection("logs", logs);

      await logger.info("Incoming call received", {
        from: senderPhone,
        callId: CallSid
      });

      return {
        success: true,
        callId: callEvent.id,
        processed: true
      };
    } catch (error) {
      await logger.error("Failed to handle incoming call", {
        from: From,
        error: error.message
      });
      throw error;
    }
  }

  /**
   * Generate TwiML response for call handling
   */
  generateCallResponse(options = {}) {
    const { message = "", recordMessage = false, gather = false } = options;

    let twiml = '<?xml version="1.0" encoding="UTF-8"?>\n<Response>\n';

    if (message) {
      twiml += `  <Say voice="alice">${this.escapeTwiML(message)}</Say>\n`;
    }

    if (recordMessage) {
      twiml += '  <Record maxLength="60" />\n';
    }

    if (gather) {
      twiml += `  <Gather numDigits="1" action="${gather.action}" method="POST">\n`;
      twiml += `    <Say voice="alice">${this.escapeTwiML(gather.prompt)}</Say>\n`;
      twiml += "  </Gather>\n";
    }

    twiml += "</Response>";

    return twiml;
  }

  /**
   * Hangup call
   */
  generateHangupResponse() {
    return '<?xml version="1.0" encoding="UTF-8"?>\n<Response>\n  <Hangup />\n</Response>';
  }

  /**
   * Escape TwiML special characters
   */
  escapeTwiML(text) {
    return text
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  /**
   * Normalize phone number to E.164 format
   */
  normalizePhoneNumber(phone) {
    if (!phone) return null;
    
    // Remove all non-digit characters
    const digits = phone.replace(/\D/g, "");
    
    // Handle US numbers
    if (digits.length === 10) {
      return `+1${digits}`;
    } else if (digits.length === 11 && digits[0] === "1") {
      return `+${digits}`;
    } else if (digits.length > 10) {
      return `+${digits}`;
    }
    
    return `+${digits}`;
  }

  /**
   * Make outgoing call
   */
  async makeCall(toPhone, message, recordingUrl = null) {
    if (!this.isConfigured()) {
      throw createHttpError("Twilio not configured", 500);
    }

    if (!toPhone) {
      throw createHttpError("Phone number required", 400);
    }

    const twiml = this.generateCallResponse({
      message: message || "Hello, this is an automated call",
      recordMessage: !!recordingUrl
    });

    const body = new URLSearchParams({
      From: this.phoneNumber,
      To: toPhone,
      Twiml: twiml
    });

    return new Promise((resolve, reject) => {
      const https = require("https");
      const postData = body.toString();

      const options = {
        hostname: "api.twilio.com",
        path: `/2010-04-01/Accounts/${this.accountSid}/Calls.json`,
        method: "POST",
        headers: {
          Authorization: this.getTwilioAuth(),
          "Content-Type": "application/x-www-form-urlencoded",
          "Content-Length": Buffer.byteLength(postData)
        }
      };

      const req = https.request(options, (res) => {
        let data = "";
        res.on("data", (chunk) => {
          data += chunk;
        });
        res.on("end", () => {
          if (res.statusCode === 201) {
            const result = JSON.parse(data);
            resolve({
              success: true,
              callSid: result.sid,
              status: result.status
            });
          } else {
            reject(createHttpError(`Call creation failed: ${res.statusCode}`, 500));
          }
        });
      });

      req.on("error", reject);
      req.write(postData);
      req.end();
    });
  }
}

module.exports = new TwilioService();
