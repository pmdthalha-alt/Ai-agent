const logger = require("../utils/logger");

class AnalyticsService {
  constructor() {
    this.events = [];
    this.sessions = new Map();
  }

  async trackEvent(userId, eventName, eventData = {}) {
    const event = {
      userId,
      eventName,
      eventData,
      timestamp: new Date(),
      id: `evt_${Date.now()}`,
    };
    this.events.push(event);
    logger.info(`Event tracked: ${eventName}`);
    return event;
  }

  async createSession(userId) {
    const sessionId = `sess_${Date.now()}`;
    const session = {
      id: sessionId,
      userId,
      startTime: new Date(),
      endTime: null,
      events: [],
      duration: null,
    };
    this.sessions.set(sessionId, session);
    return session;
  }

  async endSession(sessionId) {
    const session = this.sessions.get(sessionId);
    if (!session) throw new Error("Session not found");
    session.endTime = new Date();
    session.duration = session.endTime - session.startTime;
    return session;
  }

  async getEventsByUser(userId) {
    return this.events.filter((e) => e.userId === userId);
  }

  async getAnalyticsSummary(userId) {
    const events = this.getEventsByUser(userId);
    return {
      totalEvents: events.length,
      uniqueEvents: new Set(events.map((e) => e.eventName)).size,
      eventTypes: Object.values(events.reduce((acc, e) => {
        acc[e.eventName] = (acc[e.eventName] || 0) + 1;
        return acc;
      }, {})),
    };
  }
}

module.exports = AnalyticsService;
