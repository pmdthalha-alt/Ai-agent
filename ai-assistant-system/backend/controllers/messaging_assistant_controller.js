const messagingService = require('../services/messaging_assistant_service');
const logger = require('../utils/logger');

/**
 * Messaging Assistant Controller
 * Handles all messaging and status operations
 */
class MessagingAssistantController {
  /**
   * Set user status from message
   */
  static async setStatus(request, response, body) {
    try {
      const userId = body.userId || 'default-user';
      const userName = body.userName || 'User';
      const statusMessage = body.statusMessage;

      if (!statusMessage) {
        return { success: false, error: 'Status message required' };
      }

      const result = await messagingService.setUserStatus(userId, userName, statusMessage);
      return result;

    } catch (error) {
      logger.error('Set status error:', error);
      throw error;
    }
  }

  /**
   * Get user's current status
   */
  static async getStatus(request, response, body) {
    try {
      const userId = body.userId || 'default-user';
      const status = messagingService.getUserStatus(userId);
      return status;

    } catch (error) {
      logger.error('Get status error:', error);
      throw error;
    }
  }

  /**
   * Handle incoming message from contact
   */
  static async handleIncomingMessage(request, response, body) {
    try {
      const userId = body.userId || 'default-user';
      const senderName = body.senderName;
      const senderContact = body.senderContact;
      const messageText = body.messageText;

      if (!senderName || !messageText) {
        return { success: false, error: 'Sender name and message required' };
      }

      const result = await messagingService.handleIncomingMessage(
        userId,
        senderName,
        senderContact,
        messageText
      );

      return result;

    } catch (error) {
      logger.error('Handle incoming message error:', error);
      throw error;
    }
  }

  /**
   * Get all incoming messages
   */
  static async getIncomingMessages(request, response, body) {
    try {
      const userId = body.userId || 'default-user';
      const result = messagingService.getIncomingMessages(userId);
      return result;

    } catch (error) {
      logger.error('Get incoming messages error:', error);
      throw error;
    }
  }

  /**
   * Get all assistant replies
   */
  static async getAssistantReplies(request, response, body) {
    try {
      const userId = body.userId || 'default-user';
      const result = messagingService.getAssistantReplies(userId);
      return result;

    } catch (error) {
      logger.error('Get assistant replies error:', error);
      throw error;
    }
  }

  /**
   * Get message summary
   */
  static async getMessageSummary(request, response, body) {
    try {
      const userId = body.userId || 'default-user';
      const result = await messagingService.getMessageSummary(userId);
      return result;

    } catch (error) {
      logger.error('Get message summary error:', error);
      throw error;
    }
  }

  /**
   * Get conversation with specific contact
   */
  static async getConversation(request, response, body) {
    try {
      const userId = body.userId || 'default-user';
      const senderName = body.senderName;

      if (!senderName) {
        return { success: false, error: 'Sender name required' };
      }

      const result = await messagingService.getConversation(userId, senderName);
      return result;

    } catch (error) {
      logger.error('Get conversation error:', error);
      throw error;
    }
  }

  /**
   * Clear status
   */
  static async clearStatus(request, response, body) {
    try {
      const userId = body.userId || 'default-user';
      const result = messagingService.clearStatus(userId);
      return result;

    } catch (error) {
      logger.error('Clear status error:', error);
      throw error;
    }
  }

  /**
   * Delete message
   */
  static async deleteMessage(request, response, body) {
    try {
      const userId = body.userId || 'default-user';
      const messageIndex = body.messageIndex;

      if (messageIndex === undefined) {
        return { success: false, error: 'Message index required' };
      }

      const result = messagingService.deleteMessage(userId, messageIndex);
      return result;

    } catch (error) {
      logger.error('Delete message error:', error);
      throw error;
    }
  }

  /**
   * Get analytics
   */
  static async getAnalytics(request, response, body) {
    try {
      const userId = body.userId || 'default-user';
      const result = messagingService.getAnalytics(userId);
      return result;

    } catch (error) {
      logger.error('Get analytics error:', error);
      throw error;
    }
  }
}

module.exports = MessagingAssistantController;
