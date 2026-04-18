/**
 * AI Communication Agent - Frontend Application
 * Modern, feature-rich interface for agent control
 */

// API Base URL
const API_BASE = "http://localhost:4000";

// Application State
const appState = {
  authenticated: false,
  userId: null,
  token: null,
  user: null,
  agent: null,
  systemRunning: false,
  currentSection: "dashboard",
  recognitionActive: false
};

// Initialize Web Speech API for voice
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
const recognition = SpeechRecognition ? new SpeechRecognition() : null;

// DOM Elements Cache
const elements = {
  navItems: document.querySelectorAll(".nav-item"),
  sections: document.querySelectorAll(".section"),
  sectionTitle: document.getElementById("section-title"),
  sectionSubtitle: document.getElementById("section-subtitle"),
  userDisplay: document.getElementById("user-display"),
  logoutBtn: document.getElementById("logout-btn"),
  
  // Auth
  authForm: document.getElementById("auth-form"),
  authIdentifier: document.getElementById("auth-identifier"),
  authDisplayname: document.getElementById("auth-displayname"),
  codeSection: document.getElementById("code-section"),
  verificationCode: document.getElementById("verification-code"),
  verifyForm: document.getElementById("verify-form"),
  
  // System
  startSystemBtn: document.getElementById("start-system-btn"),
  stopSystemBtn: document.getElementById("stop-system-btn"),
  systemStatusBadge: document.getElementById("system-status-badge"),
  
  // Voice
  ttsForm: document.getElementById("tts-form"),
  ttsText: document.getElementById("tts-text"),
  listenBtn: document.getElementById("listen-btn"),
  stopListenBtn: document.getElementById("stop-listen-btn"),
  
  // Messaging
  tabButtons: document.querySelectorAll(".tab-btn"),
  smsForms: document.querySelectorAll("form[id*='sms']"),
  
  // Brain
  brainForm: document.getElementById("brain-form"),
  brainPreview: document.getElementById("brain-preview"),
  
  // Memory
  memoryForm: document.getElementById("memory-form"),
  memoryList: document.getElementById("memory-list"),
  
  // MCP
  toolsButton: document.querySelector("[data-section='mcp']"),
  toolsList: document.getElementById("tools-list"),
  toolExecForm: document.getElementById("tool-exec-form"),
  toolResult: document.getElementById("tool-result"),
  toolResultCode: document.getElementById("tool-result-code")
};

// ============= Initialization =============

document.addEventListener("DOMContentLoaded", async () => {
  setupEventListeners();
  checkServerHealth();
  loadAvailableVoices();
  loadMCPTools();
  loadStoredSession();
});

// ============= Event Listeners =============

function setupEventListeners() {
  // Navigation
  elements.navItems.forEach(item => {
    item.addEventListener("click", (e) => {
      e.preventDefault();
      navigateToSection(item.dataset.section);
    });
  });

  // Auth
  elements.authForm.addEventListener("submit", handleAuthSubmit);
  elements.verifyForm.addEventListener("submit", handleVerifySubmit);
  elements.logoutBtn.addEventListener("click", handleLogout);

  // System
  elements.startSystemBtn.addEventListener("click", startSystem);
  elements.stopSystemBtn.addEventListener("click", stopSystem);

  // Voice
  elements.ttsForm.addEventListener("submit", handleTTS);
  elements.listenBtn.addEventListener("click", startListening);
  elements.stopListenBtn.addEventListener("click", stopListening);

  // Brain
  elements.brainForm.addEventListener("submit", handleBrainUpdate);

  // Memory
  elements.memoryForm.addEventListener("submit", handleMemoryStore);

  // Tabs
  elements.tabButtons.forEach(btn => {
    btn.addEventListener("click", (e) => {
      handleTabSwitch(e.target);
    });
  });

  // MCP
  elements.toolExecForm.addEventListener("submit", handleMCPToolExecution);
}

// ============= Navigation =============

