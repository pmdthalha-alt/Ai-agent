const storageKey = "ai-assistant-session";

const state = {
  token: "",
  userId: "",
  identifier: "",
  displayName: "",
  systemRunning: false,
  profile: null,
  agent: null,
  agentMemories: [],
  lastResponse: "",
  apiDocs: null,
  availableVoices: [],
  listening: false,
  recognition: null,
  voice: {
    preferredVoice: "",
    rate: 1,
    pitch: 1,
    autoSpeak: false
  }
};

const ui = {
  heroStatus: document.getElementById("hero-status"),
  heroMeta: document.getElementById("hero-meta"),
  previewCode: document.getElementById("preview-code"),
  systemStatus: document.getElementById("system-status"),
  systemUpdated: document.getElementById("system-updated"),
  sessionUser: document.getElementById("session-user"),
  sessionToken: document.getElementById("session-token"),
  styleSummary: document.getElementById("style-summary"),
  styleMetrics: document.getElementById("style-metrics"),
  generatedResponse: document.getElementById("generated-response"),
  contextSummary: document.getElementById("context-summary"),
  decisionBadge: document.getElementById("decision-badge"),
  memoryList: document.getElementById("memory-list"),
  agentMemoryList: document.getElementById("agent-memory-list"),
  apiDocsList: document.getElementById("api-docs-list"),
  activityLog: document.getElementById("activity-log"),
  sendCodeForm: document.getElementById("send-code-form"),
  verifyCodeForm: document.getElementById("verify-code-form"),
  respondForm: document.getElementById("respond-form"),
  trainForm: document.getElementById("train-form"),
  memoryForm: document.getElementById("memory-form"),
  brainForm: document.getElementById("brain-form"),
  agentMemoryForm: document.getElementById("agent-memory-form"),
  startSystemButton: document.getElementById("start-system"),
  stopSystemButton: document.getElementById("stop-system"),
  refreshStatusButton: document.getElementById("refresh-status"),
  refreshAgentButton: document.getElementById("refresh-agent"),
  loadApiDocsButton: document.getElementById("load-api-docs"),
  startListeningButton: document.getElementById("start-listening"),
  stopListeningButton: document.getElementById("stop-listening"),
  speakResponseButton: document.getElementById("speak-response"),
  phoneNumberInput: document.getElementById("phoneNumber"),
  emailAddressInput: document.getElementById("emailAddress"),
  usernameInput: document.getElementById("username"),
  displayNameInput: document.getElementById("displayName"),
  codeInput: document.getElementById("verificationCode"),
  conversationIdInput: document.getElementById("conversationId"),
  senderNameInput: document.getElementById("senderName"),
  incomingMessageInput: document.getElementById("incomingMessage"),
  memoryConversationIdInput: document.getElementById("memoryConversationId"),
  agentNameInput: document.getElementById("agentName"),
  brainMissionInput: document.getElementById("brainMission"),
  brainPersonalityInput: document.getElementById("brainPersonality"),
  brainToneInput: document.getElementById("brainTone"),
  brainStyleInput: document.getElementById("brainStyle"),
  brainPromptInput: document.getElementById("brainPrompt"),
  agentSummary: document.getElementById("agent-summary"),
  agentInstructions: document.getElementById("agent-instructions"),
  agentStatusBadge: document.getElementById("agent-status-badge"),
  voiceSelect: document.getElementById("voiceSelect"),
  autoSpeakCheckbox: document.getElementById("autoSpeak"),
  voiceRateInput: document.getElementById("voiceRate"),
  voicePitchInput: document.getElementById("voicePitch"),
  voiceStatus: document.getElementById("voice-status")
};

function saveSession() {
  localStorage.setItem(
    storageKey,
    JSON.stringify({
      token: state.token,
      userId: state.userId,
      phoneNumber: state.phoneNumber,
      emailAddress: state.emailAddress,
      username: state.username,
      displayName: state.displayName,
      profile: state.profile,
      agent: state.agent,
      voice: state.voice
    })
  );
}

