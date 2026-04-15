const authController = require("../controllers/authController");

module.exports = [
  { method: "POST", path: "/auth/send-code", handler: authController.sendCode },
  { method: "POST", path: "/auth/verify-code", handler: authController.verifyCode }
];