function navigateToSection(sectionName) {
  // Hide all sections
  elements.sections.forEach(section => {
    section.classList.remove("active");
  });

  // Remove active class from nav items
  elements.navItems.forEach(item => {
    item.classList.remove("active");
  });

  // Show selected section
  const section = document.getElementById(`${sectionName}-section`);
  if (section) {
    section.classList.add("active");
  }

  // Highlight nav item
  const navItem = document.querySelector(`[data-section="${sectionName}"]`);
  if (navItem) {
    navItem.classList.add("active");
  }

  // Update header
  const titles = {
    dashboard: { title: "Dashboard", subtitle: "Get started with your AI communication agent" },
    voice: { title: "Voice Controls", subtitle: "Speak and listen with your agent" },
    messaging: { title: "Messaging", subtitle: "Send SMS, WhatsApp, and emails" },
    brain: { title: "Agent Brain", subtitle: "Configure your AI agent's personality" },
    memory: { title: "Memory", subtitle: "Store and recall important facts" },
    mcp: { title: "MCP Tools", subtitle: "Execute Model Context Protocol tools" }
  };

  const titleData = titles[sectionName] || titles.dashboard;
  elements.sectionTitle.textContent = titleData.title;
  elements.sectionSubtitle.textContent = titleData.subtitle;

  appState.currentSection = sectionName;
}

// ============= Authentication =============

async function handleAuthSubmit(e) {
  e.preventDefault();
  
  const identifier = elements.authIdentifier.value;
  const displayName = elements.authDisplayname.value;

  try {
    const response = await fetch(`${API_BASE}/auth/send-code`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ identifier, displayName })
    });

    const data = await response.json();

    if (data.success) {
      elements.verificationCode.textContent = data.data.code;
      elements.codeSection.style.display = "block";
      showNotification("Code sent! Check the code box below.", "success");
    }
  } catch (error) {
    showNotification(`Error: ${error.message}`, "error");
  }
}

async function handleVerifySubmit(e) {
  e.preventDefault();

  const code = document.getElementById("verify-code-input").value;
  const identifier = elements.authIdentifier.value;

  try {
    const response = await fetch(`${API_BASE}/auth/verify-code`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ identifier, code })
    });

    const data = await response.json();

    if (data.success) {
      appState.authenticated = true;
      appState.userId = data.data.userId;
      appState.token = data.data.token;
      appState.user = data.data.user;

      localStorage.setItem("aiAgent_session", JSON.stringify({
        userId: appState.userId,
        token: appState.token
      }));

      updateAuthUI();
      showNotification("Authenticated successfully!", "success");
    }
  } catch (error) {
    showNotification(`Error: ${error.message}`, "error");
  }
}

function handleLogout() {
  appState.authenticated = false;
  appState.userId = null;
  appState.token = null;
  localStorage.removeItem("aiAgent_session");
  updateAuthUI();
  showNotification("Logged out", "success");
}

function updateAuthUI() {
  if (appState.authenticated) {
    elements.userDisplay.textContent = `Logged in: ${appState.user.displayName}`;
    elements.logoutBtn.style.display = "inline-block";
    elements.authForm.style.display = "none";
  } else {
    elements.userDisplay.textContent = "Not authenticated";
    elements.logoutBtn.style.display = "none";
    elements.authForm.style.display = "block";
  }
}

function loadStoredSession() {
  const stored = localStorage.getItem("aiAgent_session");
  if (stored) {
    const session = JSON.parse(stored);
    appState.userId = session.userId;
    appState.token = session.token;
    appState.authenticated = true;
    updateAuthUI();
  }
}

// ============= System Control =============

async function startSystem() {
  try {
    const response = await fetch(`${API_BASE}/system/start`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Authorization": `Bearer ${appState.token}` }
    });

    const data = await response.json();
    if (data.success) {
      appState.systemRunning = true;
      elements.systemStatusBadge.textContent = "Online";
      elements.systemStatusBadge.className = "badge badge-green";
      elements.startSystemBtn.style.display = "none";
      elements.stopSystemBtn.style.display = "inline-block";
      showNotification("System started!", "success");
    }
  } catch (error) {
    showNotification(`Error: ${error.message}`, "error");
  }
}

