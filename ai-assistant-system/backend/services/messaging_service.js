const https = require("https");
const { createHttpError } = require("../utils/http");
const logger = require("../utils/logger");
const config = require("../config");
const crypto = require("crypto");
const { readCollection, writeCollection } = require("../database/jsonStore");

/**
 * WhatsApp Service - Integration with WhatsApp Business API via Twilio
 */

class WhatsAppService {
  constructor() {
    this.accountSid = config.twilio?.accountSid;
    this.authToken = config.twilio?.authToken;
    this.whatsappNumber = config.twilio?.whatsappNumber;
  }

  isConfigured() {
    return !!(this.accountSid && this.authToken && this.whatsappNumber);
  }

  getTwilioAuth() {
    const credentials = Buffer.from(`${this.accountSid}:${this.authToken}`).toString("base64");
    return `Basic ${credentials}`;
  }

  /**
   * Handle incoming WhatsApp message
   */
  async handleIncomingMessage(payload) {
    const { From, Body, MessageSid, ProfileName } = payload;

    if (!From || !Body) {
      throw createHttpError("Invalid WhatsApp payload", 400);
    }

    try {
      const senderPhone = From.replace("whatsapp:", "");

      const messageEvent = {
        id: crypto.randomUUID(),
        type: "whatsapp",
        from: senderPhone,
        senderName: ProfileName || "Unknown",
        body: Body,
        twilioSid: MessageSid,
        receivedAt: new Date().toISOString(),
        platform: "whatsapp"
      };

      const logs = await readCollection("logs");
      logs.push(messageEvent);
      await writeCollection("logs", logs);

      await logger.info("Incoming WhatsApp message", {
        from: senderPhone,
        senderName: ProfileName
      });

      return {
        success: true,
        messageId: messageEvent.id,
        processed: true
      };
    } catch (error) {
      await logger.error("Failed to handle WhatsApp message", { error: error.message });
      throw error;
    }
  }

  /**
   * Send WhatsApp message
   */
  async sendMessage(toPhone, message) {
    if (!this.isConfigured()) {
      throw createHttpError("WhatsApp not configured", 500);
    }

    if (!toPhone || !message) {
      throw createHttpError("Phone and message required", 400);
    }

    // Format phone number for WhatsApp
    const whatsappPhone = `whatsapp:${toPhone}`;
    const fromWhatsApp = `whatsapp:${this.whatsappNumber}`;

    const body = new URLSearchParams({
      From: fromWhatsApp,
      To: whatsappPhone,
      Body: message
    });

    return new Promise((resolve, reject) => {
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
            reject(createHttpError(`WhatsApp send failed: ${res.statusCode}`, 500));
          }
        });
      });

      req.on("error", reject);
      req.write(postData);
      req.end();
    });
  }

  /**
   * Send WhatsApp template message
   */
  async sendTemplateMessage(toPhone, templateSid, templateVariables = []) {
    if (!this.isConfigured()) {
      throw createHttpError("WhatsApp not configured", 500);
    }

    const whatsappPhone = `whatsapp:${toPhone}`;
    const fromWhatsApp = `whatsapp:${this.whatsappNumber}`;

    const body = new URLSearchParams({
      From: fromWhatsApp,
      To: whatsappPhone,
      ContentSid: templateSid
    });

    templateVariables.forEach((variable, index) => {
      body.append(`ContentVariables[${index}]`, variable);
    });

    return new Promise((resolve, reject) => {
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
              messageSid: result.sid
            });
          } else {
            reject(createHttpError(`Template send failed: ${res.statusCode}`, 500));
          }
        });
      });

      req.on("error", reject);
      req.write(postData);
      req.end();
    });
  }
}

/**
 * Gmail Service - Email integration
 */

class GmailService {
  constructor() {
    this.apiKey = config.gmail?.apiKey;
    this.clientId = config.gmail?.clientId;
    this.clientSecret = config.gmail?.clientSecret;
  }

  isConfigured() {
    return !!(this.apiKey && this.clientId);
  }

  /**
   * Send email via Gmail
   */
  async sendEmail(to, subject, body, options = {}) {
    if (!this.isConfigured()) {
      throw createHttpError("Gmail not configured", 500);
    }

    if (!to || !subject || !body) {
      throw createHttpError("Email: to, subject, body required", 400);
    }

    const { from = config.gmail?.senderEmail, cc = "", bcc = "" } = options;

    const emailBody = [
      `From: ${from}`,
      `To: ${to}`,
      cc ? `Cc: ${cc}` : "",
      bcc ? `Bcc: ${bcc}` : "",
      `Subject: ${subject}`,
      "",
      body
    ]
      .filter((line) => line)
      .join("\r\n");

    const encodedMessage = Buffer.from(emailBody).toString("base64").replace(/\+/g, "-").replace(/\//g, "_");

    return new Promise((resolve, reject) => {
      const postData = JSON.stringify({
        raw: encodedMessage
      });

      const options = {
        hostname: "www.googleapis.com",
        path: "/gmail/v1/users/me/messages/send?key=" + this.apiKey,
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Content-Length": Buffer.byteLength(postData),
          Authorization: `Bearer ${options.accessToken}`
        }
      };

      const req = https.request(options, (res) => {
        let data = "";
        res.on("data", (chunk) => {
          data += chunk;
        });
        res.on("end", () => {
          if (res.statusCode === 200) {
            resolve({
              success: true,
              messageId: JSON.parse(data).id
            });
          } else {
            reject(createHttpError(`Email send failed: ${res.statusCode}`, 500));
          }
        });
      });

      req.on("error", reject);
      req.write(postData);
      req.end();
    });
  }

  /**
   * Read emails from Gmail inbox
   */
  async getEmails(maxResults = 10, accessToken = null) {
    if (!this.isConfigured()) {
      throw createHttpError("Gmail not configured", 500);
    }

    return new Promise((resolve, reject) => {
      const options = {
        hostname: "www.googleapis.com",
        path: `/gmail/v1/users/me/messages?maxResults=${maxResults}&key=${this.apiKey}`,
        method: "GET",
        headers: {
          Authorization: `Bearer ${accessToken || config.gmail?.accessToken}`
        }
      };

      const req = https.request(options, (res) => {
        let data = "";
        res.on("data", (chunk) => {
          data += chunk;
        });
        res.on("end", () => {
          if (res.statusCode === 200) {
            resolve(JSON.parse(data).messages || []);
          } else {
            reject(createHttpError(`Failed to fetch emails: ${res.statusCode}`, 500));
          }
        });
      });

      req.on("error", reject);
      req.end();
    });
  }
}

module.exports = {
  WhatsAppService: new WhatsAppService(),
  GmailService: new GmailService()
};
