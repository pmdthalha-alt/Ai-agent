const { appendLog } = require("../database/jsonStore");

async function write(level, message, metadata = {}) {
  await appendLog(level, message, metadata);
}

function print(level, message, metadata = {}) {
  const line = `[${new Date().toISOString()}] ${level.toUpperCase()} ${message}`;

  if (Object.keys(metadata).length) {
    console.log(line, metadata);
  } else {
    console.log(line);
  }
}

async function info(message, metadata = {}) {
  print("info", message, metadata);
  await write("info", message, metadata);
}

async function error(message, metadata = {}) {
  print("error", message, metadata);
  await write("error", message, metadata);
}

module.exports = {
  error,
  info
};
