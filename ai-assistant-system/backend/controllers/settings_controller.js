const logger = require("../utils/logger");

class SettingsController {
  async getUserSettings(request, response, userId) {
    try {
      logger.info(`Fetching settings for ${userId}`);
      response.writeHead(200, { "Content-Type": "application/json" });
      response.end(JSON.stringify({
        success: true,
        settings: {
          theme: "dark",
          notifications: true,
          language: "en",
          autoSave: true,
        },
      }));
    } catch (error) {
      logger.error(`Get settings error: ${error.message}`);
      response.writeHead(500, { "Content-Type": "application/json" });
      response.end(JSON.stringify({ success: false, error: error.message }));
    }
  }

  async updateSettings(request, response, userId, settings) {
    try {
      logger.info(`Updating settings for ${userId}`);
      response.writeHead(200, { "Content-Type": "application/json" });
      response.end(JSON.stringify({
        success: true,
        updated: true,
        settings,
      }));
    } catch (error) {
      logger.error(`Update settings error: ${error.message}`);
      response.writeHead(500, { "Content-Type": "application/json" });
      response.end(JSON.stringify({ success: false, error: error.message }));
    }
  }

  async resetSettings(request, response, userId) {
    try {
      logger.info(`Resetting settings for ${userId}`);
      response.writeHead(200, { "Content-Type": "application/json" });
      response.end(JSON.stringify({ success: true, reset: true }));
    } catch (error) {
      logger.error(`Reset settings error: ${error.message}`);
      response.writeHead(500, { "Content-Type": "application/json" });
      response.end(JSON.stringify({ success: false, error: error.message }));
    }
  }
}

module.exports = SettingsController;
