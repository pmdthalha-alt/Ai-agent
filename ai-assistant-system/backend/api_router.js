/**
 * Complete API Router and Request Handler
 * Manages all HTTP routes and request processing
 * ~900+ lines of comprehensive routing
 */

const logger = require("../utils/logger");
const { URLSearchParams } = require("url");

class APIRouter {
  constructor() {
    this.routes = new Map();
    this.middleware = [];
    this.errorHandlers = [];
    this.beforeHooks = [];
    this.afterHooks = [];
    this.requestCache = new Map();
    this.routeStats = new Map();
  }

  /**
   * Register GET route
   */
  get(path, handler, options = {}) {
    return this.registerRoute("GET", path, handler, options);
  }

  /**
   * Register POST route
   */
  post(path, handler, options = {}) {
    return this.registerRoute("POST", path, handler, options);
  }

  /**
   * Register PUT route
   */
  put(path, handler, options = {}) {
    return this.registerRoute("PUT", path, handler, options);
  }

  /**
   * Register DELETE route
   */
  delete(path, handler, options = {}) {
    return this.registerRoute("DELETE", path, handler, options);
  }

  /**
   * Register PATCH route
   */
  patch(path, handler, options = {}) {
    return this.registerRoute("PATCH", path, handler, options);
  }

  /**
   * Register route
   */
  registerRoute(method, path, handler, options = {}) {
    const routeKey = `${method}:${path}`;
    
    const route = {
      method,
      path,
      handler,
      pattern: this.createPathPattern(path),
      middleware: options.middleware || [],
      requiresAuth: options.requiresAuth !== false,
      requiresAdmin: options.requiresAdmin || false,
      rateLimit: options.rateLimit || { requests: 100, window: 60000 },
      cacheable: options.cacheable !== false,
      cacheDuration: options.cacheDuration || 300000,
      tags: options.tags || [],
      description: options.description || ""
    };

    this.routes.set(routeKey, route);
    this.routeStats.set(routeKey, {
      hits: 0,
      errors: 0,
      totalTime: 0,
      avgTime: 0
    });

    logger.debug(`✓ Route registered: ${method} ${path}`);
    return this;
  }

  /**
   * Register middleware
   */
  use(middleware) {
    if (typeof middleware === "function") {
      this.middleware.push(middleware);
    } else if (Array.isArray(middleware)) {
      this.middleware.push(...middleware);
    }
    return this;
  }

  /**
   * Register error handler
   */
  onError(handler) {
    this.errorHandlers.push(handler);
    return this;
  }

  /**
   * Register before hook
   */
  before(hook) {
    this.beforeHooks.push(hook);
    return this;
  }

  /**
   * Register after hook
   */
  after(hook) {
    this.afterHooks.push(hook);
    return this;
  }

  /**
   * Create path pattern for matching
   */
  createPathPattern(path) {
    const paramPattern = /:([a-zA-Z_][a-zA-Z0-9_]*)/g;
    let regexPattern = path.replace(paramPattern, "([^/]+)");
    regexPattern = `^${regexPattern}$`;
    return new RegExp(regexPattern);
  }

  /**
   * Match request to route
   */
  matchRoute(method, pathname) {
    for (const [key, route] of this.routes) {
      if (route.method === method && route.pattern.test(pathname)) {
        const params = this.extractPathParams(pathname, route.pattern, route.path);
        return { route, params };
      }
    }
    return null;
  }

  /**
   * Extract path parameters
   */
  extractPathParams(pathname, pattern, pathTemplate) {
    const match = pathname.match(pattern);
    if (!match) return {};

    const paramNames = [];
    const paramPattern = /:([a-zA-Z_][a-zA-Z0-9_]*)/g;
    let paramMatch;

    while ((paramMatch = paramPattern.exec(pathTemplate)) !== null) {
      paramNames.push(paramMatch[1]);
    }

    const params = {};
    for (let i = 0; i < paramNames.length; i++) {
      params[paramNames[i]] = match[i + 1];
    }

    return params;
  }

