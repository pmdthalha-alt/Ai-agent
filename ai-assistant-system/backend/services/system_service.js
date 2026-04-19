const config = require("../config");
const systemStateService = require("./system_state_service");
const automationService = require("./automation_service");
const logger = require("../utils/logger");

async function getStatus() {
  const status = await systemStateService.getStatus();

  return {
    isRunning: Boolean(status.isRunning),
    startedAt: status.isRunning ? new Date(Date.now() - parseUptime(status.uptime)).toISOString() : null,
    stoppedAt: status.isRunning ? null : status.timestamp,
    updatedAt: status.timestamp,
    aiStatus: status.aiStatus,
    currentMode: status.currentMode,
    uptime: status.uptime,
    activeUsers: status.activeUsers,
    totalActivities: status.totalActivities,
    averageResponseTime: status.averageResponseTime,
    totalMessagesProcessed: status.totalMessagesProcessed,
    errorCount: status.errorCount,
    memoryUsage: status.memoryUsage
  };
}

async function start() {
  const state = await systemStateService.start();
  await automationService.start();
  await logger.info("System started", { isRunning: true });
  return {
    ...state,
    isAutomationRunning: true
  };
}

async function stop() {
  await automationService.stop();
  const state = await systemStateService.stop();
  await logger.info("System stopped", { isRunning: false });
  return {
    ...state,
    isAutomationRunning: false
  };
}

function parseUptime(uptime = "0s") {
  const dayMatch = uptime.match(/(\d+)d/);
  const hourMatch = uptime.match(/(\d+)h/);
  const minuteMatch = uptime.match(/(\d+)m/);
  const secondMatch = uptime.match(/(\d+)s/);

  const days = dayMatch ? Number(dayMatch[1]) : 0;
  const hours = hourMatch ? Number(hourMatch[1]) : 0;
  const minutes = minuteMatch ? Number(minuteMatch[1]) : 0;
  const seconds = secondMatch ? Number(secondMatch[1]) : 0;

  return (((days * 24 + hours) * 60 + minutes) * 60 + seconds) * 1000;
}

module.exports = {
  getStatus,
  start,
  stop
};
