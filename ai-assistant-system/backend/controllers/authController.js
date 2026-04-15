const authService = require("../services/auth_service");
const { readJsonBody, sendJson } = require("../utils/http");

async function sendCode(request, response) {
  const payload = await readJsonBody(request);
  const result = await authService.sendVerificationCode(payload);

  return sendJson(response, 200, {
    success: true,
    message: "Verification code generated.",
    data: result
  });
}

async function verifyCode(request, response) {
  const payload = await readJsonBody(request);
  const result = await authService.verifyCode(payload);

  return sendJson(response, 200, {
    success: true,
    message: "Verification successful.",
    data: result
  });
}

module.exports = {
  sendCode,
  verifyCode
};
