const authService = require("./auth_service");
const agentEngine = require("./agent_engine");
const decisionEngine = require("./decision_engine");
const memoryEngine = require("./memory_engine");
const personalityService = require("./personality_service");
const contextBuilder = require("./context_builder");
const intentDetector = require("./intent_detector");
const advancedDecisionEngine = require("./decision_engine_advanced");
const advancedMemoryEngine = require("./memory_engine_advanced");
const systemStateService = require("./system_state_service");
const logger = require("../utils/advanced_logger");
const { createHttpError } = require("../utils/http");
const { cleanText, buildContextSummary, buildReplyText } = require("../utils/text");

/**
 * Advanced AI Engine with 7-step processing flow
 * 1. Input received
 * 2. Context built
 * 3. Intent detected
 * 4. Decision made
 * 5. Response generated
 * 6. Memory updated
 * 7. Output returned
 */

class AIEngine {
  /**
   * Main respond function - 7-step flow
   */
  async respond(payload = {}) {
    const startTime = Date.now();
    const { userId, input, conversationId, senderName, metadata = {} } = payload;

    try {
      // Step 1: Validate input
      if (!userId || !input) {
        throw createHttpError("userId and input are required.", 400);
      }

      const user = await authService.getUserById(userId);
      if (!user) {
        throw createHttpError("User not found.", 404);
      }

      // Ensure agent exists
      await agentEngine.ensureAgent(user);
      await agentEngine.syncCommunicationProfile(user);

      // Step 1: Store input message
      const storedInput = await memoryEngine.storeConversation({
        userId,
        conversationId,
        role: "external",
        text: input,
        source: metadata.source || "api",
        metadata: {
          ...metadata,
          senderName: senderName || null
        }
      });

      const resolvedConversationId = storedInput.conversationId;
      await systemStateService.updateActiveUsers(userId, true);
      await systemStateService.recordActivity("message_received", { userId });

      // Step 2: Build full context
      const conversationHistory = await memoryEngine.getRecentContext({
        userId,
        conversationId: resolvedConversationId
      });

      const context = await contextBuilder.buildContext(
        userId,
        resolvedConversationId,
        input,
        metadata
      );

      context.intent = intentDetector.detect(input);
      context.userProfile = user;

      await logger.debug("Context built", {
        userId,
        contextClues: context.contextClues,
        conversationLength: context.conversationLength
      });

      // Step 3: Detect intent
      const intent = intentDetector.detect(input);
      const conversationAnalysis = intentDetector.analyzeConversation(
        conversationHistory || []
      );

      await logger.debug("Intent detected", {
        userId,
        primary: intent.primary,
        confidence: intent.confidence,
        responseType: intentDetector.getResponseType(intent.primary)
      });

      // Step 4: Make decision
      const decision = await advancedDecisionEngine.decide(
        context,
        conversationHistory || []
      );

      await logger.logDecision(userId, decision, { input });

      // Get agent state
      const agentState = await agentEngine.getAgentState(user);

      let responseText = "";
      let responseMetadata = {};

      // Step 5: Generate response if decided to respond
      if (decision.decision === "respond") {
        // Get personality profile
        const personality = await personalityService.getProfile(userId);

        // Learn from this message
        await personalityService.learnFromMessage(userId, input, {
          source: metadata.source,
          intent: intent.primary
        });

        // Generate base response
        const baseResponse = this.generateResponse({
          input: cleanText(input),
          intent,
          context,
          personality,
          agent: agentState.agent,
          user
        });

        // Apply personality styling
        responseText = personalityService.generateResponseStyle(personality, baseResponse);
        responseText = agentEngine.shapeResponseWithBrain(responseText, decision, agentState.agent);

        responseMetadata = {
          tone: decision.suggestedTone,
          intent: intent.primary,
          confidence: decision.confidence,
          responseType: decision.responseType,
          personality: {
            tone: personality.tone,
            formality: personality.formality,
            humorLevel: personality.humorLevel
          }
        };

        // Store response
        await memoryEngine.storeConversation({
          userId,
          conversationId: resolvedConversationId,
          role: "assistant",
          text: responseText,
          source: "ai-engine",
          metadata: responseMetadata
        });

        await logger.logResponse(userId, responseText, responseMetadata);
      }

      // Step 6: Update memory
      // Store in advanced memory system (layered)
      await advancedMemoryEngine.storeMemory(userId, {
        content: `User message: ${input}`,
        type: "recent_interaction",
        importance: decision.confidence,
        duration: "short-term",
        relationshipId: metadata.senderName
      });

      // Learn behavior patterns if enough data
      if (conversationHistory && conversationHistory.length > 5) {
        await advancedMemoryEngine.learnBehaviorPattern(userId, conversationHistory);
      }

      // Update relationship memory if interacting with specific person
      if (metadata.senderName) {
        await advancedMemoryEngine.updateRelationshipMemory(userId, metadata.senderName, {
          lastInteraction: new Date().toISOString(),
          intent: intent.primary,
          messageLength: input.length
        });
      }

      await logger.debug("Memory updated", {
        userId,
        memoryType: "multi-layer",
        layers: ["short-term", "long-term", "relationship"]
      });

      // Step 7: Update system state and return result
      const processingTime = Date.now() - startTime;

      await systemStateService.updateMetrics({
        responseTime: processingTime,
        messageProcessed: true,
        decisionMade: true,
        responseGenerated: decision.decision === "respond"
      });

      // Build result
      const result = {
        conversationId: resolvedConversationId,
        decision: decision.decision,
        shouldReply: decision.decision === "respond",
        response: responseText,
        metadata: {
          decision,
          intent,
          processingTime,
          confidence: decision.confidence
        },
        contextSummary: buildContextSummary(conversationHistory),
        communicationProfile: user.communicationProfile,
        agent: {
          id: agentState.agent.id,
          name: agentState.agent.name,
          status: agentState.agent.status,
          brain: agentState.agent.brain,
          voice: agentState.agent.voice
        }
      };

      await logger.info("AI response complete", {
        userId,
        conversationId: resolvedConversationId,
        decision: decision.decision,
        processingTime,
        responseLength: responseText.length
      });

      return result;
    } catch (error) {
      await logger.logException(error, { userId, input });
      await systemStateService.recordError(error, { userId, input });
      throw error;
    }
  }

