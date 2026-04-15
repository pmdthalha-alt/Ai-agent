const crypto = require("crypto");

const config = require("../config");
const agentEngine = require("./agent_engine");
const { createConversation, createConversationMessage } = require("../models/conversation");
const { mergeCommunicationProfile, summarizeProfileSignal } = require("../models/user");
const { readCollection, writeCollection } = require("../database/jsonStore");
const { createHttpError } = require("../utils/http");
const { analyzeCommunicationSignal, cleanText } = require("../utils/text");
const logger = require("../utils/logger");

async function storeConversation(payload = {}) {
  const { userId, conversationId, role = "external", text, source = "manual", metadata = {} } = payload;

  if (!userId || !text) {
    throw createHttpError("userId and text are required to store memory.", 400);
  }

  const conversations = await readCollection("conversations");
  const users = await readCollection("users");
  const user = users.find((candidate) => candidate.id === userId);

  if (!user) {
    throw createHttpError("User not found.", 404);
  }

  const resolvedConversationId = conversationId || crypto.randomUUID();
  let conversation = conversations.find(
    (candidate) => candidate.id === resolvedConversationId && candidate.userId === userId
  );

  if (!conversation) {
    conversation = createConversation({
      id: resolvedConversationId,
      userId
    });
    conversations.push(conversation);
  }

  const message = createConversationMessage({
    role,
    text: cleanText(text),
    source,
    metadata
  });

  conversation.messages.push(message);
  conversation.updatedAt = new Date().toISOString();

  if (role === "user") {
    const signal = analyzeCommunicationSignal(text);
    user.communicationProfile = mergeCommunicationProfile(user.communicationProfile, signal);
    user.styleSummary = summarizeProfileSignal(user.communicationProfile);
    user.updatedAt = new Date().toISOString();
    await writeCollection("users", users);
    await agentEngine.syncCommunicationProfile(user);
  }

  await writeCollection("conversations", conversations);
  await logger.info("Conversation memory stored", {
    userId,
    conversationId: resolvedConversationId,
    role
  });

  return {
    conversationId: resolvedConversationId,
    message,
    learnedProfile: role === "user" ? user.communicationProfile : null
  };
}

async function getConversationHistory({ userId, conversationId, limit = config.ai.maxMemoryItems }) {
  if (!userId) {
    throw createHttpError("userId is required.", 400);
  }

  const conversations = await readCollection("conversations");
  const matchingConversations = conversations.filter((conversation) => conversation.userId === userId);

  if (conversationId) {
    const selected = matchingConversations.find((conversation) => conversation.id === conversationId);

    return {
      items: selected ? selected.messages.slice(-limit) : [],
      conversation: selected || null
    };
  }

  const items = matchingConversations
    .flatMap((conversation) =>
      conversation.messages.map((message) => ({
        ...message,
        conversationId: conversation.id
      }))
    )
    .sort((left, right) => new Date(left.createdAt).getTime() - new Date(right.createdAt).getTime())
    .slice(-limit);

  return {
    items
  };
}

async function getRecentContext({ userId, conversationId, limit = config.ai.contextWindowSize }) {
  const history = await getConversationHistory({
    userId,
    conversationId,
    limit
  });

  return history.items || [];
}

module.exports = {
  getConversationHistory,
  getRecentContext,
  storeConversation
};
