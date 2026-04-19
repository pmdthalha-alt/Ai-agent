const { readCollection, writeCollection } = require("../database/jsonStore");
const logger = require("../utils/logger");
const aiEngine = require("./ai_engine");

/**
 * Automation Service
 * Runs background processes for continuous AI operation
 */

class AutomationService {
  constructor() {
    this.isRunning = false;
    this.checkInterval = 5000; // Check every 5 seconds
    this.timers = {};
  }

  /**
   * Start automation loop
   */
  async start() {
    if (this.isRunning) {
      await logger.warn("Automation already running");
      return;
    }

    this.isRunning = true;
    await logger.info("Automation started");

    // Main automation loop
    this.timers.main = setInterval(async () => {
      try {
        await this.runAutomationCycle();
      } catch (error) {
        await logger.error("Automation cycle error", { error: error.message });
      }
    }, this.checkInterval);

    // Consolidate memories every hour
    this.timers.consolidate = setInterval(async () => {
      try {
        await this.consolidateAllMemories();
      } catch (error) {
        await logger.error("Memory consolidation error", { error: error.message });
      }
    }, 60 * 60 * 1000);

    // Clean up old data every 6 hours
    this.timers.cleanup = setInterval(async () => {
      try {
        await this.cleanupOldData();
      } catch (error) {
        await logger.error("Cleanup error", { error: error.message });
      }
    }, 6 * 60 * 60 * 1000);
  }

  /**
   * Stop automation
   */
  async stop() {
    if (!this.isRunning) {
      await logger.warn("Automation not running");
      return;
    }

    Object.values(this.timers).forEach((timer) => clearInterval(timer));
    this.timers = {};
    this.isRunning = false;

    await logger.info("Automation stopped");
  }

  /**
   * Main automation cycle
   */
  async runAutomationCycle() {
    // 1. Check for pending messages
    const pendingMessages = await this.checkPendingMessages();

    // 2. Process each pending message
    for (const message of pendingMessages) {
      try {
        await this.processMessage(message);
      } catch (error) {
        await logger.error("Failed to process pending message", {
          messageId: message.id,
          error: error.message
        });
      }
    }

    // 3. Check for scheduled actions
    const scheduledActions = await this.checkScheduledActions();
    for (const action of scheduledActions) {
      try {
        await this.executeScheduledAction(action);
      } catch (error) {
        await logger.error("Failed to execute scheduled action", {
          actionId: action.id,
          error: error.message
        });
      }
    }

    // 4. Update system state
    await this.updateSystemState();

    // 5. Check for learning opportunities
    await this.identifyLearningOpportunities();
  }

  /**
   * Check for pending messages
   */
  async checkPendingMessages() {
    const system = await readCollection("system");
    const systemState = system[0] || {};

    if (!systemState.pendingMessages || systemState.pendingMessages.length === 0) {
      return [];
    }

    // Return pending messages that haven't been processed
    return systemState.pendingMessages.filter((m) => !m.processed);
  }

  /**
   * Process a pending message
   */
  async processMessage(message) {
    const { userId, conversationId, text, source, metadata } = message;

    // Build context and get AI response
    const response = await aiEngine.respond({
      userId,
      conversationId,
      input: text,
      metadata: {
        source,
        ...metadata
      }
    });

    // Mark as processed
    const system = await readCollection("system");
    const systemState = system[0] || {};

    if (systemState.pendingMessages) {
      const msg = systemState.pendingMessages.find((m) => m.id === message.id);
      if (msg) {
        msg.processed = true;
        msg.processedAt = new Date().toISOString();
        msg.response = response;
        await writeCollection("system", system);
      }
    }

    await logger.info("Message processed by automation", {
      userId,
      source,
      hasResponse: !!response
    });

    return response;
  }

  /**
   * Check for scheduled actions
   */
  async checkScheduledActions() {
    const system = await readCollection("system");
    const systemState = system[0] || {};

    if (!systemState.scheduledActions || systemState.scheduledActions.length === 0) {
      return [];
    }

    const now = new Date();
    return systemState.scheduledActions.filter(
      (action) =>
        !action.executed &&
        new Date(action.scheduledTime) <= now
    );
  }

