/**
 * Feature Manager Brain - Master orchestrator for all system features
 * Acts as the intelligent coordinator that manages, enables, and optimizes all features
 * This is the "brain" that decides which features to use and when
 */

const logger = require('../utils/logger');

class FeatureManagerBrain {
  constructor() {
    this.features = new Map();
    this.featureConfigs = new Map();
    this.featureStatus = new Map();
    this.featureDependencies = new Map();
    this.featureWeights = new Map();
    this.learningHistory = [];
    
    this.initializeAllFeatures();
  }

  /**
   * Initialize all available features
   */
  initializeAllFeatures() {
    const availableFeatures = [
      // High Priority
      { name: 'channel-integration', enabled: true, weight: 0.95, category: 'core' },
      { name: 'mobile-pwa', enabled: true, weight: 0.90, category: 'core' },
      { name: 'advanced-analytics', enabled: true, weight: 0.85, category: 'core' },
      { name: 'multi-agent', enabled: true, weight: 0.88, category: 'core' },
      { name: 'scheduled-responses', enabled: true, weight: 0.82, category: 'core' },
      
      // Medium Priority
      { name: 'feedback-loop', enabled: true, weight: 0.75, category: 'learning' },
      { name: 'advanced-search', enabled: true, weight: 0.70, category: 'discovery' },
      { name: 'bulk-actions', enabled: true, weight: 0.65, category: 'productivity' },
      { name: 'enhanced-security', enabled: true, weight: 0.80, category: 'security' },
      { name: 'quick-replies', enabled: true, weight: 0.60, category: 'productivity' },
      
      // Nice to Have
      { name: 'webhooks', enabled: true, weight: 0.55, category: 'integration' },
      { name: 'import-export', enabled: true, weight: 0.50, category: 'utility' },
      { name: 'calendar-integration', enabled: true, weight: 0.58, category: 'integration' },
      { name: 'cost-optimizer', enabled: true, weight: 0.62, category: 'optimization' },
      { name: 'health-alerts', enabled: true, weight: 0.72, category: 'monitoring' },
      { name: 'conversation-templates', enabled: true, weight: 0.48, category: 'utility' },
      { name: 'response-variants', enabled: true, weight: 0.66, category: 'generation' },
      { name: 'sentiment-analysis', enabled: true, weight: 0.68, category: 'analysis' },
      { name: 'team-collaboration', enabled: true, weight: 0.52, category: 'collaboration' },
    ];

    availableFeatures.forEach(feature => {
      this.featureConfigs.set(feature.name, feature);
      this.featureStatus.set(feature.name, { enabled: feature.enabled, lastUsed: null });
      this.featureWeights.set(feature.name, feature.weight);
      this.setupFeatureDependencies(feature.name);
    });

    logger.info('Feature Manager Brain initialized with 19 features', {
      totalFeatures: availableFeatures.length,
      enabledCount: availableFeatures.filter(f => f.enabled).length
    });
  }

  /**
   * Setup dependencies between features
   */
  setupFeatureDependencies(featureName) {
    const dependencies = {
      'mobile-pwa': ['channel-integration'],
      'advanced-analytics': ['feedback-loop', 'sentiment-analysis'],
      'multi-agent': ['feedback-loop'],
      'scheduled-responses': ['channel-integration'],
      'feedback-loop': ['sentiment-analysis'],
      'cost-optimizer': ['advanced-analytics'],
      'health-alerts': ['monitoring'],
      'response-variants': ['feedback-loop'],
      'team-collaboration': ['enhanced-security', 'import-export'],
    };

    this.featureDependencies.set(featureName, dependencies[featureName] || []);
  }

  /**
   * Enable a feature and its dependencies
   */
  async enableFeature(featureName) {
    try {
      const status = this.featureStatus.get(featureName);
      if (!status) {
        throw new Error(`Feature ${featureName} not found`);
      }

      // Enable dependencies first
      const dependencies = this.featureDependencies.get(featureName) || [];
      for (const dep of dependencies) {
        if (!this.featureStatus.get(dep)?.enabled) {
          await this.enableFeature(dep);
        }
      }

      status.enabled = true;
      status.enabledAt = new Date();
      this.recordLearningEvent('feature-enabled', featureName);

      logger.info(`Feature enabled: ${featureName}`, {
        dependenciesEnabled: dependencies.length
      });

      return { success: true, featureName, dependenciesEnabled: dependencies };
    } catch (error) {
      logger.error(`Failed to enable feature ${featureName}`, { error: error.message });
      throw error;
    }
  }

