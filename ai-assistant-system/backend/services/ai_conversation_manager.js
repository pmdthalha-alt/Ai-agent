/**
 * AI Conversation Manager Service
 * Handles complex conversation state, context management, and AI interactions
 * ~350 lines of comprehensive conversation logic
 */

const logger = require("../utils/logger");
const crypto = require("crypto");

class AIConversationManager {
  constructor() {
    this.conversations = new Map();
    this.messageQueue = new Map();
    this.contextWindowSize = 10; // Keep last 10 messages for context
    this.conversationTimeout = 30 * 60 * 1000; // 30 minutes
    this.maxConversationLength = 500; // Max messages per conversation
    this.cleanupInterval = 5 * 60 * 1000; // Cleanup every 5 minutes
    this.startCleanup();
  }

  /**
   * Create a new conversation
   */
  createConversation(userId, title = null, metadata = {}) {
    try {
      const conversationId = crypto.randomBytes(16).toString("hex");
      const timestamp = Date.now();
      
      const conversation = {
        id: conversationId,
        userId,
        title: title || `Conversation ${new Date(timestamp).toLocaleDateString()}`,
        messages: [],
        context: {
          entities: [],
          topics: [],
          sentiment: "neutral",
          summary: ""
        },
        metadata: {
          createdAt: timestamp,
          updatedAt: timestamp,
          messageCount: 0,
          lastActivity: timestamp,
          archived: false,
          pinned: false,
          ...metadata
        },
        state: {
          isActive: true,
          isBusy: false,
          lastAIResponse: null,
          processingTime: 0,
          retryCount: 0
        }
      };

      this.conversations.set(conversationId, conversation);
      this.messageQueue.set(conversationId, []);
      
      logger.info(`Conversation created: ${conversationId} for user ${userId}`);
      return conversation;
    } catch (error) {
      logger.error(`Error creating conversation: ${error.message}`);
      throw error;
    }
  }

  /**
   * Add message to conversation
   */
  addMessage(conversationId, message) {
    try {
      const conversation = this.conversations.get(conversationId);
      if (!conversation) {
        throw new Error(`Conversation ${conversationId} not found`);
      }

      if (conversation.messages.length >= this.maxConversationLength) {
        logger.warn(`Conversation ${conversationId} reached max length. Archiving old messages.`);
        this.archiveOldMessages(conversationId);
      }

      const messageId = crypto.randomBytes(8).toString("hex");
      const fullMessage = {
        id: messageId,
        conversationId,
        content: message.content,
        role: message.role || "user", // 'user', 'assistant', 'system'
        timestamp: Date.now(),
        metadata: {
          tokenCount: this.estimateTokens(message.content),
          language: this.detectLanguage(message.content),
          sentiment: this.analyzeSentiment(message.content),
          entities: this.extractEntities(message.content)
        },
        embedding: null, // Can be populated later
        isEdited: false,
        editedAt: null
      };

      conversation.messages.push(fullMessage);
      conversation.metadata.messageCount++;
      conversation.metadata.updatedAt = Date.now();
      conversation.state.lastAIResponse = null;

      // Update context
      this.updateConversationContext(conversationId);

      logger.debug(`Message added to conversation: ${conversationId}, messageId: ${messageId}`);
      return fullMessage;
    } catch (error) {
      logger.error(`Error adding message: ${error.message}`);
      throw error;
    }
  }

  /**
   * Get conversation with context window
   */
  getConversation(conversationId, includeMetadata = true) {
    try {
      const conversation = this.conversations.get(conversationId);
      if (!conversation) {
        throw new Error(`Conversation ${conversationId} not found`);
      }

      let result = { ...conversation };

      if (!includeMetadata) {
        result.messages = result.messages.map(msg => ({
          id: msg.id,
          content: msg.content,
          role: msg.role,
          timestamp: msg.timestamp
        }));
      }

      return result;
    } catch (error) {
      logger.error(`Error retrieving conversation: ${error.message}`);
      throw error;
    }
  }

  /**
   * Get context window for AI processing
   */
  getContextWindow(conversationId, windowSize = null) {
    try {
      const conversation = this.conversations.get(conversationId);
      if (!conversation) {
        throw new Error(`Conversation ${conversationId} not found`);
      }

      const size = windowSize || this.contextWindowSize;
      const messages = conversation.messages.slice(-size);

      return {
        conversationId,
        windowSize: messages.length,
        messages,
        context: conversation.context,
        systemPrompt: this.buildSystemPrompt(conversation)
      };
    } catch (error) {
      logger.error(`Error getting context window: ${error.message}`);
      throw error;
    }
  }

