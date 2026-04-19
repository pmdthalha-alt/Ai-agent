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
}

async function error(message, metadata = {}) {
  print("error", message, metadata);
}

module.exports = {
  error,
  info
};
