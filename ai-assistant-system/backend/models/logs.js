const crypto = require("crypto");

function createLogEntry({ level, message, metadata = {} }) {
  return {
    id: crypto.randomUUID(),
    level,
    message,
    metadata,
    createdAt: new Date().toISOString()
  };
}

module.exports = {
  createLogEntry
};