function loadSession() {
  const raw = localStorage.getItem(storageKey);

  if (!raw) {
    return;
  }

  try {
    const parsed = JSON.parse(raw);
    Object.assign(state, parsed);
  } catch (_error) {
    localStorage.removeItem(storageKey);
  }
}

function addActivity(title, details, level = "info") {
  const item = document.createElement("article");
  const time = document.createElement("div");
  const strong = document.createElement("strong");
  const paragraph = document.createElement("p");

  item.className = "activity-item";
  time.className = "activity-time";
  time.textContent = new Date().toLocaleTimeString();
  strong.textContent = title;
  paragraph.textContent = details;

  item.append(time, strong, paragraph);

  if (level === "error") {
    item.style.borderColor = "rgba(139, 48, 68, 0.24)";
  }

  ui.activityLog.prepend(item);
}

function showToast(message, type = "success") {
  const toast = document.createElement("div");
  toast.className = `toast ${type}`;
  toast.textContent = message;
  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), 3200);
}

function formatDate(value) {
  return value ? new Date(value).toLocaleString() : "Not available";
}

function truncateToken(token) {
  return token ? `${token.slice(0, 10)}...${token.slice(-6)}` : "Token unavailable";
}

function updateProfile(profile) {
  if (!profile) {
    ui.styleSummary.textContent = "Not trained yet";
    ui.styleMetrics.textContent = "Warmth -, Directness -, Average words -";
    return;
  }

  state.profile = profile;
  ui.styleSummary.textContent = `Warmth ${profile.warmth.toFixed(2)}, Directness ${profile.directness.toFixed(2)}`;
  ui.styleMetrics.textContent = `Average words ${profile.averageWords}, Emoji ${profile.usesEmoji ? "yes" : "no"}, Samples ${profile.sampleCount}`;
  saveSession();
}

function updateSessionUI() {
  ui.sessionUser.textContent = state.userId ? `${state.displayName || "User"} (${state.userId.slice(0, 8)})` : "No session";
  ui.sessionToken.textContent = truncateToken(state.token);
  ui.phoneNumberInput.value = state.phoneNumber || ui.phoneNumberInput.value;
  ui.emailAddressInput.value = state.emailAddress || ui.emailAddressInput.value;
  ui.usernameInput.value = state.username || ui.usernameInput.value;
  ui.displayNameInput.value = state.displayName || ui.displayNameInput.value;
  updateProfile(state.profile);
}

function updateSystemUI(status) {
  state.systemRunning = Boolean(status.isRunning);
  ui.systemStatus.textContent = state.systemRunning ? "Running" : "Stopped";
  ui.systemUpdated.textContent = `Updated ${formatDate(status.updatedAt)}`;
  ui.heroStatus.textContent = state.systemRunning ? "System online" : "System available but stopped";
  ui.heroMeta.textContent = state.systemRunning
    ? `Started ${formatDate(status.startedAt)}`
    : `Last change ${formatDate(status.updatedAt)}`;
}

function updateAgentUI(agentData) {
  if (!agentData || !agentData.agent) {
    ui.agentStatusBadge.textContent = "No agent yet";
    ui.agentSummary.textContent = "Authenticate to create the built-in agent.";
    ui.agentInstructions.textContent = "Brain instructions will appear here.";
    return;
  }

  const agent = agentData.agent;
  state.agent = agent;
  state.agentMemories = agentData.memories || state.agentMemories;
  saveSession();

  ui.agentNameInput.value = agent.name || "";
  ui.brainMissionInput.value = agent.brain.mission || "";
  ui.brainPersonalityInput.value = agent.brain.personality || "";
  ui.brainToneInput.value = agent.brain.defaultTone || "warm";
  ui.brainStyleInput.value = agent.brain.responseStyle || "concise";
  ui.brainPromptInput.value = agent.brain.customPrompt || "";
  ui.agentStatusBadge.textContent = agent.status || "ready";
  ui.agentSummary.textContent = `${agent.name} remembers ${agent.memory.memoryCount} long-term items. ${agent.memory.summary}`;
  ui.agentInstructions.textContent = [
    `Mission: ${agent.brain.mission}`,
    `Tone: ${agent.brain.defaultTone}`,
    `Style: ${agent.brain.responseStyle}`,
    `Personality: ${agent.brain.personality}`
  ].join(" | ");

  if (agent.voice) {
    state.voice = {
      ...state.voice,
      ...agent.voice
    };
    applyVoiceStateToControls();
  }

  renderAgentMemories(state.agentMemories);
}

