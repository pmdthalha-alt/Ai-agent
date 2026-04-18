/**
 * Analytics & Data Processing Engine
 * Comprehensive analytics, reporting, and data insights
 * ~1000+ lines of analytics functionality
 */

const logger = require("../utils/logger");

class AnalyticsEngine {
  constructor() {
    this.events = [];
    this.metrics = new Map();
    this.reports = new Map();
    this.dashboardData = {};
    this.customSegments = new Map();
    this.maxEvents = 100000;
    this.eventRetention = 30 * 24 * 60 * 60 * 1000; // 30 days
    this.aggregationIntervals = ["hourly", "daily", "weekly", "monthly"];
    this.startCleanup();
  }

  // ==================== EVENT TRACKING ====================

  /**
   * Track user event
   */
  trackEvent(userId, eventType, eventData = {}) {
    try {
      const event = {
        id: this.generateId(),
        userId,
        type: eventType,
        data: eventData,
        timestamp: Date.now(),
        metadata: {
          userAgent: null,
          ipAddress: null,
          sessionId: null
        }
      };

      this.events.push(event);

      // Keep event list manageable
      if (this.events.length > this.maxEvents) {
        this.events.shift();
      }

      // Update metrics
      this.updateMetrics(eventType, 1);

      logger.debug(`Event tracked: ${eventType} for user ${userId}`);
      return event;
    } catch (error) {
      logger.error(`Error tracking event: ${error.message}`);
      throw error;
    }
  }

  /**
   * Batch track events
   */
  trackEvents(userId, events) {
    const trackedEvents = [];
    for (const event of events) {
      trackedEvents.push(this.trackEvent(userId, event.type, event.data));
    }
    return trackedEvents;
  }

  /**
   * Track page view
   */
  trackPageView(userId, page, referrer = null) {
    return this.trackEvent(userId, "page_view", {
      page,
      referrer,
      timestamp: Date.now()
    });
  }

  /**
   * Track user action
   */
  trackAction(userId, action, metadata = {}) {
    return this.trackEvent(userId, `action:${action}`, metadata);
  }

  /**
   * Track conversation metrics
   */
  trackConversation(userId, conversationId, metrics) {
    return this.trackEvent(userId, "conversation", {
      conversationId,
      messageCount: metrics.messageCount,
      duration: metrics.duration,
      userMessageCount: metrics.userMessageCount,
      aiMessageCount: metrics.aiMessageCount,
      ...metrics
    });
  }

  /**
   * Track API usage
   */
  trackApiUsage(userId, endpoint, method, responseTime, statusCode) {
    return this.trackEvent(userId, "api_call", {
      endpoint,
      method,
      responseTime,
      statusCode,
      timestamp: Date.now()
    });
  }

  // ==================== METRICS ====================

  /**
   * Update metrics
   */
  updateMetrics(metricName, value) {
    const now = Date.now();
    const hour = Math.floor(now / 3600000);

    const key = `${metricName}:${hour}`;

    if (!this.metrics.has(key)) {
      this.metrics.set(key, {
        name: metricName,
        hour,
        value: 0,
        count: 0,
        min: value,
        max: value,
        sum: 0
      });
    }

    const metric = this.metrics.get(key);
    metric.value += value;
    metric.count++;
    metric.sum += value;
    metric.min = Math.min(metric.min, value);
    metric.max = Math.max(metric.max, value);
  }

  /**
   * Get metric
   */
  getMetric(metricName, hours = 24) {
    const now = Date.now();
    const startHour = Math.floor((now - hours * 3600000) / 3600000);
    const currentHour = Math.floor(now / 3600000);

    const data = [];

    for (let hour = startHour; hour <= currentHour; hour++) {
      const key = `${metricName}:${hour}`;
      const metric = this.metrics.get(key);

      if (metric) {
        data.push({
          timestamp: hour * 3600000,
          value: metric.value,
          count: metric.count,
          average: metric.sum / metric.count,
          min: metric.min,
          max: metric.max
        });
      }
    }

    return {
      name: metricName,
      period: `${hours}h`,
      data,
      summary: this.summarizeMetrics(data)
    };
  }

