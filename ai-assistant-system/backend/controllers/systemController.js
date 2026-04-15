const systemService = require("../services/system_service");
const { sendJson } = require("../utils/http");

async function start(_request, response) {
  const result = await systemService.start();

  return sendJson(response, 200, {
    success: true,
    message: "System started.",
    data: result
  });
}

async function stop(_request, response) {
  const result = await systemService.stop();

  return sendJson(response, 200, {
    success: true,
    message: "System stopped.",
    data: result
  });
}

async function status(_request, response) {
  const result = await systemService.getStatus();

  return sendJson(response, 200, {
    success: true,
    message: "System status retrieved.",
    data: result
  });
}

module.exports = {
  start,
  status,
  stop
};