  /**
   * Update conversation context (entities, topics, sentiment)
   */
  updateConversationContext(conversationId) {
    try {
      const conversation = this.conversations.get(conversationId);
      if (!conversation) return;

      const recentMessages = conversation.messages.slice(-10);
      const allText = recentMessages.map(m => m.content).join(" ");

      // Extract entities
      const entities = this.extractEntities(allText);
      
      // Extract topics
      const topics = this.extractTopics(allText);
      
      // Overall sentiment
      const sentiment = this.analyzeSentiment(allText);
      
      // Conversation summary
      const summary = this.generateSummary(recentMessages);

      conversation.context = {
        entities: [...new Set(entities)],
        topics: [...new Set(topics)],
        sentiment,
        summary
      };

      logger.debug(`Context updated for conversation: ${conversationId}`);
    } catch (error) {
      logger.error(`Error updating conversation context: ${error.message}`);
    }
  }

  /**
   * Build system prompt for AI based on conversation context
   */
  buildSystemPrompt(conversation) {
    const { context, metadata } = conversation;
    
    let prompt = "You are a helpful AI assistant. ";
    
    if (context.topics.length > 0) {
      prompt += `Main topics: ${context.topics.join(", ")}. `;
    }
    
    if (context.entities.length > 0) {
      prompt += `Important entities: ${context.entities.join(", ")}. `;
    }
    
    if (context.summary) {
      prompt += `Previous context: ${context.summary}. `;
    }
    
    prompt += "Maintain consistency with the conversation history.";
    
    return prompt;
  }

  /**
   * Extract entities from text
   */
  extractEntities(text) {
    // Simple entity extraction - can be enhanced with NER model
    const emailRegex = /[^\s@]+@[^\s@]+\.[^\s@]+/g;
    const phoneRegex = /\+?1?\d{9,15}/g;
    const urlRegex = /https?:\/\/[^\s]+/g;
    
    const entities = [
      ...new Set([
        ...(text.match(emailRegex) || []),
        ...(text.match(phoneRegex) || []),
        ...(text.match(urlRegex) || [])
      ])
    ];

    return entities;
  }

  /**
   * Extract topics from conversation
   */
  extractTopics(text) {
    // Simple keyword extraction - can be enhanced
    const commonStopWords = new Set([
      "a", "an", "the", "is", "are", "was", "were", "be", "been", "being",
      "have", "has", "had", "do", "does", "did", "will", "would", "could",
      "should", "may", "might", "can", "in", "on", "at", "to", "from",
      "up", "about", "of", "and", "or", "but", "if", "for", "with", "by"
    ]);

    const words = text.toLowerCase()
      .split(/\s+/)
      .filter(word => word.length > 4 && !commonStopWords.has(word));

    const wordFreq = {};
    words.forEach(word => {
      wordFreq[word] = (wordFreq[word] || 0) + 1;
    });

    return Object.entries(wordFreq)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(entry => entry[0]);
  }

  /**
   * Simple sentiment analysis
   */
  analyzeSentiment(text) {
    const positiveWords = new Set([
      "good", "great", "excellent", "amazing", "wonderful", "fantastic",
      "happy", "pleased", "satisfied", "love", "awesome", "perfect"
    ]);
    
    const negativeWords = new Set([
      "bad", "terrible", "awful", "horrible", "hate", "angry", "sad",
      "disappointed", "unsatisfied", "poor", "worst", "pathetic"
    ]);

    const lowerText = text.toLowerCase();
    let positiveScore = 0;
    let negativeScore = 0;

    positiveWords.forEach(word => {
      const regex = new RegExp(`\\b${word}\\b`, "g");
      const matches = lowerText.match(regex);
      positiveScore += matches ? matches.length : 0;
    });

    negativeWords.forEach(word => {
      const regex = new RegExp(`\\b${word}\\b`, "g");
      const matches = lowerText.match(regex);
      negativeScore += matches ? matches.length : 0;
    });

    if (positiveScore > negativeScore) return "positive";
    if (negativeScore > positiveScore) return "negative";
    return "neutral";
  }

  /**
   * Estimate token count (approximation)
   */
  estimateTokens(text) {
    return Math.ceil(text.split(/\s+/).length * 1.3);
  }

  /**
   * Detect language (simplified)
   */
  detectLanguage(text) {
    // Simplified language detection
    // In production, use a proper library like 'franc' or API
    return "en";
  }

  /**
   * Generate conversation summary
   */
  generateSummary(messages) {
    if (messages.length === 0) return "";
    
    const userMessages = messages.filter(m => m.role === "user");
    if (userMessages.length === 0) return "";

    // Simple summary: first + last message
    return `Started with: "${userMessages[0].content.substring(0, 50)}..."`;
  }

