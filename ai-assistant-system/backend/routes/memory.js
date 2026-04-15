const memoryController = require("../controllers/memoryController");

module.exports = [
  { method: "POST", path: "/memory/store", handler: memoryController.store },
  { method: "GET", path: "/memory/get", handler: memoryController.get }
];
