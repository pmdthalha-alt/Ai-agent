const crypto = require("crypto");
const { readCollection, writeCollection } = require("../database/jsonStore");
const logger = require("../utils/logger");
const { createHttpError } = require("../utils/http");

/**
 * Personality Service - Manages user communication profiles
 * Tracks and learns how a user communicates
 */

class PersonalityService {
  /**
   * Build or retrieve user personality profile
   */
  async getProfile(userId) {
    const users = await readCollection("users");
    const user = users.find((u) => u.id === userId);

    if (!user) {
      throw createHttpError("User not found", 404);
    }

    return user.personalityProfile || this.createDefaultProfile();
  }

  /**
   * Create default personality profile
   */
  createDefaultProfile() {
    return {
      tone: "neutral", // casual, professional, warm, formal
      slangLevel: 0.5, // 0-1: how much slang
      messageLengthPref: "medium", // short, medium, long
      humorLevel: 0.5, // 0-1: how funny
      responsiveness: 0.7, // 0-1: how quick to respond
      formality: 0.5, // 0-1: how formal
      emotionality: 0.5, // 0-1: how emotional
      directness: 0.7, // 0-1: how direct
      
      // Learned patterns
      commonPhrases: [],
      typicalResponseTime: 3000, // ms
      activeHours: { start: 8, end: 22 }, // 24h format
      
      // Relationship contexts
      relationships: {}, // personId -> interaction style
      
      // Updated tracking
      lastUpdated: new Date().toISOString(),
      samplesCollected: 0
    };
  }

  /**
   * Learn from user messages to build profile
   */
  async learnFromMessage(userId, messageText, metadata = {}) {
    const users = await readCollection("users");
    const userIndex = users.findIndex((u) => u.id === userId);

    if (userIndex === -1) {
      throw createHttpError("User not found", 404);
    }

    const user = users[userIndex];
    const profile = user.personalityProfile || this.createDefaultProfile();

    // Analyze message
    const analysis = this.analyzeMessage(messageText);

    // Update profile with learned data
    profile.slangLevel = this.updateMetric(
      profile.slangLevel,
      analysis.slangScore,
      profile.samplesCollected
    );
    profile.messageLengthPref = this.getMessageLength(messageText);
    profile.humorLevel = this.updateMetric(
      profile.humorLevel,
      analysis.humorScore,
      profile.samplesCollected
    );
    profile.formality = this.updateMetric(
      profile.formality,
      analysis.formalityScore,
      profile.samplesCollected
    );
    profile.emotionality = this.updateMetric(
      profile.emotionality,
      analysis.emotionalityScore,
      profile.samplesCollected
    );

    // Track common phrases
    if (analysis.keyPhrases.length > 0) {
      profile.commonPhrases = [
        ...new Set([...profile.commonPhrases, ...analysis.keyPhrases])
      ].slice(-20);
    }

    profile.samplesCollected += 1;
    profile.lastUpdated = new Date().toISOString();

    user.personalityProfile = profile;
    await writeCollection("users", users);

    await logger.info("Personality learned", {
      userId,
      slangLevel: profile.slangLevel,
      humorLevel: profile.humorLevel
    });

    return profile;
  }

  /**
   * Analyze message for personality traits
   */
  analyzeMessage(text) {
    const lower = text.toLowerCase();

    // Detect slang (informal language indicators)
    const slangPatterns = [/\byou're\b/, /\bgotta\b/, /\bwanna\b/, /\b[Ll]ol\b/, /\bbtw\b/, /\bfyi\b/];
    const slangScore = slangPatterns.filter((p) => p.test(lower)).length / 5;

    // Detect humor (exclamation marks, emoji-like patterns, jokes)
    const humorScore = (text.match(/!/g) || []).length / Math.max(text.length / 50, 1);

    // Detect formality (complex words, punctuation)
    const formalityScore = (text.match(/\b[A-Z][a-z]{4,}\b/g) || []).length / Math.max(text.length / 100, 1);

    // Detect emotionality (all caps, multiple punctuation, emotional words)
    const emotionalWords = ["love", "hate", "amazing", "terrible", "horrible", "wonderful"];
    const emotionalityScore = emotionalWords.filter((w) => lower.includes(w)).length / 5;

    // Extract key phrases (2-3 word sequences)
    const words = text.split(/\s+/);
    const keyPhrases = [];
    for (let i = 0; i < words.length - 1; i++) {
      if (words[i].length > 3) {
        keyPhrases.push(`${words[i]} ${words[i + 1]}`);
      }
    }

    return {
      slangScore: Math.min(slangScore, 1),
      humorScore: Math.min(humorScore, 1),
      formalityScore: Math.min(formalityScore, 1),
      emotionalityScore: Math.min(emotionalityScore, 1),
      keyPhrases: keyPhrases.slice(0, 5)
    };
  }

  /**
   * Update metric using exponential moving average
   */
  updateMetric(current, newValue, samplesCollected) {
    const alpha = 1 / (samplesCollected + 2); // Weight for new data
    return current * (1 - alpha) + newValue * alpha;
  }

  /**
   * Determine message length preference
   */
  getMessageLength(text) {
    const words = text.split(/\s+/).length;
    if (words < 10) return "short";
    if (words < 50) return "medium";
    return "long";
  }

  /**
   * Generate response based on profile
   */
  generateResponseStyle(profile, baseResponse) {
    let response = baseResponse;

    // Apply formality level
    if (profile.formality < 0.3) {
      // Make very casual
      response = response.replace(/you are/gi, "you're").replace(/do not/gi, "don't");
    }

    // Apply humor level
    if (profile.humorLevel > 0.7) {
      // Add light humor
      const humorTags = ["😄", "😊", "👍"];
      if (Math.random() > 0.7) {
        response += ` ${humorTags[Math.floor(Math.random() * humorTags.length)]}`;
      }
    }

    // Apply message length preference
    if (profile.messageLengthPref === "short" && response.length > 200) {
      response = response.substring(0, 150) + "...";
    }

    return response;
  }

  /**
   * Get relationship-specific style
   */
  getRelationshipStyle(profile, relationshipId) {
    return (
      profile.relationships?.[relationshipId] || {
        tone: profile.tone,
        formality: profile.formality,
        warmth: 0.5
      }
    );
  }

  /**
   * Update relationship interaction style
   */
  async updateRelationshipStyle(userId, relationshipId, styleUpdate) {
    const users = await readCollection("users");
    const userIndex = users.findIndex((u) => u.id === userId);

    if (userIndex === -1) {
      throw createHttpError("User not found", 404);
    }

    const user = users[userIndex];
    const profile = user.personalityProfile || this.createDefaultProfile();

    profile.relationships = profile.relationships || {};
    profile.relationships[relationshipId] = {
      ...profile.relationships[relationshipId],
      ...styleUpdate,
      lastInteraction: new Date().toISOString()
    };

    user.personalityProfile = profile;
    await writeCollection("users", users);

    return profile.relationships[relationshipId];
  }
}

module.exports = new PersonalityService();
