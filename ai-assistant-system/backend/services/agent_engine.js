const { createHttpError } = require("../utils/http");
const { createAgent, createAgentMemory } = require("../models/agent");
const { readCollection, writeCollection } = require("../database/jsonStore");
const { cleanText } = require("../utils/text");
const logger = require("../utils/logger");

function normalizeBrain(existingBrain = {}, updates = {}, displayName) {
  const base = createAgent({ userId: "template", displayName }).brain;

  return {
    ...base,
    ...existingBrain,
    ...updates
  };
}

function summarizeAgentMemory(memories = []) {
  if (!memories.length) {
    return "No long-term memory stored yet.";
  }

  const topItems = [...memories]
    .sort((left, right) => right.importance - left.importance)
    .slice(0, 4)
    .map((memory) => `${memory.category}: ${memory.content}`);

  return topItems.join(" | ");
}

async function ensureAgent(user) {
  const agents = await readCollection("agents");
  let agent = agents.find((candidate) => candidate.userId === user.id);

  if (!agent) {
    agent = createAgent({
      userId: user.id,
      displayName: user.displayName
    });
    agents.push(agent);
    await writeCollection("agents", agents);
    await logger.info("Agent created", { userId: user.id, agentId: agent.id });
  }

  return agent;
}

async function getAgentByUserId(userId) {
  const agents = await readCollection("agents");
  return agents.find((candidate) => candidate.userId === userId) || null;
}

async function getAgentState(user) {
  const agent = await ensureAgent(user);
  const memories = await getAgentMemories(user.id, 8);

  if (agent.memory.summary === "No long-term memory stored yet." && memories.length) {
    agent.memory.summary = summarizeAgentMemory(memories);
    agent.memory.memoryCount = memories.length;

    const agents = await readCollection("agents");
    const index = agents.findIndex((candidate) => candidate.id === agent.id);
    if (index >= 0) {
      agents[index] = agent;
      await writeCollection("agents", agents);
    }
  }

  return {
    agent,
    memories
  };
}

async function updateBrain(user, updates = {}) {
  const agents = await readCollection("agents");
  let agent = agents.find((candidate) => candidate.userId === user.id);

  if (!agent) {
    agent = createAgent({
      userId: user.id,
      displayName: user.displayName
    });
    agents.push(agent);
  }

  agent.name = updates.name || agent.name;
  agent.brain = normalizeBrain(agent.brain, updates.brain || {}, user.displayName);
  agent.updatedAt = new Date().toISOString();

  await writeCollection("agents", agents);
  await logger.info("Agent brain updated", { userId: user.id, agentId: agent.id });

  return agent;
}

async function updateVoice(user, voiceUpdates = {}) {
  const agents = await readCollection("agents");
  let agent = agents.find((candidate) => candidate.userId === user.id);

  if (!agent) {
    agent = createAgent({
      userId: user.id,
      displayName: user.displayName
    });
    agents.push(agent);
  }

  agent.voice = {
    ...agent.voice,
    ...voiceUpdates
  };
  agent.updatedAt = new Date().toISOString();

  await writeCollection("agents", agents);
  await logger.info("Agent voice updated", { userId: user.id, agentId: agent.id });

  return agent;
}

async function remember(userId, payload = {}) {
  if (!userId) {
    throw createHttpError("userId is required.", 400);
  }

  const content = cleanText(payload.content);

  if (!content) {
    throw createHttpError("Memory content is required.", 400);
  }

  const memories = await readCollection("agentMemories");
  const note = createAgentMemory({
    userId,
    category: payload.category,
    title: payload.title,
    content,
    source: payload.source,
    importance: Number(payload.importance ?? 0.5)
  });

  memories.push(note);
  await writeCollection("agentMemories", memories);
  await refreshMemorySummary(userId);
  await logger.info("Agent memory stored", { userId, memoryId: note.id, category: note.category });

  return note;
}