  /**
   * Execute a scheduled action
   */
  async executeScheduledAction(action) {
    const { userId, type, payload, id } = action;

    await logger.info("Executing scheduled action", { actionId: id, type });

    let result;
    switch (type) {
      case "send_reminder":
        result = await this.sendReminder(userId, payload);
        break;
      case "check_status":
        result = await this.checkUserStatus(userId);
        break;
      case "learn_from_conversation":
        result = await this.learnFromConversation(userId, payload);
        break;
      case "optimize_profile":
        result = await this.optimizeUserProfile(userId);
        break;
      default:
        result = null;
    }

    // Mark as executed
    const system = await readCollection("system");
    const systemState = system[0] || {};
    if (systemState.scheduledActions) {
      const act = systemState.scheduledActions.find((a) => a.id === id);
      if (act) {
        act.executed = true;
        act.executedAt = new Date().toISOString();
        act.result = result;
        await writeCollection("system", system);
      }
    }

    return result;
  }

  /**
   * Send reminder to user
   */
  async sendReminder(userId, payload) {
    const { title, message, priority } = payload;

    // Add to pending messages for user
    const users = await readCollection("users");
    const user = users.find((u) => u.id === userId);

    if (!user) return null;

    user.reminders = user.reminders || [];
    user.reminders.push({
      id: `reminder_${Date.now()}`,
      title,
      message,
      priority: priority || "normal",
      createdAt: new Date().toISOString(),
      read: false
    });

    await writeCollection("users", users);

    await logger.info("Reminder sent", { userId, title });
    return { sent: true, reminderId: user.reminders[user.reminders.length - 1].id };
  }

  /**
   * Check user status
   */
  async checkUserStatus(userId) {
    const users = await readCollection("users");
    const user = users.find((u) => u.id === userId);

    if (!user) return null;

    const status = {
      userId,
      active: user.lastActive ? Date.now() - new Date(user.lastActive).getTime() < 3600000 : false,
      lastActive: user.lastActive,
      conversationCount: user.conversationCount || 0,
      daysSinceJoin: Math.floor((Date.now() - new Date(user.createdAt).getTime()) / (24 * 60 * 60 * 1000))
    };

    return status;
  }

  /**
   * Learn from conversation
   */
  async learnFromConversation(userId, payload) {
    const { conversationId } = payload;

    const conversations = await readCollection("conversations");
    const conversation = conversations.find(
      (c) => c.id === conversationId && c.userId === userId
    );

    if (!conversation) return null;

    // Extract learnings from conversation
    const learnings = {
      messageCount: conversation.messages.length,
      duration: new Date(conversation.updatedAt) - new Date(conversation.createdAt),
      topics: this.extractConversationTopics(conversation.messages)
    };

    await logger.info("Learned from conversation", { userId, conversationId, learnings });
    return learnings;
  }

  /**
   * Optimize user profile based on patterns
   */
  async optimizeUserProfile(userId) {
    const users = await readCollection("users");
    const user = users.find((u) => u.id === userId);

    if (!user) return null;

    // Analyze user behavior
    const conversations = await readCollection("conversations");
    const userConversations = conversations.filter((c) => c.userId === userId);

    const optimization = {
      totalConversations: userConversations.length,
      avgMessagesPerConversation: userConversations.length > 0
        ? userConversations.reduce((sum, c) => sum + c.messages.length, 0) / userConversations.length
        : 0,
      recommendations: []
    };

    // Add recommendations
    if (optimization.totalConversations < 5) {
      optimization.recommendations.push("More conversations needed for better learning");
    }

    user.profileOptimization = optimization;
    await writeCollection("users", users);

    await logger.info("Profile optimized", { userId, optimization });
    return optimization;
  }

  /**
   * Consolidate all user memories
   */
  async consolidateAllMemories() {
    const users = await readCollection("users");

    for (const user of users) {
      try {
        // Consolidate each user's memories
        const memoryEngine = require("./memory_engine_advanced");
        await memoryEngine.consolidateMemories(user.id);
      } catch (error) {
        await logger.error("Failed to consolidate memories", {
          userId: user.id,
          error: error.message
        });
      }
    }

    await logger.info("All memories consolidated");
  }

