const logger = require('../utils/logger');

/**
 * Enhanced Messaging Assistant Service v2
 * - Real LLM Integration for contextual AI responses
 * - Fallback to templates if LLM unavailable
 * - Proper error handling
 * - Security-first design
 */
class MessagingAssistantService {
  constructor(aiProviderFactory = null) {
    this.userStatuses = new Map();
    this.incomingMessages = new Map();
    this.assistantReplies = new Map();
    this.aiProvider = aiProviderFactory;
    this.messageTemplates = this.initializeTemplates();
    this.rateLimitMap = new Map(); // userId -> { count, resetTime }
    this.RATE_LIMIT = 10; // max requests per minute
  }

  /**
   * Initialize fallback response templates
   */
  initializeTemplates() {
    return {
      default: (userName, statusDesc) =>
        `Hi, this is ${userName}'s personal assistant. ${statusDesc} Feel free to leave a message and ${userName} will get back to you when available.`,
      
      inClass: (userName) =>
        `Hi! I'm ${userName}'s assistant. ${userName} is currently in class and can't respond right now. Please leave a message and ${userName} will get back to you soon!`,
      
      working: (userName) =>
        `Hi! I'm ${userName}'s assistant. ${userName} is working right now. Feel free to send a message - ${userName} will respond when they're available.`,
      
      meeting: (userName) =>
        `Hi! I'm ${userName}'s assistant. ${userName} is in a meeting at the moment. I'll make sure they get your message!`,
      
      sleeping: (userName) =>
        `Hi! I'm ${userName}'s assistant. ${userName} is resting right now. Your message is important - ${userName} will see it when they wake up!`,
      
      busy: (userName, activity) =>
        `Hi! I'm ${userName}'s assistant. ${userName} is currently ${activity}. Please leave a message and ${userName} will get back to you!`,
      
      available: (userName) =>
        `Hi! I'm ${userName}'s assistant. ${userName} is available right now. Feel free to reach out!`
    };
  }

  /**
   * Check rate limiting
   */
  checkRateLimit(userId) {
    const now = Date.now();
    const userLimit = this.rateLimitMap.get(userId);

    if (!userLimit) {
      this.rateLimitMap.set(userId, { count: 1, resetTime: now + 60000 });
      return true;
    }

    if (now > userLimit.resetTime) {
      this.rateLimitMap.set(userId, { count: 1, resetTime: now + 60000 });
      return true;
    }

    if (userLimit.count >= this.RATE_LIMIT) {
      return false;
    }

    userLimit.count++;
    return true;
  }

  /**
   * Set user status with LLM-based understanding
   */
  async setUserStatus(userId, userName, userMessage) {
    try {
      // Rate limiting
      if (!this.checkRateLimit(userId)) {
        throw new Error('Rate limit exceeded. Please try again in a moment.');
      }

      if (!userMessage || userMessage.trim().length === 0) {
        throw new Error('Status message cannot be empty.');
      }

      const status = this.extractStatusFromMessage(userMessage);
      const formattedStatus = this.formatStatusMessage(status);

      // Store status
      this.userStatuses.set(userId, {
        rawMessage: userMessage,
        extractedStatus: status,
        formattedStatus: formattedStatus,
        timestamp: new Date().toISOString(),
        userName: userName || 'User',
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString() // Expires in 24h
      });

      logger.info(`✅ Status set for user ${userId}: ${status.type}`, {
        userId,
        status: status.type
      });

      return {
        success: true,
        status: formattedStatus,
        message: `Status updated: "${formattedStatus}"`
      };
    } catch (error) {
      logger.error('❌ Error setting user status:', error);
      throw new Error(`Failed to set status: ${error.message}`);
    }
  }

