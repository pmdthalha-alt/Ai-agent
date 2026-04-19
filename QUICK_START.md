# ⚡ QUICK START GUIDE

## 5-Minute Setup

### 1️⃣ Environment Setup

```bash
# Go to your project folder
cd ai-assistant-system

# Copy environment template
cp .env.template .env

# Edit .env - ADD AT MINIMUM:
# TWILIO_ACCOUNT_SID=your_sid
# TWILIO_AUTH_TOKEN=your_token
# TWILIO_PHONE_NUMBER=+1234567890
```

### 2️⃣ Install & Start

```bash
# Install packages
npm install

# Start server
npm start

# Should see: "AI assistant backend started on http://localhost:4000"
```

### 3️⃣ Open Dashboard

```
Visit: http://localhost:4000
```

### 4️⃣ Login

1. Enter any email/phone as identifier
2. Enter a name
3. Click "Get Access Code"
4. Copy code shown in box
5. Enter code in verification form
6. Click "Verify & Login"

✅ **You're logged in!**

---

## 🎮 Try It Now

### Voice Test
1. Click "Voice" in sidebar
2. Type some text
3. Click "Speak"
4. Hear it speak! 🔊

### Memory Test
1. Click "Memory" in sidebar
2. Enter: Category = "test", Content = "I like pizza"
3. Click "Store Memory"
4. See it in list below ✅

### Agent Brain Test
1. Click "Agent Brain" in sidebar
2. Fill in personality
3. Click "Save Brain Configuration"
4. See preview update ✅

### MCP Tools Test
1. Click "MCP Tools" in sidebar
2. See list of available tools
3. Try executing `get_agent_status`
4. Click "Execute" ✅

---

## 🔌 To Enable Messaging (SMS/WhatsApp)

### Get Twilio Account:
1. Go to https://www.twilio.com
2. Sign up (free trial)
3. Get Account SID and Token
4. Buy a phone number
5. Add to `.env`:
   ```
   TWILIO_ACCOUNT_SID=ACxxxxxxx
   TWILIO_AUTH_TOKEN=xxxxxxx
   TWILIO_PHONE_NUMBER=+1234567890
   ```
6. Restart server

### Try Messaging:
1. Go to "Messaging" tab
2. Enter a phone number
3. Type a message
4. Click "Send SMS"
5. Should receive it! 📱

---

## 📞 To Enable Voice (Calls)

### Setup Twilio Webhooks:
1. In Twilio console go to: Messaging > Settings > Webhooks
2. Add this to your webhooks:
   - Incoming SMS: `http://yourdomain.com/webhooks/sms`
   - Incoming Calls: `http://yourdomain.com/webhooks/call`

### For Local Testing:
- Use ngrok: `ngrok http 4000`
- Get URL like: `https://xxx.ngrok.io`
- Add webhook: `https://xxx.ngrok.io/webhooks/sms`

---

## 🎤 To Enable Text-to-Speech (Cloud Voice)

### Option 1: Azure (Recommended)
1. Create Azure account
2. Create "Cognitive Services" resource
3. Get Key and Region
4. Add to `.env`:
   ```
   AZURE_SPEECH_KEY=xxxxx
   AZURE_SPEECH_ENDPOINT=tts.speech.microsoft.com
   VOICE_PROVIDER=azure
   ```

### Option 2: Google Cloud
1. Create Google Cloud project
2. Enable "Cloud Text-to-Speech" API
3. Create API key
4. Add to `.env`:
   ```
   GOOGLE_CLOUD_API_KEY=xxxxx
   VOICE_PROVIDER=google
   ```

---

## 🐛 If Something Breaks

**Server won't start?**
```bash
# Check Node version
node --version  # Should be 16+

# Try this:
npm install
npm start
```

**Port 4000 in use?**
```bash
# Change port in .env
PORT=5000
```

**Frontend looks old?**
```bash
# Use new frontend:
# Rename app.js to app-old.js
# Rename app-new.js to app.js
# Replace index.html with new version
# Hard refresh browser: Ctrl+Shift+R
```

---

## 📚 Full Docs

- `BUILD_SUMMARY.md` - What was created
- `IMPLEMENTATION_GUIDE.md` - Complete guide
- `.env.template` - All config options

---

## 🚀 You're Ready!

Your AI agent is running! Next steps:

1. ✅ Configure services (Twilio, Gmail, etc.)
2. ✅ Train your agent's personality
3. ✅ Store memories about yourself
4. ✅ Deploy to cloud (Heroku/AWS/Azure)
5. ✅ Connect phone numbers
6. ✅ Start chatting! 💬

---

**Questions? Check IMPLEMENTATION_GUIDE.md or BUILD_SUMMARY.md**

**Happy building! 🎉**
