/**
 * Intent Detector - Identifies what the user wants
 * Classifies messages into intent categories
 */

class IntentDetector {
  constructor() {
    this.intents = {
      question: {
        patterns: [/\?$/, /^(what|who|when|where|why|how)/i, /^(tell me|explain|show me)/i],
        weight: 1.0
      },
      request: {
        patterns: [/^(can you|could you|would you|please)/i, /^(help|assist|do)/i],
        weight: 0.95
      },
      statement: {
        patterns: [/\.$/],
        weight: 0.5
      },
      greeting: {
        patterns: [/^(hi|hello|hey|sup|yo)/i, /^(morning|afternoon|evening)/i],
        weight: 0.9
      },
      farewell: {
        patterns: [/^(bye|goodbye|see you|take care|catch you)/i, /^(later|peace)/i],
        weight: 0.85
      },
      acknowledgment: {
        patterns: [/^(ok|okay|yes|no|sure|yep|nope|got it|understood)/i],
        weight: 0.7
      },
      complaint: {
        patterns: [/^(this is|that was)(.*)(bad|terrible|awful|wrong)/i, /(hate|dislike|angry|frustrated)/i],
        weight: 0.9
      },
      praise: {
        patterns: [/^(great|awesome|amazing|wonderful|love|thank you)/i, /\blove it\b/i],
        weight: 0.85
      },
      clarification: {
        patterns: [/^(what do you mean|i don't understand|huh|pardon)/i, /\?\?+$/],
        weight: 0.8
      },
      urgent: {
        patterns: [/^(help|emergency|urgent|asap|now)/i, /!!+$/],
        weight: 0.95
      },
      casual: {
        patterns: [/\blol\b/i, /\byou know\b/i, /\bkinda\b/i, /\blike\b/i],
        weight: 0.6
      }
    };
  }

  /**
   * Detect intent from message
   */
  detect(message) {
    if (!message || typeof message !== "string") {
      return {
        primary: "unknown",
        all: [],
        confidence: 0,
        details: {}
      };
    }

    const scores = {};
    const details = {};

    // Score each intent
    Object.entries(this.intents).forEach(([intentName, intent]) => {
      const matches = intent.patterns.filter((pattern) => pattern.test(message)).length;
      const score = (matches / intent.patterns.length) * intent.weight;
      scores[intentName] = score;
      details[intentName] = {
        matches,
        totalPatterns: intent.patterns.length,
        score
      };
    });

    // Sort by score
    const sorted = Object.entries(scores)
      .sort(([, a], [, b]) => b - a)
      .filter(([, score]) => score > 0);

    const primary = sorted.length > 0 ? sorted[0][0] : "unknown";
    const confidence = sorted.length > 0 ? Math.min(sorted[0][1], 1) : 0;

    return {
      primary,
      all: sorted.map(([name]) => name),
      confidence,
      scores: Object.fromEntries(sorted),
      details,
      messageLength: message.length,
      messageType: this.getMessageType(message)
    };
  }

  /**
   * Determine message type
   */
  getMessageType(message) {
    if (!message) return "empty";
    if (message.length < 5) return "very_short";
    if (message.length < 20) return "short";
    if (message.length < 100) return "medium";
    if (message.length < 500) return "long";
    return "very_long";
  }

  /**
   * Get expected response type for intent
   */
  getResponseType(intent) {
    const responseMap = {
      question: "informative",
      request: "action",
      statement: "conversational",
      greeting: "warm",
      farewell: "polite",
      acknowledgment: "brief",
      complaint: "empathetic",
      praise: "appreciative",
      clarification: "clear",
      urgent: "immediate",
      casual: "friendly"
    };

    return responseMap[intent] || "neutral";
  }

  /**
   * Get suggested tone for intent
   */
  getSuggestedTone(intent) {
    const toneMap = {
      question: "helpful",
      request: "compliant",
      statement: "engaging",
      greeting: "warm",
      farewell: "kind",
      acknowledgment: "brief",
      complaint: "sympathetic",
      praise: "pleased",
      clarification: "patient",
      urgent: "responsive",
      casual: "friendly"
    };

    return toneMap[intent] || "neutral";
  }

  /**
   * Get priority level for intent
   */
  getPriority(intent) {
    const priorityMap = {
      urgent: 10,
      request: 7,
      question: 6,
      clarification: 8,
      complaint: 8,
      greeting: 3,
      farewell: 2,
      acknowledgment: 1,
      statement: 4,
      praise: 3,
      casual: 2
    };

    return priorityMap[intent] || 5;
  }

  /**
   * Analyze intents for batch messages
   */
  analyzeConversation(messages) {
    const intents = messages.map((msg) => this.detect(msg.text));

    const intentCounts = {};
    intents.forEach((intent) => {
      intentCounts[intent.primary] = (intentCounts[intent.primary] || 0) + 1;
    });

    const dominantIntent = Object.entries(intentCounts).sort(
      ([, a], [, b]) => b - a
    )[0]?.[0] || "unknown";

    const avgConfidence =
      intents.reduce((sum, i) => sum + i.confidence, 0) / intents.length;

    return {
      intents: intents.map((i) => i.primary),
      intentCounts,
      dominantIntent,
      averageConfidence: avgConfidence,
      conversationType: this.getConversationType(intents),
      summary: this.summarizeIntents(intents)
    };
  }

  /**
   * Determine conversation type
   */
  getConversationType(intents) {
    const intentNames = intents.map((i) => i.primary);

    if (intentNames.includes("greeting") && intentNames.includes("farewell")) {
      return "casual_chat";
    }
    if (intentNames.filter((i) => i === "question").length > 2) {
      return "Q&A";
    }
    if (intentNames.filter((i) => i === "request").length > 1) {
      return "task_oriented";
    }
    if (intentNames.includes("complaint") || intentNames.includes("praise")) {
      return "feedback";
    }

    return "mixed";
  }

  /**
   * Summarize intents for logging
   */
  summarizeIntents(intents) {
    return intents
      .slice(-3)
      .map((i) => `${i.primary}(${(i.confidence * 100).toFixed(0)}%)`)
      .join(" -> ");
  }
}

module.exports = new IntentDetector();