  /**
   * Extract status from natural language using pattern matching
   */
  extractStatusFromMessage(message) {
    const lower = message.toLowerCase();
    const patterns = {
      inClass: { keywords: ['school', 'class', 'lecture', 'studying'], description: 'in class' },
      working: { keywords: ['work', 'working', 'project', 'office'], description: 'working' },
      meeting: { keywords: ['meeting', 'call', 'conference'], description: 'in a meeting' },
      gym: { keywords: ['gym', 'exercise', 'workout', 'fitness'], description: 'at the gym' },
      sleeping: { keywords: ['sleep', 'sleeping', 'bed', 'rest'], description: 'sleeping' },
      eating: { keywords: ['eating', 'lunch', 'dinner', 'breakfast'], description: 'eating' },
      driving: { keywords: ['driving', 'car', 'road', 'drive'], description: 'driving' },
      hospital: { keywords: ['hospital', 'emergency', 'medical', 'doctor'], description: 'at the hospital' }
    };

    for (const [type, config] of Object.entries(patterns)) {
      if (config.keywords.some(kw => lower.includes(kw))) {
        return { type, description: config.description, rawInput: message };
      }
    }

    return { type: 'custom', description: message, rawInput: message };
  }

  /**
   * Format status message
   */
  formatStatusMessage(status) {
    switch (status.type) {
      case 'inClass':
        return 'I am in class attending school';
      case 'working':
        return 'I am working';
      case 'meeting':
        return 'I am in a meeting';
      case 'gym':
        return 'I am at the gym';
      case 'sleeping':
        return 'I am sleeping';
      case 'eating':
        return 'I am eating';
      case 'driving':
        return 'I am driving';
      case 'hospital':
        return 'I am at the hospital';
      default:
        return status.rawInput || status.description;
    }
  }

  /**
   * Get current user status
   */
  getUserStatus(userId) {
    const status = this.userStatuses.get(userId);
    if (!status) {
      return { status: 'No status set', timestamp: null };
    }

    // Check if status expired
    if (new Date(status.expiresAt) < new Date()) {
      this.userStatuses.delete(userId);
      return { status: 'No status set', timestamp: null };
    }

    return status;
  }

  /**
   * Handle incoming message with LLM-powered reply
   */
  async handleIncomingMessage(userId, senderName, senderContact, messageText) {
    try {
      if (!userId || !messageText) {
        throw new Error('userId and messageText are required');
      }

      // Rate limiting
      if (!this.checkRateLimit(userId)) {
        throw new Error('Too many messages. Please try again later.');
      }

      const userStatus = this.getUserStatus(userId);
      const userName = userStatus.userName || 'User';

      let assistantReply;

      // Try to use real LLM if available
      if (this.aiProvider) {
        try {
          assistantReply = await this.generateReplyWithLLM(
            userName,
            userStatus,
            senderName,
            messageText
          );
        } catch (llmError) {
          logger.warn('⚠️ LLM generation failed, falling back to templates:', llmError.message);
          assistantReply = this.generateReplyWithTemplate(userName, userStatus, senderName, messageText);
        }
      } else {
        // Use template-based reply
        assistantReply = this.generateReplyWithTemplate(userName, userStatus, senderName, messageText);
      }

      // Store message
      const messageData = {
        id: Date.now().toString(),
        from: senderName || 'Unknown',
        contact: senderContact || 'Unknown',
        message: messageText,
        timestamp: new Date().toISOString(),
        assistantReply,
        status: userStatus.extractedStatus || { type: 'unknown' }
      };

      if (!this.incomingMessages.has(userId)) {
        this.incomingMessages.set(userId, []);
      }

      this.incomingMessages.get(userId).push(messageData);
      this.assistantReplies.set(messageData.id, assistantReply);

      logger.info(`✅ Message handled for user ${userId}`, {
        userId,
        from: senderName,
        replyType: this.aiProvider ? 'LLM' : 'Template'
      });

      return messageData;
    } catch (error) {
      logger.error('❌ Error handling incoming message:', error);
      throw new Error(`Failed to process message: ${error.message}`);
    }
  }

