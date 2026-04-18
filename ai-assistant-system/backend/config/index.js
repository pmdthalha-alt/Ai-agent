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
  },

  // Twilio Configuration
  twilio: {
    accountSid: process.env.TWILIO_ACCOUNT_SID || "",
    authToken: process.env.TWILIO_AUTH_TOKEN || "",
    phoneNumber: process.env.TWILIO_PHONE_NUMBER || "",
    whatsappNumber: process.env.TWILIO_WHATSAPP_NUMBER || ""
  },

  // Voice Services (TTS/STT)
  voice: {
    defaultProvider: process.env.VOICE_PROVIDER || "webspeech", // webspeech, azure, google
    
    // Azure Cognitive Services
    azure: {
      key: process.env.AZURE_SPEECH_KEY || "",
      endpoint: process.env.AZURE_SPEECH_ENDPOINT || "tts.speech.microsoft.com",
      voices: [
        { name: "en-US-AriaNeural", language: "en-US", gender: "Female" },
        { name: "en-US-GuyNeural", language: "en-US", gender: "Male" },
        { name: "en-US-AmberNeural", language: "en-US", gender: "Female" },
        { name: "en-US-AshleyNeural", language: "en-US", gender: "Female" },
        { name: "en-US-CoraNeural", language: "en-US", gender: "Female" },
        { name: "en-US-EricNeural", language: "en-US", gender: "Male" }
      ]
    },
    
    // Google Cloud Text-to-Speech
    google: {
      apiKey: process.env.GOOGLE_CLOUD_API_KEY || "",
      projectId: process.env.GOOGLE_CLOUD_PROJECT_ID || "",
      voices: [
        { name: "en-US-Standard-A", language: "en-US", gender: "Male" },
        { name: "en-US-Standard-C", language: "en-US", gender: "Female" },
        { name: "en-US-Neural2-A", language: "en-US", gender: "Male" },
        { name: "en-US-Neural2-C", language: "en-US", gender: "Female" }
      ]
    }
  },

  // Gmail Configuration
  gmail: {
    apiKey: process.env.GMAIL_API_KEY || "",
    clientId: process.env.GMAIL_CLIENT_ID || "",
    clientSecret: process.env.GMAIL_CLIENT_SECRET || "",
    accessToken: process.env.GMAIL_ACCESS_TOKEN || "",
    senderEmail: process.env.GMAIL_SENDER_EMAIL || ""
  },

  // Snapchat Configuration
  snapchat: {
    apiKey: process.env.SNAPCHAT_API_KEY || "",
    clientId: process.env.SNAPCHAT_CLIENT_ID || ""
  },

  // WhatsApp Configuration (via Twilio)
  whatsapp: {
    enabled: !!process.env.TWILIO_WHATSAPP_NUMBER
  },

  // OpenAI Configuration (for advanced AI)
  openai: {
    apiKey: process.env.OPENAI_API_KEY || "",
    model: process.env.OPENAI_MODEL || "gpt-4",
    maxTokens: Number(process.env.OPENAI_MAX_TOKENS || 500)
  },

  // Logging
  logging: {
    level: process.env.LOG_LEVEL || "info",
    format: process.env.LOG_FORMAT || "json"
  }
};
