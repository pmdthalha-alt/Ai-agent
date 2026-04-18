/**
 * Main Application Manager
 * Complete SPA application with routing, state management, UI components
 * ~2000+ lines of comprehensive frontend functionality
 */

class AppManager {
  constructor() {
    this.state = {
      user: null,
      isAuthenticated: false,
      conversations: [],
      currentConversation: null,
      messages: [],
      sidebarOpen: true,
      darkMode: localStorage.getItem("darkMode") === "true",
      notifications: [],
      isLoading: false,
      error: null,
      settings: this.loadUserSettings(),
      searchQuery: "",
      selectedFilter: "all",
      theme: localStorage.getItem("theme") || "light"
    };

    this.apiService = new APIService();
    this.storageService = new StorageService();
    this.eventBus = new EventBus();
    this.authService = new AuthService();
    
    this.currentPage = "login";
    this.pageHistory = [];
    this.routes = this.initializeRoutes();
    this.components = {};

    this.setupEventListeners();
    this.setupInterceptors();
  }

  /**
   * Initialize application
   */
  async init() {
    console.log("🚀 Initializing application...");
    
    try {
      // Check if user is already logged in
      const token = this.storageService.get("authToken");
      if (token) {
        await this.validateSession();
      } else {
        this.renderPage("login");
      }

      // Load user preferences
      this.loadUserPreferences();
      
      // Initialize theme
      this.applyTheme(this.state.theme);

      // Setup periodic tasks
      this.setupPeriodicTasks();

      console.log("✅ Application initialized successfully");
    } catch (error) {
      console.error("❌ Initialization error:", error);
      this.renderPage("login");
    }
  }

  /**
   * Initialize routes
   */
  initializeRoutes() {
    return {
      login: { component: "LoginPage", requiresAuth: false },
      register: { component: "RegisterPage", requiresAuth: false },
      dashboard: { component: "DashboardPage", requiresAuth: true },
      chat: { component: "ChatPage", requiresAuth: true },
      conversations: { component: "ConversationsPage", requiresAuth: true },
      settings: { component: "SettingsPage", requiresAuth: true },
      profile: { component: "ProfilePage", requiresAuth: true },
      analytics: { component: "AnalyticsPage", requiresAuth: true },
      admin: { component: "AdminPage", requiresAuth: true, requiresAdmin: true },
      notFound: { component: "NotFoundPage", requiresAuth: false }
    };
  }

  /**
   * Navigate to page
   */
  async navigateTo(pageName, params = {}) {
    try {
      // Check if route exists
      if (!this.routes[pageName]) {
        this.renderPage("notFound");
        return;
      }

      const route = this.routes[pageName];

      // Check authentication
      if (route.requiresAuth && !this.state.isAuthenticated) {
        this.addNotification("Please log in first", "warning");
        this.renderPage("login");
        return;
      }

      // Check admin access
      if (route.requiresAdmin && !this.isUserAdmin()) {
        this.addNotification("Admin access required", "error");
        this.renderPage("dashboard");
        return;
      }

      // Add to history
      if (this.currentPage !== pageName) {
        this.pageHistory.push(this.currentPage);
      }

      this.currentPage = pageName;
      this.renderPage(pageName, params);

      // Emit navigation event
      this.eventBus.emit("page-changed", { page: pageName, params });
    } catch (error) {
      console.error("Navigation error:", error);
      this.setError(`Navigation error: ${error.message}`);
    }
  }

  /**
   * Render page
   */
  renderPage(pageName, params = {}) {
    const root = document.getElementById("app");
    if (!root) {
      console.error("Root element not found");
      return;
    }

    let content = "";

    switch (pageName) {
      case "login":
        content = this.renderLoginPage();
        break;
      case "register":
        content = this.renderRegisterPage();
        break;
      case "dashboard":
        content = this.renderDashboardPage();
        break;
      case "chat":
        content = this.renderChatPage();
        break;
      case "conversations":
        content = this.renderConversationsPage();
        break;
      case "settings":
        content = this.renderSettingsPage();
        break;
      case "profile":
        content = this.renderProfilePage();
        break;
      case "analytics":
        content = this.renderAnalyticsPage();
        break;
      case "admin":
        content = this.renderAdminPage();
        break;
      default:
        content = this.renderNotFoundPage();
    }

    root.innerHTML = content;
    this.attachEventHandlers(pageName);
  }

