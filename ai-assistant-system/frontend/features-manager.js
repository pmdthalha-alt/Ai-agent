/**
 * Features Dashboard - Frontend component for managing all features
 */

class FeaturesManager {
  constructor() {
    this.apiBase = '/api';
    this.features = new Map();
    this.selectedTab = 'overview';
    this.init();
  }

  async init() {
    await this.loadFeatures();
    this.renderDashboard();
    this.attachEventListeners();
  }

  async loadFeatures() {
    try {
      const response = await fetch(`${this.apiBase}/features`);
      const data = await response.json();
      this.features = data.features || [];
    } catch (error) {
      console.error('Failed to load features', error);
      this.features = [];
    }
  }

  renderDashboard() {
    const container = document.getElementById('features-container');
    if (!container) {
      this.createContainer();
      return;
    }

    const html = this.getDashboardHTML();
    container.innerHTML = html;
  }

  createContainer() {
    const container = document.createElement('div');
    container.id = 'features-container';
    container.className = 'features-dashboard';
    document.body.appendChild(container);
    this.renderDashboard();
  }

  getDashboardHTML() {
    const tabs = ['overview', 'channels', 'agents', 'search', 'responses', 'analytics', 'optimization'];
    
    return `
      <div class="features-dashboard">
        <header class="features-header">
          <h1>🧠 AI Agent Features Manager</h1>
          <p>All 19 Features - Your System's Brain Control Center</p>
        </header>

        <div class="features-tabs">
          ${tabs.map(tab => `
            <button class="tab-btn" data-tab="${tab}">
              ${this.getTabIcon(tab)} ${this.capitalizeTab(tab)}
            </button>
          `).join('')}
        </div>

        <div class="features-content">
          ${this.renderTabContent()}
        </div>
      </div>
    `;
  }

  renderTabContent() {
    switch (this.selectedTab) {
      case 'overview':
        return this.renderOverview();
      case 'channels':
        return this.renderChannels();
      case 'agents':
        return this.renderAgents();
      case 'search':
        return this.renderSearch();
      case 'responses':
        return this.renderResponses();
      case 'analytics':
        return this.renderAnalytics();
      case 'optimization':
        return this.renderOptimization();
      default:
        return this.renderOverview();
    }
  }

  renderOverview() {
    return `
      <div class="features-section">
        <h2>System Overview</h2>
        
        <div class="features-grid">
          ${this.features.map(feature => `
            <div class="feature-card">
              <div class="feature-header">
                <h3>${feature.name}</h3>
                <span class="feature-status ${feature.enabled ? 'enabled' : 'disabled'}">
                  ${feature.enabled ? '✓ Active' : '○ Inactive'}
                </span>
              </div>
              <p class="feature-description">${this.getFeatureDescription(feature.name)}</p>
              <div class="feature-meta">
                <span class="category">${feature.category}</span>
                <span class="weight">Priority: ${(feature.weight * 100).toFixed(0)}%</span>
              </div>
              <button class="toggle-btn" onclick="featuresManager.toggleFeature('${feature.name}')">
                ${feature.enabled ? 'Disable' : 'Enable'}
              </button>
            </div>
          `).join('')}
        </div>

        <div class="recommendations-section">
          <h3>💡 Recommendations</h3>
          <div id="recommendations-list"></div>
        </div>
      </div>
    `;
  }

  renderChannels() {
    return `
      <div class="features-section">
        <h2>🔗 Channel Integration</h2>
        <p>Connect to Slack, Discord, Teams, Gmail, SMS</p>

        <div class="channel-list">
          <div class="channel-item">
            <input type="text" placeholder="Slack workspace URL" class="channel-input">
            <button onclick="featuresManager.registerChannel('slack')">Connect Slack</button>
          </div>
          <div class="channel-item">
            <input type="text" placeholder="Discord server ID" class="channel-input">
            <button onclick="featuresManager.registerChannel('discord')">Connect Discord</button>
          </div>
          <div class="channel-item">
            <input type="text" placeholder="Teams webhook URL" class="channel-input">
            <button onclick="featuresManager.registerChannel('teams')">Connect Teams</button>
          </div>
          <div class="channel-item">
            <input type="text" placeholder="Gmail API key" class="channel-input">
            <button onclick="featuresManager.registerChannel('gmail')">Connect Gmail</button>
          </div>
          <div class="channel-item">
            <input type="text" placeholder="SMS provider API" class="channel-input">
            <button onclick="featuresManager.registerChannel('sms')">Connect SMS</button>
          </div>
        </div>

        <div id="channels-status"></div>
      </div>
    `;
  }

