const logger = require('../utils/logger');

/**
 * Messaging Assistant Service
 * Handles user status, incoming messages, and AI-generated replies
 */
class MessagingAssistantService {
  constructor() {
    this.userStatuses = new Map(); // userId -> { status, timestamp, context }
    this.incomingMessages = new Map(); // userId -> [messages]
    this.assistantReplies = new Map(); // userId -> [replies sent on behalf]
    this.messageTemplates = this.initializeTemplates();
  }

  /**
   * Initialize response templates
   */
  initializeTemplates() {
    return {
      default: (userName, status) => 
        `Hi, this is ${userName}'s personal assistant. ${status} You can tell me anything you need to say to ${userName}, and I'll make sure they get the message when they're available.`,
      
      inClass: (userName) =>
        `Hi, this is ${userName}'s personal assistant. He is currently in school attending his class and cannot respond right now. You can leave a message for ${userName}, and he'll get back to you as soon as possible.`,
      
      busy: (userName, activity) =>
        `Hi, this is ${userName}'s personal assistant. He is currently ${activity}. You can message him, and he'll respond when he's free.`,
      
      unavailable: (userName, reason) =>
        `Hi, this is ${userName}'s personal assistant. He is currently ${reason}. Please leave a message, and ${userName} will get back to you shortly.`,
      
      working: (userName) =>
        `Hi, this is ${userName}'s personal assistant. He is currently working and may not respond immediately. Feel free to send your message, and he'll reply when he has a moment.`,
      
      available: (userName) =>
        `Hi, this is ${userName}'s personal assistant. ${userName} is available and will respond to your message shortly.`
    };
  }

  /**
   * Set user status from chat message
   * Extracts status from natural language
   */
  async setUserStatus(userId, userName, userMessage) {
    try {
      const status = this.extractStatusFromMessage(userMessage);
      const formattedStatus = this.formatStatusMessage(status);

      this.userStatuses.set(userId, {
        rawMessage: userMessage,
        extractedStatus: status,
        formattedStatus: formattedStatus,
        timestamp: new Date(),
        userName: userName
      });

      logger.info(`Status updated for user ${userId}: ${status}`);

      return {
        success: true,
        status: formattedStatus,
        extractedStatus: status,
        message: `Got it! I've updated your status to: ${formattedStatus}`
      };

    } catch (error) {
      logger.error('Error setting user status:', error);
      throw error;
    }
  }

  /**
   * Extract status from natural language
   */
  extractStatusFromMessage(message) {
    const lowerMessage = message.toLowerCase();

    // Check for specific patterns
    if (lowerMessage.includes('school') && lowerMessage.includes('class')) {
      return { type: 'inClass', description: 'attending class at school' };
    }
    if (lowerMessage.includes('meeting')) {
      return { type: 'busy', description: 'in a meeting', activity: 'in a meeting' };
    }
    if (lowerMessage.includes('driving') || lowerMessage.includes('car')) {
      return { type: 'busy', description: 'driving', activity: 'driving' };
    }
    if (lowerMessage.includes('sleeping') || lowerMessage.includes('sleep')) {
      return { type: 'unavailable', description: 'sleeping', activity: 'sleeping' };
    }
    if (lowerMessage.includes('working') || lowerMessage.includes('work')) {
      return { type: 'working', description: 'working', activity: 'working' };
    }
    if (lowerMessage.includes('gym') || lowerMessage.includes('exercise')) {
      return { type: 'busy', description: 'at the gym', activity: 'at the gym' };
    }
    if (lowerMessage.includes('eating') || lowerMessage.includes('lunch') || lowerMessage.includes('dinner')) {
      return { type: 'busy', description: 'eating', activity: 'eating' };
    }
    if (lowerMessage.includes('busy')) {
      return { type: 'busy', description: 'busy', activity: 'busy with something' };
    }
    if (lowerMessage.includes('available') || lowerMessage.includes('free')) {
      return { type: 'available', description: 'available' };
    }

    // Default: just store the message as status
    return { type: 'custom', description: message };
  }

  /**
   * Format status into readable sentence
   */
  formatStatusMessage(status) {
    switch (status.type) {
      case 'inClass':
        return 'I am in school attending my class';
      case 'busy':
        return `I am ${status.activity}`;
      case 'working':
        return 'I am working right now';
      case 'unavailable':
        return `I am ${status.activity}`;
      case 'available':
        return 'I am available';
      case 'custom':
        return status.description;
      default:
        return status.description;
    }
  }

  /**
   * Get user's current status
   */
  getUserStatus(userId) {
    const statusData = this.userStatuses.get(userId);
    
    if (!statusData) {
      return {
        status: 'No status set',
        type: 'none',
        timestamp: null
      };
    }

    return {
      status: statusData.formattedStatus,
      type: statusData.extractedStatus.type,
      timestamp: statusData.timestamp,
      userName: statusData.userName
    };
  }

