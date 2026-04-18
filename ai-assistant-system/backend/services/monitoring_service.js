// ============================================
// MONITORING & ALERTS SERVICE
// Track system health and send alerts
// ============================================

const { readCollection, writeCollection } = require('../database/jsonStore');

class MonitoringService {
  constructor(config, logger) {
    this.config = config;
    this.logger = logger;
    this.metrics = {
      errorCount: 0,
      warningCount: 0,
      avgResponseTime: 0,
      cpuUsage: 0,
      memoryUsage: 0,
      uptime: 0,
      requestsPerSecond: 0,
      lastAlert: null,
    };
    this.isMonitoring = false;
    this.alertThresholds = {
      errorRate: 0.05,           // 5% error rate
      responseTime: 2000,        // 2 seconds
      memoryUsage: 0.9,          // 90% of heap
      cpuUsage: 0.8,             // 80% CPU
    };
  }

  // Start monitoring
  start() {
    if (this.isMonitoring) return;

    this.isMonitoring = true;
    this.monitoringInterval = setInterval(() => this.collectMetrics(), 10000);
    
    this.logger?.info('Monitoring service started');
  }

  // Stop monitoring
  stop() {
    if (this.monitoringInterval) {
      clearInterval(this.monitoringInterval);
    }
    this.isMonitoring = false;
    this.logger?.info('Monitoring service stopped');
  }

  // Collect metrics
  async collectMetrics() {
    try {
      const memUsage = process.memoryUsage();
      const heapUsedPercent = memUsage.heapUsed / memUsage.heapTotal;

      const metrics = {
        timestamp: new Date(),
        memory: {
          used: Math.round(memUsage.heapUsed / 1024 / 1024),
          total: Math.round(memUsage.heapTotal / 1024 / 1024),
          external: Math.round(memUsage.external / 1024 / 1024),
          usagePercent: Math.round(heapUsedPercent * 100),
        },
        uptime: Math.round(process.uptime()),
      };

      // Check thresholds
      await this.checkThresholds(metrics);

      // Store metrics
      const monitoring = await readCollection('monitoring') || [];
      monitoring.push(metrics);

      // Keep only last 1000 metrics (about 2-3 hours of data)
      if (monitoring.length > 1000) {
        monitoring.shift();
      }

      await writeCollection('monitoring', monitoring);
    } catch (error) {
      this.logger?.error('Failed to collect metrics', { error: error.message });
    }
  }

  // Check if thresholds exceeded
  async checkThresholds(metrics) {
    const alerts = [];

    // Memory threshold
    if (metrics.memory.usagePercent > this.alertThresholds.memoryUsage * 100) {
      alerts.push({
        type: 'MEMORY_WARNING',
        message: `Memory usage at ${metrics.memory.usagePercent}%`,
        severity: 'warning',
        metric: metrics.memory.usagePercent,
      });
    }

    if (alerts.length > 0) {
      await this.sendAlerts(alerts);
    }
  }

  // Send alerts
  async sendAlerts(alerts) {
    try {
      for (const alert of alerts) {
        this.logger?.warn(`Alert: ${alert.message}`, alert);

        // Store alert
        const alertsCollection = await readCollection('alerts') || [];
        alertsCollection.push({
          ...alert,
          timestamp: new Date(),
        });

        await writeCollection('alerts', alertsCollection);

        // Send email/Slack if configured
        if (this.config.monitoring.alertsEnabled) {
          await this.notifyAdmins(alert);
        }
      }
    } catch (error) {
      this.logger?.error('Failed to send alerts', { error: error.message });
    }
  }

  // Notify admins of alerts
  async notifyAdmins(alert) {
    try {
      // Email notification (implement based on your email service)
      if (this.config.monitoring.alertEmail) {
        this.logger?.info('Alert email would be sent to', {
          email: this.config.monitoring.alertEmail,
          alert,
        });
      }

      // Slack notification (implement based on your Slack service)
      if (this.config.monitoring.slackWebhook) {
        this.logger?.info('Alert would be sent to Slack', { alert });
      }
    } catch (error) {
      this.logger?.error('Failed to notify admins', { error: error.message });
    }
  }

  // Get current metrics
  getMetrics() {
    return {
      ...this.metrics,
      timestamp: new Date(),
      isMonitoring: this.isMonitoring,
    };
  }

  // Get historical metrics
  async getHistoricalMetrics(limit = 100) {
    try {
      const monitoring = await readCollection('monitoring') || [];
      return monitoring.slice(-limit);
    } catch (error) {
      this.logger?.error('Failed to get historical metrics', { error: error.message });
      return [];
    }
  }

  // Get alerts
  async getAlerts(limit = 50) {
    try {
      const alerts = await readCollection('alerts') || [];
      return alerts.slice(-limit);
    } catch (error) {
      this.logger?.error('Failed to get alerts', { error: error.message });
      return [];
    }
  }

  // Clear old metrics
  async clearOldMetrics(daysOld = 7) {
    try {
      const monitoring = await readCollection('monitoring') || [];
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - daysOld);

      const filtered = monitoring.filter(m => 
        new Date(m.timestamp) > cutoffDate
      );

      await writeCollection('monitoring', filtered);

      return {
        removed: monitoring.length - filtered.length,
        remaining: filtered.length,
      };
    } catch (error) {
      this.logger?.error('Failed to clear old metrics', { error: error.message });
      return { removed: 0, remaining: 0 };
    }
  }

  // Get health status
  async getHealthStatus() {
    try {
      const metrics = await this.getHistoricalMetrics(10);
      if (metrics.length === 0) {
        return { status: 'unknown', message: 'No metrics available' };
      }

      const latestMetric = metrics[metrics.length - 1];
      const avgMetric = metrics.reduce((acc, m) => ({
        memory: acc.memory + m.memory.usagePercent,
      }), { memory: 0 });

      avgMetric.memory /= metrics.length;

      if (avgMetric.memory > 90) {
        return { status: 'critical', message: 'Memory usage critical' };
      }

      if (avgMetric.memory > 75) {
        return { status: 'warning', message: 'Memory usage high' };
      }

      return { status: 'healthy', message: 'System operating normally' };
    } catch (error) {
      return { status: 'error', message: error.message };
    }
  }
}

module.exports = MonitoringService;
