const { readCollection, writeCollection } = require("../database/jsonStore");
const logger = require("../utils/advanced_logger");

/**
 * System State Service
 * Manages and tracks overall system state
 */

class SystemStateService {
  /**
   * Initialize system state
   */
  async initialize() {
    const system = await readCollection("system");

    if (system.length === 0) {
      const initialState = this.createDefaultState();
      await writeCollection("system", [initialState]);
      await logger.info("System state initialized");
      return initialState;
    }

    return system[0];
  }

  /**
   * Create default system state
   */
  createDefaultState() {
    return {
      id: "system_state",
      aiStatus: "idle", // idle, active, learning, processing
      isRunning: false,
      isAutomationRunning: false,
      
      // Activity tracking
      lastActivity: new Date().toISOString(),
      lastActivityType: "initialization",
      totalActivities: 0,
      
      // Performance metrics
      averageResponseTime: 0,
      totalMessagesProcessed: 0,
      totalDecisionsMade: 0,
      totalResponsesGenerated: 0,
      
      // Mode
      currentMode: "assistant", // assistant, learning, idle
      modeStartedAt: new Date().toISOString(),
      
      // Users
      activeUsers: [],
      totalUsersInteracted: 0,
      
      // Automation
      pendingMessages: [],
      scheduledActions: [],
      
      // Errors
      errorCount: 0,
      lastError: null,
      errorHistory: [],
      
      // Optimization
      needsOptimization: false,
      optimizationSuggestions: [],
      
      // Timestamps
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      startedAt: null
    };
  }

  /**
   * Start system
   */
  async start() {
    const system = await readCollection("system");
    const state = system[0] || this.createDefaultState();

    state.isRunning = true;
    state.aiStatus = "active";
    state.startedAt = new Date().toISOString();
    state.currentMode = "assistant";
    state.modeStartedAt = new Date().toISOString();
    state.lastActivity = new Date().toISOString();
    state.lastActivityType = "system_start";
    state.updatedAt = new Date().toISOString();

    system[0] = state;
    await writeCollection("system", system);

    await logger.info("System started");
    return state;
  }

  /**
   * Stop system
   */
  async stop() {
    const system = await readCollection("system");
    const state = system[0] || {};

    state.isRunning = false;
    state.aiStatus = "idle";
    state.currentMode = "idle";
    state.lastActivity = new Date().toISOString();
    state.lastActivityType = "system_stop";
    state.updatedAt = new Date().toISOString();

    system[0] = state;
    await writeCollection("system", system);

    await logger.info("System stopped");
    return state;
  }

  /**
   * Update AI status
   */
  async updateStatus(newStatus) {
    const system = await readCollection("system");
    const state = system[0] || {};

    const validStatuses = ["idle", "active", "learning", "processing"];
    if (!validStatuses.includes(newStatus)) {
      throw new Error(`Invalid status: ${newStatus}`);
    }

    state.aiStatus = newStatus;
    state.lastActivity = new Date().toISOString();
    state.lastActivityType = "status_update";
    state.updatedAt = new Date().toISOString();

    system[0] = state;
    await writeCollection("system", system);

    await logger.info("Status updated", { newStatus });
    return state;
  }

  /**
   * Change mode
   */
  async changeMode(newMode) {
    const system = await readCollection("system");
    const state = system[0] || {};

    const validModes = ["assistant", "learning", "idle"];
    if (!validModes.includes(newMode)) {
      throw new Error(`Invalid mode: ${newMode}`);
    }

    const previousMode = state.currentMode;
    state.currentMode = newMode;
    state.modeStartedAt = new Date().toISOString();
    state.lastActivity = new Date().toISOString();
    state.lastActivityType = "mode_change";
    state.updatedAt = new Date().toISOString();

    system[0] = state;
    await writeCollection("system", system);

    await logger.info("Mode changed", { previousMode, newMode });
    return state;
  }

  /**
   * Record activity
   */
  async recordActivity(activityType, metadata = {}) {
    const system = await readCollection("system");
    const state = system[0] || {};

    state.lastActivity = new Date().toISOString();
    state.lastActivityType = activityType;
    state.totalActivities = (state.totalActivities || 0) + 1;
    state.updatedAt = new Date().toISOString();

    system[0] = state;
    await writeCollection("system", system);

    await logger.debug("Activity recorded", { activityType, metadata });
  }

  /**
   * Update active users
   */
  async updateActiveUsers(userId, isActive = true) {
    const system = await readCollection("system");
    const state = system[0] || {};

    state.activeUsers = state.activeUsers || [];

    if (isActive) {
      if (!state.activeUsers.includes(userId)) {
        state.activeUsers.push(userId);
      }
    } else {
      state.activeUsers = state.activeUsers.filter((u) => u !== userId);
    }

    state.totalUsersInteracted = Math.max(
      state.totalUsersInteracted || 0,
      state.activeUsers.length
    );
    state.updatedAt = new Date().toISOString();

    system[0] = state;
    await writeCollection("system", system);
  }

  /**
   * Record error
   */
  async recordError(error, context = {}) {
    const system = await readCollection("system");
    const state = system[0] || {};

    state.errorCount = (state.errorCount || 0) + 1;
    state.lastError = {
      message: error.message,
      timestamp: new Date().toISOString(),
      context
    };

    state.errorHistory = state.errorHistory || [];
    state.errorHistory.push(state.lastError);

    // Keep only last 100 errors
    if (state.errorHistory.length > 100) {
      state.errorHistory.shift();
    }

    state.updatedAt = new Date().toISOString();

    system[0] = state;
    await writeCollection("system", system);

    await logger.error("Error recorded", { error: error.message, context });
  }