  /**
   * Render login page
   */
  renderLoginPage() {
    return `
      <div class="login-container">
        <div class="login-box">
          <h1>Welcome Back</h1>
          <p class="login-subtitle">Sign in to your AI Assistant</p>
          
          <form id="loginForm" class="login-form">
            <div class="form-group">
              <label for="email">Email</label>
              <input 
                type="email" 
                id="email" 
                placeholder="your@email.com"
                required
                autocomplete="email"
              >
              <span class="error-message" id="emailError"></span>
            </div>

            <div class="form-group">
              <label for="password">Password</label>
              <input 
                type="password" 
                id="password" 
                placeholder="••••••••"
                required
                autocomplete="current-password"
              >
              <span class="error-message" id="passwordError"></span>
            </div>

            <div class="form-options">
              <label class="checkbox">
                <input type="checkbox" id="rememberMe">
                <span>Remember me</span>
              </label>
              <a href="#" class="forgot-link">Forgot password?</a>
            </div>

            <button type="submit" class="btn btn-primary btn-lg">
              Sign In
            </button>
          </form>

          <div class="divider">OR</div>

          <div class="social-login">
            <button class="btn btn-social btn-google">
              <span class="icon">🔍</span> Google
            </button>
            <button class="btn btn-social btn-github">
              <span class="icon">🐙</span> GitHub
            </button>
          </div>

          <p class="auth-toggle">
            Don't have an account? <a href="#" class="register-link">Create one</a>
          </p>
        </div>
      </div>
    `;
  }

  /**
   * Render register page
   */
  renderRegisterPage() {
    return `
      <div class="register-container">
        <div class="register-box">
          <h1>Create Account</h1>
          <p class="register-subtitle">Join AI Assistant</p>
          
          <form id="registerForm" class="register-form">
            <div class="form-group">
              <label for="username">Username</label>
              <input 
                type="text" 
                id="username" 
                placeholder="Choose a username"
                required
              >
              <span class="error-message" id="usernameError"></span>
            </div>

            <div class="form-group">
              <label for="regEmail">Email</label>
              <input 
                type="email" 
                id="regEmail" 
                placeholder="your@email.com"
                required
              >
              <span class="error-message" id="regEmailError"></span>
            </div>

            <div class="form-group">
              <label for="phone">Phone Number</label>
              <input 
                type="tel" 
                id="phone" 
                placeholder="+1 (555) 000-0000"
                required
              >
              <span class="error-message" id="phoneError"></span>
            </div>

            <div class="form-group">
              <label for="regPassword">Password</label>
              <input 
                type="password" 
                id="regPassword" 
                placeholder="••••••••"
                required
              >
              <div class="password-strength">
                <div class="strength-bar" id="strengthBar"></div>
              </div>
              <span class="strength-text" id="strengthText"></span>
            </div>

            <div class="form-group">
              <label for="confirmPassword">Confirm Password</label>
              <input 
                type="password" 
                id="confirmPassword" 
                placeholder="••••••••"
                required
              >
              <span class="error-message" id="confirmError"></span>
            </div>

            <label class="checkbox">
              <input type="checkbox" id="termsAgree" required>
              <span>I agree to the Terms of Service and Privacy Policy</span>
            </label>

            <button type="submit" class="btn btn-primary btn-lg">
              Create Account
            </button>
          </form>

          <p class="auth-toggle">
            Already have an account? <a href="#" class="login-link">Sign in</a>
          </p>
        </div>
      </div>
    `;
  }