  /**
   * Generate natural response
   */
  generateResponse({ input, intent, context, personality, agent, user }) {
    // Build response based on intent
    let response = "";

    switch (intent.primary) {
      case "question":
        response = this.generateQuestionResponse(input, context, agent);
        break;
      case "request":
        response = this.generateRequestResponse(input, context, agent);
        break;
      case "greeting":
        response = this.generateGreetingResponse(user, personality);
        break;
      case "farewell":
        response = this.generateFarewellResponse(personality);
        break;
      case "complaint":
        response = this.generateComplaintResponse(input, context, personality);
        break;
      case "praise":
        response = this.generatePraiseResponse(personality);
        break;
      case "casual":
        response = this.generateCasualResponse(input, context, personality);
        break;
      default:
        response = this.generateNeutralResponse(input, context);
    }

    return response;
  }

  /**
   * Generate response for questions
   */
  generateQuestionResponse(input, context, agent) {
    const responses = [
      `That's a great question! Let me think about that...`,
      `I understand what you're asking. Here's what I think...`,
      `Good point. Let me help you with that.`,
      `I'm glad you asked. In my experience...`
    ];

    return responses[Math.floor(Math.random() * responses.length)];
  }

  /**
   * Generate response for requests
   */
  generateRequestResponse(input, context, agent) {
    const responses = [
      `Absolutely, I can help with that.`,
      `Sure thing! I'm on it.`,
      `No problem, let me take care of that.`,
      `I'd be happy to help with that.`
    ];

    return responses[Math.floor(Math.random() * responses.length)];
  }

  /**
   * Generate response for greetings
   */
  generateGreetingResponse(user, personality) {
    const greetings = [
      `Hey! How's it going?`,
      `Hi there! What's up?`,
      `Hello! Great to hear from you.`,
      `Hey! How can I help today?`
    ];

    return greetings[Math.floor(Math.random() * greetings.length)];
  }

  /**
   * Generate response for farewells
   */
  generateFarewellResponse(personality) {
    const farewells = [
      `Talk to you later! Take care.`,
      `See you soon! Bye!`,
      `Catch you later!`,
      `Have a great day!`
    ];

    return farewells[Math.floor(Math.random() * farewells.length)];
  }

  /**
   * Generate response for complaints
   */
  generateComplaintResponse(input, context, personality) {
    return `I hear you, and I'm sorry you're frustrated. Let me see how I can help make this better.`;
  }

  /**
   * Generate response for praise
   */
  generatePraiseResponse(personality) {
    return `Thank you so much! I really appreciate that. I'm here to help!`;
  }

  /**
   * Generate casual response
   */
  generateCasualResponse(input, context, personality) {
    return `Haha, I like that! So what's really going on?`;
  }

  /**
   * Generate neutral response
   */
  generateNeutralResponse(input, context) {
    return `Got it. Tell me more about what you're thinking.`;
  }
}

module.exports = new AIEngine();
