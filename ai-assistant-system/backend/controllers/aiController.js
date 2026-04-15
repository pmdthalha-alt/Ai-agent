const aiEngine = require("../services/ai_engine");
const authService = require("../services/auth_service");
const systemService = require("../services/system_service");
const { readJsonBody, sendJson } = require("../utils/http");

async function respond(request, response) {
  const payload = await readJsonBody(request);

  await authService.verifyAccess({
    userId: payload.userId,
    token: authService.extractToken(request, payload)
  });

  const systemStatus = await systemService.getStatus();

  if (!systemStatus.isRunning) {
    return sendJson(response, 503, {
      success: false,
      message: "AI system is stopped. Start it before requesting responses."
    });
  }

  const result = await aiEngine.respond(payload);

  return sendJson(response, 200, {
    success: true,
    message: "Response generated.",
    data: result
  });
}

module.exports = {
  respond
};