function renderConversationMemory(items) {
  if (!items.length) {
    ui.memoryList.innerHTML = '<p class="empty-state">No messages found for that conversation.</p>';
    return;
  }

  ui.memoryList.innerHTML = "";

  items.forEach((item) => {
    const article = document.createElement("article");
    const meta = document.createElement("div");
    const role = document.createElement("span");
    const time = document.createElement("span");
    const text = document.createElement("p");

    article.className = "memory-item";
    meta.className = "memory-meta";
    role.className = `memory-role ${item.role}`;
    role.textContent = item.role;
    time.textContent = formatDate(item.createdAt);
    text.textContent = item.text;

    meta.append(role, time);
    article.append(meta, text);
    ui.memoryList.append(article);
  });
}

function renderAgentMemories(memories) {
  if (!memories || !memories.length) {
    ui.agentMemoryList.innerHTML = '<p class="empty-state">No long-term agent memory loaded yet.</p>';
    return;
  }

  ui.agentMemoryList.innerHTML = "";

  memories.forEach((memory) => {
    const article = document.createElement("article");
    const meta = document.createElement("div");
    const badge = document.createElement("span");
    const time = document.createElement("span");
    const title = document.createElement("strong");
    const text = document.createElement("p");

    article.className = "memory-item";
    meta.className = "memory-meta";
    badge.className = "memory-role user";
    badge.textContent = memory.category;
    time.textContent = formatDate(memory.createdAt);
    title.textContent = memory.title;
    text.textContent = memory.content;

    meta.append(badge, time);
    article.append(meta, title, text);
    ui.agentMemoryList.append(article);
  });
}

function renderApiDocs(docData) {
  if (!docData || !docData.endpoints || !docData.endpoints.length) {
    ui.apiDocsList.innerHTML = '<p class="empty-state">API docs not loaded yet.</p>';
    return;
  }

  ui.apiDocsList.innerHTML = "";

  docData.endpoints.forEach((endpoint) => {
    const card = document.createElement("article");
    const meta = document.createElement("div");
    const method = document.createElement("span");
    const path = document.createElement("strong");
    const description = document.createElement("p");

    card.className = "memory-item";
    meta.className = "memory-meta";
    method.className = "memory-role assistant";
    method.textContent = endpoint.method;
    path.textContent = endpoint.path;
    description.textContent = endpoint.description;

    meta.append(method);
    card.append(meta, path, description);
    ui.apiDocsList.append(card);
  });
}

async function apiRequest(path, options = {}) {
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {})
  };

  if (state.token && !headers.Authorization) {
    headers.Authorization = `Bearer ${state.token}`;
  }

  const response = await fetch(path, {
    ...options,
    headers
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || "Request failed.");
  }

  return data;
}

function requireSession() {
  if (!state.userId || !state.token) {
    throw new Error("Authenticate first so the app can call protected routes.");
  }
}

async function refreshHealth() {
  try {
    const data = await apiRequest("/health", { method: "GET", headers: {} });
    ui.heroStatus.textContent = "Backend reachable";
    ui.heroMeta.textContent = `${data.service} checked at ${formatDate(data.timestamp)}`;
  } catch (error) {
    ui.heroStatus.textContent = "Backend offline";
    ui.heroMeta.textContent = error.message;
    addActivity("Health check failed", error.message, "error");
  }
}

async function refreshSystemStatus() {
  try {
    const response = await apiRequest("/system/status", { method: "GET", headers: {} });
    updateSystemUI(response.data);
  } catch (error) {
    addActivity("Status refresh failed", error.message, "error");
    showToast(error.message, "error");
  }
}

