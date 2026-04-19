/**
 * Messaging Assistant Manager
 * Frontend logic for status management and message handling
 */

class MessagingManager {
  constructor() {
    this.apiBase = '/api/messaging';
    this.userId = 'default-user';
    this.userName = this.getUserNameFromSession() || 'User';
    this.currentStatus = null;
    this.init();
  }

  /**
   * Initialize the application
   */
  async init() {
    this.setupEventListeners();
    this.setupUserName();
    await this.loadCurrentStatus();
    await this.loadInitialData();
    this.startAutoRefresh();
  }

  /**
   * Get user name from session/localStorage
   */
  getUserNameFromSession() {
    return localStorage.getItem('userName') || localStorage.getItem('userDisplayName') || 'User';
  }

  /**
   * Setup user name display
   */
  setupUserName() {
    document.getElementById('userName').textContent = `Welcome, ${this.userName}`;
  }

  /**
   * Setup event listeners
   */
  setupEventListeners() {
    // Tab navigation - using event delegation for better reliability
    const tabsNav = document.querySelector('.tabs-nav');
    if (tabsNav) {
      tabsNav.addEventListener('click', (e) => {
        if (e.target.classList.contains('tab-btn')) {
          const tabName = e.target.getAttribute('data-tab');
          if (tabName) {
            this.switchTab(tabName);
          }
        }
      });
    }

    // Status input preview
    const statusInput = document.getElementById('statusInput');
    if (statusInput) {
      statusInput.addEventListener('input', (e) => this.updatePreview(e.target.value));
    }

    // Contact selector change event
    const contactSelect = document.getElementById('contactSelect');
    if (contactSelect) {
      contactSelect.addEventListener('change', () => this.loadConversation());
    }
  }

  /**
   * Load initial data
   */
  async loadInitialData() {
    try {
      await this.loadMessages();
      await this.loadAnalytics();
    } catch (error) {
      console.error('Error loading initial data:', error);
    }
  }

  /**
   * Load current status
   */
  async loadCurrentStatus() {
    try {
      const response = await fetch(`${this.apiBase}/status`, {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' }
      });

      if (!response.ok) return;

      const data = await response.json();
      this.currentStatus = data;
      this.updateStatusDisplay(data);
    } catch (error) {
      console.error('Error loading status:', error);
    }
  }

  /**
   * Update status display
   */
  updateStatusDisplay(data) {
    const badge = document.getElementById('statusBadge');
    const text = document.getElementById('statusText');
    const currentDiv = document.getElementById('currentStatus');
    const statusDisplay = document.getElementById('statusDisplay');
    const statusTime = document.getElementById('statusTime');

    if (data.status && data.status !== 'No status set') {
      text.textContent = data.status;
      badge.classList.add('active');
      
      currentDiv.classList.remove('hidden');
      statusDisplay.textContent = data.status;
      
      const timeAgo = this.getTimeAgo(data.timestamp);
      statusTime.textContent = `Set ${timeAgo}`;
    } else {
      text.textContent = 'No Status';
      badge.classList.remove('active');
      currentDiv.classList.add('hidden');
    }
  }

