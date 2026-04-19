const http = require("http");
const fs = require("fs/promises");
const path = require("path");
const { URL } = require("url");

const config = require("./config");
const { sendJson, sendNoContent } = require("./utils/http");
const logger = require("./utils/advanced_logger");
const authRoutes = require("./routes/auth");
const aiRoutes = require("./routes/ai");
const apiRoutes = require("./routes/api");
const agentRoutes = require("./routes/agent");
const memoryRoutes = require("./routes/memory");
const systemRoutes = require("./routes/system");
const systemAdvancedRoutes = require("./routes/system_advanced");
const webhookRoutes = require("./routes/webhooks");
let voiceRoutes = [];
try {
  voiceRoutes = require("./routes/voice_routes");
} catch (err) {
  logger.warn('Voice routes not available - twilio module not installed');
}
const messagingRoutes = require("./routes/messaging_routes");
const mcpRoutes = require("./routes/mcp");
const { initializeStore } = require("./database/jsonStore");

// Import new services
const systemStateService = require("./services/system_state_service");
const automationService = require("./services/automation_service");
const authMiddleware = require("./middleware/auth_middleware");

const routes = [
  ...authRoutes,
  ...aiRoutes,
  ...agentRoutes,
  ...apiRoutes,
  ...memoryRoutes,
  ...systemRoutes,
  ...systemAdvancedRoutes,
  ...webhookRoutes,
  ...voiceRoutes,
  ...messagingRoutes,
  ...mcpRoutes
];
const frontendDirectory = path.join(__dirname, "..", "frontend");
const contentTypes = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml; charset=utf-8"
};

async function serveFrontendAsset(response, pathname) {
  const resolvedPath = pathname === "/" ? "/index.html" : pathname;
  const normalizedPath = path.normalize(resolvedPath).replace(/^(\.\.[\\/])+/, "");
  const filePath = path.join(frontendDirectory, normalizedPath);

  try {
    const fileBuffer = await fs.readFile(filePath);
    const extension = path.extname(filePath).toLowerCase();

    response.writeHead(200, {
      "Content-Type": contentTypes[extension] || "application/octet-stream"
    });
    response.end(fileBuffer);
    return true;
  } catch (_error) {
    return false;
  }
}

async function bootstrap() {
  await initializeStore();

  // Initialize system state
  const systemState = await systemStateService.initialize();
  await logger.info("System state initialized");

  // Start system
  await systemStateService.start();
  await logger.info("System started");

  // Start automation loop
  await automationService.start();
  await logger.info("Automation service started");

  // Clean up expired tokens periodically
  setInterval(async () => {
    try {
      await authMiddleware.cleanupExpiredTokens();
    } catch (error) {
      await logger.error("Token cleanup error", { error: error.message });
    }
  }, 60 * 60 * 1000); // Every hour

  // Check optimization needs periodically
  setInterval(async () => {
    try {
      const optimization = await systemStateService.checkOptimizationNeeded();
      if (optimization.needsOptimization) {
        await logger.warn("Optimization needed", { suggestions: optimization.suggestions });
      }
    } catch (error) {
      await logger.error("Optimization check error", { error: error.message });
    }
  }, 30 * 60 * 1000); // Every 30 minutes

  const server = http.createServer(async (request, response) => {
    const requestUrl = new URL(request.url, `http://${request.headers.host || "localhost"}`);
    const pathname = requestUrl.pathname;
    const method = request.method.toUpperCase();

    response.setHeader("Access-Control-Allow-Origin", "*");
    response.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
    response.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, X-User-Id");

    if (method === "OPTIONS") {
      return sendNoContent(response);
    }

    if (pathname === "/health" && method === "GET") {
      const status = await systemStateService.getStatus();
      return sendJson(response, 200, {
        status: "ok",
        service: config.appName,
        timestamp: new Date().toISOString(),
        systemStatus: status
      });
    }

    if (pathname === "/diagnostics" && method === "GET") {
      const diagnostics = await systemStateService.getDiagnostics();
      return sendJson(response, 200, diagnostics);
    }

    const route = routes.find((candidate) => candidate.method === method && candidate.path === pathname);

    if (!route) {
      if (method === "GET") {
        const served = await serveFrontendAsset(response, pathname);

        if (served) {
          return;
        }
      }

      return sendJson(response, 404, {
        success: false,
        message: `Route ${method} ${pathname} not found.`
      });
    }

    try {
      await route.handler(request, response, {
        query: Object.fromEntries(requestUrl.searchParams.entries())
      });
    } catch (error) {
      await logger.error("Unhandled server error", {
        path: pathname,
        method,
        error: error.message
      });

      sendJson(response, error.statusCode || 500, {
        success: false,
        message: error.statusCode ? error.message : "Internal server error.",
        error: error.message
      });
    }
  });

  server.listen(config.port, async () => {
    await logger.info("AI assistant backend started", {
      port: config.port,
      environment: config.environment
    });

    console.log(`${config.appName} listening on http://localhost:${config.port}`);
  });

  // Graceful shutdown
  process.on("SIGINT", async () => {
    await logger.info("Shutting down gracefully...");
    await automationService.stop();
    await systemStateService.stop();
    server.close(() => {
      console.log("Server closed");
      process.exit(0);
    });
  });
}

bootstrap().catch(async (error) => {
  console.error("Failed to start server:", error);
  await logger.error("Bootstrap error", { error: error.message });
  process.exit(1);
});
