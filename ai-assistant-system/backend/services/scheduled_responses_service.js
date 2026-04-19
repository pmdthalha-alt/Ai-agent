/**
 * Scheduled Responses Service - Queue and schedule messages for future delivery
 */

const logger = require('../utils/logger');

class ScheduledResponsesService {
  constructor() {
    this.scheduledMessages = new Map();
    this.schedules = new Map();
    this.executionLog = [];
  }

  /**
   * Schedule a message for later delivery
   */
  async scheduleMessage(messageData) {
    try {
      const scheduleId = `sched_${Date.now()}`;
      
      const schedule = {
        id: scheduleId,
        message: messageData.message,
        recipient: messageData.recipient,
        channel: messageData.channel,
        scheduledFor: messageData.scheduledFor,
        createdAt: new Date(),
        status: 'pending',
        executeAttempts: 0,
        lastAttempt: null,
      };

      this.scheduledMessages.set(scheduleId, schedule);
      this.schedules.set(scheduleId, schedule);

      logger.info(`Message scheduled for delivery`, { scheduleId, scheduledFor: messageData.scheduledFor });
      return { success: true, scheduleId, schedule };
    } catch (error) {
      logger.error(`Failed to schedule message`, { error: error.message });
      throw error;
    }
  }

  /**
   * Schedule recurring messages
   */
  async scheduleRecurring(messageData) {
    try {
      const recurringId = `recurring_${Date.now()}`;
      
      const recurring = {
        id: recurringId,
        message: messageData.message,
        recipient: messageData.recipient,
        channel: messageData.channel,
        frequency: messageData.frequency, // 'daily', 'weekly', 'monthly'
        nextRun: messageData.startDate,
        enabled: true,
        createdAt: new Date(),
        executionCount: 0,
      };

      this.schedules.set(recurringId, recurring);

      logger.info(`Recurring message scheduled`, { recurringId, frequency: messageData.frequency });
      return { success: true, recurringId, recurring };
    } catch (error) {
      logger.error(`Failed to schedule recurring message`, { error: error.message });
      throw error;
    }
  }

  /**
   * Cancel a scheduled message
   */
  async cancelSchedule(scheduleId) {
    try {
      const schedule = this.scheduledMessages.get(scheduleId);
      if (!schedule) {
        throw new Error(`Schedule not found: ${scheduleId}`);
      }

      schedule.status = 'cancelled';
      schedule.cancelledAt = new Date();

      logger.info(`Schedule cancelled`, { scheduleId });
      return { success: true };
    } catch (error) {
      logger.error(`Failed to cancel schedule`, { error: error.message });
      throw error;
    }
  }

  /**
   * Get all scheduled messages
   */
  getAllScheduled() {
    return Array.from(this.scheduledMessages.values());
  }

  /**
   * Process pending schedules (should be called by scheduler)
   */
  async processPendingSchedules() {
    const now = new Date();
    const processed = [];

    for (const [scheduleId, schedule] of this.scheduledMessages.entries()) {
      if (schedule.status === 'pending' && schedule.scheduledFor <= now) {
        try {
          schedule.status = 'executing';
          schedule.executeAttempts++;
          schedule.lastAttempt = now;

          // Execute the message delivery
          await this.executeSchedule(schedule);

          schedule.status = 'executed';
          schedule.executedAt = new Date();

          processed.push({ scheduleId, status: 'executed' });
          logger.info(`Scheduled message executed`, { scheduleId });
        } catch (error) {
          schedule.status = 'failed';
          schedule.lastError = error.message;
          processed.push({ scheduleId, status: 'failed', error: error.message });
          logger.error(`Failed to execute scheduled message`, { scheduleId, error: error.message });
        }
      }
    }

    return processed;
  }

  /**
   * Execute a scheduled message delivery
   */
  async executeSchedule(schedule) {
    this.executionLog.push({
      scheduleId: schedule.id,
      executeTime: new Date(),
      recipient: schedule.recipient,
      channel: schedule.channel,
      status: 'executed',
    });

    return { success: true, scheduleId: schedule.id };
  }

  /**
   * Reschedule a message
   */
  async rescheduleMessage(scheduleId, newScheduledTime) {
    try {
      const schedule = this.scheduledMessages.get(scheduleId);
      if (!schedule) {
        throw new Error(`Schedule not found: ${scheduleId}`);
      }

      schedule.scheduledFor = newScheduledTime;
      schedule.status = 'pending';
      schedule.updatedAt = new Date();

      logger.info(`Message rescheduled`, { scheduleId, newScheduledTime });
      return { success: true, schedule };
    } catch (error) {
      logger.error(`Failed to reschedule message`, { error: error.message });
      throw error;
    }
  }

  /**
   * Get execution history
   */
  getExecutionHistory(scheduleId) {
    return this.executionLog.filter(log => log.scheduleId === scheduleId);
  }
}

module.exports = new ScheduledResponsesService();
