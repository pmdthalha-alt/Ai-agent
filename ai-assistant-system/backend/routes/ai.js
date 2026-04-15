const aiController = require("../controllers/aiController");

module.exports = [{ method: "POST", path: "/ai/respond", handler: aiController.respond }];
