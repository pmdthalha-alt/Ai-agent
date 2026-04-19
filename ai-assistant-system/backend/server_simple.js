const http = require("http");
const url = require("url");
const path = require("path");
const fs = require("fs");

// Load services with error handling
let MessagingAssistantService, SimpleLLMProvider;
try {
  MessagingAssistantService = require('./services/messaging_assistant_service_v2');
  SimpleLLMProvider = require('./services/simple_llm_provider');
} catch (error) {
  console.error('⚠️  Failed to load services:', error.message);
  // Fallback implementations
  MessagingAssistantService = class {
    constructor() {
      this.userStatuses = new Map();
      this.incomingMessages = new Map();
    }
    async setUserStatus(userId, userName, msg) {
      const data = { userId, userName, message: msg, timestamp: new Date().toISOString() };
      this.userStatuses.set(userId, data);
      return { success: true, status: msg };
    }
    async handleIncomingMessage(userId, sender, contact, msg) {
      const reply = `Hi! I'm the assistant. Got your message: "${msg}". Will respond soon!`;
      const data = { id: Date.now().toString(), from: sender, message: msg, assistantReply: reply, timestamp: new Date().toISOString() };
      if (!this.incomingMessages.has(userId)) this.incomingMessages.set(userId, []);
      this.incomingMessages.get(userId).push(data);
      return data;
    }
    getUserStatus(userId) { return this.userStatuses.get(userId) || {}; }
    getMessages(userId) { return this.incomingMessages.get(userId) || []; }
    getAnalytics(userId) {
      const msgs = this.incomingMessages.get(userId) || [];
      return { totalMessages: msgs.length, todayMessages: 0, uniqueContacts: 0 };
    }
  };
  SimpleLLMProvider = class {
    async generate(opts) { return `Auto-reply to: ${opts.prompt.substring(0, 50)}...`; }
  };
}

// Initialize services
const llmProvider = new SimpleLLMProvider({ llmEnabled: true });
const messagingService = new MessagingAssistantService(llmProvider);

// ============================================
// SECURITY HEADERS
// ============================================
const SECURE_HEADERS = {
  "Access-Control-Allow-Origin": "http://localhost:3000",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "X-XSS-Protection": "1; mode=block",
  "Strict-Transport-Security": "max-age=31536000; includeSubDomains"
};

// Rate limiting per IP
const ipRateLimits = new Map();
const RATE_LIMIT_REQUESTS = 100;
const RATE_LIMIT_WINDOW = 60000; // 1 minute

function checkRateLimit(ip) {
  const now = Date.now();
  const record = ipRateLimits.get(ip);

  if (!record) {
    ipRateLimits.set(ip, { count: 1, resetTime: now + RATE_LIMIT_WINDOW });
    return true;
  }

  if (now > record.resetTime) {
    ipRateLimits.set(ip, { count: 1, resetTime: now + RATE_LIMIT_WINDOW });
    return true;
  }

  if (record.count >= RATE_LIMIT_REQUESTS) {
    return false;
  }

  record.count++;
  return true;
}

// Simple HTTP response helpers
function sendJson(res, statusCode, data) {
  res.writeHead(statusCode, { "Content-Type": "application/json" });
  res.end(JSON.stringify(data));
}

function sendFile(res, filePath) {
  const ext = path.extname(filePath);
  const contentTypes = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8"
  };

  try {
    const content = fs.readFileSync(filePath);
    res.writeHead(200, { "Content-Type": contentTypes[ext] || "text/plain" });
    res.end(content);
  } catch (err) {
    res.writeHead(404, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "File not found" }));
  }
}

