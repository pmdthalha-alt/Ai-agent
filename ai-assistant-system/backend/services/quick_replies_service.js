/**
 * Quick Replies Service - Save and reuse response templates
 */

const logger = require('../utils/logger');

class QuickRepliesService {
  constructor() {
    this.quickReplies = new Map();
    this.categories = new Map();
    this.usageStats = new Map();
  }

  /**
   * Create a quick reply template
   */
  async createQuickReply(replyConfig) {
    try {
      const replyId = `qr_${Date.now()}`;
      
      const reply = {
        id: replyId,
        title: replyConfig.title,
        content: replyConfig.content,
        category: replyConfig.category || 'general',
        keywords: replyConfig.keywords || [],
        variables: this.extractVariables(replyConfig.content),
        createdAt: new Date(),
        usageCount: 0,
        lastUsed: null,
      };

      this.quickReplies.set(replyId, reply);
      this.updateCategory(replyConfig.category);

      logger.info(`Quick reply created`, { replyId, title: replyConfig.title });
      return { success: true, replyId, reply };
    } catch (error) {
      logger.error(`Failed to create quick reply`, { error: error.message });
      throw error;
    }
  }

  /**
   * Extract variables from template
   */
  extractVariables(content) {
    const regex = /\{(\w+)\}/g;
    const variables = [];
    let match;

    while ((match = regex.exec(content)) !== null) {
      variables.push(match[1]);
    }

    return variables;
  }

  /**
   * Use a quick reply
   */
  async useQuickReply(replyId, variables = {}) {
    try {
      const reply = this.quickReplies.get(replyId);
      if (!reply) {
        throw new Error(`Quick reply not found: ${replyId}`);
      }

      let content = reply.content;

      // Replace variables
      Object.entries(variables).forEach(([key, value]) => {
        content = content.replace(new RegExp(`\\{${key}\\}`, 'g'), value);
      });

      reply.usageCount++;
      reply.lastUsed = new Date();

      this.recordUsage(replyId);

      logger.info(`Quick reply used`, { replyId, title: reply.title });
      return {
        success: true,
        replyId,
        content,
        usedAt: new Date(),
      };
    } catch (error) {
      logger.error(`Failed to use quick reply`, { error: error.message });
      throw error;
    }
  }

  /**
   * Get all quick replies by category
   */
  getByCategory(category) {
    return Array.from(this.quickReplies.values())
      .filter(reply => reply.category === category);
  }

  /**
   * Search quick replies
   */
  searchQuickReplies(query) {
    const results = [];

    this.quickReplies.forEach((reply, replyId) => {
      const titleMatch = reply.title.toLowerCase().includes(query.toLowerCase());
      const contentMatch = reply.content.toLowerCase().includes(query.toLowerCase());
      const keywordsMatch = reply.keywords.some(kw =>
        kw.toLowerCase().includes(query.toLowerCase())
      );

      if (titleMatch || contentMatch || keywordsMatch) {
        results.push(reply);
      }
    });

    return results;
  }

  /**
   * Get all quick replies
   */
  getAllQuickReplies() {
    return Array.from(this.quickReplies.values());
  }

  /**
   * Update a quick reply
   */
  async updateQuickReply(replyId, updates) {
    try {
      const reply = this.quickReplies.get(replyId);
      if (!reply) {
        throw new Error(`Quick reply not found: ${replyId}`);
      }

      Object.assign(reply, updates);
      reply.updatedAt = new Date();

      logger.info(`Quick reply updated`, { replyId });
      return { success: true, reply };
    } catch (error) {
      logger.error(`Failed to update quick reply`, { error: error.message });
      throw error;
    }
  }

  /**
   * Delete a quick reply
   */
  async deleteQuickReply(replyId) {
    try {
      this.quickReplies.delete(replyId);
      this.usageStats.delete(replyId);

      logger.info(`Quick reply deleted`, { replyId });
      return { success: true };
    } catch (error) {
      logger.error(`Failed to delete quick reply`, { error: error.message });
      throw error;
    }
  }

  /**
   * Update category
   */
  updateCategory(categoryName) {
    if (!this.categories.has(categoryName)) {
      this.categories.set(categoryName, {
        name: categoryName,
        repliesCount: 0,
        createdAt: new Date(),
      });
    }
  }

  /**
   * Record usage for analytics
   */
  recordUsage(replyId) {
    const stats = this.usageStats.get(replyId) || {
      replyId,
      usageCount: 0,
      lastUsedAt: null,
    };

    stats.usageCount++;
    stats.lastUsedAt = new Date();

    this.usageStats.set(replyId, stats);
  }

  /**
   * Get usage statistics
   */
  getUsageStats() {
    return Array.from(this.usageStats.values())
      .sort((a, b) => b.usageCount - a.usageCount);
  }

  /**
   * Get most used replies
   */
  getMostUsed(limit = 10) {
    return this.getUsageStats().slice(0, limit);
  }
}

module.exports = new QuickRepliesService();
