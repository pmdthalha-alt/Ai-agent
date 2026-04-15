const authService = require("../services/auth_service");
const memoryEngine = require("../services/memory_engine");
const { readJsonBody, sendJson } = require("../utils/http");

async function store(request, response) {
  const payload = await readJsonBody(request);

  await authService.verifyAccess({
    userId: payload.userId,
    token: authService.extractToken(request, payload)
  });

  const result = await memoryEngine.storeConversation(payload);

  return sendJson(response, 200, {
    success: true,
    message: "Memory stored.",
    data: result
  });
}

async function get(request, response, context) {
  const userId = context.query.userId;
  const conversationId = context.query.conversationId;
  const limit = context.query.limit ? Number(context.query.limit) : undefined;

  await authService.verifyAccess({
    userId,
    token: authService.extractToken(request, context.query)
  });

  const result = await memoryEngine.getConversationHistory({
    userId,
    conversationId,
    limit
  });

  return sendJson(response, 200, {
    success: true,
    message: "Memory retrieved.",
    data: result
  });
}

module.exports = {
  store,
  get
};
