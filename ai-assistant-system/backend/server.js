const http = require("http");
const fs = require("fs/promises");
const path = require("path");
const { URL } = require("url");

const config = require("./config");
const { sendJson, sendNoContent } = require("./utils/http");
const logger = require("./utils/logger");
const authRoutes = require("./routes/auth");
const aiRoutes = require("./routes/ai");
const apiRoutes = require("./routes/api");
const agentRoutes = require("./routes/agent");
const memoryRoutes = require("./routes/memory");
const systemRoutes = require("./routes/system");
const { initializeStore } = require("./database/jsonStore");

const routes = [...authRoutes, ...aiRoutes, ...agentRoutes, ...apiRoutes, ...memoryRoutes, ...systemRoutes];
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
      return sendJson(response, 200, {
        status: "ok",
        service: config.appName,
        timestamp: new Date().toISOString()
      });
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

  server.listen(config.port, () => {
    logger.info("AI assistant backend started", {
      port: config.port,
      environment: config.environment
    });

    console.log(`${config.appName} listening on http://localhost:${config.port}`);
  });
}

bootstrap().catch((error) => {
  console.error("Failed to start server:", error);
  process.exit(1);
});