  renderAgents() {
    return `
      <div class="features-section">
        <h2>🤖 Multi-Agent Brain</h2>
        <p>Manage multiple AI personalities</p>

        <div class="agent-creation">
          <input type="text" placeholder="Agent name" id="agent-name" class="form-input">
          <textarea placeholder="Agent description" id="agent-desc" class="form-input"></textarea>
          <select id="agent-tone" class="form-input">
            <option value="">Select tone...</option>
            <option value="formal">Formal</option>
            <option value="casual">Casual</option>
            <option value="professional">Professional</option>
            <option value="friendly">Friendly</option>
          </select>
          <button onclick="featuresManager.createAgent()">Create Agent</button>
        </div>

        <div id="agents-list"></div>
      </div>
    `;
  }

  renderSearch() {
    return `
      <div class="features-section">
        <h2>🔍 Advanced Search</h2>
        <p>Full-text search across all conversations</p>

        <div class="search-form">
          <input type="text" placeholder="Search query" id="search-query" class="form-input">
          <div class="search-filters">
            <input type="date" id="filter-date-from" class="form-input">
            <input type="date" id="filter-date-to" class="form-input">
            <select id="filter-sentiment" class="form-input">
              <option value="">All Sentiments</option>
              <option value="positive">Positive</option>
              <option value="neutral">Neutral</option>
              <option value="negative">Negative</option>
            </select>
          </div>
          <button onclick="featuresManager.performSearch()">Search</button>
        </div>

        <div id="search-results"></div>
      </div>
    `;
  }

  renderResponses() {
    return `
      <div class="features-section">
        <h2>💬 Response Management</h2>

        <div class="response-tabs">
          <button class="subtab-btn" onclick="featuresManager.switchSubTab('scheduled')">
            ⏰ Scheduled Responses
          </button>
          <button class="subtab-btn" onclick="featuresManager.switchSubTab('quick-replies')">
            ⚡ Quick Replies
          </button>
          <button class="subtab-btn" onclick="featuresManager.switchSubTab('variants')">
            🔄 Response Variants
          </button>
        </div>

        <div id="response-content"></div>
      </div>
    `;
  }

  renderAnalytics() {
    return `
      <div class="features-section">
        <h2>📊 Analytics & Learning</h2>

        <div class="analytics-grid">
          <div class="analytics-card">
            <h3>Sentiment Analysis</h3>
            <p>Track emotional tone of conversations</p>
            <button onclick="featuresManager.getSentimentStats()">View Stats</button>
            <div id="sentiment-stats"></div>
          </div>

          <div class="analytics-card">
            <h3>Feedback Loop</h3>
            <p>Learn from response quality feedback</p>
            <button onclick="featuresManager.getFeedbackStats()">View Feedback</button>
            <div id="feedback-stats"></div>
          </div>

          <div class="analytics-card">
            <h3>Learning Patterns</h3>
            <p>AI improvement recommendations</p>
            <button onclick="featuresManager.getLearningPatterns()">Analyze Patterns</button>
            <div id="patterns-stats"></div>
          </div>
        </div>
      </div>
    `;
  }