  /**
   * Get all metrics
   */
  getAllMetrics() {
    const metricsByName = new Map();

    for (const [key, metric] of this.metrics) {
      const name = metric.name;
      if (!metricsByName.has(name)) {
        metricsByName.set(name, []);
      }
      metricsByName.get(name).push(metric);
    }

    return Object.fromEntries(metricsByName);
  }

  /**
   * Summarize metrics
   */
  summarizeMetrics(data) {
    if (data.length === 0) {
      return { total: 0, average: 0, min: 0, max: 0 };
    }

    const values = data.map(d => d.value);
    const total = values.reduce((a, b) => a + b, 0);
    const average = total / values.length;

    return {
      total,
      average: average.toFixed(2),
      min: Math.min(...values),
      max: Math.max(...values),
      count: values.length
    };
  }

  // ==================== REPORTING ====================

  /**
   * Generate user report
   */
  generateUserReport(userId) {
    try {
      const userEvents = this.events.filter(e => e.userId === userId);

      if (userEvents.length === 0) {
        return { userId, reportType: "user", message: "No events found" };
      }

      const report = {
        userId,
        reportType: "user",
        generatedAt: Date.now(),
        summary: {
          totalEvents: userEvents.length,
          uniqueEventTypes: new Set(userEvents.map(e => e.type)).size,
          firstEvent: userEvents[0].timestamp,
          lastEvent: userEvents[userEvents.length - 1].timestamp,
          duration: userEvents[userEvents.length - 1].timestamp - userEvents[0].timestamp
        },
        eventBreakdown: this.breakdownByEventType(userEvents),
        timeline: this.generateTimeline(userEvents),
        topPages: this.getTopPages(userEvents),
        topActions: this.getTopActions(userEvents),
        engagement: this.calculateEngagement(userEvents),
        conversionFunnel: this.analyzeConversionFunnel(userEvents)
      };

      this.reports.set(`user:${userId}:${Date.now()}`, report);
      return report;
    } catch (error) {
      logger.error(`Error generating user report: ${error.message}`);
      throw error;
    }
  }

  /**
   * Generate system report
   */
  generateSystemReport(timeRange = "24h") {
    try {
      const rangeMs = this.parseTimeRange(timeRange);
      const cutoff = Date.now() - rangeMs;
      const periodEvents = this.events.filter(e => e.timestamp > cutoff);

      const report = {
        reportType: "system",
        timeRange,
        generatedAt: Date.now(),
        summary: {
          totalEvents: periodEvents.length,
          totalUsers: new Set(periodEvents.map(e => e.userId)).size,
          avgEventsPerUser: periodEvents.length / new Set(periodEvents.map(e => e.userId)).size
        },
        eventDistribution: this.breakdownByEventType(periodEvents),
        userMetrics: this.calculateUserMetrics(periodEvents),
        performanceMetrics: this.getPerformanceMetrics(periodEvents),
        topUsers: this.getTopUsers(periodEvents, 10),
        conversionRate: this.calculateConversionRate(periodEvents),
        retentionMetrics: this.calculateRetention(periodEvents)
      };

      this.reports.set(`system:${Date.now()}`, report);
      return report;
    } catch (error) {
      logger.error(`Error generating system report: ${error.message}`);
      throw error;
    }
  }

  /**
   * Generate conversation report
   */
  generateConversationReport(conversationId) {
    try {
      const convEvents = this.events.filter(
        e => e.type === "conversation" || e.data?.conversationId === conversationId
      );

      return {
        conversationId,
        reportType: "conversation",
        generatedAt: Date.now(),
        totalEvents: convEvents.length,
        eventTypes: this.breakdownByEventType(convEvents),
        timeline: this.generateTimeline(convEvents)
      };
    } catch (error) {
      logger.error(`Error generating conversation report: ${error.message}`);
      throw error;
    }
  }

  /**
   * Get report
   */
  getReport(reportId) {
    return this.reports.get(reportId);
  }

  /**
   * List reports
   */
  listReports(filter = {}) {
    const { type = null, limit = 50 } = filter;
    let reports = Array.from(this.reports.values());

    if (type) {
      reports = reports.filter(r => r.reportType === type);
    }

    return reports.slice(-limit);
  }

  // ==================== DASHBOARD ====================

