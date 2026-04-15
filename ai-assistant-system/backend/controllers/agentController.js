const authService = require("../services/auth_service");
const agentEngine = require("../services/agent_engine");
const { readJsonBody, sendJson } = require("../utils/http");

async function status(request, response, context) {
  const userId = context.query.userId;

  const user = await authService.verifyAccess({
    userId,
    token: authService.extractToken(request, context.query)
  });

  const result = await agentEngine.getAgentState(user);

  return sendJson(response, 200, {
    success: true,
    message: "Agent status retrieved.",
    data: result
  });
}

async function updateBrain(request, response) {
  const payload = await readJsonBody(request);

  const user = await authService.verifyAccess({
    userId: payload.userId,
    token: authService.extractToken(request, payload)
  });

  const agent = await agentEngine.updateBrain(user, payload);

  return sendJson(response, 200, {
    success: true,
    message: "Agent brain updated.",
    data: agent
  });
}

async function getMemory(request, response, context) {
  const userId = context.query.userId;

  await authService.verifyAccess({
    userId,
    token: authService.extractToken(request, context.query)
  });

  const memories = await agentEngine.getAgentMemories(userId, context.query.limit ? Number(context.query.limit) : 20);

  return sendJson(response, 200, {
    success: true,
    message: "Agent memory retrieved.",
    data: memories
  });
}

async function storeMemory(request, response) {
  const payload = await readJsonBody(request);

  await authService.verifyAccess({
    userId: payload.userId,
    token: authService.extractToken(request, payload)
  });

  const note = await agentEngine.remember(payload.userId, payload);

  return sendJson(response, 200, {
    success: true,
    message: "Agent memory stored.",
    data: note
  });
}

async function updateVoice(request, response) {
  const payload = await readJsonBody(request);

  const user = await authService.verifyAccess({
    userId: payload.userId,
    token: authService.extractToken(request, payload)
  });

  const agent = await agentEngine.updateVoice(user, payload.voice || {});

  return sendJson(response, 200, {
    success: true,
    message: "Agent voice settings updated.",
    data: agent.voice
  });
}

module.exports = {
  getMemory,
  status,
  storeMemory,
  updateBrain,
  updateVoice
};
