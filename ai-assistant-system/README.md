# Autonomous Personal AI Communication Assistant

This project is now a full web app with a browser frontend plus a modular backend for a personal AI communication assistant that can:

- receive messages from a mobile app
- learn the user's communication style
- store memory and conversation context
- decide whether to reply
- generate a human-like response
- run independently of the phone

## Structure

```text
ai-assistant-system/
├── backend/
│   ├── server.js
│   ├── config/
│   ├── routes/
│   ├── controllers/
│   ├── services/
│   ├── models/
│   ├── database/
│   └── utils/
├── frontend/
│   ├── index.html
│   ├── styles.css
│   └── app.js
├── package.json
└── README.md
```

## Run

```bash
npm start
```

The server starts on `http://localhost:4000` by default and serves the web app at the same address.

## Web App Features

- authentication flow with preview code handling
- system start, stop, and live status display
- built-in browser voice input and voice playback
- editable agent brain with mission, tone, style, and custom prompt
- long-term agent memory separate from conversation history
- incoming message simulation for `/ai/respond`
- style training using `/memory/store`
- memory viewer for stored conversations
- internal API docs viewer inside the app
- local session persistence in the browser
- activity stream for backend actions

## Core API

- `POST /auth/send-code`
- `POST /auth/verify-code`
- `POST /ai/respond`
- `POST /memory/store`
- `GET /memory/get`
- `GET /agent/status`
- `POST /agent/brain`
- `GET /agent/memory`
- `POST /agent/memory`
- `POST /agent/voice`
- `GET /api/docs`
- `POST /system/start`
- `POST /system/stop`
- `GET /system/status`

## Suggested Flow

1. Call `POST /auth/send-code` with an `identifier`.
2. Call `POST /auth/verify-code` with the returned code.
3. Call `POST /system/start`.
4. Use the returned `userId` and `token` when calling `POST /ai/respond`.

## Example Requests

### 1. Send code

```bash
curl -X POST http://localhost:4000/auth/send-code \
  -H "Content-Type: application/json" \
  -d "{\"identifier\":\"me@example.com\"}"
```

### 2. Verify code

```bash
curl -X POST http://localhost:4000/auth/verify-code \
  -H "Content-Type: application/json" \
  -d "{\"identifier\":\"me@example.com\",\"code\":\"123456\",\"displayName\":\"Alex\"}"
```

### 3. Start system

```bash
curl -X POST http://localhost:4000/system/start
```

### 4. Generate response

```bash
curl -X POST http://localhost:4000/ai/respond \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d "{\"userId\":\"USER_ID\",\"input\":\"Can you call me later?\",\"conversationId\":\"chat-1\"}"
```

## Notes

- Data is stored in JSON files under `backend/database/data/`.
- The current AI layer is rule-based so it works offline.
- The service layout is ready for future integration with a real LLM provider.
- Open `http://localhost:4000` in a browser to use the full dashboard UI.
