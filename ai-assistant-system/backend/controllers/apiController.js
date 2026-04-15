const agentEngine = require("../services/agent_engine");
const { sendJson } = require("../utils/http");

async function docs(_request, response) {
  return sendJson(response, 200, {
    success: true,
    message: "API documentation retrieved.",
    data: agentEngine.getApiDocs()
  });
}

module.exports = {
  docs
};
