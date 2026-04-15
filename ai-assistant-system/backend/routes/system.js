const systemController = require("../controllers/systemController");

module.exports = [
  { method: "POST", path: "/system/start", handler: systemController.start },
  { method: "POST", path: "/system/stop", handler: systemController.stop },
  { method: "GET", path: "/system/status", handler: systemController.status }
];
