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

async function oauthSignIn(request, response) {
  const payload = await readJsonBody(request);
  const result = await authService.signInWithProvider(payload);

  return sendJson(response, 200, {
    success: true,
    message: `Signed in with ${result.provider}.`,
    data: result
  });
}

async function resendCode(request, response) {
  const payload = await readJsonBody(request);
  const result = await authService.resendVerificationCode(payload);

  return sendJson(response, 200, {
    success: true,
    message: "Verification code sent.",
    data: result
  });
}

async function verificationStatus(_request, response, context) {
  const result = await authService.getVerificationStatus(context.query.phoneNumber);

  return sendJson(response, 200, {
    success: true,
    message: "Verification status retrieved.",
    data: result
  });
}

module.exports = {
  oauthSignIn,
  resendCode,
  sendCode,
  verificationStatus,
  verifyCode
};
