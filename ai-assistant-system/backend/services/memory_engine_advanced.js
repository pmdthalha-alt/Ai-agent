const { readCollection, writeCollection } = require("../database/jsonStore");
const { createHttpError } = require("../utils/http");
const logger = require("../utils/logger");

/**
 * Advanced Memory Engine with 3-Layer Memory System
 * Short-term, Long-term, and Relationship memory
 */

class AdvancedMemoryEngine {
  /**
   * Store memory in appropriate layer
   */
  async storeMemory(userId, memoryData) {
    const { content, type, importance = 0.5, duration = "long-term", relationshipId = null } = memoryData;

    const memory = {
      id: `mem_${Date.now()}`,
      userId,
      content,
      type, // fact, behavior_pattern, preference, interaction_style
      importance,
      duration,
      relationshipId,
      layer: this.determineLayer(duration, relationshipId),
      createdAt: new Date().toISOString(),
      accessCount: 0,
      lastAccessed: new Date().toISOString(),
      confidence: 0.8
    };

    const memories = await readCollection("agentMemories");
    memories.push(memory);
    await writeCollection("agentMemories", memories);

    await logger.info("Memory stored", { userId, layer: memory.layer, type });
    return memory;
  }

  /**
   * Determine which memory layer to use
   */
  determineLayer(duration, relationshipId) {
    if (relationshipId) return "relationship";
    if (duration === "short-term") return "short-term";
    return "long-term";
  }

  /**
   * Get short-term memory (recent messages, current context)
   */
  async getShortTermMemory(userId, hoursBack = 1) {
    const memories = await readCollection("agentMemories");
    const cutoffTime = new Date(Date.now() - hoursBack * 60 * 60 * 1000);

    return memories.filter(
      (m) =>
        m.userId === userId &&
        m.layer === "short-term" &&
        new Date(m.createdAt) > cutoffTime
    );
  }

  /**
   * Get long-term memory (patterns, preferences, habits)
   */
  async getLongTermMemory(userId, limit = 20) {
    const memories = await readCollection("agentMemories");

    return memories
      .filter((m) => m.userId === userId && m.layer === "long-term")
      .sort((a, b) => (b.accessCount + b.importance) - (a.accessCount + a.importance))
      .slice(0, limit);
  }

  /**
   * Get relationship memory (how user interacts with specific people)
   */
  async getRelationshipMemory(userId, relationshipId) {
    const memories = await readCollection("agentMemories");

    return memories.filter(
      (m) =>
        m.userId === userId &&
        m.layer === "relationship" &&
        m.relationshipId === relationshipId
    );
  }

  /**
   * Learn behavior pattern from conversation
   */
  async learnBehaviorPattern(userId, conversationHistory) {
    const patterns = {
      responseTime: this.analyzeResponseTiming(conversationHistory),
      messageLength: this.analyzeMessageLength(conversationHistory),
      topicPreferences: this.analyzeTopicPreferences(conversationHistory),
      emotionalPatterns: this.analyzeEmotionalPatterns(conversationHistory),
      frequentPhrases: this.extractFrequentPhrases(conversationHistory)
    };

    // Store as long-term memory
    await this.storeMemory(userId, {
      content: `Behavior pattern: ${JSON.stringify(patterns)}`,
      type: "behavior_pattern",
      importance: 0.7,
      duration: "long-term"
    });

    return patterns;
  }

  /**
   * Analyze response timing patterns
   */
  analyzeResponseTiming(history) {
    const timings = [];

    for (let i = 1; i < history.length; i++) {
      const current = new Date(history[i].timestamp);
      const previous = new Date(history[i - 1].timestamp);
      const diff = current - previous;

      if (diff < 60000) {
        // Less than 1 minute
        timings.push(diff);
      }
    }

    if (timings.length === 0) return { avgMs: 3000, pattern: "moderate" };

    const avg = timings.reduce((a, b) => a + b, 0) / timings.length;
    const pattern = avg < 2000 ? "fast" : avg < 5000 ? "moderate" : "slow";

    return { avgMs: Math.round(avg), pattern };
  }

  /**
   * Analyze message length preferences
   */
  analyzeMessageLength(history) {
    const userMessages = history.filter((m) => m.role !== "assistant");
    const lengths = userMessages.map((m) => m.text.length);

    if (lengths.length === 0) return { avg: 50, pattern: "short" };

    const avg = lengths.reduce((a, b) => a + b, 0) / lengths.length;
    const pattern = avg < 50 ? "short" : avg < 200 ? "medium" : "long";

    return { avg: Math.round(avg), pattern };
  }

