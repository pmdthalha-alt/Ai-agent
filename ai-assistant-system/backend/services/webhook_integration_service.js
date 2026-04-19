/**
 * Webhook Integration Service - Trigger external actions
 */

const logger = require('../utils/logger');

class WebhookIntegrationService {
  constructor() {
    this.webhooks = new Map();
    this.webhookLogs = [];
    this.webhookEventListeners = new Map();
  }

  /**
   * Register a webhook
   */
  async registerWebhook(webhookConfig) {
    try {
      const webhookId = `webhook_${Date.now()}`;
      
      const webhook = {
        id: webhookId,
        url: webhookConfig.url,
        events: webhookConfig.events || [],
        active: true,
        createdAt: new Date(),
        lastTriggered: null,
        successCount: 0,
        failureCount: 0,
        retryPolicy: webhookConfig.retryPolicy || { maxRetries: 3, delayMs: 1000 },
      };

      this.webhooks.set(webhookId, webhook);
      this.setupEventListeners(webhookId, webhook.events);

      logger.info(`Webhook registered`, { webhookId, events: webhook.events });
      return { success: true, webhookId, webhook };
    } catch (error) {
      logger.error(`Failed to register webhook`, { error: error.message });
      throw error;
    }
  }

  /**
   * Setup event listeners for webhook
   */
  setupEventListeners(webhookId, events) {
    events.forEach(event => {
      if (!this.webhookEventListeners.has(event)) {
        this.webhookEventListeners.set(event, []);
      }
      this.webhookEventListeners.get(event).push(webhookId);
    });
  }

  /**
   * Trigger a webhook
   */
  async triggerWebhook(webhookId, eventData) {
    try {
      const webhook = this.webhooks.get(webhookId);
      if (!webhook || !webhook.active) {
        throw new Error(`Webhook not found or inactive: ${webhookId}`);
      }

      const result = await this.executeWebhookRequest(webhook, eventData);

      if (result.success) {
        webhook.successCount++;
      } else {
        webhook.failureCount++;
      }

      webhook.lastTriggered = new Date();

      this.logWebhookExecution(webhookId, eventData, result);

      return result;
    } catch (error) {
      logger.error(`Failed to trigger webhook`, { error: error.message });
      throw error;
    }
  }

  /**
   * Execute webhook request
   */
  async executeWebhookRequest(webhook, eventData) {
    try {
      // Simulate HTTP POST to webhook URL
      // In production, use axios or fetch
      return {
        success: true,
        statusCode: 200,
        webhookId: webhook.id,
        executedAt: new Date(),
        eventDataSize: JSON.stringify(eventData).length,
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
        webhookId: webhook.id,
        executedAt: new Date(),
      };
    }
  }

  /**
   * Log webhook execution
   */
  logWebhookExecution(webhookId, eventData, result) {
    this.webhookLogs.push({
      webhookId,
      timestamp: new Date(),
      eventType: eventData.type,
      result: result.success ? 'success' : 'failed',
      statusCode: result.statusCode,
      error: result.error,
    });

    // Keep only last 1000 logs
    if (this.webhookLogs.length > 1000) {
      this.webhookLogs.shift();
    }
  }

  /**
   * Trigger webhooks for an event
   */
  async triggerWebhooksForEvent(eventType, eventData) {
    const webhookIds = this.webhookEventListeners.get(eventType) || [];
    const results = [];

    for (const webhookId of webhookIds) {
      try {
        const result = await this.triggerWebhook(webhookId, eventData);
        results.push(result);
      } catch (error) {
        logger.error(`Failed to trigger webhook for event`, { webhookId, eventType, error: error.message });
        results.push({ success: false, webhookId, error: error.message });
      }
    }

    return results;
  }

  /**
   * Get webhook status
   */
  getWebhookStatus(webhookId) {
    const webhook = this.webhooks.get(webhookId);
    if (!webhook) {
      throw new Error(`Webhook not found: ${webhookId}`);
    }

    return {
      webhookId,
      url: webhook.url,
      active: webhook.active,
      events: webhook.events,
      successCount: webhook.successCount,
      failureCount: webhook.failureCount,
      successRate: webhook.successCount + webhook.failureCount > 0
        ? ((webhook.successCount / (webhook.successCount + webhook.failureCount)) * 100).toFixed(2)
        : 0,
      lastTriggered: webhook.lastTriggered,
    };
  }

  /**
   * Get all webhooks
   */
  getAllWebhooks() {
    return Array.from(this.webhooks.values());
  }

  /**
   * Update webhook
   */
  async updateWebhook(webhookId, updates) {
    try {
      const webhook = this.webhooks.get(webhookId);
      if (!webhook) {
        throw new Error(`Webhook not found: ${webhookId}`);
      }

      Object.assign(webhook, updates);
      webhook.updatedAt = new Date();

      logger.info(`Webhook updated`, { webhookId });
      return { success: true, webhook };
    } catch (error) {
      logger.error(`Failed to update webhook`, { error: error.message });
      throw error;
    }
  }

  /**
   * Delete webhook
   */
  async deleteWebhook(webhookId) {
    try {
      this.webhooks.delete(webhookId);
      
      // Remove from event listeners
      this.webhookEventListeners.forEach(webhookIds => {
        const index = webhookIds.indexOf(webhookId);
        if (index > -1) {
          webhookIds.splice(index, 1);
        }
      });

      logger.info(`Webhook deleted`, { webhookId });
      return { success: true };
    } catch (error) {
      logger.error(`Failed to delete webhook`, { error: error.message });
      throw error;
    }
  }

  /**
   * Get webhook logs
   */
  getWebhookLogs(webhookId, limit = 100) {
    return this.webhookLogs
      .filter(log => log.webhookId === webhookId)
      .slice(-limit);
  }
}

module.exports = new WebhookIntegrationService();