async function refreshAgentState() {
  try {
    requireSession();
    const response = await apiRequest(`/agent/status?userId=${encodeURIComponent(state.userId)}`, { method: "GET" });
    updateAgentUI(response.data);
    addActivity("Agent refreshed", "Loaded the current agent brain and long-term memory.");
  } catch (error) {
    addActivity("Agent refresh failed", error.message, "error");
  }
}

async function refreshApiDocs() {
  try {
    const response = await apiRequest("/api/docs", { method: "GET", headers: {} });
    state.apiDocs = response.data;
    renderApiDocs(response.data);
    addActivity("API docs loaded", `Loaded ${response.data.endpoints.length} internal endpoints.`);
  } catch (error) {
    addActivity("API docs failed", error.message, "error");
    showToast(error.message, "error");
  }
}

async function sendCode(event) {
  event.preventDefault();

  const phoneNumber = ui.phoneNumberInput.value.trim();
  const emailAddress = ui.emailAddressInput.value.trim();
  const username = ui.usernameInput.value.trim();
  const displayName = ui.displayNameInput.value.trim() || username;

  // Validate phone number
  if (!phoneNumber) {
    showToast("Phone number is required", "error");
    addActivity("Validation failed", "Phone number is required", "error");
    return;
  }
  
  // Validate phone format (at least 7 digits)
  if (!/^[0-9\s\-\+\(\)]+$/.test(phoneNumber) || phoneNumber.replace(/\D/g, '').length < 7) {
    showToast("Please enter a valid phone number", "error");
    addActivity("Validation failed", "Invalid phone number format", "error");
    return;
  }

  // Validate email
  if (!emailAddress) {
    showToast("Email address is required", "error");
    addActivity("Validation failed", "Email address is required", "error");
    return;
  }
  
  // Validate email format
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(emailAddress)) {
    showToast("Please enter a valid email address", "error");
    addActivity("Validation failed", "Invalid email format", "error");
    return;
  }

  // Validate username
  if (!username) {
    showToast("Username is required", "error");
    addActivity("Validation failed", "Username is required", "error");
    return;
  }
  
  if (username.length < 3) {
    showToast("Username must be at least 3 characters", "error");
    addActivity("Validation failed", "Username too short", "error");
    return;
  }

  try {
    const response = await apiRequest("/auth/send-code", {
      method: "POST",
      body: JSON.stringify({ 
        phoneNumber,
        emailAddress,
        username,
        displayName 
      })
    });

    state.phoneNumber = phoneNumber;
    state.emailAddress = emailAddress;
    state.username = username;
    state.displayName = displayName;
    ui.previewCode.textContent = response.data.previewCode;
    ui.codeInput.value = response.data.previewCode;
    saveSession();
    addActivity("Verification code generated", `User ${username} (${emailAddress}) received a preview code.`);
    showToast("Preview code generated.");
  } catch (error) {
    addActivity("Send code failed", error.message, "error");
    showToast(error.message, "error");
  }
}

async function verifyCode(event) {
  event.preventDefault();

  try {
    const response = await apiRequest("/auth/verify-code", {
      method: "POST",
      body: JSON.stringify({
        phoneNumber: ui.phoneNumberInput.value.trim(),
        emailAddress: ui.emailAddressInput.value.trim(),
        username: ui.usernameInput.value.trim(),
        displayName: ui.displayNameInput.value.trim() || ui.usernameInput.value.trim(),
        code: ui.codeInput.value.trim()
      })
    });

    state.userId = response.data.userId;
    state.token = response.data.token;
    state.phoneNumber = response.data.user.phoneNumber;
    state.emailAddress = response.data.user.emailAddress;
    state.username = response.data.user.username;
    state.displayName = response.data.user.displayName;
    state.profile = response.data.user.communicationProfile;
    saveSession();
    updateSessionUI();
    addActivity("Session ready", `Authenticated as ${state.displayName}.`);
    showToast("Session created.");
    await refreshAgentState();
  } catch (error) {
    addActivity("Verification failed", error.message, "error");
    showToast(error.message, "error");
  }
}