  /**
   * Analyze topic preferences
   */
  analyzeTopicPreferences(history) {
    const topics = {};

    history.forEach((msg) => {
      if (msg.role !== "assistant") {
        const msgTopics = this.extractTopics(msg.text);
        msgTopics.forEach((topic) => {
          topics[topic] = (topics[topic] || 0) + 1;
        });
      }
    });

    return Object.entries(topics)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 5)
      .map(([topic]) => topic);
  }

  /**
   * Extract topics from text
   */
  extractTopics(text) {
    const topicKeywords = {
      technical: ["code", "bug", "error", "api", "database"],
      emotional: ["feel", "happy", "sad", "angry", "love"],
      planning: ["tomorrow", "next week", "schedule", "plan"],
      work: ["job", "work", "project", "task", "meeting"],
      social: ["friend", "family", "people", "party", "event"]
    };

    const topics = [];
    Object.entries(topicKeywords).forEach(([topic, keywords]) => {
      if (keywords.some((k) => text.toLowerCase().includes(k))) {
        topics.push(topic);
      }
    });

    return topics;
  }

  /**
   * Analyze emotional patterns
   */
  analyzeEmotionalPatterns(history) {
    const emotionalWords = {
      positive: ["happy", "great", "awesome", "love", "perfect"],
      negative: ["sad", "bad", "hate", "terrible", "awful"],
      neutral: ["okay", "fine", "normal", "standard"]
    };

    const emotions = { positive: 0, negative: 0, neutral: 0 };

    history.forEach((msg) => {
      if (msg.role !== "assistant") {
        Object.entries(emotionalWords).forEach(([emotion, words]) => {
          if (words.some((w) => msg.text.toLowerCase().includes(w))) {
            emotions[emotion] += 1;
          }
        });
      }
    });

    const total = Object.values(emotions).reduce((a, b) => a + b, 0);
    return {
      dominant:
        emotions.positive > emotions.negative
          ? "positive"
          : emotions.negative > emotions.positive
          ? "negative"
          : "neutral",
      distribution: Object.fromEntries(
        Object.entries(emotions).map(([k, v]) => [k, ((v / total) * 100).toFixed(1) + "%"])
      )
    };
  }

  /**
   * Extract frequent phrases
   */
  extractFrequentPhrases(history) {
    const phrases = {};

    history.forEach((msg) => {
      if (msg.role !== "assistant") {
        const words = msg.text.split(/\s+/);

        for (let i = 0; i < words.length - 2; i++) {
          const phrase = `${words[i]} ${words[i + 1]} ${words[i + 2]}`;
          if (phrase.length > 5) {
            phrases[phrase] = (phrases[phrase] || 0) + 1;
          }
        }
      }
    });

    return Object.entries(phrases)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 10)
      .map(([phrase]) => phrase);
  }

  /**
   * Update relationship memory from interaction
   */
  async updateRelationshipMemory(userId, relationshipId, interactionData) {
    const content = `Interaction with ${relationshipId}: ${JSON.stringify(interactionData)}`;

    await this.storeMemory(userId, {
      content,
      type: "interaction_style",
      importance: 0.8,
      duration: "long-term",
      relationshipId
    });
  }

  /**
   * Consolidate short-term memories into long-term
   */
  async consolidateMemories(userId) {
    const shortTerm = await this.getShortTermMemory(userId, 24);
    const patterns = await this.learnBehaviorPattern(userId, []);

    // Archive old short-term memories
    const memories = await readCollection("agentMemories");
    const cutoffTime = new Date(Date.now() - 24 * 60 * 60 * 1000);

    const updated = memories.map((m) => {
      if (
        m.userId === userId &&
        m.layer === "short-term" &&
        new Date(m.createdAt) < cutoffTime
      ) {
        m.layer = "long-term";
        m.importance = Math.max(m.importance, 0.5);
      }
      return m;
    });

    await writeCollection("agentMemories", updated);
    await logger.info("Memories consolidated", { userId });
  }

  /**
   * Get memory summary for user
   */
  async getMemorySummary(userId) {
    const all = await readCollection("agentMemories");
    const userMemories = all.filter((m) => m.userId === userId);

    const shortTerm = userMemories.filter((m) => m.layer === "short-term");
    const longTerm = userMemories.filter((m) => m.layer === "long-term");
    const relationships = userMemories.filter((m) => m.layer === "relationship");

    return {
      total: userMemories.length,
      layers: {
        "short-term": shortTerm.length,
        "long-term": longTerm.length,
        relationship: relationships.length
      },
      topMemories: userMemories.sort((a, b) => b.importance - a.importance).slice(0, 5),
      types: Object.fromEntries(
        Object.entries(
          userMemories.reduce((acc, m) => {
            acc[m.type] = (acc[m.type] || 0) + 1;
            return acc;
          }, {})
        )
      )
    };
  }

  /**
   * Update memory access (reinforces important memories)
   */
  async updateMemoryAccess(memoryId) {
    const memories = await readCollection("agentMemories");
    const memory = memories.find((m) => m.id === memoryId);

    if (memory) {
      memory.accessCount += 1;
      memory.lastAccessed = new Date().toISOString();
      memory.confidence = Math.min(memory.confidence + 0.02, 1);
      await writeCollection("agentMemories", memories);
    }
  }
}

module.exports = new AdvancedMemoryEngine();