  /**
   * Handle incoming message from external contact
   * Returns AI-generated assistant reply
   */
  async handleIncomingMessage(userId, senderName, senderContact, messageText) {
    try {
      const statusData = this.userStatuses.get(userId);
      const userName = statusData?.userName || 'User';
      const userStatus = statusData?.formattedStatus || 'available';

      // Store incoming message
      if (!this.incomingMessages.has(userId)) {
        this.incomingMessages.set(userId, []);
      }

      this.incomingMessages.get(userId).push({
        from: senderName,
        contact: senderContact,
        message: messageText,
        timestamp: new Date(),
        status: 'received'
      });

      // Generate assistant reply based on status
      const assistantReply = this.generateAssistantReply(
        userName,
        userStatus,
        statusData?.extractedStatus
      );

      // Store assistant reply
      if (!this.assistantReplies.has(userId)) {
        this.assistantReplies.set(userId, []);
      }

      this.assistantReplies.get(userId).push({
        to: senderName,
        contact: senderContact,
        reply: assistantReply,
        timestamp: new Date(),
        inResponseTo: messageText
      });

      logger.info(`Incoming message handled for user ${userId} from ${senderName}`);

      return {
        success: true,
        incomingMessage: {
          from: senderName,
          text: messageText
        },
        assistantReply: assistantReply,
        userStatus: userStatus,
        userName: userName
      };

    } catch (error) {
      logger.error('Error handling incoming message:', error);
      throw error;
    }
  }

  /**
   * Generate assistant reply based on user status
   */
  generateAssistantReply(userName, userStatus, statusType) {
    if (statusType?.type === 'inClass') {
      return this.messageTemplates.inClass(userName);
    }
    if (statusType?.type === 'working') {
      return this.messageTemplates.working(userName);
    }
    if (statusType?.type === 'busy') {
      return this.messageTemplates.busy(userName, statusType.activity);
    }
    if (statusType?.type === 'unavailable') {
      return this.messageTemplates.unavailable(userName, statusType.activity);
    }
    if (statusType?.type === 'available') {
      return this.messageTemplates.available(userName);
    }

    // Default reply
    return this.messageTemplates.default(userName, userStatus);
  }

  /**
   * Get all incoming messages for user
   */
  getIncomingMessages(userId) {
    const messages = this.incomingMessages.get(userId) || [];
    return {
      total: messages.length,
      messages: messages.sort((a, b) => b.timestamp - a.timestamp)
    };
  }

  /**
   * Get all assistant replies sent
   */
  getAssistantReplies(userId) {
    const replies = this.assistantReplies.get(userId) || [];
    return {
      total: replies.length,
      replies: replies.sort((a, b) => b.timestamp - a.timestamp)
    };
  }

  /**
   * Get message summary for user
   */
  async getMessageSummary(userId) {
    try {
      const statusData = this.userStatuses.get(userId);
      const incoming = this.incomingMessages.get(userId) || [];
      const replies = this.assistantReplies.get(userId) || [];

      return {
        currentStatus: statusData?.formattedStatus || 'No status set',
        userName: statusData?.userName || 'User',
        stats: {
          incomingMessages: incoming.length,
          repliesSent: replies.length,
          uniqueContacts: new Set(incoming.map(m => m.from)).size
        },
        recentMessages: incoming.slice(0, 5),
        recentReplies: replies.slice(0, 5)
      };

    } catch (error) {
      logger.error('Error getting message summary:', error);
      throw error;
    }
  }

  /**
   * Get detailed conversation with a contact
   */
  async getConversation(userId, senderName) {
    try {
      const incoming = (this.incomingMessages.get(userId) || [])
        .filter(m => m.from === senderName)
        .sort((a, b) => a.timestamp - b.timestamp);

      const replies = (this.assistantReplies.get(userId) || [])
        .filter(r => r.to === senderName)
        .sort((a, b) => a.timestamp - b.timestamp);

      // Interleave messages and replies
      const conversation = [];
      incoming.forEach(msg => {
        conversation.push({
          type: 'incoming',
          from: msg.from,
          text: msg.message,
          timestamp: msg.timestamp
        });
      });
      replies.forEach(reply => {
        conversation.push({
          type: 'reply',
          from: 'Assistant (' + this.userStatuses.get(userId)?.userName + ')',
          text: reply.reply,
          timestamp: reply.timestamp
        });
      });

      return {
        contact: senderName,
        conversation: conversation.sort((a, b) => a.timestamp - b.timestamp)
      };

    } catch (error) {
      logger.error('Error getting conversation:', error);
      throw error;
    }
  }

  /**
   * Clear user status
   */
  clearStatus(userId) {
    this.userStatuses.delete(userId);
    logger.info(`Status cleared for user ${userId}`);
    return { success: true, message: 'Status cleared' };
  }

  /**
   * Delete a message
   */
  deleteMessage(userId, messageIndex) {
    const messages = this.incomingMessages.get(userId);
    if (messages && messages[messageIndex]) {
      messages.splice(messageIndex, 1);
      return { success: true, message: 'Message deleted' };
    }
    return { success: false, message: 'Message not found' };
  }

  /**
   * Get assistant analytics
   */
  getAnalytics(userId) {
    const statusData = this.userStatuses.get(userId);
    const incoming = this.incomingMessages.get(userId) || [];
    const replies = this.assistantReplies.get(userId) || [];

    const uniqueContacts = new Set(incoming.map(m => m.from));
    const contactStats = {};

    uniqueContacts.forEach(contact => {
      contactStats[contact] = {
        messagesFrom: incoming.filter(m => m.from === contact).length,
        repliesSent: replies.filter(r => r.to === contact).length
      };
    });

    return {
      currentStatus: statusData?.formattedStatus || 'None',
      totalIncomingMessages: incoming.length,
      totalRepliesSent: replies.length,
      uniqueContacts: uniqueContacts.size,
      contactStats: contactStats,
      statusHistory: statusData ? [{
        status: statusData.formattedStatus,
        setAt: statusData.timestamp
      }] : []
    };
  }
}

module.exports = new MessagingAssistantService();