async function stopSystem() {
  try {
    const response = await fetch(`${API_BASE}/system/stop`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Authorization": `Bearer ${appState.token}` }
    });

    const data = await response.json();
    if (data.success) {
      appState.systemRunning = false;
      elements.systemStatusBadge.textContent = "Offline";
      elements.systemStatusBadge.className = "badge badge-gray";
      elements.startSystemBtn.style.display = "inline-block";
      elements.stopSystemBtn.style.display = "none";
      showNotification("System stopped", "success");
    }
  } catch (error) {
    showNotification(`Error: ${error.message}`, "error");
  }
}

// ============= Voice Control =============

async function handleTTS(e) {
  e.preventDefault();

  const text = elements.ttsText.value;
  const voice = document.getElementById("voice-select").value;

  try {
    const response = await fetch(`${API_BASE}/voice/synthesize`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, voice, userId: appState.userId })
    });

    if (response.ok) {
      const audioBlob = await response.blob();
      const audioUrl = URL.createObjectURL(audioBlob);
      const audio = new Audio(audioUrl);
      audio.play();
      showNotification("Speaking...", "success");
    }
  } catch (error) {
    showNotification(`Error: ${error.message}`, "error");
  }
}

async function loadAvailableVoices() {
  try {
    const response = await fetch(`${API_BASE}/voice/available-voices`);
    const data = await response.json();

    if (data.success) {
      const voiceSelect = document.getElementById("voice-select");
      data.voices.forEach(voice => {
        const option = document.createElement("option");
        option.value = voice.name;
        option.textContent = voice.name;
        voiceSelect.appendChild(option);
      });
    }
  } catch (error) {
    console.error("Error loading voices:", error);
  }
}

function startListening() {
  if (!recognition) {
    showNotification("Speech recognition not supported in your browser", "error");
    return;
  }

  recognition.start();
  appState.recognitionActive = true;
  elements.listenBtn.style.display = "none";
  elements.stopListenBtn.style.display = "inline-block";

  recognition.onresult = (event) => {
    let transcript = "";
    for (let i = event.resultIndex; i < event.results.length; i++) {
      transcript += event.results[i][0].transcript;
    }
    document.getElementById("transcribed-text").textContent = transcript;
    document.getElementById("transcription-result").style.display = "block";
  };
}

function stopListening() {
  if (recognition) {
    recognition.stop();
    appState.recognitionActive = false;
    elements.listenBtn.style.display = "inline-block";
    elements.stopListenBtn.style.display = "none";
  }
}

// ============= Agent Brain =============

async function handleBrainUpdate(e) {
  e.preventDefault();

  if (!appState.authenticated) {
    showNotification("Please authenticate first", "error");
    return;
  }

  const formData = new FormData(elements.brainForm);
  const brain = {
    mission: formData.get("mission") || undefined,
    personality: formData.get("personality") || undefined,
    defaultTone: formData.get("tone") || undefined,
    customPrompt: formData.get("instructions") || undefined
  };

  try {
    const response = await fetch(`${API_BASE}/agent/brain/update`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${appState.token}`,
        "X-User-Id": appState.userId
      },
      body: JSON.stringify({ userId: appState.userId, updates: { brain } })
    });

    const data = await response.json();
    if (data.success) {
      updateBrainPreview(data.data.agent.brain);
      showNotification("Brain updated!", "success");
    }
  } catch (error) {
    showNotification(`Error: ${error.message}`, "error");
  }
}

function updateBrainPreview(brain) {
  elements.brainPreview.innerHTML = `
    <p><strong>Mission:</strong> ${brain.mission}</p>
    <p><strong>Personality:</strong> ${brain.personality}</p>
    <p><strong>Default Tone:</strong> ${brain.defaultTone}</p>
    <p><strong>Response Style:</strong> ${brain.responseStyle}</p>
  `;
}

// ============= Memory =============

async function handleMemoryStore(e) {
  e.preventDefault();

  if (!appState.authenticated) {
    showNotification("Please authenticate first", "error");
    return;
  }

  const formData = new FormData(elements.memoryForm);
  const memory = {
    category: formData.get("category"),
    title: formData.get("title"),
    content: formData.get("content"),
    importance: parseFloat(formData.get("importance"))
  };

  try {
    const response = await fetch(`${API_BASE}/agent/memory`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${appState.token}`,
        "X-User-Id": appState.userId
      },
      body: JSON.stringify({ userId: appState.userId, ...memory })
    });

    const data = await response.json();
    if (data.success) {
      elements.memoryForm.reset();
      loadAgentMemories();
      showNotification("Memory stored!", "success");
    }
  } catch (error) {
    showNotification(`Error: ${error.message}`, "error");
  }
}

