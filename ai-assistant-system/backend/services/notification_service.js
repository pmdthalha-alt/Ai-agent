const logger = require("../utils/logger");

class NotificationService {
  constructor() {
    this.notifications = new Map();
    this.subscriptions = new Map();
  }

  async createNotification(userId, data) {
    const notificationId = `notif_${Date.now()}`;
    const notification = {
      id: notificationId,
      userId,
      title: data.title,
      message: data.message,
      type: data.type || "info",
      read: false,
      createdAt: new Date(),
      actions: data.actions || [],
      data: data.data || {},
    };
    this.notifications.set(notificationId, notification);
    logger.info(`Notification created: ${notificationId}`);
    return notification;
  }

  async getNotifications(userId) {
    return Array.from(this.notifications.values()).filter((n) => n.userId === userId);
  }

  async markAsRead(notificationId) {
    const notification = this.notifications.get(notificationId);
    if (!notification) throw new Error("Notification not found");
    notification.read = true;
    return notification;
  }

  async deleteNotification(notificationId) {
    return this.notifications.delete(notificationId);
  }

  async subscribeToTopic(userId, topic) {
    if (!this.subscriptions.has(userId)) {
      this.subscriptions.set(userId, new Set());
    }
    this.subscriptions.get(userId).add(topic);
  }

  async unsubscribeFromTopic(userId, topic) {
    const subscriptions = this.subscriptions.get(userId);
    if (subscriptions) subscriptions.delete(topic);
  }
}

module.exports = NotificationService;