async function startSystem() {
  try {
    const response = await apiRequest("/system/start", { method: "POST" });
    updateSystemUI(response.data);
    addActivity("System started", "The backend is ready to generate responses.");
    showToast("System started.");
  } catch (error) {
    addActivity("System start failed", error.message, "error");
    showToast(error.message, "error");
  }
}

async function stopSystem() {
  try {
    const response = await apiRequest("/system/stop", { method: "POST" });
    updateSystemUI(response.data);
    addActivity("System stopped", "The backend is no longer generating responses.");
    showToast("System stopped.");
  } catch (error) {
    addActivity("System stop failed", error.message, "error");
    showToast(error.message, "error");
  }
}

async function trainAssistant(event) {
  event.preventDefault();

  try {
    requireSession();

    const form = new FormData(event.currentTarget);
    const payload = {
      userId: state.userId,
      authToken: state.token,
      conversationId: form.get("conversationId"),
      role: "user",
      text: form.get("text")
    };

    const response = await apiRequest("/memory/store", {
      method: "POST",
      body: JSON.stringify(payload)
    });

    updateProfile(response.data.learnedProfile);
    addActivity("Training memory stored", "The assistant updated its style profile from your sample.");
    showToast("Training sample stored.");
    await refreshAgentState();
  } catch (error) {
    addActivity("Training failed", error.message, "error");
    showToast(error.message, "error");
  }
}

async function saveBrain(event) {
  event.preventDefault();

  try {
    requireSession();

    const payload = {
      userId: state.userId,
      authToken: state.token,
      name: ui.agentNameInput.value.trim(),
      brain: {
        mission: ui.brainMissionInput.value.trim(),
        personality: ui.brainPersonalityInput.value.trim(),
        defaultTone: ui.brainToneInput.value,
        responseStyle: ui.brainStyleInput.value,
        customPrompt: ui.brainPromptInput.value.trim()
      }
    };

    await apiRequest("/agent/brain", {
      method: "POST",
      body: JSON.stringify(payload)
    });

    addActivity("Agent brain saved", "The built-in agent now uses your updated instructions.");
    showToast("Agent brain updated.");
    await refreshAgentState();
  } catch (error) {
    addActivity("Brain update failed", error.message, "error");
    showToast(error.message, "error");
  }
}

async function storeAgentMemory(event) {
  event.preventDefault();

  try {
    requireSession();

    const form = new FormData(event.currentTarget);
    const payload = {
      userId: state.userId,
      authToken: state.token,
      category: form.get("category"),
      title: form.get("title"),
      content: form.get("content"),
      importance: Number(form.get("importance"))
    };

    await apiRequest("/agent/memory", {
      method: "POST",
      body: JSON.stringify(payload)
    });

    addActivity("Agent memory stored", "Saved a new long-term memory note for the agent.");
    showToast("Agent memory stored.");
    event.currentTarget.reset();
    document.getElementById("agentMemoryImportance").value = "0.7";
    await refreshAgentState();
  } catch (error) {
    addActivity("Agent memory failed", error.message, "error");
    showToast(error.message, "error");
  }
}

async function loadConversationMemory(conversationIdOverride) {
  try {
    requireSession();

    const conversationId = conversationIdOverride || ui.memoryConversationIdInput.value.trim();
    const response = await apiRequest(
      `/memory/get?userId=${encodeURIComponent(state.userId)}&conversationId=${encodeURIComponent(conversationId)}`,
      { method: "GET" }
    );

    renderConversationMemory(response.data.items || []);
    addActivity("Conversation memory loaded", `Loaded ${(response.data.items || []).length} messages from ${conversationId}.`);
  } catch (error) {
    addActivity("Conversation memory failed", error.message, "error");
    showToast(error.message, "error");
  }
}

function applyVoiceStateToControls() {
  ui.autoSpeakCheckbox.checked = Boolean(state.voice.autoSpeak);
  ui.voiceRateInput.value = String(state.voice.rate || 1);
  ui.voicePitchInput.value = String(state.voice.pitch || 1);

  if (state.voice.preferredVoice) {
    ui.voiceSelect.value = state.voice.preferredVoice;
  }
}