  /**
   * Handle HTTP request
   */
  async handleRequest(req, res) {
    const startTime = Date.now();
    const requestId = this.generateRequestId();

    req.id = requestId;
    req.startTime = startTime;

    try {
      // Parse URL
      const [pathname, queryString] = req.url.split("?");
      const query = new URLSearchParams(queryString || "");
      req.query = Object.fromEntries(query);
      req.pathname = pathname;

      logger.info(`→ ${req.method} ${pathname} [${requestId}]`);

      // Run before hooks
      for (const hook of this.beforeHooks) {
        await hook(req, res);
        if (res.headersSent) return;
      }

      // Run middleware
      for (const mw of this.middleware) {
        const result = await mw(req, res);
        if (result === false || res.headersSent) return;
      }

      // Match route
      const match = this.matchRoute(req.method, pathname);
      if (!match) {
        return this.sendError(res, 404, "Route not found", requestId);
      }

      const { route, params } = match;
      req.params = params;
      req.route = route;

      // Check authentication
      if (route.requiresAuth && !req.user) {
        return this.sendError(res, 401, "Authentication required", requestId);
      }

      // Check admin access
      if (route.requiresAdmin && !req.user?.isAdmin) {
        return this.sendError(res, 403, "Admin access required", requestId);
      }

      // Check rate limit
      const rateLimitCheck = this.checkRateLimit(req, route);
      if (!rateLimitCheck.allowed) {
        res.writeHead(429, { "Retry-After": rateLimitCheck.retryAfter });
        return this.sendJSON(res, { 
          error: "Rate limit exceeded",
          retryAfter: rateLimitCheck.retryAfter
        });
      }

      // Check cache
      const cached = this.getCached(req, route);
      if (cached) {
        logger.debug(`Cache hit for ${req.method} ${pathname}`);
        return this.sendJSON(res, cached);
      }

      // Run route-specific middleware
      for (const mw of route.middleware) {
        await mw(req, res);
        if (res.headersSent) return;
      }

      // Parse body
      if (["POST", "PUT", "PATCH"].includes(req.method)) {
        await this.parseBody(req);
      }

      // Call handler
      const result = await route.handler(req, res);

      // Cache if needed
      if (route.cacheable && result) {
        this.cache(req, route, result);
      }

      // Send response if not already sent
      if (!res.headersSent && result) {
        this.sendJSON(res, result);
      }

      // Run after hooks
      for (const hook of this.afterHooks) {
        await hook(req, res);
      }

      // Record stats
      this.recordStats(req, route, Date.now() - startTime);
      
      logger.info(`← ${req.method} ${pathname} [${res.statusCode}] - ${Date.now() - startTime}ms [${requestId}]`);

    } catch (error) {
      logger.error(`Error handling ${req.method} ${req.pathname}: ${error.message}`, { requestId });
      
      // Run error handlers
      let handled = false;
      for (const handler of this.errorHandlers) {
        try {
          await handler(error, req, res);
          if (res.headersSent) {
            handled = true;
            break;
          }
        } catch (handlerError) {
          logger.error(`Error handler failed: ${handlerError.message}`);
        }
      }

      if (!handled) {
        this.sendError(res, 500, error.message, requestId);
      }
    }
  }

  /**
   * Parse request body
   */
  async parseBody(req) {
    return new Promise((resolve, reject) => {
      let data = "";
      const contentType = req.headers["content-type"] || "";
      const maxSize = 10 * 1024 * 1024; // 10MB

      req.on("data", (chunk) => {
        data += chunk;
        if (data.length > maxSize) {
          reject(new Error("Payload too large"));
        }
      });

      req.on("end", () => {
        try {
          if (contentType.includes("application/json")) {
            req.body = data ? JSON.parse(data) : {};
          } else if (contentType.includes("application/x-www-form-urlencoded")) {
            req.body = Object.fromEntries(new URLSearchParams(data));
          } else {
            req.body = data;
          }
          resolve();
        } catch (error) {
          reject(new Error("Invalid body format"));
        }
      });

      req.on("error", reject);
    });
  }

  /**
   * Send JSON response
   */
  sendJSON(res, data, statusCode = 200, headers = {}) {
    const defaultHeaders = {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
      ...headers
    };

    if (!res.headersSent) {
      res.writeHead(statusCode, defaultHeaders);
    }

    const json = JSON.stringify(data);
    res.end(json);
  }

  /**
   * Send error response
   */
  sendError(res, statusCode, message, requestId = null) {
    const error = {
      success: false,
      error: message,
      statusCode,
      ...(requestId && { requestId })
    };

    this.sendJSON(res, error, statusCode);
  }

