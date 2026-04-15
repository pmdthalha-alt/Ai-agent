const agentController = require("../controllers/agentController");

module.exports = [
  { method: "GET", path: "/agent/status", handler: agentController.status },
  { method: "POST", path: "/agent/brain", handler: agentController.updateBrain },
  { method: "GET", path: "/agent/memory", handler: agentController.getMemory },
  { method: "POST", path: "/agent/memory", handler: agentController.storeMemory },
  { method: "POST", path: "/agent/voice", handler: agentController.updateVoice }
];