  /**
   * Set status
   */
  async setStatus() {
    const statusMessage = document.getElementById('statusInput').value.trim();

    if (!statusMessage) {
      this.showNotification('Please enter a status message', 'error');
      return;
    }

    try {
      const response = await fetch(`${this.apiBase}/status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: this.userId,
          userName: this.userName,
          statusMessage: statusMessage
        })
      });

      const data = await response.json();
      
      if (data.success) {
        this.currentStatus = {
          status: data.formattedStatus,
          timestamp: new Date()
        };
        this.updateStatusDisplay(this.currentStatus);
        document.getElementById('statusInput').value = '';
        this.showNotification('✓ Status updated successfully!', 'success');
      }
    } catch (error) {
      console.error('Error setting status:', error);
      this.showNotification('Error setting status', 'error');
    }
  }

  /**
   * Clear status
   */
  async clearStatus() {
    try {
      const response = await fetch(`${this.apiBase}/status`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: this.userId })
      });

      const data = await response.json();
      
      if (data.success) {
        this.currentStatus = null;
        this.updateStatusDisplay({ status: 'No status set' });
        document.getElementById('statusInput').value = '';
        this.showNotification('✓ Status cleared', 'success');
      }
    } catch (error) {
      console.error('Error clearing status:', error);
      this.showNotification('Error clearing status', 'error');
    }
  }

  /**
   * Update preview of assistant response
   */
  updatePreview(statusMessage) {
    const previewBox = document.getElementById('previewBox');
    
    if (!statusMessage.trim()) {
      previewBox.innerHTML = '<p class="preview-default">Hi, I\'m your personal assistant. Tell me what you\'re doing to see how I\'ll respond to incoming messages!</p>';
      return;
    }

    // Simple preview based on keywords
    let reply = `Hi, this is ${this.userName}'s personal assistant. `;

    if (statusMessage.toLowerCase().includes('school') && statusMessage.toLowerCase().includes('class')) {
      reply += `He is currently in school attending his class. You can leave a message for ${this.userName}, and he'll get back to you as soon as possible.`;
    } else if (statusMessage.toLowerCase().includes('meeting')) {
      reply += `He is currently in a meeting. You can message him, and he'll respond when he's free.`;
    } else if (statusMessage.toLowerCase().includes('working')) {
      reply += `He is currently working and may not respond immediately. Feel free to send your message, and he'll reply when he has a moment.`;
    } else if (statusMessage.toLowerCase().includes('available')) {
      reply += `He is available and will respond to your message shortly.`;
    } else {
      reply += `${statusMessage} You can tell me anything you need to say to ${this.userName}, and I'll make sure they get the message when they're available.`;
    }

    previewBox.innerHTML = `<p class="preview-text">"${reply}"</p>`;
  }

  /**
   * Simulate incoming message
   */
  async simulateIncomingMessage() {
    const senderName = document.getElementById('testSender').value.trim();
    const senderEmail = document.getElementById('testEmail').value.trim();
    const senderPhone = document.getElementById('testPhone').value.trim();
    const messageText = document.getElementById('testMessage').value.trim();

    // Validate all required fields
    if (!senderName) {
      this.showNotification('❌ Username is required', 'error');
      return;
    }
    if (!senderEmail) {
      this.showNotification('❌ Email address is required', 'error');
      return;
    }
    if (!senderPhone) {
      this.showNotification('❌ Phone number is required', 'error');
      return;
    }
    if (!messageText) {
      this.showNotification('❌ Message is required', 'error');
      return;
    }
    
    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(senderEmail)) {
      this.showNotification('❌ Please enter a valid email address', 'error');
      return;
    }
    
    // Validate phone format (at least 7 digits)
    const phoneDigits = senderPhone.replace(/\D/g, '');
    if (phoneDigits.length < 7) {
      this.showNotification('❌ Please enter a valid phone number (at least 7 digits)', 'error');
      return;
    }

    try {
      const response = await fetch(`${this.apiBase}/incoming`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: this.userId,
          senderName,
          senderEmail,
          senderPhone,
          senderContact: senderEmail,
          messageText
        })
      });

      const data = await response.json();
      
