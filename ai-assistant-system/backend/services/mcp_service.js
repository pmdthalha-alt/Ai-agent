const crypto = require("crypto");
const { readCollection, writeCollection } = require("../database/jsonStore");
const logger = require("../utils/logger");
const { createHttpError } = require("../utils/http");

/**
 * MCP Service - Model Context Protocol support
 * Allows AI to access tools and resources through standardized interface
 */

class MCPService {
  constructor() {
    this.tools = {};
    this.resources = {};
    this.initializeDefaultTools();
  }

  /**
   * Initialize built-in tools
   */
  initializeDefaultTools() {
    this.registerTool({
      name: "get_agent_memory",
      description: "Retrieve agent's long-term memory",
      inputSchema: {
        type: "object",
        properties: {
          category: { type: "string", description: "Memory category to filter" },
          limit: { type: "number", description: "Number of memories to return" }
        }
      },
      handler: this.getAgentMemory.bind(this)
    });

    this.registerTool({
      name: "store_memory",
      description: "Store a new memory for the agent",
      inputSchema: {
        type: "object",
        properties: {
          content: { type: "string", description: "Memory content" },
          category: { type: "string", description: "Memory category" },
          importance: { type: "number", description: "Importance score 0-1" }
        },
        required: ["content", "category"]
      },
      handler: this.storeMemory.bind(this)
    });

    this.registerTool({
      name: "send_sms",
      description: "Send an SMS message",
      inputSchema: {
        type: "object",
        properties: {
          phone: { type: "string", description: "Phone number" },
          message: { type: "string", description: "Message content" }
        },
        required: ["phone", "message"]
      },
      handler: this.sendSMS.bind(this)
    });

    this.registerTool({
      name: "send_whatsapp",
      description: "Send a WhatsApp message",
      inputSchema: {
        type: "object",
        properties: {
          phone: { type: "string", description: "Phone number" },
          message: { type: "string", description: "Message content" }
        },
        required: ["phone", "message"]
      },
      handler: this.sendWhatsApp.bind(this)
    });

    this.registerTool({
      name: "send_email",
      description: "Send an email",
      inputSchema: {
        type: "object",
        properties: {
          to: { type: "string", description: "Recipient email" },
          subject: { type: "string", description: "Email subject" },
          body: { type: "string", description: "Email body" }
        },
        required: ["to", "subject", "body"]
      },
      handler: this.sendEmail.bind(this)
    });

    this.registerTool({
      name: "get_conversation_context",
      description: "Get recent conversation context",
      inputSchema: {
        type: "object",
        properties: {
          limit: { type: "number", description: "Number of messages" }
        }
      },
      handler: this.getConversationContext.bind(this)
    });

    this.registerTool({
      name: "get_agent_status",
      description: "Get current agent status",
      inputSchema: {
        type: "object",
        properties: {}
      },
      handler: this.getAgentStatus.bind(this)
    });

    this.registerTool({
      name: "update_agent_personality",
      description: "Update agent personality traits",
      inputSchema: {
        type: "object",
        properties: {
          personality: { type: "string", description: "New personality description" },
          tone: { type: "string", description: "Default tone" }
        }
      },
      handler: this.updateAgentPersonality.bind(this)
    });
  }

  /**
   * Register a new tool
   */
  registerTool(toolDefinition) {
    const { name, description, inputSchema, handler } = toolDefinition;

    if (!name || !handler) {
      throw createHttpError("Tool must have name and handler", 400);
    }

    this.tools[name] = {
      name,
      description,
      inputSchema,
      handler
    };

    logger.info("MCP tool registered", { tool: name });
  }

  /**
   * Get all available tools
   */
  getTools() {
    return Object.values(this.tools).map((tool) => ({
      name: tool.name,
      description: tool.description,
      inputSchema: tool.inputSchema
    }));
  }

  /**
   * Execute a tool
   */
  async executeTool(toolName, input = {}, context = {}) {
    const tool = this.tools[toolName];

    if (!tool) {
      throw createHttpError(`Tool not found: ${toolName}`, 404);
    }

    try {
      await logger.info("MCP tool executed", { tool: toolName, input });
      return await tool.handler(input, context);
    } catch (error) {
      await logger.error("MCP tool execution failed", { tool: toolName, error: error.message });
      throw error;
    }
  }

