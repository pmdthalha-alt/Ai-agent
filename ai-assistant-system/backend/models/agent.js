const crypto = require("crypto");

function defaultBrain(displayName = "User") {
  return {
    mission: `Represent ${displayName} with thoughtful, natural replies.`,
    personality: "Warm, composed, and helpful",
    defaultTone: "warm",
    responseStyle: "concise",
    autonomy: "assistive",
    customPrompt: ""
  };
}

function defaultVoice() {
  return {
    preferredVoice: "",
    rate: 1,
    pitch: 1,
    autoSpeak: false,
    recognitionEnabled: true
  };
}

function createAgent({ userId, displayName }) {
  return {
    id: crypto.randomUUID(),
    userId,
    name: `${displayName || "User"} Agent`,
    status: "ready",
    brain: defaultBrain(displayName),
    memory: {
      summary: "No long-term memory stored yet.",
      pinnedKnowledge: [],
      memoryCount: 0,
      lastReflectionAt: null
    },
    voice: defaultVoice(),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
}

function createAgentMemory({ userId, category, title, content, source = "manual", importance = 0.5 }) {
  return {
    id: crypto.randomUUID(),
    userId,
    category: category || "general",
    title: title || "Memory note",
    content,
    source,
    importance,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
}

module.exports = {
  createAgent,
  createAgentMemory,
  defaultBrain,
  defaultVoice
};