async function loadAgentMemories() {
  if (!appState.authenticated) return;

  try {
    const response = await fetch(`${API_BASE}/agent/memories`, {
      headers: {
        "Authorization": `Bearer ${appState.token}`,
        "X-User-Id": appState.userId
      }
    });

    const data = await response.json();
    if (data.success) {
      renderMemoryList(data.data);
    }
  } catch (error) {
    console.error("Error loading memories:", error);
  }
}

function renderMemoryList(memories) {
  if (memories.length === 0) {
    elements.memoryList.innerHTML = '<p class="empty-state">No memories stored yet</p>';
    return;
  }

  elements.memoryList.innerHTML = memories.map(m => `
    <div class="memory-item">
      <div class="memory-item-category">${m.category}</div>
      <div class="memory-item-title">${m.title}</div>
      <div class="memory-item-content">${m.content}</div>
      <small>Importance: ${(m.importance * 100).toFixed(0)}%</small>
    </div>
  `).join("");
}

// ============= MCP Tools =============

async function loadMCPTools() {
  try {
    const response = await fetch(`${API_BASE}/mcp/tools`);
    const data = await response.json();

    if (data.success) {
      renderToolsList(data.tools);
    }
  } catch (error) {
    console.error("Error loading MCP tools:", error);
  }
}

function renderToolsList(tools) {
  elements.toolsList.innerHTML = tools.map(tool => `
    <div class="tool-item">
      <div class="tool-name">${tool.name}</div>
      <div class="tool-description">${tool.description}</div>
    </div>
  `).join("");
}

async function handleMCPToolExecution(e) {
  e.preventDefault();

  if (!appState.authenticated) {
    showNotification("Please authenticate first", "error");
    return;
  }

  const toolName = document.getElementById("tool-name").value;
  const toolInputText = document.getElementById("tool-input").value;

  try {
    let input = {};
    if (toolInputText) {
      input = JSON.parse(toolInputText);
    }

    const response = await fetch(`${API_BASE}/mcp/tools/execute`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${appState.token}`,
        "X-User-Id": appState.userId
      },
      body: JSON.stringify({ toolName, input, userId: appState.userId })
    });

    const data = await response.json();
    
    elements.toolResult.style.display = "block";
    elements.toolResultCode.textContent = JSON.stringify(data.result, null, 2);
    showNotification("Tool executed!", "success");
  } catch (error) {
    showNotification(`Error: ${error.message}`, "error");
  }
}

// ============= Messaging Tabs =============

function handleTabSwitch(tabButton) {
  // Remove active class from all tabs
  elements.tabButtons.forEach(btn => {
    btn.classList.remove("active");
  });

  // Hide all tab contents
  document.querySelectorAll(".tab-content").forEach(content => {
    content.classList.remove("active");
  });

  // Add active to clicked button
  tabButton.classList.add("active");

  // Show corresponding tab content
  const tabName = tabButton.dataset.tab;
  const tabContent = document.querySelector(`.tab-content[id="${tabName}-form"]`);
  if (tabContent) {
    tabContent.classList.add("active");
  }
}

// ============= Utility Functions =============

async function checkServerHealth() {
  try {
    const response = await fetch(`${API_BASE}/health`);
    const data = await response.json();
    
    if (data.status === "ok") {
      document.querySelector(".status-dot").style.background = "#10b981";
    }
  } catch (error) {
    console.error("Server health check failed:", error);
  }
}

function showNotification(message, type = "info") {
  const toast = document.createElement("div");
  toast.className = `toast ${type}`;
  toast.textContent = message;
  document.body.appendChild(toast);

  setTimeout(() => {
    toast.style.animation = "slideOut 0.3s ease-out";
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}