  /**
   * Disable a feature and dependent features
   */
  async disableFeature(featureName) {
    try {
      const status = this.featureStatus.get(featureName);
      if (!status) {
        throw new Error(`Feature ${featureName} not found`);
      }

      status.enabled = false;
      status.disabledAt = new Date();
      this.recordLearningEvent('feature-disabled', featureName);

      logger.info(`Feature disabled: ${featureName}`);

      return { success: true, featureName };
    } catch (error) {
      logger.error(`Failed to disable feature ${featureName}`, { error: error.message });
      throw error;
    }
  }

  /**
   * Get all features status
   */
  getAllFeaturesStatus() {
    const result = [];
    this.featureConfigs.forEach((config, name) => {
      const status = this.featureStatus.get(name);
      result.push({
        name,
        enabled: status.enabled,
        weight: this.featureWeights.get(name),
        category: config.category,
        lastUsed: status.lastUsed,
        dependencies: this.featureDependencies.get(name),
      });
    });
    return result;
  }

  /**
   * Recommend features based on user usage patterns
   */
  recommendFeatures(userProfile) {
    const recommendations = [];
    
    this.featureConfigs.forEach((config, name) => {
      const status = this.featureStatus.get(name);
      
      if (status.enabled) {
        const relevanceScore = this.calculateFeatureRelevance(name, userProfile);
        recommendations.push({
          feature: name,
          relevance: relevanceScore,
          category: config.category,
          description: this.getFeatureDescription(name),
        });
      }
    });

    // Sort by relevance
    recommendations.sort((a, b) => b.relevance - a.relevance);
    return recommendations.slice(0, 5); // Top 5 recommendations
  }

  /**
   * Calculate relevance score for a feature based on user profile
   */
  calculateFeatureRelevance(featureName, userProfile) {
    const baseWeight = this.featureWeights.get(featureName) || 0.5;
    
    // Adjust weight based on user behavior
    let adjustedWeight = baseWeight;
    
    if (featureName === 'feedback-loop' && userProfile.conversationCount > 50) {
      adjustedWeight *= 1.2;
    }
    if (featureName === 'advanced-analytics' && userProfile.isAnalyticsInterested) {
      adjustedWeight *= 1.3;
    }
    if (featureName === 'scheduled-responses' && userProfile.messagingVolumeHigh) {
      adjustedWeight *= 1.15;
    }
    if (featureName === 'multi-agent' && userProfile.hasMultipleRoles) {
      adjustedWeight *= 1.25;
    }

    return Math.min(adjustedWeight, 1.0);
  }

  /**
   * Record learning event for feature usage
   */
  recordLearningEvent(eventType, featureName, metadata = {}) {
    this.learningHistory.push({
      eventType,
      featureName,
      timestamp: new Date(),
      metadata,
    });

    // Keep only last 1000 events
    if (this.learningHistory.length > 1000) {
      this.learningHistory.shift();
    }

    // Update last used timestamp
    const status = this.featureStatus.get(featureName);
    if (status) {
      status.lastUsed = new Date();
    }
  }

  /**
   * Get feature description
   */
  getFeatureDescription(featureName) {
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
    return descriptions[featureName] || 'Feature';
  }

  /**
   * Get system health based on feature status
   */
  getSystemHealth() {
    const enabledFeatures = Array.from(this.featureStatus.values())
      .filter(f => f.enabled).length;
    const totalFeatures = this.featureStatus.size;

    return {
      enabledFeatures,
      totalFeatures,
      healthScore: (enabledFeatures / totalFeatures) * 100,
      timestamp: new Date(),
    };
  }

  /**
   * Optimize feature set based on usage patterns
   */
  async optimizeFeatureSet() {
    const health = this.getSystemHealth();
    const recentEvents = this.learningHistory.slice(-100);
    
    // Analyze usage patterns
    const featureUsage = {};
    recentEvents.forEach(event => {
      featureUsage[event.featureName] = (featureUsage[event.featureName] || 0) + 1;
    });

    // Recommend optimizations
    const recommendations = [];
    this.featureConfigs.forEach((config, name) => {
      const usageCount = featureUsage[name] || 0;
      if (usageCount < 5 && config.category !== 'core') {
        recommendations.push({
          feature: name,
          suggestion: 'Low usage - consider disabling to free resources',
          usageCount,
        });
      }
    });

    return {
      currentHealth: health,
      recommendations,
      optimizationTimestamp: new Date(),
    };
  }
}

module.exports = new FeatureManagerBrain();