  /**
   * Get dashboard data
   */
  getDashboardData(userId = null) {
    try {
      const now = Date.now();
      const last24h = now - 24 * 60 * 60 * 1000;
      const last7d = now - 7 * 24 * 60 * 60 * 1000;

      let filteredEvents = this.events;
      if (userId) {
        filteredEvents = filteredEvents.filter(e => e.userId === userId);
      }

      const recent24h = filteredEvents.filter(e => e.timestamp > last24h);
      const recent7d = filteredEvents.filter(e => e.timestamp > last7d);

      return {
        summary: {
          totalUsers: new Set(this.events.map(e => e.userId)).size,
          activeUsers24h: new Set(recent24h.map(e => e.userId)).size,
          activeUsers7d: new Set(recent7d.map(e => e.userId)).size,
          totalEvents: this.events.length,
          events24h: recent24h.length,
          events7d: recent7d.length
        },
        trends: {
          hourly: this.generateTrend(recent24h, "hourly"),
          daily: this.generateTrend(recent7d, "daily")
        },
        topEvents: this.getTopEvents(recent24h, 10),
        topUsers: this.getTopUsers(recent24h, 10),
        eventTypes: this.breakdownByEventType(recent24h),
        userMetrics: this.calculateUserMetrics(recent24h)
      };
    } catch (error) {
      logger.error(`Error getting dashboard data: ${error.message}`);
      throw error;
    }
  }

  // ==================== SEGMENTATION ====================

  /**
   * Create user segment
   */
  createSegment(name, filter) {
    try {
      const users = new Set();

      for (const event of this.events) {
        if (filter(event)) {
          users.add(event.userId);
        }
      }

      const segment = {
        name,
        filter: filter.toString(),
        userCount: users.size,
        users: Array.from(users),
        createdAt: Date.now()
      };

      this.customSegments.set(name, segment);
      return segment;
    } catch (error) {
      logger.error(`Error creating segment: ${error.message}`);
      throw error;
    }
  }

  /**
   * Get segment
   */
  getSegment(name) {
    return this.customSegments.get(name);
  }

  /**
   * List segments
   */
  listSegments() {
    return Array.from(this.customSegments.values());
  }

  // ==================== HELPER METHODS ====================

  /**
   * Break down events by type
   */
  breakdownByEventType(events) {
    const breakdown = {};
    
    for (const event of events) {
      if (!breakdown[event.type]) {
        breakdown[event.type] = 0;
      }
      breakdown[event.type]++;
    }

    return breakdown;
  }

  /**
   * Generate timeline
   */
  generateTimeline(events) {
    const timeline = {};

    for (const event of events) {
      const date = new Date(event.timestamp).toISOString().split("T")[0];
      if (!timeline[date]) {
        timeline[date] = 0;
      }
      timeline[date]++;
    }

    return timeline;
  }

