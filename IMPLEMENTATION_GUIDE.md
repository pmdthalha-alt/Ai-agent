# AI Communication Agent - Complete Implementation Guide

## 📋 Project Overview

This is a complete AI communication agent system that can:
- ✅ Handle SMS via Twilio
- ✅ Handle WhatsApp via Twilio
- ✅ Send Emails via Gmail
- ✅ Synthesize speech (Text-to-Speech)
- ✅ Recognize speech (Speech-to-Text)
- ✅ Store long-term memory
- ✅ Learn communication styles
- ✅ Execute MCP tools
- ✅ Maintain persistent conversations
- ✅ Configure agent personality and brain

---

## 🚀 Getting Started

### Prerequisites
- Node.js 16+
- npm or yarn
- Twilio account (for SMS/WhatsApp)
- Gmail API credentials (optional, for email)
- Azure Cognitive Services (optional, for TTS)
- Google Cloud credentials (optional, for alternative TTS/STT)

### Installation

1. **Clone the repository**
```bash
cd ai-assistant-system
```

2. **Install dependencies**
```bash
npm install
```

3. **Configure environment variables**
```bash
cp .env.template .env
# Edit .env with your credentials
```

4. **Start the backend server**
```bash
npm start
```

The server will start on `http://localhost:4000`

---

## 🔧 Configuration

### Twilio Setup (SMS & WhatsApp)

1. Create a Twilio account at https://www.twilio.com
2. Get your Account SID and Auth Token from the console
3. Purchase a phone number for SMS
4. Set up WhatsApp sandbox number (if using WhatsApp)
5. Add to `.env`:
```
TWILIO_ACCOUNT_SID=ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TWILIO_AUTH_TOKEN=your_token_here
TWILIO_PHONE_NUMBER=+1234567890
TWILIO_WHATSAPP_NUMBER=+1234567890
```

### Gmail Setup (Email)

1. Enable Gmail API in Google Cloud Console
2. Create OAuth 2.0 credentials
3. Get API key
4. Add to `.env`:
```
GMAIL_API_KEY=your_api_key_here
GMAIL_CLIENT_ID=your_client_id_here
GMAIL_CLIENT_SECRET=your_client_secret_here
GMAIL_SENDER_EMAIL=your_email@gmail.com
```

### Azure Speech Services (TTS/STT)

1. Create Azure Cognitive Services account
2. Get Speech service key and endpoint
3. Add to `.env`:
```
AZURE_SPEECH_KEY=your_key_here
AZURE_SPEECH_ENDPOINT=tts.speech.microsoft.com
AZURE_SPEECH_REGION=eastus
VOICE_PROVIDER=azure
```

### Google Cloud Speech Services (Alternative TTS/STT)

1. Create Google Cloud project
2. Enable Cloud Text-to-Speech API
3. Create API key
4. Add to `.env`:
```
GOOGLE_CLOUD_API_KEY=your_api_key_here
GOOGLE_CLOUD_PROJECT_ID=your_project_id_here
VOICE_PROVIDER=google
```

---

## 📡 API Endpoints

### Authentication
- `POST /auth/send-code` - Request verification code
- `POST /auth/verify-code` - Verify code and get token

### AI Engine
- `POST /ai/respond` - Generate AI response to a message

### Voice Services
- `POST /voice/synthesize` - Convert text to speech
- `GET /voice/available-voices` - Get available voices
- `POST /voice/recognize` - Convert speech to text

### Messaging (Webhooks)
- `POST /webhooks/sms` - Receive incoming SMS
- `POST /webhooks/whatsapp` - Receive WhatsApp messages
- `POST /webhooks/call` - Handle incoming calls
- `POST /webhooks/recording` - Handle call recordings

### Agent Management
- `GET /agent/state` - Get current agent state
- `POST /agent/brain/update` - Update agent brain
- `POST /agent/voice/update` - Update voice settings

### Memory
- `POST /memory/store` - Store conversation memory
- `GET /memory/history` - Get conversation history

### MCP Tools
- `GET /mcp/info` - Get MCP server info
- `GET /mcp/tools` - List available tools
- `POST /mcp/tools/execute` - Execute a tool
- `POST /mcp/tools/register` - Register custom tool
- `GET /mcp/tools/schema` - Get tool schema

### Health
- `GET /health` - System health check

---

## 🛠️ Architecture

### Backend Services

#### Voice Service (`services/voice_service.js`)
Handles Text-to-Speech and Speech-to-Text
- Azure Cognitive Services integration
- Google Cloud Speech integration
- Web Speech API support

#### Twilio Service (`services/twilio_service.js`)
Manages SMS and voice calls
- Send/receive SMS
- Handle voice calls
- Generate TwiML responses

#### Messaging Service (`services/messaging_service.js`)
WhatsApp and Gmail integration
- Send WhatsApp messages
- Send emails via Gmail
- Handle incoming messages

#### MCP Service (`services/mcp_service.js`)
Model Context Protocol support
- Tool registration and execution
- Resource management
- Context preservation

#### AI Engine (`services/ai_engine.js`)
Core AI response generation
- Decision making
- Response shaping
- Memory context integration

