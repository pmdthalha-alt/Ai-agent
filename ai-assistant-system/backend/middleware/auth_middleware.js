const { readCollection } = require("../database/jsonStore");
const logger = require("../utils/advanced_logger");
const { createHttpError } = require("../utils/http");
const crypto = require("crypto");

/**
 * Authentication Middleware
 * Validates requests and manages session tokens
 */

class AuthMiddleware {
  /**
   * Validate request token
   */
  async validateToken(token) {
    if (!token) {
      throw createHttpError("No token provided", 401);
    }

    const authCodes = await readCollection("authCodes");
    const session = authCodes.find((a) => a.token === token && !a.expired);

    if (!session) {
      throw createHttpError("Invalid or expired token", 401);
    }

    // Update last activity
    session.lastActivity = new Date().toISOString();
    await logger.debug("Token validated", { userId: session.userId });

    return session;
  }

  /**
   * Generate session token
   */
  async generateToken(userId, expiresIn = 24 * 60 * 60 * 1000) {
    // 24 hours default
    const token = crypto.randomBytes(32).toString("hex");
    const session = {
      id: `session_${Date.now()}`,
      userId,
      token,
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + expiresIn).toISOString(),
      lastActivity: new Date().toISOString(),
      expired: false,
      ipAddress: "", // Will be set by caller if needed
      userAgent: "" // Will be set by caller if needed
    };

    const authCodes = await readCollection("authCodes");
    authCodes.push(session);
    await require("../database/jsonStore").writeCollection("authCodes", authCodes);

    await logger.info("Session token generated", { userId });
    return token;
  }

  /**
   * Revoke token
   */
  async revokeToken(token) {
    const authCodes = await readCollection("authCodes");
    const session = authCodes.find((a) => a.token === token);

    if (session) {
      session.expired = true;
      session.revokedAt = new Date().toISOString();
      await require("../database/jsonStore").writeCollection("authCodes", authCodes);
      await logger.info("Token revoked", { userId: session.userId });
    }
  }

  /**
   * Verify user ownership
   */
  async verifyOwnership(userId, requestingUserId) {
    if (userId !== requestingUserId) {
      throw createHttpError("Unauthorized: User mismatch", 403);
    }
  }

  /**
   * Check rate limiting
   */
  async checkRateLimit(userId, limit = 100, windowMs = 60 * 1000) {
    // 100 requests per minute
    const logs = await require("../utils/advanced_logger").getLogsForUser(userId, 1000);
    const windowStart = new Date(Date.now() - windowMs);

    const recentLogs = logs.filter((l) => new Date(l.timestamp) > windowStart);

    if (recentLogs.length >= limit) {
      await logger.warn("Rate limit exceeded", { userId, limit, window: windowMs });
      throw createHttpError("Rate limit exceeded", 429);
    }
  }

  /**
   * Validate request body
   */
  validateRequestBody(body, requiredFields = []) {
    if (!body) {
      throw createHttpError("Request body required", 400);
    }

    const missing = requiredFields.filter((field) => !body[field]);

    if (missing.length > 0) {
      throw createHttpError(`Missing required fields: ${missing.join(", ")}`, 400);
    }
  }

  /**
   * Validate API endpoint permission
   */
  async validateEndpointPermission(userId, endpoint) {
    const users = await readCollection("users");
    const user = users.find((u) => u.id === userId);

    if (!user) {
      throw createHttpError("User not found", 404);
    }

    // Add permission system as needed
    // For now, all authenticated users have access

    return true;
  }

  /**
   * Log authentication event
   */
  async logAuthEvent(eventType, userId, metadata = {}) {
    await logger.info("Auth event", {
      eventType,
      userId,
      ...metadata
    });
  }

  /**
   * Clean up expired tokens
   */
  async cleanupExpiredTokens() {
    const authCodes = await readCollection("authCodes");
    const now = new Date();

    const filtered = authCodes.filter((entry) => {
      // Keep OTP verification records separate from token cleanup.
      if (!entry.token) {
        return true;
      }

      if (entry.expired) {
        return false;
      }

      if (entry.expiresAt && new Date(entry.expiresAt) < now) {
        return false;
      }

      return true;
    });

    await require("../database/jsonStore").writeCollection("authCodes", filtered);
    await logger.info("Expired tokens cleaned up", {
      removed: authCodes.length - filtered.length
    });
  }

  /**
   * Middleware function for HTTP server
   */
  middleware() {
    return async (req, res, next) => {
      try {
        // Skip auth for public endpoints
        if (this.isPublicEndpoint(req.url)) {
          return next();
        }

        // Extract token from headers
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith("Bearer ")) {
          throw createHttpError("No authorization header", 401);
        }

        const token = authHeader.substring(7);
        const session = await this.validateToken(token);

        // Attach user info to request
        req.user = {
          id: session.userId,
          token,
          session
        };

        next();
      } catch (error) {
        const statusCode = error.statusCode || 500;
        res.writeHead(statusCode, { "Content-Type": "application/json" });
        res.end(
          JSON.stringify({
            error: error.message,
            statusCode
          })
        );
      }
    };
  }

  /**
   * Check if endpoint is public
   */
  isPublicEndpoint(url) {
    const publicEndpoints = ["/auth/login", "/auth/register", "/health", "/status"];
    return publicEndpoints.some((endpoint) => url.startsWith(endpoint));
  }
}

module.exports = new AuthMiddleware();
