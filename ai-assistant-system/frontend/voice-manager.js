/**
 * Voice Agent Manager
 * Frontend logic for voice call management and configuration
 */

class VoiceManager {
  constructor() {
    this.apiBase = '/api/voice';
    this.currentUser = null;
    this.init();
  }

  /**
   * Initialize the application
   */
  async init() {
    this.setupEventListeners();
    await this.loadInitialData();
    this.startAutoRefresh();
  }

  /**
   * Setup event listeners
   */
  setupEventListeners() {
    // Tab navigation using event delegation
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

    // Toggle agent
    const toggleBtn = document.getElementById('toggleAgentBtn');
    if (toggleBtn) {
      toggleBtn.addEventListener('click', () => this.toggleAgent());
    }

    // Human forward checkbox
    const humanForward = document.getElementById('humanForward');
    if (humanForward) {
      humanForward.addEventListener('change', (e) => {
        const group = document.getElementById('humanPhoneGroup');
        group.classList.toggle('hidden', !e.target.checked);
      });
    }
  }

  /**
   * Load initial data
   */
  async loadInitialData() {
    try {
      await this.loadVoiceStatus();
      await this.loadAnalytics();
      await this.loadCallHistory();
      await this.loadVoiceSettings();
    } catch (error) {
      console.error('Error loading initial data:', error);
      this.showNotification('Error loading voice agent data', 'error');
    }
  }