  renderOptimization() {
    return `
      <div class="features-section">
        <h2>⚙️ System Optimization</h2>

        <div class="optimization-cards">
          <div class="optimization-card">
            <h3>💰 Cost Optimizer</h3>
            <p>Automatically switch models to save money</p>
            <button onclick="featuresManager.getCostAnalysis()">Analyze Costs</button>
            <button onclick="featuresManager.autoOptimize()">Auto-Optimize</button>
            <div id="cost-analysis"></div>
          </div>

          <div class="optimization-card">
            <h3>⚡ Bulk Actions</h3>
            <p>Process multiple messages at once</p>
            <button onclick="featuresManager.createBulkJob('generate')">Generate Responses Bulk</button>
            <button onclick="featuresManager.createBulkJob('archive')">Archive Bulk</button>
            <div id="bulk-status"></div>
          </div>

          <div class="optimization-card">
            <h3>🪝 Webhooks</h3>
            <p>Trigger external actions</p>
            <input type="text" placeholder="Webhook URL" id="webhook-url" class="form-input">
            <button onclick="featuresManager.registerWebhook()">Register Webhook</button>
            <div id="webhooks-list"></div>
          </div>
        </div>
      </div>
    `;
  }

  getTabIcon(tab) {
    const icons = {
      overview: '📋',
      channels: '🔗',
      agents: '🤖',
      search: '🔍',
      responses: '💬',
      analytics: '📊',
      optimization: '⚙️',
    };
    return icons[tab] || '✓';
  }

  capitalizeTab(tab) {
    return tab.split('-').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
  }

  getFeatureDescription(name) {
    const descriptions = {
      'channel-integration': 'Connect to Slack, Discord, Teams, Gmail, SMS',
      'mobile-pwa': 'Progressive Web App for mobile access',
      'advanced-analytics': 'Detailed insights and performance metrics',
      'multi-agent': 'Manage multiple AI personalities',
      'scheduled-responses': 'Schedule messages for later delivery',
      'feedback-loop': 'Learn from response quality feedback',
      'advanced-search': 'Full-text search across conversations',
      'bulk-actions': 'Process multiple messages at once',
      'enhanced-security': '2FA, encryption, IP whitelisting',
      'quick-replies': 'Save and reuse response templates',
      'webhooks': 'Trigger external actions',
      'import-export': 'Back up and migrate conversations',
      'calendar-integration': 'Awareness of your schedule',
      'cost-optimizer': 'Automatically switch models to save money',
      'health-alerts': 'System health notifications',
      'conversation-templates': 'Predefined conversation starters',
      'response-variants': 'Generate multiple response options',
      'sentiment-analysis': 'Detect tone and emotion',
      'team-collaboration': 'Share brains with team members',
    };
    return descriptions[name] || 'Feature description';
  }

