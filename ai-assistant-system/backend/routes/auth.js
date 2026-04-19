const authController = require("../controllers/authController");

module.exports = [
  { method: "POST", path: "/auth/send-code", handler: authController.sendCode },
  { method: "POST", path: "/auth/verify-code", handler: authController.verifyCode },
  { method: "POST", path: "/auth/oauth", handler: authController.oauthSignIn },
  { method: "POST", path: "/auth/resend-code", handler: authController.resendCode },
  { method: "GET", path: "/auth/status", handler: authController.verificationStatus }
];