  /**
   * Tool handlers
   */

  async getAgentMemory(input, context) {
    const { category, limit = 10 } = input;
    const { userId } = context;

    if (!userId) {
      throw createHttpError("userId required in context", 400);
    }

    const memories = await readCollection("agentMemories");
    let filtered = memories.filter((m) => m.userId === userId);

    if (category) {
      filtered = filtered.filter((m) => m.category === category);
    }

    return {
      memories: filtered
        .sort((a, b) => b.importance - a.importance)
        .slice(0, limit)
    };
  }

  async storeMemory(input, context) {
    const { content, category, importance = 0.5 } = input;
    const { userId } = context;

    if (!userId) {
      throw createHttpError("userId required in context", 400);
    }

    const memory = {
      id: crypto.randomUUID(),
      userId,
      category: category || "general",
      title: content.substring(0, 50),
      content,
      importance,
      source: "mcp",
      createdAt: new Date().toISOString()
    };

    const memories = await readCollection("agentMemories");
    memories.push(memory);
    await writeCollection("agentMemories", memories);

    return { success: true, memoryId: memory.id };
  }

  async sendSMS(input, context) {
    const { phone, message } = input;

    if (!phone || !message) {
      throw createHttpError("phone and message required", 400);
    }

    const twilioService = require("./twilio_service");
    return await twilioService.sendSms(phone, message);
  }

  async sendWhatsApp(input, context) {
    const { phone, message } = input;

    if (!phone || !message) {
      throw createHttpError("phone and message required", 400);
    }

    const { WhatsAppService } = require("./messaging_service");
    return await WhatsAppService.sendMessage(phone, message);
  }

  async sendEmail(input, context) {
    const { to, subject, body } = input;

    if (!to || !subject || !body) {
      throw createHttpError("to, subject, body required", 400);
    }

    const { GmailService } = require("./messaging_service");
    return await GmailService.sendEmail(to, subject, body);
  }

  async getConversationContext(input, context) {
    const { limit = 10 } = input;
    const { userId, conversationId } = context;

    if (!userId) {
      throw createHttpError("userId required in context", 400);
    }

    const conversations = await readCollection("conversations");
    let conv = conversations.find((c) => c.userId === userId);

    if (conversationId) {
      conv = conversations.find((c) => c.id === conversationId && c.userId === userId);
    }

    if (!conv) {
      return { messages: [] };
    }

    return {
      messages: conv.messages.slice(-limit),
      conversationId: conv.id
    };
  }

  async getAgentStatus(input, context) {
    const { userId } = context;

    if (!userId) {
      throw createHttpError("userId required in context", 400);
    }

    const agents = await readCollection("agents");
    const agent = agents.find((a) => a.userId === userId);

    if (!agent) {
      throw createHttpError("Agent not found", 404);
    }

    return {
      agentId: agent.id,
      status: agent.status,
      name: agent.name,
      brain: agent.brain,
      voice: agent.voice,
      memory: agent.memory
    };
  }

  async updateAgentPersonality(input, context) {
    const { personality, tone } = input;
    const { userId } = context;

    if (!userId) {
      throw createHttpError("userId required in context", 400);
    }

    const agents = await readCollection("agents");
    const agent = agents.find((a) => a.userId === userId);

    if (!agent) {
      throw createHttpError("Agent not found", 404);
    }

    if (personality) {
      agent.brain.personality = personality;
    }
    if (tone) {
      agent.brain.defaultTone = tone;
    }

    agent.updatedAt = new Date().toISOString();
    await writeCollection("agents", agents);

    return { success: true, agent };
  }

  /**
   * Get MCP server info
   */
  getServerInfo() {
    return {
      name: "Autonomous AI Agent MCP Server",
      version: "1.0.0",
      capabilities: ["tools", "resources", "sampling"],
      tools: this.getTools(),
      resources: Object.keys(this.resources)
    };
  }
}

module.exports = new MCPService();