#### Memory Engine (`services/memory_engine.js`)
Conversation and fact storage
- Long-term memory storage
- Conversation history
- Communication profile learning

### Frontend
Modern dashboard with:
- Sidebar navigation
- Tabbed interface
- Real-time updates
- Voice controls
- Messaging interface

---

## 💡 Usage Examples

### Example 1: Send SMS with AI Response

```bash
curl -X POST http://localhost:4000/ai/respond \
  -H "Content-Type: application/json" \
  -d '{
    "userId": "user123",
    "input": "Hey, are you available tomorrow?",
    "senderName": "John",
    "metadata": {"source": "sms"}
  }'
```

### Example 2: Synthesize Speech

```bash
curl -X POST http://localhost:4000/voice/synthesize \
  -H "Content-Type: application/json" \
  -d '{
    "text": "Hello, this is a test message",
    "provider": "azure",
    "voice": "en-US-AriaNeural",
    "rate": 1.0,
    "pitch": 1.0
  }'
```

### Example 3: Execute MCP Tool

```bash
curl -X POST http://localhost:4000/mcp/tools/execute \
  -H "Content-Type: application/json" \
  -d '{
    "toolName": "store_memory",
    "input": {
      "content": "User likes coffee",
      "category": "preferences",
      "importance": 0.8
    },
    "userId": "user123"
  }'
```

---

## 🧠 Agent Brain Configuration

Customize your AI agent's behavior:

```bash
curl -X POST http://localhost:4000/agent/brain/update \
  -H "Content-Type: application/json" \
  -d '{
    "userId": "user123",
    "updates": {
      "mission": "Help the user stay organized",
      "personality": "Warm, helpful, and professional",
      "defaultTone": "warm",
      "responseStyle": "concise",
      "customPrompt": "Always be empathetic and understanding"
    }
  }'
```

---

## 📚 MCP Tools Reference

### Built-in Tools

1. **get_agent_memory**
   - Retrieve stored agent memories
   - Input: `{category?, limit?}`

2. **store_memory**
   - Store new memory
   - Input: `{content, category?, importance?}`

3. **send_sms**
   - Send SMS message
   - Input: `{phone, message}`

4. **send_whatsapp**
   - Send WhatsApp message
   - Input: `{phone, message}`

5. **send_email**
   - Send email
   - Input: `{to, subject, body}`

6. **get_conversation_context**
   - Get recent conversation
   - Input: `{limit?}`

7. **get_agent_status**
   - Get agent status
   - Input: `{}`

8. **update_agent_personality**
   - Update personality
   - Input: `{personality?, tone?}`

---

## 🔌 Webhook Configuration

### Twilio Webhooks

In Twilio Console, set webhooks to:

**SMS Webhook:**
```
https://yourdomain.com/webhooks/sms
```

**WhatsApp Webhook:**
```
https://yourdomain.com/webhooks/whatsapp
```

**Voice Webhook:**
```
https://yourdomain.com/webhooks/call
```

---

## 📖 Features

### ✅ Completed
- [x] SMS integration via Twilio
- [x] Voice call handling
- [x] WhatsApp integration
- [x] Email via Gmail
- [x] Text-to-Speech (Azure/Google/Web Speech API)
- [x] Speech-to-Text skeleton
- [x] Long-term memory storage
- [x] Agent brain configuration
- [x] MCP tool system
- [x] Conversation context
- [x] Communication profile learning

### 🚧 In Progress
- [ ] Advanced speech recognition
- [ ] Snapchat integration
- [ ] Mobile app for call interception
- [ ] Advanced AI model integration
- [ ] Real-time voice streaming

### 📋 Planned
- [ ] Multi-language support
- [ ] Advanced analytics
- [ ] Custom integrations
- [ ] Scheduling system
- [ ] Calendar integration

---

## 🐛 Troubleshooting

### Server won't start
- Check PORT is not in use
- Verify Node.js version: `node --version`
- Check .env file is configured

### SMS not sending
- Verify TWILIO credentials
- Check phone number format (E.164)
- Ensure account has SMS balance

### Voice not working
- Check browser supports Web Speech API
- Verify Azure/Google credentials if using cloud
- Check microphone permissions

### Memory not persisting
- Verify database file permissions
- Check data/ directory exists
- Review logs for errors

---

## 📞 Support & Resources

- Twilio Docs: https://www.twilio.com/docs
- Gmail API: https://developers.google.com/gmail/api
- Azure Speech: https://learn.microsoft.com/en-us/azure/cognitive-services/speech-service/
- Google Cloud Speech: https://cloud.google.com/speech-to-text/docs

---

## 📄 License

This project is provided as-is for educational and personal use.

---

## 🎯 Next Steps

1. **Configure services**: Set up Twilio, Gmail, and voice services
2. **Test locally**: Run npm start and test via dashboard
3. **Deploy**: Deploy to cloud (Heroku, AWS, Azure, etc.)
4. **Integrate**: Connect to your phone systems
5. **Customize**: Train agent on your communication style

---

**Happy coding! 🚀**
