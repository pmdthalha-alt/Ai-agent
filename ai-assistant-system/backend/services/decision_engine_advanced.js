const intentDetector = require("./intent_detector");
const { readCollection } = require("../database/jsonStore");
const logger = require("../utils/logger");

/**
 * Advanced Decision Engine
 * Makes intelligent decisions about responding, waiting, or ignoring messages
 */

class AdvancedDecisionEngine {
  constructor() {
    this.decisions = {
      RESPOND: "respond",
      WAIT: "wait",
      IGNORE: "ignore"
    };
  }

  /**
   * Make decision on whether to respond
   */
  async decide(context, conversationHistory) {
    try {
      // Calculate decision factors
      const factors = {
        urgency: this.evaluateUrgency(context),
        importance: this.evaluateImportance(context),
        relationship: this.evaluateRelationship(context),
        intent: this.evaluateIntent(context),
        timing: this.evaluateTiming(context, conversationHistory),
        attention: this.evaluateAttentionNeeded(context),
        relevance: this.evaluateRelevance(context)
      };

      // Calculate scores
      const respondScore = this.calculateRespondScore(factors);
      const waitScore = this.calculateWaitScore(factors);
      const ignoreScore = this.calculateIgnoreScore(factors);

      // Determine decision
      let decision;
      let reason;
      let confidence;

      if (respondScore > waitScore && respondScore > ignoreScore) {
        decision = this.decisions.RESPOND;
        reason = this.getRespondReason(factors);
        confidence = respondScore;
      } else if (waitScore > ignoreScore) {
        decision = this.decisions.WAIT;
        reason = this.getWaitReason(factors);
        confidence = waitScore;
      } else {
        decision = this.decisions.IGNORE;
        reason = this.getIgnoreReason(factors);
        confidence = ignoreScore;
      }

      const result = {
        decision,
        reason,
        confidence: Math.min(confidence, 1),
        factors,
        scores: {
          respond: respondScore,
          wait: waitScore,
          ignore: ignoreScore
        },
        suggestedTone: intentDetector.getSuggestedTone(context.contextClues.messageType),
        responseType: intentDetector.getResponseType(context.contextClues.messageType),
        priority: intentDetector.getPriority(context.intent?.primary || "unknown"),
        timestamp: new Date().toISOString()
      };

      await logger.info("Decision made", result);
      return result;
    } catch (error) {
      await logger.error("Decision error", { error: error.message });
      // Default to respond on error
      return {
        decision: this.decisions.RESPOND,
        reason: "Error in decision logic, defaulting to respond",
        confidence: 0.5,
        factors: {},
        scores: {}
      };
    }
  }

  /**
   * Evaluate urgency of message
   */
  evaluateUrgency(context) {
    let urgencyScore = 0;

    // Check explicit urgency markers
    if (context.contextClues.urgency === "high") {
      urgencyScore += 0.8;
    }

    // Check all caps (emergency signal)
    if (context.contextClues.allCaps) {
      urgencyScore += 0.6;
    }

    // Check multiple punctuation
    if (context.contextClues.punctuation > 2) {
      urgencyScore += 0.4;
    }

    // Check intent priority
    const intentPriority = intentDetector.getPriority(context.intent?.primary || "unknown");
    urgencyScore += (intentPriority / 10) * 0.4;

    return Math.min(urgencyScore, 1);
  }

  /**
   * Evaluate importance of message
   */
  evaluateImportance(context) {
    let importanceScore = 0;

    // Question is important
    if (context.contextClues.messageType === "question") {
      importanceScore += 0.6;
    }

    // Request is important
    if (context.contextClues.messageType === "request") {
      importanceScore += 0.7;
    }

    // Has relevant memories = more important
    if (context.relevantMemories.length > 0) {
      importanceScore += 0.3;
    }

    // Positive/negative sentiment makes it important
    if (context.contextClues.sentiment !== "neutral") {
      importanceScore += 0.3;
    }

    // Long messages often important
    if (context.currentMessage.length > 100) {
      importanceScore += 0.2;
    }

    return Math.min(importanceScore, 1);
  }

  /**
   * Evaluate relationship context
   */
  evaluateRelationship(context) {
    let relationshipScore = 0.5; // Default neutral

    // First message from user (lower score, more cautious)
    if (context.isFirstMessage) {
      relationshipScore = 0.3;
    }

    // Established conversation (higher score)
    if (context.conversationLength > 5) {
      relationshipScore = 0.7;
    }

    // Long conversation (very high score)
    if (context.conversationLength > 20) {
      relationshipScore = 0.85;
    }

    return relationshipScore;
  }

