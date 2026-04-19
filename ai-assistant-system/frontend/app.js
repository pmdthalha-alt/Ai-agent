const storageKey = "ai-assistant-session";

const state = {
  token: "",
  userId: "",
  identifier: "",
  displayName: "",
  firstName: "",
  lastName: "",
  fullName: "",
  emailAddress: "",
  phoneNumber: "",
  username: "",
  companyName: "",
  jobTitle: "",
  workspaceName: "",
  addressLine1: "",
  addressLine2: "",
  city: "",
  stateRegion: "",
  postalCode: "",
  country: "",
  authProvider: "passwordless",
  accountStatus: "pending_verification",
  verificationStatus: "not_requested",
  monitoringPreferences: {
    emailMonitoring: true,
    callHandling: true,
    smsHandling: true,
    voicemailMonitoring: true,
    autoReply: true
  },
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
  sessionIdentity: document.getElementById("session-identity"),
  sessionOrg: document.getElementById("session-org"),
  sessionAuthMethod: document.getElementById("session-auth-method"),
  fullNameDisplay: document.getElementById("fullNameDisplay"),
  accountStatusDisplay: document.getElementById("accountStatusDisplay"),
  workspaceDisplay: document.getElementById("workspaceDisplay"),
  jobTitleDisplay: document.getElementById("jobTitleDisplay"),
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
  resendCodeButton: document.getElementById("resend-code"),
  checkVerificationStatusButton: document.getElementById("check-verification-status"),
  startListeningButton: document.getElementById("start-listening"),
  stopListeningButton: document.getElementById("stop-listening"),
  speakResponseButton: document.getElementById("speak-response"),
  providerStatus: document.getElementById("provider-status"),
  authModeNote: document.getElementById("auth-mode-note"),
  providerButtons: Array.from(document.querySelectorAll(".provider-button")),
  firstNameInput: document.getElementById("firstName"),
  lastNameInput: document.getElementById("lastName"),
  fullNameInput: document.getElementById("fullName"),
  phoneNumberInput: document.getElementById("phoneNumber"),
  emailAddressInput: document.getElementById("emailAddress"),
  usernameInput: document.getElementById("username"),
  displayNameInput: document.getElementById("displayName"),
  companyNameInput: document.getElementById("companyName"),
  jobTitleInput: document.getElementById("jobTitle"),
  workspaceNameInput: document.getElementById("workspaceName"),
  addressLine1Input: document.getElementById("addressLine1"),
  addressLine2Input: document.getElementById("addressLine2"),
  cityInput: document.getElementById("city"),
  stateRegionInput: document.getElementById("stateRegion"),
  postalCodeInput: document.getElementById("postalCode"),
  countryInput: document.getElementById("country"),
  emailMonitoringInput: document.getElementById("emailMonitoring"),
  callHandlingInput: document.getElementById("callHandling"),
  smsHandlingInput: document.getElementById("smsHandling"),
  voicemailMonitoringInput: document.getElementById("voicemailMonitoring"),
  autoReplyInput: document.getElementById("autoReply"),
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
      identifier: state.identifier,
      displayName: state.displayName,
      firstName: state.firstName,
      lastName: state.lastName,
      fullName: state.fullName,
      emailAddress: state.emailAddress,
      phoneNumber: state.phoneNumber,
      username: state.username,
      companyName: state.companyName,
      jobTitle: state.jobTitle,
      workspaceName: state.workspaceName,
      addressLine1: state.addressLine1,
      addressLine2: state.addressLine2,
      city: state.city,
      stateRegion: state.stateRegion,
      postalCode: state.postalCode,
      country: state.country,
      authProvider: state.authProvider,
      accountStatus: state.accountStatus,
      verificationStatus: state.verificationStatus,
      monitoringPreferences: state.monitoringPreferences,
      profile: state.profile,
      agent: state.agent,
      agentMemories: state.agentMemories,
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
    Object.assign(state, JSON.parse(raw));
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

  if (level === "error") {
    item.style.borderColor = "rgba(251, 113, 133, 0.34)";
  }

  item.append(time, strong, paragraph);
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

function derivedFullName() {
  const fullName = `${ui.firstNameInput.value.trim()} ${ui.lastNameInput.value.trim()}`.trim();
  return ui.fullNameInput.value.trim() || fullName || ui.displayNameInput.value.trim() || ui.usernameInput.value.trim();
}

function syncNameFields() {
  const fullName = `${ui.firstNameInput.value.trim()} ${ui.lastNameInput.value.trim()}`.trim();

  if (!ui.fullNameInput.value.trim() || ui.fullNameInput.dataset.auto === "true") {
    ui.fullNameInput.value = fullName;
    ui.fullNameInput.dataset.auto = "true";
  }

  if (!ui.displayNameInput.value.trim()) {
    ui.displayNameInput.value = ui.firstNameInput.value.trim();
  }
}

function providerLabel(provider) {
  if (!provider) {
    return "Passwordless";
  }

  return provider.charAt(0).toUpperCase() + provider.slice(1);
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

function hydrateIdentityInputs() {
  ui.firstNameInput.value = state.firstName || ui.firstNameInput.value;
  ui.lastNameInput.value = state.lastName || ui.lastNameInput.value;
  ui.fullNameInput.value = state.fullName || ui.fullNameInput.value;
  ui.phoneNumberInput.value = state.phoneNumber || ui.phoneNumberInput.value;
  ui.emailAddressInput.value = state.emailAddress || ui.emailAddressInput.value;
  ui.usernameInput.value = state.username || ui.usernameInput.value;
  ui.displayNameInput.value = state.displayName || ui.displayNameInput.value;
  ui.companyNameInput.value = state.companyName || ui.companyNameInput.value;
  ui.jobTitleInput.value = state.jobTitle || ui.jobTitleInput.value;
  ui.workspaceNameInput.value = state.workspaceName || ui.workspaceNameInput.value;
  ui.addressLine1Input.value = state.addressLine1 || ui.addressLine1Input.value;
  ui.addressLine2Input.value = state.addressLine2 || ui.addressLine2Input.value;
  ui.cityInput.value = state.city || ui.cityInput.value;
  ui.stateRegionInput.value = state.stateRegion || ui.stateRegionInput.value;
  ui.postalCodeInput.value = state.postalCode || ui.postalCodeInput.value;
  ui.countryInput.value = state.country || ui.countryInput.value;
  ui.emailMonitoringInput.checked = state.monitoringPreferences.emailMonitoring !== false;
  ui.callHandlingInput.checked = state.monitoringPreferences.callHandling !== false;
  ui.smsHandlingInput.checked = state.monitoringPreferences.smsHandling !== false;
  ui.voicemailMonitoringInput.checked = state.monitoringPreferences.voicemailMonitoring !== false;
  ui.autoReplyInput.checked = state.monitoringPreferences.autoReply !== false;
}

function updateSessionUI() {
  const fullName = state.fullName || derivedFullName() || state.displayName || "No active session";
  const org = state.workspaceName || state.companyName || "Not configured";
  const authMethod = state.authProvider ? providerLabel(state.authProvider) : "Passwordless";

  ui.sessionUser.textContent = state.userId ? `${fullName}` : "No session";
  ui.sessionToken.textContent = truncateToken(state.token);
  ui.sessionIdentity.textContent = state.userId ? fullName : "No active session";
  ui.sessionOrg.textContent = state.userId ? org : "Not configured";
  ui.sessionAuthMethod.textContent = state.userId ? authMethod : "No provider";
  ui.fullNameDisplay.textContent = state.userId ? fullName : "Not captured";
  ui.accountStatusDisplay.textContent = state.userId
    ? `${state.accountStatus || "active"} / ${state.verificationStatus || "verified"}`
    : "Pending setup";
  ui.workspaceDisplay.textContent = state.userId ? org : "Not configured";
  ui.jobTitleDisplay.textContent = state.userId ? state.jobTitle || state.username || "Not configured" : "Not configured";
  ui.previewCode.textContent = state.verificationStatus === "verified"
    ? "Phone verified and workspace activated"
    : state.verificationStatus === "pending"
      ? "SMS sent. Waiting for the code from the phone."
      : "No code has been sent yet";
  hydrateIdentityInputs();
  updateProfile(state.profile);
}

function updateSystemUI(status) {
  state.systemRunning = Boolean(status.isRunning);
  ui.systemStatus.textContent = state.systemRunning ? "Running" : "Stopped";
  ui.systemUpdated.textContent = `Updated ${formatDate(status.updatedAt || status.timestamp)}`;
  ui.heroStatus.textContent = state.systemRunning ? "Platform online" : "Platform paused";
  ui.heroMeta.textContent = state.systemRunning
    ? `Started ${formatDate(status.startedAt || status.timestamp)}`
    : `Last change ${formatDate(status.updatedAt || status.timestamp)}`;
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
  state.agentMemories = agentData.memories || state.agentMemories || [];
  saveSession();

  ui.agentNameInput.value = agent.name || "";
  ui.brainMissionInput.value = agent.brain?.mission || "";
  ui.brainPersonalityInput.value = agent.brain?.personality || "";
  ui.brainToneInput.value = agent.brain?.defaultTone || "warm";
  ui.brainStyleInput.value = agent.brain?.responseStyle || "concise";
  ui.brainPromptInput.value = agent.brain?.customPrompt || "";
  ui.agentStatusBadge.textContent = agent.status || "ready";
  ui.agentSummary.textContent = `${agent.name} remembers ${agent.memory?.memoryCount || 0} long-term items. ${agent.memory?.summary || "No summary yet."}`;
  ui.agentInstructions.textContent = [
    `Mission: ${agent.brain?.mission || "Not set"}`,
    `Tone: ${agent.brain?.defaultTone || "warm"}`,
    `Style: ${agent.brain?.responseStyle || "concise"}`,
    `Personality: ${agent.brain?.personality || "Not set"}`
  ].join(" | ");

  if (agent.voice) {
    state.voice = { ...state.voice, ...agent.voice };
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
    badge.className = `memory-role ${memory.category || "general"}`;
    badge.textContent = memory.category || "general";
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

function collectIdentityPayload() {
  const firstName = ui.firstNameInput.value.trim();
  const lastName = ui.lastNameInput.value.trim();
  const emailAddress = ui.emailAddressInput.value.trim().toLowerCase();
  const phoneNumber = ui.phoneNumberInput.value.trim();
  const username = ui.usernameInput.value.trim();
  const displayName = ui.displayNameInput.value.trim() || firstName || username;
  const fullName = ui.fullNameInput.value.trim() || `${firstName} ${lastName}`.trim() || displayName;

  return {
    identifier: emailAddress || phoneNumber || username,
    firstName,
    lastName,
    fullName,
    emailAddress,
    phoneNumber,
    username,
    displayName,
    companyName: ui.companyNameInput.value.trim(),
    jobTitle: ui.jobTitleInput.value.trim(),
    workspaceName: ui.workspaceNameInput.value.trim(),
    addressLine1: ui.addressLine1Input.value.trim(),
    addressLine2: ui.addressLine2Input.value.trim(),
    city: ui.cityInput.value.trim(),
    stateRegion: ui.stateRegionInput.value.trim(),
    postalCode: ui.postalCodeInput.value.trim(),
    country: ui.countryInput.value.trim(),
    emailMonitoring: ui.emailMonitoringInput.checked,
    callHandling: ui.callHandlingInput.checked,
    smsHandling: ui.smsHandlingInput.checked,
    voicemailMonitoring: ui.voicemailMonitoringInput.checked,
    autoReply: ui.autoReplyInput.checked
  };
}

function validateIdentityPayload(payload) {
  if (!payload.firstName || !payload.lastName) {
    throw new Error("First name and last name are required.");
  }

  if (!payload.emailAddress) {
    throw new Error("Email address is required.");
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.emailAddress)) {
    throw new Error("Please enter a valid email address.");
  }

  if (!payload.phoneNumber || !/^[0-9\s\-+()]+$/.test(payload.phoneNumber) || payload.phoneNumber.replace(/\D/g, "").length < 7) {
    throw new Error("Please enter a valid phone number.");
  }

  if (!payload.username || payload.username.length < 3) {
    throw new Error("Username must be at least 3 characters.");
  }
}

function applyAuthResult(data) {
  const user = data.user || {};

  state.userId = data.userId || "";
  state.token = data.token || "";
  state.identifier = user.identifier || state.identifier;
  state.displayName = user.displayName || "";
  state.firstName = user.firstName || "";
  state.lastName = user.lastName || "";
  state.fullName = user.fullName || `${state.firstName} ${state.lastName}`.trim() || state.displayName;
  state.emailAddress = user.emailAddress || "";
  state.phoneNumber = user.phoneNumber || "";
  state.username = user.username || "";
  state.companyName = user.companyName || "";
  state.jobTitle = user.jobTitle || "";
  state.workspaceName = user.workspaceName || "";
  state.addressLine1 = user.addressLine1 || "";
  state.addressLine2 = user.addressLine2 || "";
  state.city = user.city || "";
  state.stateRegion = user.stateRegion || "";
  state.postalCode = user.postalCode || "";
  state.country = user.country || "";
  state.authProvider = user.authProvider || data.provider || "passwordless";
  state.accountStatus = user.accountStatus || state.accountStatus;
  state.verificationStatus = user.isPhoneVerified ? "verified" : state.verificationStatus;
  state.monitoringPreferences = {
    ...state.monitoringPreferences,
    ...(user.monitoringPreferences || {})
  };
  state.profile = user.communicationProfile || state.profile;
  saveSession();
  updateSessionUI();
}

async function checkVerificationStatus() {
  try {
    const phoneNumber = ui.phoneNumberInput.value.trim();

    if (!phoneNumber) {
      throw new Error("Enter a phone number first.");
    }

    const response = await apiRequest(`/auth/status?phoneNumber=${encodeURIComponent(phoneNumber)}`, {
      method: "GET",
      headers: {}
    });

    state.verificationStatus = response.data.status;
    updateSessionUI();
    addActivity("Verification status checked", `Current status: ${response.data.status}.`);
    showToast(`Verification status: ${response.data.status}.`);
  } catch (error) {
    addActivity("Verification status failed", error.message, "error");
    showToast(error.message, "error");
  }
}

async function resendCode() {
  try {
    const payload = collectIdentityPayload();
    validateIdentityPayload(payload);

    const response = await apiRequest("/auth/resend-code", {
      method: "POST",
      body: JSON.stringify(payload)
    });

    state.verificationStatus = "pending";
    Object.assign(state, payload, {
      authProvider: "passwordless",
      monitoringPreferences: {
        emailMonitoring: payload.emailMonitoring,
        callHandling: payload.callHandling,
        smsHandling: payload.smsHandling,
        voicemailMonitoring: payload.voicemailMonitoring,
        autoReply: payload.autoReply
      }
    });
    ui.authModeNote.textContent = response.data.message || `Another verification code was sent to ${payload.phoneNumber}.`;
    updateSessionUI();
    saveSession();
    addActivity("Verification code resent", `Sent another SMS verification code to ${payload.phoneNumber}.`);
    showToast("A new SMS code was sent.");
  } catch (error) {
    addActivity("Resend failed", error.message, "error");
    showToast(error.message, "error");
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

  try {
    const payload = collectIdentityPayload();
    validateIdentityPayload(payload);

    const response = await apiRequest("/auth/send-code", {
      method: "POST",
      body: JSON.stringify(payload)
    });

    Object.assign(state, payload, {
      authProvider: "passwordless",
      verificationStatus: "pending",
      monitoringPreferences: {
        emailMonitoring: payload.emailMonitoring,
        callHandling: payload.callHandling,
        smsHandling: payload.smsHandling,
        voicemailMonitoring: payload.voicemailMonitoring,
        autoReply: payload.autoReply
      }
    });
    ui.codeInput.value = "";
    ui.authModeNote.textContent = response.data.message || `Verification SMS sent to ${payload.phoneNumber}.`;
    saveSession();
    updateSessionUI();
    addActivity("Verification code sent", `SMS verification sent to ${payload.phoneNumber}.`);
    showToast("SMS verification code sent.");
  } catch (error) {
    addActivity("Send code failed", error.message, "error");
    showToast(error.message, "error");
  }
}

async function verifyCode(event) {
  event.preventDefault();

  try {
    const payload = {
      ...collectIdentityPayload(),
      code: ui.codeInput.value.trim(),
      authProvider: "passwordless"
    };

    const response = await apiRequest("/auth/verify-code", {
      method: "POST",
      body: JSON.stringify(payload)
    });

    applyAuthResult(response.data);
    ui.authModeNote.textContent = response.data.activation?.systemActivated
      ? "Phone verified. The workspace is active and the assistant runtime has started."
      : "Phone verified successfully.";
    addActivity("Session ready", `Authenticated as ${state.fullName || state.displayName}. Workspace activated.`);
    showToast("Phone verified and system activated.");
    await refreshSystemStatus();
    await refreshAgentState();
  } catch (error) {
    addActivity("Verification failed", error.message, "error");
    showToast(error.message, "error");
  }
}

async function signInWithProvider(provider) {
  try {
    const payload = collectIdentityPayload();

    if (!payload.emailAddress) {
      throw new Error("Enter an email address before using provider sign-in.");
    }

    const response = await apiRequest("/auth/oauth", {
      method: "POST",
      body: JSON.stringify({
        ...payload,
        provider
      })
    });

    applyAuthResult(response.data);
    ui.providerStatus.textContent = `${providerLabel(provider)} sign-in completed using the local provider bridge.`;
    addActivity("Provider sign-in completed", `${providerLabel(provider)} session created for ${state.fullName || state.displayName}.`);
    showToast(`${providerLabel(provider)} sign-in completed.`);
    await refreshAgentState();
  } catch (error) {
    addActivity("Provider sign-in failed", error.message, "error");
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

    await apiRequest("/agent/brain", {
      method: "POST",
      body: JSON.stringify({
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
      })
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
    await apiRequest("/agent/memory", {
      method: "POST",
      body: JSON.stringify({
        userId: state.userId,
        authToken: state.token,
        category: form.get("category"),
        title: form.get("title"),
        content: form.get("content"),
        importance: Number(form.get("importance"))
      })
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
    const response = await apiRequest("/ai/respond", {
      method: "POST",
      body: JSON.stringify({
        userId: state.userId,
        conversationId: form.get("conversationId"),
        senderName: form.get("senderName"),
        input: form.get("input")
      })
    });

    const data = response.data;
    const intent = data.metadata?.intent?.primary || "unknown";
    const lengthHint = data.metadata?.decision?.messageLength || "default";

    state.lastResponse = data.response || "";
    ui.generatedResponse.textContent = state.lastResponse || "Assistant decided not to reply.";
    ui.contextSummary.textContent = data.contextSummary || "No context summary returned.";
    ui.decisionBadge.textContent = `${intent} / ${lengthHint}`;
    updateProfile(data.communicationProfile);
    ui.memoryConversationIdInput.value = data.conversationId;

    addActivity(
      "AI response generated",
      data.shouldReply
        ? `Reply created for conversation ${data.conversationId}.`
        : `Assistant chose not to reply for conversation ${data.conversationId}.`
    );

    showToast(data.shouldReply ? "Reply generated." : "No reply was needed.");
    await loadConversationMemory(data.conversationId);
    await refreshAgentState();

    if (state.voice.autoSpeak && state.lastResponse) {
      speakText(state.lastResponse);
    }
  } catch (error) {
    addActivity("Response generation failed", error.message, "error");
    showToast(error.message, "error");
  }
}

function bindIdentityHelpers() {
  ui.firstNameInput.addEventListener("input", syncNameFields);
  ui.lastNameInput.addEventListener("input", syncNameFields);
  ui.fullNameInput.addEventListener("input", () => {
    ui.fullNameInput.dataset.auto = "false";
  });

  ui.providerButtons.forEach((button) => {
    button.addEventListener("click", () => signInWithProvider(button.dataset.provider));
  });
}

function bindEvents() {
  ui.sendCodeForm.addEventListener("submit", sendCode);
  ui.verifyCodeForm.addEventListener("submit", verifyCode);
  ui.resendCodeButton.addEventListener("click", resendCode);
  ui.checkVerificationStatusButton.addEventListener("click", checkVerificationStatus);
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
  bindIdentityHelpers();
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
  addActivity("Console ready", "Operations console initialized with identity, voice, memory, and agent controls.");
  await refreshHealth();
  await refreshSystemStatus();
  await refreshApiDocs();

  if (state.userId && state.token) {
    await refreshAgentState();
  }
}

initialize();