  /**
   * Clean up old data
   */
  async cleanupOldData() {
    const retentionDays = 30;
    const cutoffTime = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000);

    // Clean old conversations
    let conversations = await readCollection("conversations");
    conversations = conversations.filter((c) => new Date(c.createdAt) > cutoffTime);
    await writeCollection("conversations", conversations);

    // Clean old logs
    let logs = await readCollection("logs");
    logs = logs.filter((l) => new Date(l.timestamp) > cutoffTime);
    await writeCollection("logs", logs);

    await logger.info("Old data cleaned", { retentionDays });
  }

  /**
   * Update system state
   */
  async updateSystemState() {
    const system = await readCollection("system");
    const systemState = system[0] || {};

    systemState.lastAutomationCycle = new Date().toISOString();
    systemState.isAutomationRunning = this.isRunning;
    systemState.processingMessages = this.checkPendingMessages().length;

    system[0] = systemState;
    await writeCollection("system", system);
  }

  /**
   * Identify learning opportunities
   */
  async identifyLearningOpportunities() {
    const conversations = await readCollection("conversations");
    const opportunities = [];

    conversations.forEach((conv) => {
      // Find conversations with high engagement
      if (conv.messages.length > 10) {
        opportunities.push({
          type: "high_engagement",
          conversationId: conv.id,
          messageCount: conv.messages.length
        });
      }

      // Find conversations with sentiment changes
      const sentiments = conv.messages.map((m) => this.detectSentiment(m.text));
      if (new Set(sentiments).size > 1) {
        opportunities.push({
          type: "sentiment_change",
          conversationId: conv.id
        });
      }
    });

    await logger.info("Learning opportunities identified", {
      count: opportunities.length
    });

    return opportunities;
  }

  /**
   * Detect sentiment
   */
  detectSentiment(text) {
    const positive = ["good", "great", "awesome", "love", "happy"];
    const negative = ["bad", "terrible", "hate", "sad", "angry"];

    const positiveCount = positive.filter((w) => text.toLowerCase().includes(w)).length;
    const negativeCount = negative.filter((w) => text.toLowerCase().includes(w)).length;

    if (positiveCount > negativeCount) return "positive";
    if (negativeCount > positiveCount) return "negative";
    return "neutral";
  }

  /**
   * Extract conversation topics
   */
  extractConversationTopics(messages) {
    const topics = {};

    messages.forEach((msg) => {
      const words = msg.text.toLowerCase().split(/\s+/);
      words.forEach((word) => {
        if (word.length > 4) {
          topics[word] = (topics[word] || 0) + 1;
        }
      });
    });

    return Object.entries(topics)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 5)
      .map(([topic]) => topic);
  }

  /**
   * Add pending message
   */
  async addPendingMessage(userId, conversationId, text, metadata = {}) {
    const system = await readCollection("system");
    const systemState = system[0] || {};

    systemState.pendingMessages = systemState.pendingMessages || [];
    systemState.pendingMessages.push({
      id: `msg_${Date.now()}`,
      userId,
      conversationId,
      text,
      metadata,
      createdAt: new Date().toISOString(),
      processed: false
    });

    system[0] = systemState;
    await writeCollection("system", system);

    await logger.info("Pending message added", { userId });
  }

  /**
   * Schedule action
   */
  async scheduleAction(userId, type, payload, scheduledTime) {
    const system = await readCollection("system");
    const systemState = system[0] || {};

    systemState.scheduledActions = systemState.scheduledActions || [];
    systemState.scheduledActions.push({
      id: `action_${Date.now()}`,
      userId,
      type,
      payload,
      scheduledTime,
      createdAt: new Date().toISOString(),
      executed: false
    });

    system[0] = systemState;
    await writeCollection("system", system);

    await logger.info("Action scheduled", { userId, type, scheduledTime });
  }

  /**
   * Get status
   */
  getStatus() {
    return {
      isRunning: this.isRunning,
      checkInterval: this.checkInterval,
      activeTimers: Object.keys(this.timers).length
    };
  }
}

module.exports = new AutomationService();
