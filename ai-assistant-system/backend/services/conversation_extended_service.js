const logger = require("../utils/logger");

class ConversationExtendedService {
  constructor() {
    this.conversations = new Map();
  }

  async createConversation(userId, topic = "General") {
    const conversationId = `conv_${Date.now()}`;
    const conversation = {
      id: conversationId,
      userId,
      topic,
      createdAt: new Date(),
      updatedAt: new Date(),
      messages: [],
      archived: false,
      pinned: false,
      tags: [],
      metadata: {},
    };
    this.conversations.set(conversationId, conversation);
    logger.info(`Conversation created: ${conversationId}`);
    return conversation;
  }

  async getConversation(conversationId) {
    return this.conversations.get(conversationId);
  }

  async listUserConversations(userId) {
    return Array.from(this.conversations.values()).filter((c) => c.userId === userId);
  }

  async addMessageToConversation(conversationId, messageData) {
    const conversation = this.conversations.get(conversationId);
    if (!conversation) throw new Error("Conversation not found");

    const message = {
      id: `msg_${Date.now()}`,
      ...messageData,
      timestamp: new Date(),
    };
    conversation.messages.push(message);
    conversation.updatedAt = new Date();
    return message;
  }

  async archiveConversation(conversationId) {
    const conversation = this.conversations.get(conversationId);
    if (!conversation) throw new Error("Conversation not found");
    conversation.archived = true;
    return conversation;
  }

  async deleteConversation(conversationId) {
    return this.conversations.delete(conversationId);
  }

  async searchConversations(userId, query) {
    const userConvs = await this.listUserConversations(userId);
    return userConvs.filter((c) => c.topic.includes(query) || c.messages.some((m) => m.content.includes(query)));
  }
}

module.exports = ConversationExtendedService;
