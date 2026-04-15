const fs = require("fs/promises");
const path = require("path");

const { createLogEntry } = require("../models/logs");

const dataDirectory = path.join(__dirname, "data");
const files = {
  agents: path.join(dataDirectory, "agents.json"),
  agentMemories: path.join(dataDirectory, "agentMemories.json"),
  users: path.join(dataDirectory, "users.json"),
  conversations: path.join(dataDirectory, "conversations.json"),
  logs: path.join(dataDirectory, "logs.json"),
  authCodes: path.join(dataDirectory, "authCodes.json"),
  system: path.join(dataDirectory, "system.json")
};

async function ensureFile(filePath, fallbackValue = []) {
  try {
    await fs.access(filePath);
  } catch (_error) {
    await fs.writeFile(filePath, JSON.stringify(fallbackValue, null, 2));
  }
}

async function initializeStore() {
  await fs.mkdir(dataDirectory, { recursive: true });
  await Promise.all([
    ensureFile(files.agents),
    ensureFile(files.agentMemories),
    ensureFile(files.users),
    ensureFile(files.conversations),
    ensureFile(files.logs),
    ensureFile(files.authCodes),
    ensureFile(files.system, [
      {
        isRunning: false,
        startedAt: null,
        stoppedAt: null,
        updatedAt: new Date().toISOString()
      }
    ])
  ]);
}

async function readCollection(name) {
  const filePath = files[name];

  if (!filePath) {
    throw new Error(`Unknown collection: ${name}`);
  }

  const raw = await fs.readFile(filePath, "utf8");
  return JSON.parse(raw);
}

async function writeCollection(name, data) {
  const filePath = files[name];

  if (!filePath) {
    throw new Error(`Unknown collection: ${name}`);
  }

  await fs.writeFile(filePath, JSON.stringify(data, null, 2));
}

async function appendLog(level, message, metadata = {}) {
  const logs = await readCollection("logs");
  logs.push(createLogEntry({ level, message, metadata }));
  await writeCollection("logs", logs);
}

module.exports = {
  appendLog,
  initializeStore,
  readCollection,
  writeCollection
};
