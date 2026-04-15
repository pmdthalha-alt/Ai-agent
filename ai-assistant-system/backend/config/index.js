module.exports = {
  appName: "Autonomous Personal AI Communication Assistant",
  environment: process.env.NODE_ENV || "development",
  port: Number(process.env.PORT || 4000),
  auth: {
    codeLength: 6,
    codeExpiryMinutes: 10
  },
  system: {
    defaultRunningState: false
  },
  ai: {
    contextWindowSize: 6,
    maxMemoryItems: 20,
    fallbackTone: "balanced"
  }
};