  /**
   * Evaluate intent appropriateness
   */
  evaluateIntent(context) {
    const intent = context.intent?.primary || "unknown";
    const intents = {
      urgent: 1,
      question: 0.9,
      request: 0.85,
      complaint: 0.8,
      clarification: 0.85,
      greeting: 0.7,
      praise: 0.75,
      casual: 0.5,
      acknowledgment: 0.3,
      statement: 0.4,
      farewell: 0.6
    };

    return intents[intent] || 0.5;
  }

  /**
   * Evaluate timing appropriateness
   */
  evaluateTiming(context, conversationHistory) {
    let timingScore = 0.5;

    // If recent rapid messages, AI should respond
    if (conversationHistory.length > 0) {
      const lastMessage = conversationHistory[conversationHistory.length - 1];
      const timeSinceLastMessage = Date.now() - new Date(lastMessage.timestamp).getTime();

      // Quick response expected if user just sent message
      if (timeSinceLastMessage < 5000) {
        timingScore += 0.3;
      }

      // Check if it's AI's turn (alternating pattern)
      const lastWasUser = lastMessage.role !== "assistant";
      if (lastWasUser) {
        timingScore += 0.2;
      }
    }

    return Math.min(timingScore, 1);
  }

  /**
   * Evaluate if response needs attention
   */
  evaluateAttentionNeeded(context) {
    let attentionScore = 0;

    // Urgent needs attention
    if (context.contextClues.urgency === "high") {
      attentionScore += 0.5;
    }

    // Question needs attention
    if (context.contextClues.messageType === "question") {
      attentionScore += 0.4;
    }

    // Complaint needs attention
    if (context.contextClues.topics.includes("complaint")) {
      attentionScore += 0.5;
    }

    // Praise needs acknowledgment
    if (context.contextClues.sentiment === "positive") {
      attentionScore += 0.2;
    }

    return Math.min(attentionScore, 1);
  }

  /**
   * Evaluate message relevance to agent
   */
  evaluateRelevance(context) {
    let relevanceScore = 0.5;

    // Has relevant memories = more relevant
    if (context.relevantMemories.length > 2) {
      relevanceScore += 0.3;
    }

    // Related to agent's focus
    if (context.agentBrain?.focus) {
      const messageText = context.currentMessage.toLowerCase();
      if (messageText.includes(context.agentBrain.focus.toLowerCase())) {
        relevanceScore += 0.3;
      }
    }

    return Math.min(relevanceScore, 1);
  }

  /**
   * Calculate respond score
   */
  calculateRespondScore(factors) {
    return (
      factors.urgency * 0.25 +
      factors.importance * 0.2 +
      factors.relationship * 0.15 +
      factors.intent * 0.2 +
      factors.attention * 0.12 +
      factors.relevance * 0.08
    );
  }

  /**
   * Calculate wait score
   */
  calculateWaitScore(factors) {
    // Wait when there's moderate interest but not urgent
    return (
      (1 - factors.urgency) * 0.3 +
      factors.importance * 0.15 +
      (1 - factors.attention) * 0.2 +
      factors.timing * 0.35
    );
  }

  /**
   * Calculate ignore score
   */
  calculateIgnoreScore(factors) {
    // Ignore low priority, low urgency, low importance
    return (
      (1 - factors.urgency) * 0.3 +
      (1 - factors.importance) * 0.3 +
      (1 - factors.attention) * 0.25 +
      (1 - factors.intent) * 0.15
    );
  }

  /**
   * Get reason for respond decision
   */
  getRespondReason(factors) {
    const reasons = [];

    if (factors.urgency > 0.7) reasons.push("message is urgent");
    if (factors.importance > 0.7) reasons.push("message is important");
    if (factors.relationship > 0.7) reasons.push("established relationship");
    if (factors.attention > 0.6) reasons.push("needs attention");

    return reasons.length > 0
      ? `Responding: ${reasons.join(", ")}`
      : "Responding to user message";
  }

  /**
   * Get reason for wait decision
   */
  getWaitReason(factors) {
    const reasons = [];

    if (factors.urgency < 0.5) reasons.push("not urgent");
    if (factors.importance < 0.5) reasons.push("moderate importance");
    if (factors.relationship > 0.5) reasons.push("can wait briefly");

    return reasons.length > 0
      ? `Waiting: ${reasons.join(", ")}`
      : "Waiting for clearer signal";
  }

  /**
   * Get reason for ignore decision
   */
  getIgnoreReason(factors) {
    const reasons = [];

    if (factors.urgency < 0.3) reasons.push("low urgency");
    if (factors.importance < 0.3) reasons.push("low importance");
    if (factors.attention < 0.3) reasons.push("minimal attention needed");

    return reasons.length > 0
      ? `Ignoring: ${reasons.join(", ")}`
      : "Ignoring low-signal message";
  }
}

module.exports = new AdvancedDecisionEngine();