      if (data.success) {
        document.getElementById('testSender').value = '';
        document.getElementById('testEmail').value = '';
        document.getElementById('testPhone').value = '';
        document.getElementById('testMessage').value = '';
        
        this.showNotification('✓ Message sent successfully! Check the conversation.', 'success');
        await this.loadMessages();
      }
    } catch (error) {
      console.error('Error sending message:', error);
      this.showNotification('Error sending message', 'error');
    }
  }

  /**
   * Load messages
   */
  async loadMessages() {
    try {
      const response = await fetch(`${this.apiBase}/incoming`, {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' }
      });

      const data = await response.json();
      this.displayMessages(data.messages || []);
      this.updateContactSelector(data.messages || []);
    } catch (error) {
      console.error('Error loading messages:', error);
    }
  }

  /**
   * Display messages
   */
  displayMessages(messages) {
    const container = document.getElementById('messagesList');

    if (messages.length === 0) {
      container.innerHTML = '<p class="empty-state">No messages yet. Simulate a message to test your assistant!</p>';
      return;
    }

    container.innerHTML = messages.map((msg, idx) => `
      <div class="message-card">
        <div class="message-header">
          <h4>${msg.from}</h4>
          <span class="message-time">${this.getTimeAgo(msg.timestamp)}</span>
        </div>
        <p class="message-text">${this.escapeHtml(msg.message)}</p>
        <div class="message-actions">
          <button class="btn-small" onclick="messagingManager.viewConversation('${msg.from}')">View Conversation</button>
          <button class="btn-small danger" onclick="messagingManager.deleteMessage(${idx})">Delete</button>
        </div>
      </div>
    `).join('');
  }

  /**
   * Update contact selector
   */
  updateContactSelector(messages) {
    const select = document.getElementById('contactSelect');
    const contacts = [...new Set(messages.map(m => m.from))];

    select.innerHTML = '<option value="">Select a contact to view conversation...</option>';
    contacts.forEach(contact => {
      const option = document.createElement('option');
      option.value = contact;
      option.textContent = contact;
      select.appendChild(option);
    });
  }

  /**
   * Load conversation
   */
  async loadConversation() {
    const contact = document.getElementById('contactSelect').value;

    if (!contact) {
      document.getElementById('conversationView').classList.add('hidden');
      return;
    }

    try {
      const response = await fetch(`${this.apiBase}/conversation`, {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' }
      });

      const data = await response.json();
      this.displayConversation(data.conversation || [], contact);
    } catch (error) {
      console.error('Error loading conversation:', error);
    }
  }

  /**
   * Display conversation
   */
  displayConversation(conversation, contactName) {
    const view = document.getElementById('conversationView');
    const messages = document.getElementById('conversationMessages');
    const title = document.getElementById('conversationTitle');

    title.textContent = `Conversation with ${contactName}`;
    
    messages.innerHTML = conversation.map(msg => `
      <div class="conv-message ${msg.type}">
        <div class="conv-header">
          <span class="conv-from">${msg.from}</span>
          <span class="conv-time">${this.getTimeAgo(msg.timestamp)}</span>
        </div>
        <p class="conv-text">${this.escapeHtml(msg.text)}</p>
      </div>
    `).join('');

    view.classList.remove('hidden');
  }

  /**
   * View conversation by contact
   */
  async viewConversation(contact) {
    document.getElementById('contactSelect').value = contact;
    await this.loadConversation();
    this.switchTab('conversations');
  }

  /**
   * Load analytics
   */
  async loadAnalytics() {
    try {
      const response = await fetch(`${this.apiBase}/analytics`, {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' }
      });

      const data = await response.json();
      this.displayAnalytics(data);
    } catch (error) {
      console.error('Error loading analytics:', error);
    }
  }

  /**
   * Display analytics
   */
  displayAnalytics(data) {
    document.getElementById('incomingCount').textContent = data.totalIncomingMessages || 0;
    document.getElementById('repliesCount').textContent = data.totalRepliesSent || 0;
    document.getElementById('contactsCount').textContent = data.uniqueContacts || 0;
    document.getElementById('statusTime2').textContent = data.currentStatus || 'Not Set';

    // Display contact stats
    const statsList = document.getElementById('contactStats');
    const contacts = Object.entries(data.contactStats || {});

    if (contacts.length === 0) {
      statsList.innerHTML = '<p>No contact data yet</p>';
      return;
    }

    statsList.innerHTML = contacts.map(([name, stats]) => `
      <div class="contact-stat-item">
        <span class="contact-name">${name}</span>
        <span class="stat-detail">📩 ${stats.messagesFrom} | 📤 ${stats.repliesSent}</span>
      </div>
    `).join('');
  }

  /**
   * Switch tab
   */
  switchTab(tabName) {
    // Hide all tabs
    document.querySelectorAll('.tab-content').forEach(tab => {
      tab.classList.remove('active');
    });

    // Remove active class from buttons
    document.querySelectorAll('.tab-btn').forEach(btn => {
      btn.classList.remove('active');
    });

    // Show selected tab
    const targetTab = document.getElementById(tabName);
    const targetBtn = document.querySelector(`[data-tab="${tabName}"]`);
    
    if (targetTab) {
      targetTab.classList.add('active');
    } else {
      console.warn(`Tab with id "${tabName}" not found`);
    }
    
    if (targetBtn) {
      targetBtn.classList.add('active');
    } else {
      console.warn(`Tab button with data-tab="${tabName}" not found`);
    }
  }

  /**
   * Delete message
   */
  async deleteMessage(index) {
    if (!confirm('Delete this message?')) return;

    try {
      const response = await fetch(`${this.apiBase}/incoming`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: this.userId, messageIndex: index })
      });

      if (response.ok) {
        this.showNotification('Message deleted', 'success');
        await this.loadMessages();
      }
    } catch (error) {
      console.error('Error deleting message:', error);
    }
  }

  /**
   * Start auto-refresh
   */
  startAutoRefresh() {
    setInterval(() => {
      this.loadCurrentStatus();
      this.loadAnalytics();
    }, 30000); // Every 30 seconds
  }

  /**
   * Show notification
   */
  showNotification(message, type = 'info') {
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.textContent = message;
    document.body.appendChild(notification);

    setTimeout(() => {
      notification.remove();
    }, 3000);
  }

  /**
   * Get time ago string
   */
  getTimeAgo(timestamp) {
    if (!timestamp) return 'unknown';
    
    const date = new Date(timestamp);
    const now = new Date();
    const seconds = Math.floor((now - date) / 1000);

    if (seconds < 60) return 'just now';
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    return `${days}d ago`;
  }

  /**
   * Escape HTML
   */
  escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }
}

// Global functions for onclick handlers
function setStatus() {
  messagingManager.setStatus();
}

function clearStatus() {
  messagingManager.clearStatus();
}

function quickStatus(status) {
  document.getElementById('statusInput').value = status;
  messagingManager.updatePreview(status);
}

function simulateIncomingMessage() {
  messagingManager.simulateIncomingMessage();
}

function loadConversation() {
  messagingManager.loadConversation();
}

// Initialize manager
const messagingManager = new MessagingManager();
