const { sendJson } = require("../utils/http");
const systemStateService = require("../services/system_state_service");
const automationService = require("../services/automation_service");
const advancedLogger = require("../utils/advanced_logger");
const { createHttpError } = require("../utils/http");

const routes = [
  {
    method: "GET",
    path: "/api/system/status",
    handler: async (req, res) => {
      const status = await systemStateService.getStatus();
      sendJson(res, 200, {
        success: true,
        data: status
      });
    }
  },

  {
    method: "GET",
    path: "/api/system/diagnostics",
    handler: async (req, res) => {
      const diagnostics = await systemStateService.getDiagnostics();
      sendJson(res, 200, {
        success: true,
        data: diagnostics
      });
    }
  },

  {
    method: "GET",
    path: "/api/system/logs",
    handler: async (req, res, options) => {
      const limit = parseInt(options.query.limit) || 100;
      const level = options.query.level || null;

      let logs;
      if (level) {
        logs = await advancedLogger.getLogsByLevel(level, limit);
      } else {
        logs = await advancedLogger.getLogsForUser(req.user?.id || "system", limit);
      }

      sendJson(res, 200, {
        success: true,
        data: logs
      });
    }
  },

  {
    method: "GET",
    path: "/api/system/activity-summary",
    handler: async (req, res) => {
      const summary = await advancedLogger.getActivitySummary();
      sendJson(res, 200, {
        success: true,
        data: summary
      });
    }
  },

  {
    method: "POST",
    path: "/api/system/start",
    handler: async (req, res) => {
      try {
        const state = await systemStateService.start();
        sendJson(res, 200, {
          success: true,
          message: "System started successfully",
          data: state
        });
      } catch (error) {
        throw createHttpError(error.message, 400);
      }
    }
  },

  {
    method: "POST",
    path: "/api/system/stop",
    handler: async (req, res) => {
      try {
        const state = await systemStateService.stop();
        sendJson(res, 200, {
          success: true,
          message: "System stopped successfully",
          data: state
        });
      } catch (error) {
        throw createHttpError(error.message, 400);
      }
    }
  },

  {
    method: "POST",
    path: "/api/system/mode",
    handler: async (req, res) => {
      let body = "";
      req.on("data", (chunk) => (body += chunk));

      req.on("end", async () => {
        try {
          const data = JSON.parse(body);
          const { mode } = data;

          if (!mode) {
            throw createHttpError("mode is required", 400);
          }

          const state = await systemStateService.changeMode(mode);
          sendJson(res, 200, {
            success: true,
            message: `Mode changed to ${mode}`,
            data: state
          });
        } catch (error) {
          throw createHttpError(error.message, 400);
        }
      });
    }
  },

  {
    method: "POST",
    path: "/api/system/automation/start",
    handler: async (req, res) => {
      try {
        await automationService.start();
        sendJson(res, 200, {
          success: true,
          message: "Automation started",
          data: automationService.getStatus()
        });
      } catch (error) {
        throw createHttpError(error.message, 400);
      }
    }
  },

  {
    method: "POST",
    path: "/api/system/automation/stop",
    handler: async (req, res) => {
      try {
        await automationService.stop();
        sendJson(res, 200, {
          success: true,
          message: "Automation stopped",
          data: automationService.getStatus()
        });
      } catch (error) {
        throw createHttpError(error.message, 400);
      }
    }
  },

  {
    method: "GET",
    path: "/api/system/automation/status",
    handler: async (req, res) => {
      const status = automationService.getStatus();
      sendJson(res, 200, {
        success: true,
        data: status
      });
    }
  },

  {
    method: "POST",
    path: "/api/system/logs/clear",
    handler: async (req, res) => {
      let body = "";
      req.on("data", (chunk) => (body += chunk));

      req.on("end", async () => {
        try {
          const data = JSON.parse(body || "{}");
          const daysOld = data.daysOld || 7;

          await advancedLogger.clearOldLogs(daysOld);
          sendJson(res, 200, {
            success: true,
            message: `Logs older than ${daysOld} days cleared`
          });
        } catch (error) {
          throw createHttpError(error.message, 400);
        }
      });
    }
  },

  {
    method: "POST",
    path: "/api/system/metrics/reset",
    handler: async (req, res) => {
      try {
        await systemStateService.resetMetrics();
        sendJson(res, 200, {
          success: true,
          message: "Metrics reset successfully"
        });
      } catch (error) {
        throw createHttpError(error.message, 400);
      }
    }
  },

  {
    method: "GET",
    path: "/api/system/optimization",
    handler: async (req, res) => {
      try {
        const optimization = await systemStateService.checkOptimizationNeeded();
        sendJson(res, 200, {
          success: true,
          data: optimization
        });
      } catch (error) {
        throw createHttpError(error.message, 400);
      }
    }
  }
];

module.exports = routes;
