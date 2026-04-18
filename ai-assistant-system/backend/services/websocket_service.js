// ================================================
// WEBSOCKET SERVICE - Real-time communication
// ================================================

const logger = require("../utils/logger");

class WebSocketService {
  constructor() {
    this.connections = new Map(); // userId -> Set of WebSocket connections
    this.messageQueue = [];
    this.maxQueueSize = 10000;
  }

  /**
   * Register WebSocket connection
   */
  registerConnection(userId, ws) {
    if (!this.connections.has(userId)) {
      this.connections.set(userId, new Set());
    }

    this.connections.get(userId).add(ws);

    ws.on("close", () => {
      this.unregisterConnection(userId, ws);
    });

    ws.on("error", (error) => {
      logger.error("WebSocket error", { userId, error: error.message });
      this.unregisterConnection(userId, ws);
    });

    logger.info("WebSocket connected", {
      userId,
      totalConnections: this.connections.get(userId).size
    });
  }

  /**
   * Unregister WebSocket connection
   */
  unregisterConnection(userId, ws) {
    if (this.connections.has(userId)) {
      this.connections.get(userId).delete(ws);

      if (this.connections.get(userId).size === 0) {
        this.connections.delete(userId);
      }
    }

    logger.info("WebSocket disconnected", { userId });
  }

  /**
   * Send message to user
   */
  sendToUser(userId, message) {
    if (!this.connections.has(userId)) {
      this.queueMessage(userId, message);
      return false;
    }

    const connections = this.connections.get(userId);
    let sent = 0;

    for (const ws of connections) {
      if (ws.readyState === 1) { // WebSocket.OPEN
        ws.send(JSON.stringify(message));
        sent++;
      }
    }

    return sent > 0;
  }

  /**
   * Send message to multiple users
   */
  sendToUsers(userIds, message) {
    const results = {};

    for (const userId of userIds) {
      results[userId] = this.sendToUser(userId, message);
    }

    return results;
  }

  /**
   * Broadcast message to all connected users
   */
  broadcast(message, excludeUserId = null) {
    let count = 0;

    for (const [userId, connections] of this.connections.entries()) {
      if (excludeUserId === userId) continue;

      for (const ws of connections) {
        if (ws.readyState === 1) {
          ws.send(JSON.stringify(message));
          count++;
        }
      }
    }

    return count;
  }

  /**
   * Queue message for offline user
   */
  queueMessage(userId, message) {
    if (this.messageQueue.length >= this.maxQueueSize) {
      logger.warn("Message queue full, dropping oldest message");
      this.messageQueue.shift();
    }

    this.messageQueue.push({
      userId,
      message,
      queuedAt: Date.now()
    });
  }

  /**
   * Get queued messages for user
   */
  getQueuedMessages(userId) {
    const userMessages = this.messageQueue.filter(m => m.userId === userId);

    // Remove from queue
    this.messageQueue = this.messageQueue.filter(m => m.userId !== userId);

    return userMessages.map(m => m.message);
  }

  /**
   * Get connection count
   */
  getConnectionCount(userId = null) {
    if (userId) {
      return this.connections.has(userId) ? this.connections.get(userId).size : 0;
    }

    let total = 0;
    for (const connections of this.connections.values()) {
      total += connections.size;
    }
    return total;
  }

  /**
   * Get status
   */
  getStatus() {
    return {
      connectedUsers: this.connections.size,
      totalConnections: this.getConnectionCount(),
      queuedMessages: this.messageQueue.length,
      maxQueueSize: this.maxQueueSize
    };
  }
}

module.exports = new WebSocketService();