  /**
   * Generate reply using real LLM
   */
  async generateReplyWithLLM(userName, userStatus, senderName, messageText) {
    if (!this.aiProvider) {
      throw new Error('LLM provider not available');
    }

    try {
      const prompt = `You are ${userName}'s personal assistant. 
${userName}'s current status: ${userStatus.formattedStatus || 'Not available'}

Someone named ${senderName || 'a caller'} just sent: "${messageText}"

Generate a brief, friendly auto-reply (2-3 sentences) that:
1. Introduces you as ${userName}'s assistant
2. Acknowledges their message
3. Explains ${userName}'s current status
4. Assures them ${userName} will get back to them

Be conversational and warm.`;

      const response = await this.aiProvider.generate({
        prompt,
        maxTokens: 150,
        temperature: 0.7
      });

      return response.trim() || this.generateReplyWithTemplate(userName, userStatus, senderName, messageText);
    } catch (error) {
      logger.error('LLM generation error:', error);
      throw error;
    }
  }

  /**
   * Generate reply using fallback templates
   */
  generateReplyWithTemplate(userName, userStatus, senderName, messageText) {
    const status = userStatus.extractedStatus || { type: 'default' };
    const template = this.messageTemplates[status.type] || this.messageTemplates.default;

    let reply;
    if (status.type === 'busy' || status.type === 'unavailable') {
      reply = template(userName, status.description);
    } else {
      reply = template(userName);
    }

    return reply;
  }

  /**
   * Get all messages for user
   */
  getMessages(userId) {
    try {
      return this.incomingMessages.get(userId) || [];
    } catch (error) {
      logger.error('Error getting messages:', error);
      return [];
    }
  }

  /**
   * Get conversation with specific contact
   */
  getConversation(userId, contact) {
    try {
      const messages = this.incomingMessages.get(userId) || [];
      return messages.filter(m => m.from === contact || m.contact === contact);
    } catch (error) {
      logger.error('Error getting conversation:', error);
      return [];
    }
  }

  /**
   * Get analytics
   */
  getAnalytics(userId) {
    try {
      const userMessages = this.incomingMessages.get(userId) || [];
      const todayMessages = userMessages.filter(m => {
        const msgDate = new Date(m.timestamp);
        const today = new Date();
        return msgDate.toDateString() === today.toDateString();
      });

      const contacts = [...new Set(userMessages.map(m => m.from))];

      return {
        totalMessages: userMessages.length,
        todayMessages: todayMessages.length,
        uniqueContacts: contacts.length,
        contacts,
        averageResponseTime: 'Instant',
        lastMessage: userMessages[userMessages.length - 1] || null,
        statusExpired: this.isStatusExpired(userId)
      };
    } catch (error) {
      logger.error('Error getting analytics:', error);
      return {
        totalMessages: 0,
        todayMessages: 0,
        uniqueContacts: 0,
        error: 'Could not load analytics'
      };
    }
  }

  /**
   * Check if user status has expired
   */
  isStatusExpired(userId) {
    const status = this.userStatuses.get(userId);
    if (!status) return true;
    return new Date(status.expiresAt) < new Date();
  }

  /**
   * Clear user status
   */
  async clearStatus(userId) {
    try {
      this.userStatuses.delete(userId);
      logger.info(`✅ Status cleared for user ${userId}`);
      return { success: true, message: 'Status cleared' };
    } catch (error) {
      logger.error('Error clearing status:', error);
      throw new Error(`Failed to clear status: ${error.message}`);
    }
  }

  /**
   * Clear all messages for user
   */
  async clearMessages(userId) {
    try {
      this.incomingMessages.delete(userId);
      logger.info(`✅ Messages cleared for user ${userId}`);
      return { success: true, message: 'Messages cleared' };
    } catch (error) {
      logger.error('Error clearing messages:', error);
      throw new Error(`Failed to clear messages: ${error.message}`);
    }
  }
}

module.exports = MessagingAssistantService;
