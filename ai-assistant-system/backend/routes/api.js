const apiController = require("../controllers/apiController");

module.exports = [{ method: "GET", path: "/api/docs", handler: apiController.docs }];
