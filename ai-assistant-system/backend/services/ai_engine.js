const authService = require("./auth_service");
const agentEngine = require("./agent_engine");
const decisionEngine = require("./decision_engine");
const memoryEngine = require("./memory_engine");
const { createHttpError } = require("../utils/http");
const { cleanText, buildContextSummary, buildReplyText } = require("../utils/text");
const logger = require("../utils/logger");

async function respond(payload = {}) {
  const { userId, input, conversationId, senderName, metadata = {} } = payload;

  if (!userId || !input) {
    throw createHttpError("userId and input are required.", 400);
  }

  const user = await authService.getUserById(userId);

  if (!user) {
    throw createHttpError("User not found.", 404);
  }

  await agentEngine.ensureAgent(user);
  await agentEngine.syncCommunicationProfile(user);

  const storedExternal = await memoryEngine.storeConversation({
    userId,
    conversationId,
    role: "external",
    text: input,
    source: metadata.source || "mobile-app",
    metadata: {
      ...metadata,
      senderName: senderName || null
    }
  });

  const resolvedConversationId = storedExternal.conversationId;
  const memoryContext = await memoryEngine.getRecentContext({
    userId,
    conversationId: resolvedConversationId
  });

  const decision = decisionEngine.decide({
    input,
    user,
    memoryContext
  });

  const agentState = await agentEngine.getAgentState(user);

  let responseText = "";

  if (decision.shouldReply) {
    const baseReply = buildReplyText({
      input: cleanText(input),
      senderName,
      decision,
      user
    });

    responseText = agentEngine.shapeResponseWithBrain(baseReply, decision, agentState.agent);

    await memoryEngine.storeConversation({
      userId,
      conversationId: resolvedConversationId,
      role: "assistant",
      text: responseText,
      source: "ai-engine",
      metadata: {
        tone: decision.tone,
        intent: decision.intent
      }
    });
  }

  const result = {
    conversationId: resolvedConversationId,
    shouldReply: decision.shouldReply,
    decision,
    response: responseText,
    contextSummary: buildContextSummary(memoryContext),
    communicationProfile: user.communicationProfile,
    agent: {
      id: agentState.agent.id,
      name: agentState.agent.name,
      status: agentState.agent.status,
      brain: agentState.agent.brain,
      voice: agentState.agent.voice,
      memory: agentState.agent.memory,
      memorySummary: agentState.agent.memory.summary,
      brainInstructions: agentEngine.buildBrainInstructions(agentState.agent, user)
    }
  };

  await logger.info("AI response evaluated", {
    userId,
    conversationId: resolvedConversationId,
    shouldReply: decision.shouldReply,
    tone: decision.tone,
    intent: decision.intent
  });

  return result;
}

module.exports = {
  respond
};
