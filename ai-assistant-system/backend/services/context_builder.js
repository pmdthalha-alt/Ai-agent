const { readCollection } = require("../database/jsonStore");
const { createHttpError } = require("../utils/http");

/**
 * Context Builder - Assembles full conversation context for AI
 * Provides complete understanding of conversation state
 */

class ContextBuilder {
  /**
   * Build full context from user input
   */
  async buildContext(userId, conversationId, currentMessage, metadata = {}) {
    try {
      // 1. Get recent conversation history
      const conversationHistory = await this.getConversationHistory(userId, conversationId);

      // 2. Get user's long-term memory
      const memories = await this.getUserMemories(userId);

      // 3. Get user profile
      const userProfile = await this.getUserProfile(userId);

      // 4. Get agent state
      const agentState = await this.getAgentState(userId);

      // 5. Detect context clues from message
      const contextClues = this.extractContextClues(currentMessage);

      // 6. Build enriched context
      const context = {
        userId,
        conversationId,
        timestamp: new Date().toISOString(),

        // Immediate context
        currentMessage,
        senderName: metadata.senderName || "User",
        messageSource: metadata.source || "unknown",

        // Conversation context
        recentHistory: conversationHistory.slice(-10), // Last 10 messages
        conversationSummary: this.summarizeConversation(conversationHistory),
        isFirstMessage: conversationHistory.length === 0,
        conversationLength: conversationHistory.length,

        // Memory context
        relevantMemories: this.findRelevantMemories(memories, currentMessage),
        topMemories: memories.slice(0, 5),

        // User context
        userProfile,
        userTone: userProfile?.communicationProfile?.tone || "neutral",
        userStyle: userProfile?.styleSummary || "neutral",

        // Agent context
        agentBrain: agentState?.brain,
        agentVoice: agentState?.voice,
        agentMemory: agentState?.memory,

        // Contextual clues
        contextClues,
        urgency: contextClues.urgency,
        sentiment: contextClues.sentiment,

        // Decision factors
        shouldReply: true,
        confidence: 0.8
      };

      return context;
    } catch (error) {
      throw createHttpError(`Failed to build context: ${error.message}`, 500);
    }
  }

  /**
   * Get recent conversation history
   */
  async getConversationHistory(userId, conversationId) {
    const conversations = await readCollection("conversations");
    const conversation = conversations.find(
      (c) => c.id === conversationId && c.userId === userId
    );

    if (!conversation) {
      return [];
    }

    return conversation.messages.map((msg) => ({
      role: msg.role,
      text: msg.text,
      timestamp: msg.createdAt,
      source: msg.source
    }));
  }

  /**
   * Get user's long-term memory
   */
  async getUserMemories(userId) {
    const memories = await readCollection("agentMemories");
    return memories
      .filter((m) => m.userId === userId)
      .sort((a, b) => b.importance - a.importance);
  }

  /**
   * Get user profile
   */
  async getUserProfile(userId) {
    const users = await readCollection("users");
    return users.find((u) => u.id === userId);
  }

  /**
   * Get agent state
   */
  async getAgentState(userId) {
    const agents = await readCollection("agents");
    return agents.find((a) => a.userId === userId);
  }

  /**
   * Extract context clues from message
   */
  extractContextClues(message) {
    const lower = message.toLowerCase();

    // Detect urgency markers
    const urgencyMarkers = ["urgent", "asap", "help", "emergency", "now", "!!!"];
    const urgency = urgencyMarkers.some((m) => lower.includes(m)) ? "high" : "normal";

    // Detect sentiment
    let sentiment = "neutral";
    const negativeWords = ["bad", "hate", "terrible", "awful", "wrong"];
    const positiveWords = ["good", "love", "awesome", "great", "perfect"];
    const negativeCount = negativeWords.filter((w) => lower.includes(w)).length;
    const positiveCount = positiveWords.filter((w) => lower.includes(w)).length;

    if (negativeCount > positiveCount) {
      sentiment = "negative";
    } else if (positiveCount > negativeCount) {
      sentiment = "positive";
    }

    // Detect message type
    let messageType = "statement";
    if (message.trim().endsWith("?")) messageType = "question";
    else if (message.trim().endsWith("!")) messageType = "exclamation";
    else if (lower.startsWith("please") || lower.startsWith("can you")) messageType = "request";

    // Detect key topics
    const topics = this.extractTopics(message);

    return {
      urgency,
      sentiment,
      messageType,
      topics,
      hasEmojis: /[\u{1F300}-\u{1F9FF}]/u.test(message),
      allCaps: message === message.toUpperCase() && message.length > 3,
      punctuation: (message.match(/[!?]/g) || []).length
    };
  }