  /**
   * Update performance metrics
   */
  async updateMetrics(metrics) {
    const system = await readCollection("system");
    const state = system[0] || {};

    if (metrics.responseTime) {
      const current = state.averageResponseTime || 0;
      const total = state.totalResponsesGenerated || 0;
      state.averageResponseTime = (current * total + metrics.responseTime) / (total + 1);
    }

    if (metrics.messageProcessed) {
      state.totalMessagesProcessed = (state.totalMessagesProcessed || 0) + 1;
    }

    if (metrics.decisionMade) {
      state.totalDecisionsMade = (state.totalDecisionsMade || 0) + 1;
    }

    if (metrics.responseGenerated) {
      state.totalResponsesGenerated = (state.totalResponsesGenerated || 0) + 1;
    }

    state.updatedAt = new Date().toISOString();

    system[0] = state;
    await writeCollection("system", system);
  }

  /**
   * Check if optimization needed
   */
  async checkOptimizationNeeded() {
    const system = await readCollection("system");
    const state = system[0] || {};

    const suggestions = [];

    // Check average response time
    if (state.averageResponseTime > 2000) {
      suggestions.push({
        type: "performance",
        message: "Response time is high, consider optimizing AI engine",
        priority: "high"
      });
    }

    // Check error rate
    if (state.errorCount > 100) {
      suggestions.push({
        type: "stability",
        message: "High error rate detected, review error logs",
        priority: "high"
      });
    }

    // Check memory usage
    const memUsage = process.memoryUsage();
    if (memUsage.heapUsed / memUsage.heapTotal > 0.9) {
      suggestions.push({
        type: "memory",
        message: "High memory usage, consider cleanup",
        priority: "high"
      });
    }

    state.optimizationSuggestions = suggestions;
    state.needsOptimization = suggestions.length > 0;
    state.updatedAt = new Date().toISOString();

    system[0] = state;
    await writeCollection("system", system);

    return {
      needsOptimization: state.needsOptimization,
      suggestions
    };
  }

  /**
   * Get system status
   */
  async getStatus() {
    const system = await readCollection("system");
    const state = system[0] || {};

    const uptime = state.startedAt ? Date.now() - new Date(state.startedAt).getTime() : 0;

    return {
      isRunning: state.isRunning,
      aiStatus: state.aiStatus,
      currentMode: state.currentMode,
      uptime: this.formatUptime(uptime),
      activeUsers: state.activeUsers?.length || 0,
      totalActivities: state.totalActivities || 0,
      averageResponseTime: `${Math.round(state.averageResponseTime || 0)}ms`,
      totalMessagesProcessed: state.totalMessagesProcessed || 0,
      errorCount: state.errorCount || 0,
      lastActivity: state.lastActivity,
      memoryUsage: this.getMemoryUsage(),
      timestamp: new Date().toISOString()
    };
  }

  /**
   * Format uptime
   */
  formatUptime(ms) {
    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    if (days > 0) return `${days}d ${hours % 24}h`;
    if (hours > 0) return `${hours}h ${minutes % 60}m`;
    if (minutes > 0) return `${minutes}m ${seconds % 60}s`;
    return `${seconds}s`;
  }

  /**
   * Get memory usage
   */
  getMemoryUsage() {
    const usage = process.memoryUsage();
    return {
      heapUsed: `${Math.round(usage.heapUsed / 1024 / 1024)} MB`,
      heapTotal: `${Math.round(usage.heapTotal / 1024 / 1024)} MB`,
      rss: `${Math.round(usage.rss / 1024 / 1024)} MB`
    };
  }

  /**
   * Reset metrics
   */
  async resetMetrics() {
    const system = await readCollection("system");
    const state = system[0] || {};

    state.totalMessagesProcessed = 0;
    state.totalDecisionsMade = 0;
    state.totalResponsesGenerated = 0;
    state.averageResponseTime = 0;
    state.errorCount = 0;
    state.errorHistory = [];
    state.updatedAt = new Date().toISOString();

    system[0] = state;
    await writeCollection("system", system);

    await logger.info("Metrics reset");
  }

  /**
   * Get detailed diagnostics
   */
  async getDiagnostics() {
    const system = await readCollection("system");
    const state = system[0] || {};

    return {
      systemState: state,
      performance: {
        averageResponseTime: state.averageResponseTime,
        totalMessagesProcessed: state.totalMessagesProcessed,
        totalDecisionsMade: state.totalDecisionsMade,
        errorRate: state.totalMessagesProcessed > 0 
          ? ((state.errorCount / state.totalMessagesProcessed) * 100).toFixed(2) + "%"
          : "0%"
      },
      health: {
        status: this.getHealthStatus(state),
        memory: this.getMemoryUsage(),
        uptime: state.startedAt ? this.formatUptime(Date.now() - new Date(state.startedAt).getTime()) : "N/A"
      },
      timestamp: new Date().toISOString()
    };
  }

  /**
   * Get health status
   */
  getHealthStatus(state) {
    if (state.errorCount > 100) return "poor";
    if (state.averageResponseTime > 2000) return "fair";
    if (state.isRunning) return "healthy";
    return "idle";
  }
}

module.exports = new SystemStateService();
