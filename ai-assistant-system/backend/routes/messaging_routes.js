const messagingController = require('../controllers/messaging_assistant_controller');
const logger = require('../utils/logger');
const { sendJson } = require('../utils/http');

/**
 * Messaging Assistant Routes
 * Handles status updates, incoming messages, and assistant replies
 */

const createHandler = (handler) => {
  return async (request, response) => {
    try {
      const body = await new Promise((resolve, reject) => {
        let data = '';
        request.on('data', (chunk) => {
          data += chunk;
        });
        request.on('end', () => {
          try {
            resolve(data ? JSON.parse(data) : {});
          } catch (e) {
            resolve(data ? { raw: data } : {});
          }
        });
        request.on('error', reject);
      });
      
      const result = await handler(request, response, body);
      sendJson(response, 200, result);
    } catch (error) {
      logger.error('Handler error:', error);
      sendJson(response, 500, { error: error.message });
    }
  };
};

module.exports = [
  // ============================================
  // STATUS MANAGEMENT
  // ============================================

  /**
   * Set user status
   * 
   * POST /api/messaging/status
   * Body: { userId, userName, statusMessage: "I am in school" }
   */
  {
    method: 'POST',
    path: '/api/messaging/status',
    handler: createHandler(async (request, response, body) => {
      return await messagingController.setStatus(request, response, body);
    })
  },

  /**
   * Get user's current status
   * 
   * GET /api/messaging/status
   * Body: { userId }
   */
  {
    method: 'GET',
    path: '/api/messaging/status',
    handler: createHandler(async (request, response, body) => {
      return await messagingController.getStatus(request, response, body);
    })
  },

  /**
   * Clear user status
   * 
   * DELETE /api/messaging/status
   * Body: { userId }
   */
  {
    method: 'DELETE',
    path: '/api/messaging/status',
    handler: createHandler(async (request, response, body) => {
      return await messagingController.clearStatus(request, response, body);
    })
  },

  // ============================================
  // MESSAGE HANDLING
  // ============================================

  /**
   * Handle incoming message
   * Simulates message from external contact, AI responds
   * 
   * POST /api/messaging/incoming
   * Body: { userId, senderName, senderContact, messageText }
   */
  {
    method: 'POST',
    path: '/api/messaging/incoming',
    handler: createHandler(async (request, response, body) => {
      return await messagingController.handleIncomingMessage(request, response, body);
    })
  },

  /**
   * Get all incoming messages
   * 
   * GET /api/messaging/incoming
   * Body: { userId }
   */
  {
    method: 'GET',
    path: '/api/messaging/incoming',
    handler: createHandler(async (request, response, body) => {
      return await messagingController.getIncomingMessages(request, response, body);
    })
  },

  /**
   * Delete a message
   * 
   * DELETE /api/messaging/incoming
   * Body: { userId, messageIndex }
   */
  {
    method: 'DELETE',
    path: '/api/messaging/incoming',
    handler: createHandler(async (request, response, body) => {
      return await messagingController.deleteMessage(request, response, body);
    })
  },

  // ============================================
  // ASSISTANT REPLIES
  // ============================================

  /**
   * Get all assistant replies sent
   * 
   * GET /api/messaging/replies
   * Body: { userId }
   */
  {
    method: 'GET',
    path: '/api/messaging/replies',
    handler: createHandler(async (request, response, body) => {
      return await messagingController.getAssistantReplies(request, response, body);
    })
  },

  /**
   * Get message summary
   * 
   * GET /api/messaging/summary
   * Body: { userId }
   */
  {
    method: 'GET',
    path: '/api/messaging/summary',
    handler: createHandler(async (request, response, body) => {
      return await messagingController.getMessageSummary(request, response, body);
    })
  },

  // ============================================
  // CONVERSATIONS
  // ============================================

  /**
   * Get conversation with specific contact
   * 
   * GET /api/messaging/conversation
   * Body: { userId, senderName }
   */
  {
    method: 'GET',
    path: '/api/messaging/conversation',
    handler: createHandler(async (request, response, body) => {
      return await messagingController.getConversation(request, response, body);
    })
  },

  // ============================================
  // ANALYTICS
  // ============================================

  /**
   * Get messaging analytics
   * 
   * GET /api/messaging/analytics
   * Body: { userId }
   */
  {
    method: 'GET',
    path: '/api/messaging/analytics',
    handler: createHandler(async (request, response, body) => {
      return await messagingController.getAnalytics(request, response, body);
    })
  }
];