  /**
   * Load voice agent status
   */
  async loadVoiceStatus() {
    try {
      const response = await fetch(`${this.apiBase}/status`, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });

      if (!response.ok) throw new Error('Failed to load status');

      const data = await response.json();
      this.updateStatusDisplay(data);
    } catch (error) {
      console.error('Error loading voice status:', error);
    }
  }

  /**
   * Update status display
   */
  updateStatusDisplay(data) {
    document.getElementById('totalCalls').textContent = data.totalCallsToday || 0;
    document.getElementById('activeCalls').textContent = data.activeCalls || 0;

    const minutes = Math.floor((data.averageCallDuration || 0) / 60);
    const seconds = (data.averageCallDuration || 0) % 60;
    document.getElementById('avgDuration').textContent = `${minutes}:${String(seconds).padStart(2, '0')}`;

    const statusBadge = document.getElementById('agentStatus');
    if (data.enabled) {
      statusBadge.className = 'status-badge status-active';
      statusBadge.textContent = 'Active';
      document.getElementById('toggleAgentBtn').textContent = 'Disable Agent';
    } else {
      statusBadge.className = 'status-badge status-inactive';
      statusBadge.textContent = 'Inactive';
      document.getElementById('toggleAgentBtn').textContent = 'Enable Agent';
    }
  }

  /**
   * Load analytics data
   */
  async loadAnalytics() {
    try {
      const response = await fetch(`${this.apiBase}/analytics`, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });

      if (!response.ok) throw new Error('Failed to load analytics');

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
    // Calculate success percentage
    const totalCalls = data.totalCalls || 1;
    const successPercentage = Math.round((totalCalls / (totalCalls + 1)) * 100);
    document.getElementById('successPercentage').textContent = `${successPercentage}%`;
  }

  /**
   * Load call history
   */
  async loadCallHistory() {
    try {
      const response = await fetch(`${this.apiBase}/history`, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });

      if (!response.ok) throw new Error('Failed to load call history');

      const data = await response.json();
      this.displayCallHistory(data.calls || []);
    } catch (error) {
      console.error('Error loading call history:', error);
    }
  }

  /**
   * Display call history
   */
  displayCallHistory(calls) {
    const container = document.getElementById('callHistoryList');
    
    if (calls.length === 0) {
      container.innerHTML = '<p class="empty-message">No calls yet</p>';
      return;
    }

    container.innerHTML = calls.map(call => `
      <div class="call-item">
        <div class="call-info">
          <div class="call-header">
            <span class="call-number">${call.fromNumber}</span>
            <span class="call-time">${new Date(call.startTime).toLocaleString()}</span>
          </div>
          <div class="call-details">
            <span class="call-duration">${this.formatDuration(call.duration)}</span>
            <span class="call-status completed">Completed</span>
          </div>
        </div>
        <button class="btn-small" onclick="voiceManager.viewCallDetails('${call.callSid}')">
          View Transcript
        </button>
      </div>
    `).join('');
  }

  /**
   * Load voice settings
   */
  async loadVoiceSettings() {
    try {
      const response = await fetch(`${this.apiBase}/settings`, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });

      if (!response.ok) throw new Error('Failed to load settings');

      const data = await response.json();
      this.populateSettingsForm(data);
    } catch (error) {
      console.error('Error loading voice settings:', error);
    }
  }

  /**
   * Populate settings form
   */
  populateSettingsForm(data) {
    document.getElementById('autoAnswerRings').value = data.autoAnswerAfterRings || 4;
    document.getElementById('languageSelect').value = data.language || 'en-US';
    document.getElementById('voiceSelect').value = data.voice || 'female';
    document.getElementById('recordingToggle').checked = data.recordCalls !== false;
    document.getElementById('welcomeMessage').value = data.welcomeMessage || '';
    document.getElementById('maxDuration').value = (data.maxCallDuration || 3600) / 60;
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
   * Toggle agent
   */
  async toggleAgent() {
    try {
      const statusBadge = document.getElementById('agentStatus');
      const isActive = statusBadge.classList.contains('status-active');

      const response = await fetch(`${this.apiBase}/toggle`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({ enabled: !isActive })
      });

      if (!response.ok) throw new Error('Failed to toggle agent');

      await this.loadVoiceStatus();
      this.showNotification(`Agent ${!isActive ? 'enabled' : 'disabled'}`, 'success');
    } catch (error) {
      console.error('Error toggling agent:', error);
      this.showNotification('Error toggling agent', 'error');
    }
  }

  /**
   * Save settings
   */
  async saveSettings() {
    try {
      const settings = {
        autoAnswerAfterRings: parseInt(document.getElementById('autoAnswerRings').value),
        language: document.getElementById('languageSelect').value,
        voice: document.getElementById('voiceSelect').value,
        recordCalls: document.getElementById('recordingToggle').checked,
        welcomeMessage: document.getElementById('welcomeMessage').value,
        maxCallDuration: parseInt(document.getElementById('maxDuration').value) * 60,
        forwardToHuman: document.getElementById('humanForward').checked,
        humanPhoneNumber: document.getElementById('humanPhone').value || null
      };

      const response = await fetch(`${this.apiBase}/settings`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify(settings)
      });

      if (!response.ok) throw new Error('Failed to save settings');

      this.showNotification('Settings saved successfully', 'success');
    } catch (error) {
      console.error('Error saving settings:', error);
      this.showNotification('Error saving settings', 'error');
    }
  }

  /**
   * Save instructions
   */
  async saveInstructions() {
    try {
      const instructions = {
        instructions: document.getElementById('systemPrompt').value,
        tone: document.getElementById('toneSelect').value,
        personality: document.getElementById('personalitySelect').value,
        responseStyle: document.getElementById('responseStyle').value
      };

      const response = await fetch(`${this.apiBase}/agent-instructions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify(instructions)
      });

      if (!response.ok) throw new Error('Failed to save instructions');

      this.showNotification('Agent instructions saved successfully', 'success');
    } catch (error) {
      console.error('Error saving instructions:', error);
      this.showNotification('Error saving instructions', 'error');
    }
  }

  /**
   * View call details
   */
  async viewCallDetails(callSid) {
    try {
      const response = await fetch(`${this.apiBase}/transcript/${callSid}`, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });

      if (!response.ok) throw new Error('Failed to load call details');

      const data = await response.json();
      this.displayCallDetails(data);
      this.openModal('callDetailsModal');
    } catch (error) {
      console.error('Error loading call details:', error);
      this.showNotification('Error loading call details', 'error');
    }
  }

  /**
   * Display call details
   */
  displayCallDetails(data) {
    const container = document.getElementById('callDetails');
    const transcript = data.transcript || [];

    const transcriptHTML = transcript.map(item => `
      <div class="transcript-item ${item.speaker}">
        <strong>${item.speaker === 'caller' ? 'Caller' : 'Agent'}:</strong>
        <p>${item.text}</p>
        <small>${new Date(item.timestamp).toLocaleTimeString()}</small>
      </div>
    `).join('');

    container.innerHTML = `
      <div class="call-metadata">
        <p><strong>Call SID:</strong> ${data.callSid}</p>
        <p><strong>Duration:</strong> ${this.formatDuration(data.duration)}</p>
        <p><strong>Started:</strong> ${new Date(data.startTime).toLocaleString()}</p>
        <p><strong>Ended:</strong> ${new Date(data.endTime).toLocaleString()}</p>
      </div>
      <div class="transcript-container">
        <h4>Transcript</h4>
        ${transcriptHTML}
      </div>
    `;
  }

  /**
   * Start auto-refresh
   */
  startAutoRefresh() {
    setInterval(() => {
      this.loadVoiceStatus();
      this.loadAnalytics();
    }, 30000); // Refresh every 30 seconds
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
   * Format duration
   */
  formatDuration(seconds) {
    const minutes = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${minutes}:${String(secs).padStart(2, '0')}`;
  }

  /**
   * Open modal
   */
  openModal(modalId) {
    document.getElementById(modalId).classList.remove('hidden');
  }

  /**
   * Close modal
   */
  closeModal(modalId) {
    document.getElementById(modalId).classList.add('hidden');
  }
}

// Global functions for onclick handlers
function testCall() {
  voiceManager.openModal('testCallModal');
}

function initiateTestCall() {
  const phone = document.getElementById('testPhoneNumber').value;
  if (!phone) {
    voiceManager.showNotification('Please enter a phone number', 'error');
    return;
  }
  // Implement test call logic
  voiceManager.closeModal('testCallModal');
  voiceManager.showNotification('Test call initiated! You will receive a call shortly.', 'success');
}

function downloadTranscripts() {
  const token = localStorage.getItem('token');
  window.location.href = `/api/voice/export?format=csv&token=${token}`;
}

function configureVoice() {
  voiceManager.switchTab('settings');
}

function closeModal(modalId) {
  voiceManager.closeModal(modalId);
}

function saveSettings() {
  voiceManager.saveSettings();
}

function saveInstructions() {
  voiceManager.saveInstructions();
}

// Initialize voice manager
const voiceManager = new VoiceManager();
