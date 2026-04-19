/**
 * Advanced Search Service - Full-text search across all conversations
 */

const logger = require('../utils/logger');

class AdvancedSearchService {
  constructor() {
    this.searchIndex = new Map();
    this.filters = new Map();
    this.savedSearches = new Map();
  }

  /**
   * Index a conversation for search
   */
  async indexConversation(conversationId, messages) {
    try {
      const index = {
        conversationId,
        messageCount: messages.length,
        content: messages.map(m => m.text).join(' '),
        terms: this.extractTerms(messages),
        metadata: this.extractMetadata(messages),
        indexedAt: new Date(),
      };

      this.searchIndex.set(conversationId, index);
      logger.info(`Conversation indexed for search`, { conversationId, messageCount: messages.length });
      return { success: true, conversationId };
    } catch (error) {
      logger.error(`Failed to index conversation`, { error: error.message });
      throw error;
    }
  }

  /**
   * Extract searchable terms from messages
   */
  extractTerms(messages) {
    const terms = new Set();
    messages.forEach(message => {
      if (message.text) {
        const words = message.text.toLowerCase().split(/\s+/);
        words.forEach(word => {
          if (word.length > 2) terms.add(word.replace(/[^\w]/g, ''));
        });
      }
    });
    return Array.from(terms);
  }

  /**
   * Extract metadata for filtering
   */
  extractMetadata(messages) {
    return {
      dates: messages.map(m => new Date(m.timestamp).toISOString().split('T')[0]),
      senders: [...new Set(messages.map(m => m.sender))],
      sentiment: messages.map(m => m.sentiment || 'neutral'),
      intents: messages.map(m => m.intent || 'unknown'),
    };
  }

  /**
   * Search conversations
   */
  async search(query, filters = {}) {
    try {
      const results = [];

      this.searchIndex.forEach((index, conversationId) => {
        const matchScore = this.calculateMatchScore(query, index, filters);
        if (matchScore > 0) {
          results.push({
            conversationId,
            matchScore,
            relevance: (matchScore / 100 * 100).toFixed(2),
            messageCount: index.messageCount,
            indexedAt: index.indexedAt,
          });
        }
      });

      // Sort by relevance
      results.sort((a, b) => b.matchScore - a.matchScore);

      logger.info(`Search executed`, { query, resultsCount: results.length });
      return {
        query,
        resultCount: results.length,
        results: results.slice(0, 50),
        executedAt: new Date(),
      };
    } catch (error) {
      logger.error(`Search failed`, { error: error.message });
      throw error;
    }
  }

  /**
   * Calculate match score
   */
  calculateMatchScore(query, index, filters) {
    let score = 0;
    const queryTerms = query.toLowerCase().split(/\s+/);

    // Term matching
    queryTerms.forEach(term => {
      if (index.terms.includes(term)) {
        score += 10;
      }
    });

    // Filter application
    if (filters.startDate && filters.endDate) {
      const matchingDates = index.metadata.dates.filter(d =>
        d >= filters.startDate && d <= filters.endDate
      );
      if (matchingDates.length > 0) {
        score += 5;
      }
    }

    if (filters.sender && index.metadata.senders.includes(filters.sender)) {
      score += 10;
    }

    if (filters.sentiment && index.metadata.sentiment.includes(filters.sentiment)) {
      score += 5;
    }

    return score;
  }

  /**
   * Save a search for later
   */
  async saveSearch(searchName, query, filters) {
    try {
      const searchId = `search_${Date.now()}`;
      
      const saved = {
        id: searchId,
        name: searchName,
        query,
        filters,
        createdAt: new Date(),
        executionCount: 0,
      };

      this.savedSearches.set(searchId, saved);
      logger.info(`Search saved`, { searchId, searchName });
      return { success: true, searchId };
    } catch (error) {
      logger.error(`Failed to save search`, { error: error.message });
      throw error;
    }
  }

  /**
   * Get saved searches
   */
  getSavedSearches() {
    return Array.from(this.savedSearches.values());
  }

  /**
   * Execute saved search
   */
  async executeSavedSearch(searchId) {
    try {
      const saved = this.savedSearches.get(searchId);
      if (!saved) {
        throw new Error(`Saved search not found: ${searchId}`);
      }

      saved.executionCount++;
      saved.lastExecuted = new Date();

      const results = await this.search(saved.query, saved.filters);
      return results;
    } catch (error) {
      logger.error(`Failed to execute saved search`, { error: error.message });
      throw error;
    }
  }

  /**
   * Advanced filters
   */
  async applyAdvancedFilters(conversationIds, filters) {
    try {
      let filtered = conversationIds;

      if (filters.dateRange) {
        filtered = filtered.filter(id => {
          const index = this.searchIndex.get(id);
          return index && index.metadata.dates.some(d =>
            d >= filters.dateRange.start && d <= filters.dateRange.end
          );
        });
      }

      if (filters.sentiment) {
        filtered = filtered.filter(id => {
          const index = this.searchIndex.get(id);
          return index && index.metadata.sentiment.includes(filters.sentiment);
        });
      }

      if (filters.intent) {
        filtered = filtered.filter(id => {
          const index = this.searchIndex.get(id);
          return index && index.metadata.intents.includes(filters.intent);
        });
      }

      return filtered;
    } catch (error) {
      logger.error(`Failed to apply filters`, { error: error.message });
      throw error;
    }
  }
}

module.exports = new AdvancedSearchService();
