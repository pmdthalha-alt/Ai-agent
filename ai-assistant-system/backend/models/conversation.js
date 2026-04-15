const crypto = require("crypto");

function createConversation({ id, userId }) {
  return {
    id: id || crypto.randomUUID(),
    userId,
    messages: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
}

function createConversationMessage({ role, text, source, metadata = {} }) {
  return {
    id: crypto.randomUUID(),
    role,
    text,
    source,
    metadata,
    createdAt: new Date().toISOString()
  };
}

module.exports = {
  createConversation,
  createConversationMessage
};