async function getAgentMemories(userId, limit = 20) {
  const memories = await readCollection("agentMemories");

  return memories
    .filter((memory) => memory.userId === userId)
    .sort((left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime())
    .slice(0, limit);
}

async function refreshMemorySummary(userId) {
  const agents = await readCollection("agents");
  const agent = agents.find((candidate) => candidate.userId === userId);

  if (!agent) {
    return null;
  }

  const memories = await getAgentMemories(userId, 20);
  agent.memory.summary = summarizeAgentMemory(memories);
  agent.memory.memoryCount = memories.length;
  agent.memory.lastReflectionAt = new Date().toISOString();
  agent.memory.pinnedKnowledge = memories.slice(0, 3).map((memory) => memory.content);
  agent.updatedAt = new Date().toISOString();

  await writeCollection("agents", agents);
  return agent;
}

async function syncCommunicationProfile(user) {
  const existingStyleMemories = await getAgentMemories(user.id, 50);
  const styleMemory = existingStyleMemories.find((memory) => memory.category === "style");
  const styleContent = `${user.styleSummary} Warmth ${user.communicationProfile.warmth.toFixed(2)}, directness ${user.communicationProfile.directness.toFixed(2)}, average words ${user.communicationProfile.averageWords}.`;

  if (styleMemory && styleMemory.content === styleContent) {
    return styleMemory;
  }

  if (styleMemory) {
    const memories = await readCollection("agentMemories");
    const target = memories.find((memory) => memory.id === styleMemory.id);

    if (target) {
      target.content = styleContent;
      target.updatedAt = new Date().toISOString();
      await writeCollection("agentMemories", memories);
      await refreshMemorySummary(user.id);
      return target;
    }
  }

  return remember(user.id, {
    category: "style",
    title: "Communication profile",
    content: styleContent,
    source: "profile-sync",
    importance: 0.95
  });
}

function buildBrainInstructions(agent, user) {
  const brain = agent.brain || {};
  const styleSummary = user.styleSummary || "Balanced communication style.";

  return [
    `Mission: ${brain.mission}`,
    `Personality: ${brain.personality}`,
    `Tone bias: ${brain.defaultTone}`,
    `Response style: ${brain.responseStyle}`,
    `Autonomy: ${brain.autonomy}`,
    `User style: ${styleSummary}`,
    brain.customPrompt ? `Custom prompt: ${brain.customPrompt}` : null
  ]
    .filter(Boolean)
    .join(" | ");
}

function shapeResponseWithBrain(responseText, decision, agent) {
  if (!responseText) {
    return responseText;
  }

  const brain = agent.brain || {};
  let response = responseText;

  if (brain.defaultTone === "professional") {
    response = response.replace(/^Absolutely,\s*/i, "");
  }

  if (brain.defaultTone === "friendly" && !/^Absolutely,/i.test(response)) {
    response = `Absolutely, ${response}`;
  }

  if (brain.responseStyle === "detailed" && decision.messageLength !== "short") {
    if (!response.endsWith(".")) {
      response += ".";
    }
    response += " I'll keep you posted as I work through it.";
  }

  if (brain.responseStyle === "brief" || brain.responseStyle === "concise") {
    response = response.split(". ").slice(0, 1).join(". ");
  }

  return cleanText(response);
}

function getApiDocs() {
  return {
    name: "Autonomous AI Communication Assistant API",
    version: "1.1.0",
    endpoints: [
      { method: "POST", path: "/auth/send-code", description: "Generate preview verification code." },
      { method: "POST", path: "/auth/verify-code", description: "Verify code and create user session." },
      { method: "POST", path: "/system/start", description: "Start the assistant runtime." },
      { method: "POST", path: "/system/stop", description: "Stop the assistant runtime." },
      { method: "GET", path: "/system/status", description: "Inspect runtime status." },
      { method: "POST", path: "/ai/respond", description: "Process an incoming message and generate a reply." },
      { method: "POST", path: "/memory/store", description: "Store conversation memory or training samples." },
      { method: "GET", path: "/memory/get", description: "Retrieve conversation history." },
      { method: "GET", path: "/agent/status", description: "Get agent brain, voice, and memory summary." },
      { method: "POST", path: "/agent/brain", description: "Update built-in agent brain settings." },
      { method: "GET", path: "/agent/memory", description: "Get long-term agent memories." },
      { method: "POST", path: "/agent/memory", description: "Store long-term agent memory notes." },
      { method: "POST", path: "/agent/voice", description: "Save built-in voice preferences." },
      { method: "GET", path: "/api/docs", description: "Return the built-in API reference." }
    ]
  };
}

module.exports = {
  buildBrainInstructions,
  ensureAgent,
  getAgentByUserId,
  getAgentMemories,
  getAgentState,
  getApiDocs,
  refreshMemorySummary,
  remember,
  shapeResponseWithBrain,
  syncCommunicationProfile,
  updateBrain,
  updateVoice
};