function populateVoiceOptions() {
  const voices = window.speechSynthesis ? window.speechSynthesis.getVoices() : [];
  state.availableVoices = voices;
  ui.voiceSelect.innerHTML = "";

  if (!voices.length) {
    const option = document.createElement("option");
    option.value = "";
    option.textContent = "System default voice";
    ui.voiceSelect.append(option);
    return;
  }

  const defaultOption = document.createElement("option");
  defaultOption.value = "";
  defaultOption.textContent = "System default voice";
  ui.voiceSelect.append(defaultOption);

  voices.forEach((voice) => {
    const option = document.createElement("option");
    option.value = voice.name;
    option.textContent = `${voice.name} (${voice.lang})`;
    ui.voiceSelect.append(option);
  });

  applyVoiceStateToControls();
}

function speechRecognitionConstructor() {
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

function updateVoiceStatus(message) {
  ui.voiceStatus.textContent = message;
}

async function saveVoicePreferences() {
  saveSession();

  if (!state.userId || !state.token) {
    return;
  }

  try {
    await apiRequest("/agent/voice", {
      method: "POST",
      body: JSON.stringify({
        userId: state.userId,
        authToken: state.token,
        voice: state.voice
      })
    });
  } catch (error) {
    addActivity("Voice preference save failed", error.message, "error");
  }
}

function currentVoice() {
  return state.availableVoices.find((voice) => voice.name === state.voice.preferredVoice) || null;
}

function speakText(text) {
  if (!("speechSynthesis" in window)) {
    updateVoiceStatus("Speech synthesis not supported in this browser.");
    showToast("Speech synthesis is not supported here.", "error");
    return;
  }

  const content = String(text || "").trim();

  if (!content) {
    showToast("There is no reply to speak yet.", "error");
    return;
  }

  window.speechSynthesis.cancel();

  const utterance = new SpeechSynthesisUtterance(content);
  const selectedVoice = currentVoice();

  if (selectedVoice) {
    utterance.voice = selectedVoice;
  }

  utterance.rate = Number(state.voice.rate || 1);
  utterance.pitch = Number(state.voice.pitch || 1);
  utterance.onstart = () => updateVoiceStatus("Speaking reply...");
  utterance.onend = () => updateVoiceStatus("Voice idle");
  utterance.onerror = () => updateVoiceStatus("Voice playback failed");

  window.speechSynthesis.speak(utterance);
}

function startListening() {
  const Recognition = speechRecognitionConstructor();

  if (!Recognition) {
    updateVoiceStatus("Speech recognition not supported in this browser.");
    showToast("Speech recognition is not supported here.", "error");
    return;
  }

  if (state.recognition) {
    state.recognition.stop();
  }

  const recognition = new Recognition();
  recognition.lang = "en-US";
  recognition.continuous = false;
  recognition.interimResults = true;

  recognition.onstart = () => {
    state.listening = true;
    updateVoiceStatus("Listening...");
    addActivity("Voice listening started", "The browser microphone is capturing speech.");
  };

  recognition.onresult = (event) => {
    const transcript = Array.from(event.results)
      .map((result) => result[0].transcript)
      .join(" ")
      .trim();

    ui.incomingMessageInput.value = transcript;
    updateVoiceStatus("Speech captured");
  };

  recognition.onerror = (event) => {
    state.listening = false;
    updateVoiceStatus(`Voice error: ${event.error}`);
    addActivity("Voice recognition failed", `Browser error: ${event.error}`, "error");
  };

  recognition.onend = () => {
    state.listening = false;
    updateVoiceStatus("Voice idle");
  };

  state.recognition = recognition;
  recognition.start();
}

function stopListening() {
  if (state.recognition) {
    state.recognition.stop();
  }
  state.listening = false;
  updateVoiceStatus("Voice idle");
}

function bindVoiceControls() {
  if ("speechSynthesis" in window) {
    populateVoiceOptions();
    window.speechSynthesis.onvoiceschanged = populateVoiceOptions;
  } else {
    updateVoiceStatus("Voice features are limited in this browser.");
  }

  ui.voiceSelect.addEventListener("change", async () => {
    state.voice.preferredVoice = ui.voiceSelect.value;
    await saveVoicePreferences();
  });

  ui.autoSpeakCheckbox.addEventListener("change", async () => {
    state.voice.autoSpeak = ui.autoSpeakCheckbox.checked;
    await saveVoicePreferences();
  });

  ui.voiceRateInput.addEventListener("input", async () => {
    state.voice.rate = Number(ui.voiceRateInput.value);
    await saveVoicePreferences();
  });

  ui.voicePitchInput.addEventListener("input", async () => {
    state.voice.pitch = Number(ui.voicePitchInput.value);
    await saveVoicePreferences();
  });

  ui.startListeningButton.addEventListener("click", startListening);
  ui.stopListeningButton.addEventListener("click", stopListening);
  ui.speakResponseButton.addEventListener("click", () => speakText(state.lastResponse));
}

async function generateResponse(event) {
  event.preventDefault();

  try {
    requireSession();

    const form = new FormData(event.currentTarget);
    const payload = {
      userId: state.userId,
      conversationId: form.get("conversationId"),
      senderName: form.get("senderName"),
      input: form.get("input")
    };

    const response = await apiRequest("/ai/respond", {
      method: "POST",
      body: JSON.stringify(payload)
    });

    state.lastResponse = response.data.response || "";
    ui.generatedResponse.textContent = state.lastResponse || "Assistant decided not to reply.";
    ui.contextSummary.textContent = response.data.contextSummary;
    ui.decisionBadge.textContent = `${response.data.decision.intent} / ${response.data.decision.messageLength}`;
    updateProfile(response.data.communicationProfile);

    if (response.data.agent) {
      updateAgentUI({
        agent: response.data.agent,
        memories: state.agentMemories
      });
      ui.agentSummary.textContent = `${response.data.agent.name} | ${response.data.agent.memorySummary}`;
      ui.agentInstructions.textContent = response.data.agent.brainInstructions;
    }

    ui.memoryConversationIdInput.value = response.data.conversationId;
    addActivity(
      "AI response generated",
      response.data.shouldReply
        ? `Reply created for conversation ${response.data.conversationId}.`
        : `Assistant chose not to reply for conversation ${response.data.conversationId}.`
    );

    showToast(response.data.shouldReply ? "Reply generated." : "No reply was needed.");
    await loadConversationMemory(response.data.conversationId);
    await refreshAgentState();

    if (state.voice.autoSpeak && state.lastResponse) {
      speakText(state.lastResponse);
    }
  } catch (error) {
    addActivity("Response generation failed", error.message, "error");
    showToast(error.message, "error");
  }
}

function bindEvents() {
  ui.sendCodeForm.addEventListener("submit", sendCode);
  ui.verifyCodeForm.addEventListener("submit", verifyCode);
  ui.respondForm.addEventListener("submit", generateResponse);
  ui.trainForm.addEventListener("submit", trainAssistant);
  ui.brainForm.addEventListener("submit", saveBrain);
  ui.agentMemoryForm.addEventListener("submit", storeAgentMemory);
  ui.memoryForm.addEventListener("submit", (event) => {
    event.preventDefault();
    loadConversationMemory();
  });
  ui.startSystemButton.addEventListener("click", startSystem);
  ui.stopSystemButton.addEventListener("click", stopSystem);
  ui.refreshStatusButton.addEventListener("click", refreshSystemStatus);
  ui.refreshAgentButton.addEventListener("click", refreshAgentState);
  ui.loadApiDocsButton.addEventListener("click", refreshApiDocs);
  bindVoiceControls();
}

function hydrateSession() {
  loadSession();
  updateSessionUI();
  applyVoiceStateToControls();

  if (state.agent) {
    updateAgentUI({
      agent: state.agent,
      memories: state.agentMemories
    });
  }
}

async function initialize() {
  bindEvents();
  hydrateSession();
  addActivity("App ready", "Frontend initialized with built-in API, voice, brain, and memory controls.");
  await refreshHealth();
  await refreshSystemStatus();
  await refreshApiDocs();

  if (state.userId && state.token) {
    await refreshAgentState();
  }
}

initialize();