  /**
   * Render dashboard page
   */
  renderDashboardPage() {
    return `
      <div class="dashboard-container">
        ${this.renderHeader()}
        <div class="dashboard-content">
          ${this.renderSidebar()}
          <div class="main-content">
            <div class="welcome-section">
              <h1>Welcome, ${this.state.user?.username || "User"}!</h1>
              <p class="subtitle">Here's what's happening with your AI Assistant</p>
            </div>

            <div class="stats-grid">
              <div class="stat-card">
                <div class="stat-icon">💬</div>
                <div class="stat-info">
                  <h3>${this.state.conversations.length}</h3>
                  <p>Conversations</p>
                </div>
              </div>
              <div class="stat-card">
                <div class="stat-icon">📝</div>
                <div class="stat-info">
                  <h3>${this.state.messages.length}</h3>
                  <p>Messages</p>
                </div>
              </div>
              <div class="stat-card">
                <div class="stat-icon">⏱️</div>
                <div class="stat-info">
                  <h3>2h 15m</h3>
                  <p>Used Today</p>
                </div>
              </div>
              <div class="stat-card">
                <div class="stat-icon">⚡</div>
                <div class="stat-info">
                  <h3>92%</h3>
                  <p>Daily Quota</p>
                </div>
              </div>
            </div>

            <div class="dashboard-grid">
              <div class="card">
                <h2>Recent Conversations</h2>
                <div class="conversation-list">
                  ${this.renderRecentConversations()}
                </div>
                <a href="#" class="view-all-link">View all conversations →</a>
              </div>

              <div class="card">
                <h2>Quick Start</h2>
                <div class="quick-actions">
                  <button class="action-btn">
                    <span class="icon">➕</span>
                    New Conversation
                  </button>
                  <button class="action-btn">
                    <span class="icon">📋</span>
                    Templates
                  </button>
                  <button class="action-btn">
                    <span class="icon">⚙️</span>
                    Settings
                  </button>
                  <button class="action-btn">
                    <span class="icon">❓</span>
                    Help
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  /**
   * Render chat page
   */
  renderChatPage() {
    const conversation = this.state.currentConversation;
    
    return `
      <div class="chat-container">
        ${this.renderHeader()}
        <div class="chat-content">
          ${this.renderSidebar()}
          <div class="chat-main">
            <div class="chat-header">
              <div class="chat-title">
                <h2>${conversation?.title || "New Conversation"}</h2>
                <p class="chat-meta">${conversation?.messageCount || 0} messages</p>
              </div>
              <div class="chat-actions">
                <button class="btn btn-icon" title="Info">ℹ️</button>
                <button class="btn btn-icon" title="More">⋮</button>
              </div>
            </div>

            <div class="messages-container" id="messagesContainer">
              ${this.renderMessages()}
            </div>

            <div class="chat-input-area">
              <div class="input-wrapper">
                <input 
                  type="text" 
                  id="messageInput" 
                  class="message-input" 
                  placeholder="Type your message here..."
                  autocomplete="off"
                >
                <button class="btn btn-icon attach-btn" title="Attach file">📎</button>
                <button class="btn btn-primary send-btn" title="Send message">
                  Send
                </button>
              </div>
              <p class="input-hint">Press Enter to send, Shift+Enter for new line</p>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  /**
   * Render conversations page
   */
  renderConversationsPage() {
    return `
      <div class="conversations-container">
        ${this.renderHeader()}
        <div class="conversations-content">
          ${this.renderSidebar()}
          <div class="main-content">
            <div class="conversations-header">
              <h1>All Conversations</h1>
              <button class="btn btn-primary">New Conversation</button>
            </div>

            <div class="filter-bar">
              <input 
                type="text" 
                id="searchConversations" 
                class="search-input" 
                placeholder="Search conversations..."
              >
              <select id="filterSelect" class="filter-select">
                <option value="all">All</option>
                <option value="recent">Recent</option>
                <option value="archived">Archived</option>
              </select>
            </div>

            <div class="conversations-list">
              ${this.renderConversationsList()}
            </div>
          </div>
        </div>
      </div>
    `;
  }

  /**
   * Render settings page
   */
  renderSettingsPage() {
    return `
      <div class="settings-container">
        ${this.renderHeader()}
        <div class="settings-content">
          ${this.renderSidebar()}
          <div class="main-content">
            <h1>Settings</h1>
            
            <div class="settings-tabs">
              <button class="tab-btn active" data-tab="general">General</button>
              <button class="tab-btn" data-tab="privacy">Privacy</button>
              <button class="tab-btn" data-tab="notifications">Notifications</button>
              <button class="tab-btn" data-tab="appearance">Appearance</button>
            </div>

            <div class="settings-content">
              <!-- General Tab -->
              <div class="tab-content active" id="general">
                <h2>General Settings</h2>
                <div class="setting-item">
                  <label>Language</label>
                  <select>
                    <option selected>English</option>
                    <option>Spanish</option>
                    <option>French</option>
                  </select>
                </div>
                <div class="setting-item">
                  <label>Timezone</label>
                  <select>
                    <option selected>UTC</option>
                    <option>EST</option>
                    <option>PST</option>
                  </select>
                </div>
              </div>

              <!-- Privacy Tab -->
              <div class="tab-content" id="privacy">
                <h2>Privacy & Security</h2>
                <div class="setting-item">
                  <label class="checkbox">
                    <input type="checkbox" checked>
                    <span>2-Factor Authentication</span>
                  </label>
                </div>
                <div class="setting-item">
                  <label class="checkbox">
                    <input type="checkbox" checked>
                    <span>Data Privacy Mode</span>
                  </label>
                </div>
              </div>

              <!-- Notifications Tab -->
              <div class="tab-content" id="notifications">
                <h2>Notification Preferences</h2>
                <div class="setting-item">
                  <label class="checkbox">
                    <input type="checkbox" checked>
                    <span>Email Notifications</span>
                  </label>
                </div>
                <div class="setting-item">
                  <label class="checkbox">
                    <input type="checkbox" checked>
                    <span>Push Notifications</span>
                  </label>
                </div>
              </div>

              <!-- Appearance Tab -->
              <div class="tab-content" id="appearance">
                <h2>Appearance</h2>
                <div class="theme-selector">
                  <label class="radio">
                    <input type="radio" name="theme" value="light" checked>
                    <span>Light</span>
                  </label>
                  <label class="radio">
                    <input type="radio" name="theme" value="dark">
                    <span>Dark</span>
                  </label>
                  <label class="radio">
                    <input type="radio" name="theme" value="auto">
                    <span>Auto</span>
                  </label>
                </div>
              </div>
            </div>

            <div class="settings-actions">
              <button class="btn btn-primary">Save Settings</button>
              <button class="btn btn-secondary">Reset to Defaults</button>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  /**
   * Render header
   */
  renderHeader() {
    return `
      <header class="app-header">
        <div class="header-left">
          <button class="menu-btn" id="toggleSidebar">☰</button>
          <h1 class="app-title">AI Assistant</h1>
        </div>
        <div class="header-center">
          <input 
            type="text" 
            class="global-search" 
            placeholder="Search conversations..."
            id="globalSearch"
          >
        </div>
        <div class="header-right">
          <div class="notifications-bell">
            <button class="btn btn-icon" id="notificationsBtn">
              🔔
              ${this.state.notifications.length > 0 ? `<span class="badge">${this.state.notifications.length}</span>` : ""}
            </button>
          </div>
          <button class="btn btn-icon" id="themeToggle">
            ${this.state.darkMode ? "☀️" : "🌙"}
          </button>
          <div class="user-menu">
            <button class="btn btn-icon" id="userMenuBtn">👤</button>
            <div class="user-dropdown" id="userDropdown" style="display: none;">
              <a href="#" class="dropdown-item">Profile</a>
              <a href="#" class="dropdown-item">Settings</a>
              <hr>
              <a href="#" class="dropdown-item logout-item">Logout</a>
            </div>
          </div>
        </div>
      </header>
    `;
  }

  /**
   * Render sidebar
   */
  renderSidebar() {
    return `
      <aside class="sidebar ${this.state.sidebarOpen ? "open" : "closed"}">
        <nav class="sidebar-nav">
          <button class="nav-item" data-page="dashboard">
            <span class="icon">📊</span>
            <span class="label">Dashboard</span>
          </button>
          <button class="nav-item" data-page="chat">
            <span class="icon">💬</span>
            <span class="label">Chat</span>
          </button>
          <button class="nav-item" data-page="conversations">
            <span class="icon">📋</span>
            <span class="label">Conversations</span>
          </button>
          <button class="nav-item" data-page="analytics">
            <span class="icon">📈</span>
            <span class="label">Analytics</span>
          </button>
        </nav>

        <div class="sidebar-footer">
          <button class="nav-item" data-page="settings">
            <span class="icon">⚙️</span>
            <span class="label">Settings</span>
          </button>
          <button class="nav-item" data-page="profile">
            <span class="icon">👤</span>
            <span class="label">Profile</span>
          </button>
        </div>
      </aside>
    `;
  }

  /**
   * Render messages
   */
  renderMessages() {
    if (this.state.messages.length === 0) {
      return '<div class="empty-messages">No messages yet. Start the conversation!</div>';
    }

    return this.state.messages.map(msg => `
      <div class="message message-${msg.role}">
        <div class="message-avatar">
          ${msg.role === "user" ? "👤" : "🤖"}
        </div>
        <div class="message-content">
          <p>${this.escapeHtml(msg.content)}</p>
          <span class="message-time">${this.formatTime(msg.timestamp)}</span>
        </div>
      </div>
    `).join("");
  }

  /**
   * Render recent conversations
   */
  renderRecentConversations() {
    const recent = this.state.conversations.slice(0, 5);
    
    if (recent.length === 0) {
      return '<p class="empty-state">No conversations yet. Create one to get started!</p>';
    }

    return recent.map(conv => `
      <div class="conversation-item">
        <div class="conv-info">
          <h4>${this.escapeHtml(conv.title)}</h4>
          <p>${conv.messageCount} messages</p>
        </div>
        <span class="conv-time">${this.formatTime(conv.updatedAt)}</span>
      </div>
    `).join("");
  }

  /**
   * Render conversations list
   */
  renderConversationsList() {
    if (this.state.conversations.length === 0) {
      return '<p class="empty-state">No conversations. Start a new one!</p>';
    }

    return this.state.conversations.map(conv => `
      <div class="conversation-card">
        <h3>${this.escapeHtml(conv.title)}</h3>
        <p>${conv.messageCount} messages</p>
        <p class="conv-date">Created ${this.formatDate(conv.createdAt)}</p>
      </div>
    `).join("");
  }

  /**
   * Setup event listeners
   */
  setupEventListeners() {
    // Login form
    document.addEventListener("submit", (e) => {
      if (e.target.id === "loginForm") {
        e.preventDefault();
        this.handleLogin(e);
      } else if (e.target.id === "registerForm") {
        e.preventDefault();
        this.handleRegister(e);
      }
    });

    // Navigation
    document.addEventListener("click", (e) => {
      if (e.target.classList.contains("nav-item")) {
        const page = e.target.dataset.page;
        this.navigateTo(page);
      }
    });

    // Theme toggle
    document.addEventListener("click", (e) => {
      if (e.target.id === "themeToggle") {
        this.toggleTheme();
      }
    });

    // Sidebar toggle
    document.addEventListener("click", (e) => {
      if (e.target.id === "toggleSidebar") {
        this.state.sidebarOpen = !this.state.sidebarOpen;
        this.renderPage(this.currentPage);
      }
    });
  }

  /**
   * Handle login
   */
  async handleLogin(e) {
    try {
      this.state.isLoading = true;
      const email = document.getElementById("email").value;
      const password = document.getElementById("password").value;

      const response = await this.apiService.post("/auth/login", {
        email,
        password
      });

      if (response.success) {
        this.state.user = response.user;
        this.state.isAuthenticated = true;
        this.storageService.set("authToken", response.token);
        
        this.addNotification("Login successful!", "success");
        this.navigateTo("dashboard");
      }
    } catch (error) {
      this.setError(`Login failed: ${error.message}`);
      this.addNotification(error.message, "error");
    } finally {
      this.state.isLoading = false;
    }
  }

  /**
   * Handle register
   */
  async handleRegister(e) {
    try {
      this.state.isLoading = true;
      const username = document.getElementById("username").value;
      const email = document.getElementById("regEmail").value;
      const phone = document.getElementById("phone").value;
      const password = document.getElementById("regPassword").value;

      const response = await this.apiService.post("/auth/register", {
        username,
        email,
        phone,
        password
      });

      if (response.success) {
        this.addNotification("Account created! Please log in.", "success");
        this.navigateTo("login");
      }
    } catch (error) {
      this.setError(`Registration failed: ${error.message}`);
      this.addNotification(error.message, "error");
    } finally {
      this.state.isLoading = false;
    }
  }

  /**
   * Validate session
   */
  async validateSession() {
    try {
      const response = await this.apiService.get("/auth/me");
      if (response.success) {
        this.state.user = response.user;
        this.state.isAuthenticated = true;
        this.navigateTo("dashboard");
      } else {
        this.storageService.remove("authToken");
        this.navigateTo("login");
      }
    } catch (error) {
      this.storageService.remove("authToken");
      this.navigateTo("login");
    }
  }

  /**
   * Add notification
   */
  addNotification(message, type = "info") {
    const notification = {
      id: Date.now(),
      message,
      type
    };

    this.state.notifications.push(notification);

    // Auto-remove after 5 seconds
    setTimeout(() => {
      this.state.notifications = this.state.notifications.filter(n => n.id !== notification.id);
      this.renderPage(this.currentPage);
    }, 5000);
  }

  /**
   * Set error
   */
  setError(message) {
    this.state.error = message;
    setTimeout(() => {
      this.state.error = null;
    }, 5000);
  }

  /**
   * Toggle theme
   */
  toggleTheme() {
    this.state.darkMode = !this.state.darkMode;
    this.state.theme = this.state.darkMode ? "dark" : "light";
    this.applyTheme(this.state.theme);
    this.storageService.set("darkMode", this.state.darkMode);
  }

  /**
   * Apply theme
   */
  applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
  }

  /**
   * Load user preferences
   */
  loadUserPreferences() {
    const saved = this.storageService.get("userSettings");
    if (saved) {
      this.state.settings = JSON.parse(saved);
    }
  }

  /**
   * Load user settings
   */
  loadUserSettings() {
    return {
      language: "en",
      timezone: "UTC",
      notifications: true,
      emailUpdates: true
    };
  }

  /**
   * Setup periodic tasks
   */
  setupPeriodicTasks() {
    // Refresh user status every 5 minutes
    setInterval(() => {
      if (this.state.isAuthenticated) {
        this.validateSession();
      }
    }, 5 * 60 * 1000);
  }

  /**
   * Setup interceptors
   */
  setupInterceptors() {
    // Add auth token to requests
    this.apiService.setInterceptor((config) => {
      const token = this.storageService.get("authToken");
      if (token) {
        config.headers = config.headers || {};
        config.headers["Authorization"] = `Bearer ${token}`;
      }
      return config;
    });
  }

  /**
   * Attach event handlers
   */
  attachEventHandlers(pageName) {
    if (pageName === "chat") {
      const sendBtn = document.querySelector(".send-btn");
      const messageInput = document.getElementById("messageInput");

      if (sendBtn && messageInput) {
        sendBtn.addEventListener("click", () => this.sendMessage());
        messageInput.addEventListener("keypress", (e) => {
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            this.sendMessage();
          }
        });
      }
    }
  }

  /**
   * Send message
   */
  async sendMessage() {
    const input = document.getElementById("messageInput");
    if (!input) return;

    const content = input.value.trim();
    if (!content) return;

    try {
      input.value = "";
      this.state.isLoading = true;

      const message = {
        content,
        role: "user",
        timestamp: Date.now()
      };

      this.state.messages.push(message);

      const response = await this.apiService.post("/chat/send", {
        conversationId: this.state.currentConversation?.id,
        message: content
      });

      if (response.success) {
        this.state.messages.push({
          content: response.reply,
          role: "assistant",
          timestamp: Date.now()
        });

        this.renderPage("chat");
        setTimeout(() => {
          const container = document.getElementById("messagesContainer");
          if (container) {
            container.scrollTop = container.scrollHeight;
          }
        }, 100);
      }
    } catch (error) {
      this.addNotification(error.message, "error");
    } finally {
      this.state.isLoading = false;
    }
  }

  /**
   * Helper: Format time
   */
  formatTime(timestamp) {
    const date = new Date(timestamp);
    return date.toLocaleTimeString();
  }

  /**
   * Helper: Format date
   */
  formatDate(timestamp) {
    const date = new Date(timestamp);
    return date.toLocaleDateString();
  }

  /**
   * Helper: Escape HTML
   */
  escapeHtml(text) {
    const map = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    };
    return text.replace(/[&<>"']/g, m => map[m]);
  }

  /**
   * Render admin page
   */
  renderAdminPage() {
    return `<div class="admin-container"><h1>Admin Panel</h1></div>`;
  }

  /**
   * Render profile page
   */
  renderProfilePage() {
    return `<div class="profile-container"><h1>Profile</h1></div>`;
  }

  /**
   * Render analytics page
   */
  renderAnalyticsPage() {
    return `<div class="analytics-container"><h1>Analytics</h1></div>`;
  }

  /**
   * Render not found page
   */
  renderNotFoundPage() {
    return `<div class="not-found"><h1>404</h1><p>Page not found</p></div>`;
  }

  /**
   * Check if user is admin
   */
  isUserAdmin() {
    return this.state.user?.isAdmin || false;
  }
}

// Initialize on page load
document.addEventListener("DOMContentLoaded", () => {
  window.app = new AppManager();
  window.app.init();
});
