const config = require("../config");
const { readCollection, writeCollection } = require("../database/jsonStore");
const logger = require("../utils/logger");

async function getStatus() {
  const [state] = await readCollection("system");

  if (state) {
    return state;
  }

  return {
    isRunning: config.system.defaultRunningState,
    startedAt: null,
    stoppedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
}

async function saveStatus(nextState) {
  await writeCollection("system", [nextState]);
  return nextState;
}

async function start() {
  const current = await getStatus();

  const nextState = {
    ...current,
    isRunning: true,
    startedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  await logger.info("System started", { isRunning: true });
  return saveStatus(nextState);
}

async function stop() {
  const current = await getStatus();

  const nextState = {
    ...current,
    isRunning: false,
    stoppedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  await logger.info("System stopped", { isRunning: false });
  return saveStatus(nextState);
}

module.exports = {
  getStatus,
  start,
  stop
};