  async toggleFeature(featureName) {
    try {
      const feature = this.features.find(f => f.name === featureName);
      const endpoint = feature.enabled ? 'disable' : 'enable';
      
      const response = await fetch(`${this.apiBase}/features/${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ featureName }),
      });

      if (response.ok) {
        await this.loadFeatures();
        this.renderDashboard();
        this.attachEventListeners();
      }
    } catch (error) {
      console.error('Failed to toggle feature', error);
      alert('Error toggling feature');
    }
  }

  async registerChannel(channelType) {
    try {
      const input = document.querySelector('.channel-input');
      const config = { token: input?.value || '' };

      const response = await fetch(`${this.apiBase}/channels/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ channelType, config }),
      });

      const data = await response.json();
      alert(`✓ ${channelType} connected!`);
    } catch (error) {
      console.error('Failed to register channel', error);
      alert('Error registering channel');
    }
  }

  async createAgent() {
    try {
      const name = document.getElementById('agent-name')?.value;
      const description = document.getElementById('agent-desc')?.value;
      const tone = document.getElementById('agent-tone')?.value;

      const response = await fetch(`${this.apiBase}/agents/create`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, description, tone }),
      });

      if (response.ok) {
        alert('✓ Agent created!');
        document.getElementById('agent-name').value = '';
        document.getElementById('agent-desc').value = '';
      }
    } catch (error) {
      console.error('Failed to create agent', error);
      alert('Error creating agent');
    }
  }

  async performSearch() {
    try {
      const query = document.getElementById('search-query')?.value;
      const filters = {
        startDate: document.getElementById('filter-date-from')?.value,
        endDate: document.getElementById('filter-date-to')?.value,
        sentiment: document.getElementById('filter-sentiment')?.value,
      };

      const response = await fetch(`${this.apiBase}/search/query`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query, filters }),
      });

      const data = await response.json();
      const resultsDiv = document.getElementById('search-results');
      if (resultsDiv) {
        resultsDiv.innerHTML = `<p>Found ${data.resultCount} results</p>`;
      }
    } catch (error) {
      console.error('Failed to search', error);
    }
  }

  async getSentimentStats() {
    try {
      const response = await fetch(`${this.apiBase}/sentiment/stats`);
      const data = await response.json();
      const statsDiv = document.getElementById('sentiment-stats');
      if (statsDiv && data.stats) {
        statsDiv.innerHTML = `
          <pre>${JSON.stringify(data.stats, null, 2)}</pre>
        `;
      }
    } catch (error) {
      console.error('Failed to get sentiment stats', error);
    }
  }

  async getFeedbackStats() {
    try {
      const response = await fetch(`${this.apiBase}/feedback/stats`);
      const data = await response.json();
      const statsDiv = document.getElementById('feedback-stats');
      if (statsDiv && data.stats) {
        statsDiv.innerHTML = `
          <p>Average Score: ${data.stats.averageScore}</p>
          <p>Success Rate: ${data.stats.successRate}%</p>
        `;
      }
    } catch (error) {
      console.error('Failed to get feedback stats', error);
    }
  }

  async getLearningPatterns() {
    try {
      const response = await fetch(`${this.apiBase}/feedback/patterns`);
      const data = await response.json();
      const patternsDiv = document.getElementById('patterns-stats');
      if (patternsDiv && data.patterns) {
        patternsDiv.innerHTML = `<pre>${JSON.stringify(data.patterns, null, 2)}</pre>`;
      }
    } catch (error) {
      console.error('Failed to get learning patterns', error);
    }
  }

  async getCostAnalysis() {
    try {
      const response = await fetch(`${this.apiBase}/cost/analysis`);
      const data = await response.json();
      const analysisDiv = document.getElementById('cost-analysis');
      if (analysisDiv && data.costs) {
        analysisDiv.innerHTML = `
          <p>Total Cost: $${data.costs.totalCost}</p>
          <pre>${JSON.stringify(data.costs.byModel, null, 2)}</pre>
        `;
      }
    } catch (error) {
      console.error('Failed to get cost analysis', error);
    }
  }

  async autoOptimize() {
    try {
      const response = await fetch(`${this.apiBase}/cost/optimize`, { method: 'POST' });
      const data = await response.json();
      alert(`Optimized! Changes applied: ${data.changesApplied}`);
    } catch (error) {
      console.error('Failed to auto-optimize', error);
    }
  }

  async createBulkJob(action) {
    try {
      const response = await fetch(`${this.apiBase}/bulk/create-job`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, messageIds: [] }),
      });

      const data = await response.json();
      alert(`✓ Bulk job created: ${data.jobId}`);
    } catch (error) {
      console.error('Failed to create bulk job', error);
    }
  }

  async registerWebhook() {
    try {
      const url = document.getElementById('webhook-url')?.value;
      const response = await fetch(`${this.apiBase}/webhooks/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url, events: ['message-received', 'response-generated'] }),
      });

      const data = await response.json();
      alert(`✓ Webhook registered!`);
      document.getElementById('webhook-url').value = '';
    } catch (error) {
      console.error('Failed to register webhook', error);
    }
  }

  attachEventListeners() {
    document.querySelectorAll('.tab-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        this.selectedTab = e.target.getAttribute('data-tab');
        document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
        e.target.classList.add('active');
        const content = document.querySelector('.features-content');
        if (content) {
          content.innerHTML = this.renderTabContent();
          this.attachEventListeners();
        }
      });
    });
  }

  switchSubTab(tab) {
    // Implementation for switching between subtabs
    console.log('Switching to', tab);
  }
}

// Initialize on DOM ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    window.featuresManager = new FeaturesManager();
  });
} else {
  window.featuresManager = new FeaturesManager();
}
