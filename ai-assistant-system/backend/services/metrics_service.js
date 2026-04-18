// ================================================
// METRICS SERVICE - Performance monitoring
// ================================================

const logger = require("../utils/logger");

class MetricsService {
  constructor() {
    this.metrics = {
      requests: {
        total: 0,
        successful: 0,
        failed: 0,
        byStatus: {}
      },
      performance: {
        avgResponseTime: 0,
        minResponseTime: Infinity,
        maxResponseTime: 0,
        responseTimes: []
      },
      resources: {
        memoryUsage: [],
        cpuUsage: []
      },
      errors: {
        total: 0,
        byType: {}
      }
    };

    this.startTime = Date.now();
    this.collectInterval = 30000; // 30 seconds
    
    this.startCollection();
  }

  /**
   * Record request metric
   */
  recordRequest(statusCode, responseTime) {
    this.metrics.requests.total++;

    if (statusCode >= 400) {
      this.metrics.requests.failed++;
    } else {
      this.metrics.requests.successful++;
    }

    if (!this.metrics.requests.byStatus[statusCode]) {
      this.metrics.requests.byStatus[statusCode] = 0;
    }
    this.metrics.requests.byStatus[statusCode]++;

    // Track performance
    this.metrics.performance.responseTimes.push(responseTime);
    this.metrics.performance.avgResponseTime = 
      this.metrics.performance.responseTimes.reduce((a, b) => a + b, 0) / 
      this.metrics.performance.responseTimes.length;
    this.metrics.performance.minResponseTime = Math.min(this.metrics.performance.minResponseTime, responseTime);
    this.metrics.performance.maxResponseTime = Math.max(this.metrics.performance.maxResponseTime, responseTime);

    // Keep only last 1000 response times
    if (this.metrics.performance.responseTimes.length > 1000) {
      this.metrics.performance.responseTimes.shift();
    }
  }

  /**
   * Record error
   */
  recordError(errorType) {
    this.metrics.errors.total++;
    
    if (!this.metrics.errors.byType[errorType]) {
      this.metrics.errors.byType[errorType] = 0;
    }
    this.metrics.errors.byType[errorType]++;
  }

  /**
   * Collect resource metrics
   */
  collectResourceMetrics() {
    const memory = process.memoryUsage();
    const cpuUsage = process.cpuUsage();

    this.metrics.resources.memoryUsage.push({
      timestamp: Date.now(),
      heapUsed: Math.round(memory.heapUsed / 1024 / 1024),
      heapTotal: Math.round(memory.heapTotal / 1024 / 1024),
      external: Math.round(memory.external / 1024 / 1024),
      rss: Math.round(memory.rss / 1024 / 1024)
    });

    this.metrics.resources.cpuUsage.push({
      timestamp: Date.now(),
      user: cpuUsage.user,
      system: cpuUsage.system
    });

    // Keep only last 100 samples
    if (this.metrics.resources.memoryUsage.length > 100) {
      this.metrics.resources.memoryUsage.shift();
    }
    if (this.metrics.resources.cpuUsage.length > 100) {
      this.metrics.resources.cpuUsage.shift();
    }
  }

  /**
   * Start periodic collection
   */
  startCollection() {
    setInterval(() => {
      this.collectResourceMetrics();
    }, this.collectInterval);
  }

  /**
   * Get all metrics
   */
  getMetrics() {
    return {
      uptime: Math.round((Date.now() - this.startTime) / 1000),
      requests: {
        ...this.metrics.requests,
        successRate: this.metrics.requests.total > 0 
          ? ((this.metrics.requests.successful / this.metrics.requests.total) * 100).toFixed(2) + "%"
          : "0%"
      },
      performance: {
        avgResponseTime: Math.round(this.metrics.performance.avgResponseTime),
        minResponseTime: this.metrics.performance.minResponseTime === Infinity ? 0 : this.metrics.performance.minResponseTime,
        maxResponseTime: this.metrics.performance.maxResponseTime
      },
      errors: this.metrics.errors,
      resources: {
        currentMemory: this.metrics.resources.memoryUsage.length > 0 
          ? this.metrics.resources.memoryUsage[this.metrics.resources.memoryUsage.length - 1]
          : null
      }
    };
  }

  /**
   * Get performance metrics
   */
  getPerformanceMetrics() {
    return {
      avgResponseTime: Math.round(this.metrics.performance.avgResponseTime),
      minResponseTime: this.metrics.performance.minResponseTime,
      maxResponseTime: this.metrics.performance.maxResponseTime,
      p95ResponseTime: this.getPercentile(95),
      p99ResponseTime: this.getPercentile(99)
    };
  }

  /**
   * Calculate percentile
   */
  getPercentile(percentile) {
    if (this.metrics.performance.responseTimes.length === 0) return 0;

    const sorted = [...this.metrics.performance.responseTimes].sort((a, b) => a - b);
    const index = Math.ceil((percentile / 100) * sorted.length) - 1;
    return sorted[Math.max(0, index)];
  }

  /**
   * Get error metrics
   */
  getErrorMetrics() {
    const total = this.metrics.errors.total;
    const errorRate = this.metrics.requests.total > 0 
      ? ((total / this.metrics.requests.total) * 100).toFixed(2) + "%"
      : "0%";

    return {
      total,
      errorRate,
      byType: this.metrics.errors.byType
    };
  }

  /**
   * Reset metrics
   */
  reset() {
    this.metrics = {
      requests: { total: 0, successful: 0, failed: 0, byStatus: {} },
      performance: { avgResponseTime: 0, minResponseTime: Infinity, maxResponseTime: 0, responseTimes: [] },
      resources: { memoryUsage: [], cpuUsage: [] },
      errors: { total: 0, byType: {} }
    };
    this.startTime = Date.now();
    logger.info("Metrics reset");
  }
}

module.exports = new MetricsService();