  /**
   * Archive old messages when conversation gets too long
   */
  archiveOldMessages(conversationId) {
    const conversation = this.conversations.get(conversationId);
    if (!conversation) return;

    const archiveSize = Math.floor(conversation.messages.length * 0.3);
    conversation.archived = conversation.messages.splice(0, archiveSize);
    
    logger.info(`Archived ${archiveSize} messages from conversation ${conversationId}`);
  }

  /**
   * Get all user conversations
   */
  getUserConversations(userId, limit = 50, offset = 0) {
    try {
      const userConvos = Array.from(this.conversations.values())
        .filter(c => c.userId === userId && !c.metadata.archived)
        .sort((a, b) => b.metadata.updatedAt - a.metadata.updatedAt)
        .slice(offset, offset + limit);

      return userConvos.map(c => ({
        id: c.id,
        title: c.title,
        messageCount: c.metadata.messageCount,
        createdAt: c.metadata.createdAt,
        updatedAt: c.metadata.updatedAt,
        pinned: c.metadata.pinned
      }));
    } catch (error) {
      logger.error(`Error getting user conversations: ${error.message}`);
      throw error;
    }
  }

  /**
   * Delete conversation
   */
  deleteConversation(conversationId) {
    try {
      if (!this.conversations.has(conversationId)) {
        throw new Error(`Conversation ${conversationId} not found`);
      }

      this.conversations.delete(conversationId);
      this.messageQueue.delete(conversationId);
      
      logger.info(`Conversation deleted: ${conversationId}`);
      return true;
    } catch (error) {
      logger.error(`Error deleting conversation: ${error.message}`);
      throw error;
    }
  }

  /**
   * Start automatic cleanup
   */
  startCleanup() {
    this.cleanupTimer = setInterval(() => {
      this.cleanupInactiveConversations();
    }, this.cleanupInterval);
  }

  /**
   * Clean up inactive conversations
   */
  cleanupInactiveConversations() {
    const now = Date.now();
    let cleaned = 0;

    for (const [conversationId, conversation] of this.conversations) {
      if (now - conversation.metadata.lastActivity > this.conversationTimeout) {
        this.conversations.delete(conversationId);
        this.messageQueue.delete(conversationId);
        cleaned++;
      }
    }

    if (cleaned > 0) {
      logger.info(`Cleaned up ${cleaned} inactive conversations`);
    }
  }

  /**
   * Stop cleanup
   */
  stopCleanup() {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
    }
  }

  /**
   * Get conversation statistics
   */
  getConversationStats(conversationId) {
    try {
      const conversation = this.conversations.get(conversationId);
      if (!conversation) {
        throw new Error(`Conversation ${conversationId} not found`);
      }

      const messages = conversation.messages;
      const userMessages = messages.filter(m => m.role === "user");
      const aiMessages = messages.filter(m => m.role === "assistant");

      const avgResponseTime = aiMessages.length > 0
        ? aiMessages.reduce((sum, m) => sum + (m.metadata?.processingTime || 0), 0) / aiMessages.length
        : 0;

      return {
        conversationId,
        totalMessages: messages.length,
        userMessages: userMessages.length,
        aiMessages: aiMessages.length,
        averageResponseTime: avgResponseTime,
        duration: conversation.metadata.updatedAt - conversation.metadata.createdAt,
        topicCount: conversation.context.topics.length,
        entityCount: conversation.context.entities.length,
        sentiment: conversation.context.sentiment
      };
    } catch (error) {
      logger.error(`Error getting conversation stats: ${error.message}`);
      throw error;
    }
  }

  /**
   * Search conversations by content
   */
  searchConversations(userId, query, limit = 20) {
    try {
      const userConvos = Array.from(this.conversations.values())
        .filter(c => c.userId === userId);

      const results = [];
      const queryLower = query.toLowerCase();

      for (const conversation of userConvos) {
        const matchingMessages = conversation.messages.filter(m =>
          m.content.toLowerCase().includes(queryLower)
        );

        if (matchingMessages.length > 0) {
          results.push({
            conversationId: conversation.id,
            title: conversation.title,
            matchCount: matchingMessages.length,
            snippet: matchingMessages[0].content.substring(0, 100),
            createdAt: conversation.metadata.createdAt
          });
        }
      }

      return results.slice(0, limit);
    } catch (error) {
      logger.error(`Error searching conversations: ${error.message}`);
      throw error;
    }
  }
}

module.exports = new AIConversationManager();
