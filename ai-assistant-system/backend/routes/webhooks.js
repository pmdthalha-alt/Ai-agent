const twilioService = require("../services/twilio_service");
const { WhatsAppService } = require("../services/messaging_service");
const aiEngine = require("../services/ai_engine");
const authService = require("../services/auth_service");
const { sendJson, readJsonBody, createHttpError } = require("../utils/http");
const logger = require("../utils/logger");

/**
 * Handle incoming SMS from Twilio webhook
 */
async function handleSmsWebhook(request, response) {
  try {
    const body = await readJsonBody(request);

    // Verify Twilio signature (optional but recommended)
    if (!validateTwilioRequest(request)) {
      return sendJson(response, 401, {
        success: false,
        message: "Unauthorized"
      });
    }

    const smsEvent = await twilioService.handleIncomingSms(body);

    // Extract message info
    const { From, Body, MessageSid } = body;
    const senderPhone = twilioService.normalizePhoneNumber(From);

    // Get or find user associated with this phone
    const users = await authService.getAllUsers();
    let user = users.find((u) => u.phone === senderPhone);

    if (!user) {
      // Auto-register user if not found
      user = {
        id: `user_${senderPhone}`,
        identifier: senderPhone,
        phone: senderPhone,
        displayName: "SMS User",
        createdAt: new Date().toISOString()
      };
      users.push(user);
      await authService.saveUsers(users);
    }

    // Generate AI response
    const aiResponse = await aiEngine.respond({
      userId: user.id,
      input: Body,
      senderName: "SMS Contact",
      metadata: {
        source: "sms",
        phone: senderPhone,
        twilioMessageSid: MessageSid
      }
    });

    // Send AI response back via SMS
    if (aiResponse.shouldReply && aiResponse.response) {
      const chunks = aiResponse.response.match(/[\s\S]{1,160}/g) || [];

      for (const chunk of chunks) {
        await twilioService.sendSms(From, chunk);
      }
    }

    return sendJson(response, 200, {
      success: true,
      messageId: smsEvent.id,
      aiProcessed: true,
      replySent: !!aiResponse.response
    });
  } catch (error) {
    await logger.error("SMS webhook error", { error: error.message });
    return sendJson(response, 500, {
      success: false,
      message: error.message
    });
  }
}

/**
 * Handle incoming WhatsApp message from Twilio webhook
 */
async function handleWhatsAppWebhook(request, response) {
  try {
    const body = await readJsonBody(request);

    if (!validateTwilioRequest(request)) {
      return sendJson(response, 401, {
        success: false,
        message: "Unauthorized"
      });
    }

    const messageEvent = await WhatsAppService.handleIncomingMessage(body);

    const { From, Body, ProfileName } = body;
    const senderPhone = From.replace("whatsapp:", "");

    const users = await authService.getAllUsers();
    let user = users.find((u) => u.phone === senderPhone);

    if (!user) {
      user = {
        id: `user_${senderPhone}`,
        identifier: senderPhone,
        phone: senderPhone,
        displayName: ProfileName || "WhatsApp User",
        createdAt: new Date().toISOString()
      };
      users.push(user);
      await authService.saveUsers(users);
    }

    const aiResponse = await aiEngine.respond({
      userId: user.id,
      input: Body,
      senderName: ProfileName || "Contact",
      metadata: {
        source: "whatsapp",
        phone: senderPhone
      }
    });

    if (aiResponse.shouldReply && aiResponse.response) {
      await WhatsAppService.sendMessage(From, aiResponse.response);
    }

    return sendJson(response, 200, {
      success: true,
      messageId: messageEvent.id,
      aiProcessed: true
    });
  } catch (error) {
    await logger.error("WhatsApp webhook error", { error: error.message });
    return sendJson(response, 500, {
      success: false,
      message: error.message
    });
  }
}

/**
 * Handle incoming call from Twilio
 */
async function handleCallWebhook(request, response) {
  try {
    const body = await readJsonBody(request);

    if (!validateTwilioRequest(request)) {
      return sendJson(response, 401, {
        success: false,
        message: "Unauthorized"
      });
    }

    const callEvent = await twilioService.handleIncomingCall(body);

    const { From } = body;
    const senderPhone = twilioService.normalizePhoneNumber(From);

    const users = await authService.getAllUsers();
    let user = users.find((u) => u.phone === senderPhone);

    if (!user) {
      user = {
        id: `user_${senderPhone}`,
        identifier: senderPhone,
        phone: senderPhone,
        displayName: "Caller",
        createdAt: new Date().toISOString()
      };
      users.push(user);
      await authService.saveUsers(users);
    }

    // Generate greeting and ask caller to speak
    const greeting = "Hello, how can I help you today?";

    const twiml = twilioService.generateCallResponse({
      message: greeting,
      recordMessage: true
    });

    response.writeHead(200, { "Content-Type": "application/xml" });
    response.end(twiml);

    await logger.info("Call handled", { phone: senderPhone });
  } catch (error) {
    await logger.error("Call webhook error", { error: error.message });

    const errorTwiml = twilioService.generateHangupResponse();
    response.writeHead(500, { "Content-Type": "application/xml" });
    response.end(errorTwiml);
  }
}

/**
 * Handle call recording completion
 */
async function handleRecordingWebhook(request, response) {
  try {
    const body = await readJsonBody(request);

    const { CallSid, RecordingUrl, From } = body;

    await logger.info("Recording completed", {
      callSid: CallSid,
      recordingUrl: RecordingUrl
    });

    return sendJson(response, 200, {
      success: true,
      recordingProcessed: true
    });
  } catch (error) {
    await logger.error("Recording webhook error", { error: error.message });
    return sendJson(response, 500, {
      success: false,
      message: error.message
    });
  }
}

/**
 * Validate Twilio request signature (basic version)
 */
function validateTwilioRequest(request) {
  // In production, verify the X-Twilio-Signature header
  // This is a simplified version
  const twilioSignature = request.headers["x-twilio-signature"];
  return !!twilioSignature;
}

/**
 * Get call/SMS status
 */
async function getMessageStatus(request, response, context) {
  try {
    const { messageId } = context.query;

    if (!messageId) {
      return sendJson(response, 400, {
        success: false,
        message: "messageId query parameter required"
      });
    }

    // Fetch from database
    const logs = await readCollection("logs");
    const message = logs.find((m) => m.id === messageId);

    if (!message) {
      return sendJson(response, 404, {
        success: false,
        message: "Message not found"
      });
    }

    return sendJson(response, 200, {
      success: true,
      message
    });
  } catch (error) {
    return sendJson(response, 500, {
      success: false,
      message: error.message
    });
  }
}

module.exports = [
  { method: "POST", path: "/webhooks/sms", handler: handleSmsWebhook },
  { method: "POST", path: "/webhooks/whatsapp", handler: handleWhatsAppWebhook },
  { method: "POST", path: "/webhooks/call", handler: handleCallWebhook },
  { method: "POST", path: "/webhooks/recording", handler: handleRecordingWebhook },
  { method: "GET", path: "/webhooks/status", handler: getMessageStatus }
];
