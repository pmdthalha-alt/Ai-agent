// ============================================
// INTEGRATION GUIDE - Add Verification to server.js
// ============================================

/*
STEP 1: Add these imports after existing imports (around line 23):

const VerificationService = require("./services/verification_service");
const verificationRoutesFactory = require("./routes/verification");

STEP 2: Initialize verification service in bootstrap() (around line 65, after initializeStore()):

// Initialize verification service
const verificationService = new VerificationService(logger, config.database.path);

STEP 3: Create verification routes (right after verificationService initialization):

// Create verification routes
const verificationRoutes = verificationRoutesFactory(verificationService, logger);

// Convert routes to your route format
const formattedVerificationRoutes = [
  {
    method: "POST",
    path: "/api/verification/send-code",
    handler: async (req, res) => {
      let body = "";
      req.on("data", (chunk) => (body += chunk));
      req.on("end", () => {
        verificationRoutes.emit("POST /api/verification/send-code", req, res);
      });
    }
  },
  {
    method: "POST",
    path: "/api/verification/verify-code",
    handler: async (req, res) => {
      let body = "";
      req.on("data", (chunk) => (body += chunk));
      req.on("end", () => {
        verificationRoutes.emit("POST /api/verification/verify-code", req, res);
      });
    }
  },
  {
    method: "GET",
    path: "/api/verification/status/:phoneNumber",
    handler: async (req, res) => {
      verificationRoutes.emit("GET /api/verification/status/:phoneNumber", req, res);
    }
  },
  {
    method: "POST",
    path: "/api/verification/resend-code",
    handler: async (req, res) => {
      let body = "";
      req.on("data", (chunk) => (body += chunk));
      req.on("end", () => {
        verificationRoutes.emit("POST /api/verification/resend-code", req, res);
      });
    }
  },
  {
    method: "GET",
    path: "/api/verification/stats",
    handler: async (req, res) => {
      verificationRoutes.emit("GET /api/verification/stats", req, res);
    }
  }
];

STEP 4: Add verification routes to routes array (around line 32):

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
  ...mcpRoutes,
  ...formattedVerificationRoutes  // ADD THIS LINE
];

STEP 5: Clear expired verifications periodically (add after token cleanup, around line 100):

// Clear expired verifications every hour
setInterval(async () => {
  try {
    await verificationService.clearExpired();
  } catch (error) {
    await logger.error("Verification cleanup error", { error: error.message });
  }
}, 60 * 60 * 1000);

STEP 6: Serve login and verification pages in serveFrontendAsset() - they should auto-serve!

---

SIMPLER ALTERNATIVE: Use Express Wrapper

If your server.js uses Express internally, add:

const VerificationService = require("./services/verification_service");
const verificationRoutes = require("./routes/verification");

// In your app initialization:
const verificationService = new VerificationService(logger, config.database.path);
app.use('/api/verification', verificationRoutes(verificationService, logger));

*/

// File created for reference - actual integration needed in server.js
module.exports = {
  instructions: "See comments above for integration steps"
};