  /**
   * Get top pages
   */
  getTopPages(events) {
    const pages = {};

    for (const event of events.filter(e => e.type === "page_view")) {
      const page = event.data?.page;
      if (page) {
        pages[page] = (pages[page] || 0) + 1;
      }
    }

    return Object.entries(pages)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([page, count]) => ({ page, count }));
  }

  /**
   * Get top actions
   */
  getTopActions(events) {
    const actions = {};

    for (const event of events.filter(e => e.type.startsWith("action:"))) {
      const action = event.type.replace("action:", "");
      actions[action] = (actions[action] || 0) + 1;
    }

    return Object.entries(actions)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([action, count]) => ({ action, count }));
  }

  /**
   * Get top events
   */
  getTopEvents(events, limit = 10) {
    const eventCounts = {};

    for (const event of events) {
      eventCounts[event.type] = (eventCounts[event.type] || 0) + 1;
    }

    return Object.entries(eventCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, limit)
      .map(([type, count]) => ({ type, count }));
  }

  /**
   * Get top users
   */
  getTopUsers(events, limit = 10) {
    const userCounts = {};

    for (const event of events) {
      userCounts[event.userId] = (userCounts[event.userId] || 0) + 1;
    }

    return Object.entries(userCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, limit)
      .map(([userId, count]) => ({ userId, eventCount: count }));
  }

  /**
   * Calculate engagement
   */
  calculateEngagement(events) {
    const totalEvents = events.length;
    const uniqueActions = new Set(events.map(e => e.type)).size;
    const timeSpan = events.length > 0
      ? events[events.length - 1].timestamp - events[0].timestamp
      : 0;

    return {
      totalEvents,
      uniqueActions,
      eventsPerHour: timeSpan > 0 ? (totalEvents / (timeSpan / 3600000)).toFixed(2) : 0,
      engagementScore: Math.min(totalEvents / 10, 100)
    };
  }

  /**
   * Analyze conversion funnel
   */
  analyzeConversionFunnel(events) {
    const stages = ["page_view", "action:click", "action:form_submit"];
    const funnel = [];

    for (const stage of stages) {
      const count = events.filter(e => e.type === stage).length;
      funnel.push({ stage, count });
    }

    return funnel;
  }

  /**
   * Calculate user metrics
   */
  calculateUserMetrics(events) {
    const users = new Set(events.map(e => e.userId));
    const userEventCounts = {};

    for (const event of events) {
      userEventCounts[event.userId] = (userEventCounts[event.userId] || 0) + 1;
    }

    const counts = Object.values(userEventCounts);

    return {
      totalUsers: users.size,
      avgEventsPerUser: counts.length > 0 ? (counts.reduce((a, b) => a + b, 0) / counts.length).toFixed(2) : 0,
      maxEventsPerUser: Math.max(...counts, 0),
      minEventsPerUser: Math.min(...counts, 0)
    };
  }

  /**
   * Get performance metrics
   */
  getPerformanceMetrics(events) {
    const apiEvents = events.filter(e => e.type === "api_call");

    if (apiEvents.length === 0) {
      return { avgResponseTime: 0, p95: 0, p99: 0 };
    }

    const times = apiEvents.map(e => e.data?.responseTime || 0).sort((a, b) => a - b);

    return {
      avgResponseTime: (times.reduce((a, b) => a + b, 0) / times.length).toFixed(2),
      p95: times[Math.floor(times.length * 0.95)],
      p99: times[Math.floor(times.length * 0.99)]
    };
  }

  /**
   * Calculate conversion rate
   */
  calculateConversionRate(events) {
    const conversions = events.filter(e => e.type === "conversion").length;
    const total = events.length;
    return total > 0 ? ((conversions / total) * 100).toFixed(2) + "%" : "0%";
  }

  /**
   * Calculate retention
   */
  calculateRetention(events) {
    // Simplified retention calculation
    const users = new Set(events.map(e => e.userId));
    return {
      totalUsers: users.size,
      activeToday: new Set(
        events
          .filter(e => Date.now() - e.timestamp < 24 * 60 * 60 * 1000)
          .map(e => e.userId)
      ).size
    };
  }

  /**
   * Generate trend
   */
  generateTrend(events, granularity) {
    const trend = {};
    const formatter = granularity === "hourly"
      ? (d) => d.toISOString().substr(0, 13)
      : (d) => d.toISOString().substr(0, 10);

    for (const event of events) {
      const key = formatter(new Date(event.timestamp));
      trend[key] = (trend[key] || 0) + 1;
    }

    return Object.entries(trend).map(([period, count]) => ({ period, count }));
  }

  /**
   * Parse time range
   */
  parseTimeRange(range) {
    const [value, unit] = range.match(/(\d+)([hmd])/i)?.slice(1) || ["24", "h"];
    const multipliers = { h: 60 * 60 * 1000, d: 24 * 60 * 60 * 1000, m: 30 * 24 * 60 * 60 * 1000 };
    return parseInt(value) * multipliers[unit.toLowerCase()];
  }

  /**
   * Generate ID
   */
  generateId() {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Start cleanup
   */
  startCleanup() {
    setInterval(() => {
      const cutoff = Date.now() - this.eventRetention;
      const before = this.events.length;
      this.events = this.events.filter(e => e.timestamp > cutoff);
      const removed = before - this.events.length;

      if (removed > 0) {
        logger.info(`Analytics cleanup: removed ${removed} expired events`);
      }
    }, 60 * 60 * 1000); // Cleanup every hour
  }
}

module.exports = new AnalyticsEngine();