// Create server
const server = http.createServer(async (req, res) => {
  const clientIp = req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'unknown';

  // Apply security headers
  Object.entries(SECURE_HEADERS).forEach(([key, value]) => {
    res.setHeader(key, value);
  });

  // Check rate limiting
  if (!checkRateLimit(clientIp)) {
    res.writeHead(429, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "Too many requests. Please try again later." }));
    return;
  }

  if (req.method === "OPTIONS") {
    res.writeHead(200);
    res.end();
    return;
  }

  const parsedUrl = url.parse(req.url, true);
  const pathname = parsedUrl.pathname;
  const query = parsedUrl.query;

  // ============================================
  // API ROUTES - MESSAGING
  // ============================================

  // POST /api/messaging/status - Set user status
  if (pathname === "/api/messaging/status" && req.method === "POST") {
    let body = "";
    req.on("data", chunk => (body += chunk.toString().slice(0, 10000))); // Limit body size
    req.on("end", async () => {
      try {
        const data = JSON.parse(body);
        const statusMessage = data.status || data.statusMessage; // Accept both field names
        
        if (!data.userId || !data.userName || !statusMessage) {
          res.writeHead(400, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ error: "Missing required fields: userId, userName, statusMessage" }));
          return;
        }

        const result = await messagingService.setUserStatus(
          data.userId.toString().slice(0, 100),
          data.userName.toString().slice(0, 100),
          statusMessage.toString().slice(0, 500)
        );
        
        sendJson(res, 200, { success: true, data: result });
      } catch (err) {
        console.error("❌ Error setting status:", err.message);
        sendJson(res, 400, { error: err.message || "Invalid JSON" });
      }
    });
    return;
  }

  // GET /api/messaging/status - Get current status
  if (pathname === "/api/messaging/status" && req.method === "GET") {
    try {
      const userId = (query.userId || "user1").toString().slice(0, 100);
      const status = messagingService.getUserStatus(userId);
      sendJson(res, 200, { data: status });
    } catch (err) {
      console.error("❌ Error getting status:", err.message);
      sendJson(res, 500, { error: "Internal server error" });
    }
    return;
  }

  // POST /api/messaging/incoming - Handle incoming message
  if (pathname === "/api/messaging/incoming" && req.method === "POST") {
    let body = "";
    req.on("data", chunk => (body += chunk.toString().slice(0, 10000)));
    req.on("end", async () => {
      try {
        const data = JSON.parse(body);
        const messageText = data.message || data.messageText; // Accept both field names
        
        if (!data.userId || !messageText) {
          res.writeHead(400, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ error: "Missing required fields: userId, messageText" }));
          return;
        }

        const message = await messagingService.handleIncomingMessage(
          data.userId.toString().slice(0, 100),
          (data.senderName || "Caller").toString().slice(0, 100),
          (data.senderContact || "Unknown").toString().slice(0, 100),
          messageText.toString().slice(0, 1000)
        );
        
        sendJson(res, 200, { success: true, data: message });
      } catch (err) {
        console.error("❌ Error handling message:", err.message);
        sendJson(res, 400, { error: err.message || "Invalid JSON" });
      }
    });
    return;
  }

  // GET /api/messaging/incoming - Get all messages
  if (pathname === "/api/messaging/incoming" && req.method === "GET") {
    try {
      const userId = (query.userId || "user1").toString().slice(0, 100);
      const messages = messagingService.getMessages(userId);
      sendJson(res, 200, { data: messages });
    } catch (err) {
      console.error("❌ Error getting messages:", err.message);
      sendJson(res, 500, { error: "Internal server error" });
    }
    return;
  }

  // GET /api/messaging/analytics - Get statistics
  if (pathname === "/api/messaging/analytics" && req.method === "GET") {
    try {
      const userId = (query.userId || "user1").toString().slice(0, 100);
      const analytics = messagingService.getAnalytics(userId);
      sendJson(res, 200, { data: analytics });
    } catch (err) {
      console.error("❌ Error getting analytics:", err.message);
      sendJson(res, 500, { error: "Internal server error" });
    }
    return;
  }

  // DELETE /api/messaging/status - Clear status
  if (pathname === "/api/messaging/status" && req.method === "DELETE") {
    try {
      const userId = (query.userId || "user1").toString().slice(0, 100);
      const result = await messagingService.clearStatus(userId);
      sendJson(res, 200, result);
    } catch (err) {
      console.error("❌ Error clearing status:", err.message);
      sendJson(res, 500, { error: "Internal server error" });
    }
    return;
  }

  // DELETE /api/messaging/incoming - Clear messages
  if (pathname === "/api/messaging/incoming" && req.method === "DELETE") {
    try {
      const userId = (query.userId || "user1").toString().slice(0, 100);
      const result = await messagingService.clearMessages(userId);
      sendJson(res, 200, result);
    } catch (err) {
      console.error("❌ Error clearing messages:", err.message);
      sendJson(res, 500, { error: "Internal server error" });
    }
    return;
  }

  // ============================================
  // FRONTEND STATIC FILES
  // ============================================
  const frontendDir = path.join(__dirname, "..", "frontend");
  
  const fileRoutes = {
    "/": "index.html",
    "/index.html": "index.html",
    "/messaging.html": "messaging.html",
    "/voice.html": "voice.html",
    "/features.html": "features.html",
    "/chat.html": "chat.html"
  };

  if (fileRoutes[pathname]) {
    sendFile(res, path.join(frontendDir, fileRoutes[pathname]));
    return;
  }

  // CSS and JS files
  if (pathname.endsWith(".css") || pathname.endsWith(".js")) {
    const filePath = path.join(frontendDir, pathname);
    // Security: prevent directory traversal
    if (path.relative(frontendDir, filePath).startsWith("..")) {
      res.writeHead(403, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Forbidden" }));
      return;
    }
    sendFile(res, filePath);
    return;
  }

  // 404 for unknown routes
  sendJson(res, 404, { error: "Not found" });
});

// ============================================
// HTTP RESPONSE HELPERS
// ============================================
function sendJson(res, statusCode, data) {
  res.writeHead(statusCode, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(data));
}

function sendFile(res, filePath) {
  const ext = path.extname(filePath);
  const contentTypes = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8"
  };

  try {
    const content = fs.readFileSync(filePath);
    res.writeHead(200, { 
      "Content-Type": contentTypes[ext] || "text/plain",
      "Cache-Control": "public, max-age=3600"
    });
    res.end(content);
  } catch (err) {
    res.writeHead(404, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "File not found" }));
  }
}

// ============================================
// START SERVER
// ============================================
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`\n${'='.repeat(60)}`);
  console.log(`✅ MESSAGING ASSISTANT RUNNING`);
  console.log(`${'='.repeat(60)}`);
  console.log(`📱 Server: http://localhost:${PORT}`);
  console.log(`💬 Messaging: http://localhost:${PORT}/messaging.html`);
  console.log(`🎙️  Voice Agent: http://localhost:${PORT}/voice.html`);
  console.log(`${'='.repeat(60)}`);
  console.log(`✨ Security Features:`);
  console.log(`  ✓ Real LLM integration (with fallback templates)`);
  console.log(`  ✓ Rate limiting protection (${RATE_LIMIT_REQUESTS}/min per IP)`);
  console.log(`  ✓ Security headers (CORS, XSS, clickjacking protection)`);
  console.log(`  ✓ Input validation & sanitization`);
  console.log(`  ✓ Directory traversal prevention`);
  console.log(`  ✓ Error handling with fallbacks`);
  console.log(`${'='.repeat(60)}\n`);
});