  /**
   * Extract topics from message
   */
  extractTopics(message) {
    const topicKeywords = [
      { topic: "technical", keywords: ["error", "bug", "crash", "code", "api"] },
      { topic: "emotional", keywords: ["feel", "sad", "happy", "angry", "love"] },
      { topic: "planning", keywords: ["tomorrow", "next week", "schedule", "plan"] },
      { topic: "urgent", keywords: ["urgent", "asap", "emergency", "help"] }
    ];

    const topics = [];
    topicKeywords.forEach(({ topic, keywords }) => {
      if (keywords.some((k) => message.toLowerCase().includes(k))) {
        topics.push(topic);
      }
    });

    return topics;
  }

  /**
   * Summarize conversation
   */
  summarizeConversation(history) {
    if (history.length === 0) {
      return "No conversation history";
    }

    const assistantMessages = history.filter((m) => m.role === "assistant");
    const userMessages = history.filter((m) => m.role !== "assistant");

    return {
      totalMessages: history.length,
      userMessages: userMessages.length,
      assistantMessages: assistantMessages.length,
      lastMessage: history[history.length - 1]?.text || "",
      firstMessage: history[0]?.text || "",
      topicShift: this.detectTopicShift(history)
    };
  }

  /**
   * Detect if conversation topic has shifted
   */
  detectTopicShift(history) {
    if (history.length < 4) return false;

    const recent = history.slice(-2).map((m) => this.extractTopics(m.text));
    const previous = history.slice(-4, -2).map((m) => this.extractTopics(m.text));

    const recentTopics = new Set(recent.flat());
    const previousTopics = new Set(previous.flat());

    // Check if topics are completely different
    const overlap = [...recentTopics].filter((t) => previousTopics.has(t)).length;
    return overlap === 0 && recentTopics.size > 0;
  }

  /**
   * Find relevant memories for current message
   */
  findRelevantMemories(allMemories, currentMessage) {
    const messageWords = currentMessage.toLowerCase().split(/\s+/);
    const scored = allMemories.map((memory) => {
      const memoryWords = memory.content.toLowerCase().split(/\s+/);
      const matchingWords = messageWords.filter((w) =>
        memoryWords.some((mw) => mw.includes(w) || w.includes(mw))
      ).length;

      return {
        ...memory,
        relevanceScore: (matchingWords / Math.max(messageWords.length, 1)) + memory.importance
      };
    });

    return scored
      .sort((a, b) => b.relevanceScore - a.relevanceScore)
      .slice(0, 5);
  }

  /**
   * Format context for AI prompt
   */
  formatForPrompt(context) {
    let prompt = "";

    // User style
    if (context.userStyle) {
      prompt += `User communication style: ${context.userStyle}\n`;
    }

    // Recent conversation
    if (context.recentHistory.length > 0) {
      prompt += `\nRecent conversation:\n`;
      context.recentHistory.slice(-5).forEach((msg) => {
        const role = msg.role === "assistant" ? "AI" : "User";
        prompt += `${role}: ${msg.text}\n`;
      });
    }

    // Relevant memories
    if (context.relevantMemories.length > 0) {
      prompt += `\nRelevant facts about user:\n`;
      context.relevantMemories.forEach((mem) => {
        prompt += `- ${mem.content}\n`;
      });
    }

    // Context clues
    if (context.contextClues.topics.length > 0) {
      prompt += `\nCurrent topics: ${context.contextClues.topics.join(", ")}\n`;
    }

    prompt += `\nCurrent message urgency: ${context.urgency}\n`;
    prompt += `Sentiment: ${context.contextClues.sentiment}\n`;

    return prompt;
  }
}

module.exports = new ContextBuilder();
