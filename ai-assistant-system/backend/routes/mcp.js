const mcpService = require("../services/mcp_service");
const authService = require("../services/auth_service");
const { sendJson, readJsonBody, createHttpError } = require("../utils/http");
const logger = require("../utils/logger");

/**
 * Get MCP server info
 */
async function getServerInfo(request, response) {
  try {
    const info = mcpService.getServerInfo();
    return sendJson(response, 200, {
      success: true,
      data: info
    });
  } catch (error) {
    return sendJson(response, 500, {
      success: false,
      message: error.message
    });
  }
}

/**
 * List available tools
 */
async function listTools(request, response) {
  try {
    const tools = mcpService.getTools();
    return sendJson(response, 200, {
      success: true,
      tools
    });
  } catch (error) {
    return sendJson(response, 500, {
      success: false,
      message: error.message
    });
  }
}

/**
 * Execute a tool
 */
async function executeTool(request, response) {
  try {
    const payload = await readJsonBody(request);
    const { toolName, input, userId } = payload;

    if (!toolName) {
      return sendJson(response, 400, {
        success: false,
        message: "toolName is required"
      });
    }

    // Verify user access
    await authService.verifyAccess({
      userId,
      token: authService.extractToken(request, payload)
    });

    const result = await mcpService.executeTool(toolName, input || {}, {
      userId
    });

    await logger.info("MCP tool executed", {
      tool: toolName,
      userId
    });

    return sendJson(response, 200, {
      success: true,
      tool: toolName,
      result
    });
  } catch (error) {
    await logger.error("MCP tool execution failed", { error: error.message });
    return sendJson(response, 500, {
      success: false,
      message: error.message
    });
  }
}

/**
 * Register a custom tool
 */
async function registerTool(request, response) {
  try {
    const payload = await readJsonBody(request);
    const { name, description, inputSchema, userId } = payload;

    if (!name) {
      return sendJson(response, 400, {
        success: false,
        message: "Tool name is required"
      });
    }

    // Verify user access
    await authService.verifyAccess({
      userId,
      token: authService.extractToken(request, payload)
    });

    mcpService.registerTool({
      name,
      description,
      inputSchema,
      handler: async (input, context) => {
        // Custom handler logic
        return { success: true, input };
      }
    });

    await logger.info("Custom tool registered", { tool: name, userId });

    return sendJson(response, 200, {
      success: true,
      message: `Tool '${name}' registered successfully`
    });
  } catch (error) {
    return sendJson(response, 500, {
      success: false,
      message: error.message
    });
  }
}

/**
 * Get tool schema
 */
async function getToolSchema(request, response, context) {
  try {
    const { toolName } = context.query;

    if (!toolName) {
      return sendJson(response, 400, {
        success: false,
        message: "toolName query parameter required"
      });
    }

    const tools = mcpService.getTools();
    const tool = tools.find((t) => t.name === toolName);

    if (!tool) {
      return sendJson(response, 404, {
        success: false,
        message: `Tool not found: ${toolName}`
      });
    }

    return sendJson(response, 200, {
      success: true,
      tool
    });
  } catch (error) {
    return sendJson(response, 500, {
      success: false,
      message: error.message
    });
  }
}

module.exports = [
  { method: "GET", path: "/mcp/info", handler: getServerInfo },
  { method: "GET", path: "/mcp/tools", handler: listTools },
  { method: "POST", path: "/mcp/tools/execute", handler: executeTool },
  { method: "POST", path: "/mcp/tools/register", handler: registerTool },
  { method: "GET", path: "/mcp/tools/schema", handler: getToolSchema }
];