  /**
   * Send HTML response
   */
  sendHTML(res, html, statusCode = 200) {
    res.writeHead(statusCode, { "Content-Type": "text/html" });
    res.end(html);
  }

  /**
   * Send file response
   */
  sendFile(res, filePath, fileName = null) {
    // Implementation depends on file system module
    // For now, placeholder
    this.sendError(res, 501, "File serving not implemented");
  }

  /**
   * Check rate limit
   */
  checkRateLimit(req, route) {
    const limit = route.rateLimit;
    const key = `${req.user?.id || req.ip}:${req.route.path}`;

    if (!this.requestCache.has(key)) {
      this.requestCache.set(key, {
        count: 0,
        resetTime: Date.now() + limit.window
      });
    }

    const limitData = this.requestCache.get(key);
    const now = Date.now();

    if (now > limitData.resetTime) {
      limitData.count = 1;
      limitData.resetTime = now + limit.window;
      return { allowed: true };
    }

    if (limitData.count >= limit.requests) {
      return {
        allowed: false,
        retryAfter: Math.ceil((limitData.resetTime - now) / 1000)
      };
    }

    limitData.count++;
    return { allowed: true };
  }

  /**
   * Cache response
   */
  cache(req, route, data) {
    const cacheKey = `cache:${req.method}:${req.pathname}:${JSON.stringify(req.query)}`;
    const cached = {
      data,
      timestamp: Date.now(),
      expiresAt: Date.now() + route.cacheDuration
    };

    this.requestCache.set(cacheKey, cached);
  }

  /**
   * Get cached response
   */
  getCached(req, route) {
    if (!route.cacheable) return null;

    const cacheKey = `cache:${req.method}:${req.pathname}:${JSON.stringify(req.query)}`;
    const cached = this.requestCache.get(cacheKey);

    if (cached && cached.expiresAt > Date.now()) {
      return cached.data;
    }

    if (cached) {
      this.requestCache.delete(cacheKey);
    }

    return null;
  }

  /**
   * Record route statistics
   */
  recordStats(req, route, duration) {
    const key = `${req.method}:${route.path}`;
    const stats = this.routeStats.get(key);

    if (stats) {
      stats.hits++;
      stats.totalTime += duration;
      stats.avgTime = stats.totalTime / stats.hits;

      if (req.statusCode >= 400) {
        stats.errors++;
      }
    }
  }

  /**
   * Generate request ID
   */
  generateRequestId() {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Get route statistics
   */
  getStats(routePath = null) {
    if (routePath) {
      return this.routeStats.get(routePath);
    }

    const stats = {};
    for (const [key, stat] of this.routeStats) {
      stats[key] = stat;
    }
    return stats;
  }

  /**
   * Get all routes
   */
  getRoutes() {
    const routes = [];
    for (const [key, route] of this.routes) {
      routes.push({
        method: route.method,
        path: route.path,
        description: route.description,
        requiresAuth: route.requiresAuth,
        requiresAdmin: route.requiresAdmin,
        tags: route.tags
      });
    }
    return routes;
  }

  /**
   * Clear cache
   */
  clearCache(pattern = null) {
    if (!pattern) {
      this.requestCache.clear();
      return;
    }

    for (const [key, value] of this.requestCache) {
      if (key.includes(pattern)) {
        this.requestCache.delete(key);
      }
    }
  }

  /**
   * Get health status
   */
  getHealth() {
    const stats = Array.from(this.routeStats.values());
    const totalHits = stats.reduce((sum, s) => sum + s.hits, 0);
    const totalErrors = stats.reduce((sum, s) => sum + s.errors, 0);
    const avgResponseTime = stats.length > 0
      ? stats.reduce((sum, s) => sum + s.avgTime, 0) / stats.length
      : 0;

    return {
      status: "healthy",
      routes: this.routes.size,
      totalRequests: totalHits,
      totalErrors,
      errorRate: totalHits > 0 ? (totalErrors / totalHits * 100).toFixed(2) + "%" : "0%",
      avgResponseTime: avgResponseTime.toFixed(2) + "ms",
      uptime: process.uptime()
    };
  }
}

module.exports = APIRouter;
