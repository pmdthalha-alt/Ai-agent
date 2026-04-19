/**
 * Features Controller - Manages all feature services
 * Routes requests to appropriate feature service based on feature type
 */

const logger = require('../utils/logger');
const featureManagerBrain = require('../services/feature_manager_brain');
const channelIntegrationService = require('../services/channel_integration_service');
const multiAgentBrain = require('../services/multi_agent_brain');
const scheduledResponsesService = require('../services/scheduled_responses_service');
const advancedSearchService = require('../services/advanced_search_service');
const feedbackLoopService = require('../services/feedback_loop_service');
const bulkActionsService = require('../services/bulk_actions_service');
const quickRepliesService = require('../services/quick_replies_service');
const sentimentAnalysisService = require('../services/sentiment_analysis_service');
const costOptimizerService = require('../services/cost_optimizer_service');
const responseVariantsService = require('../services/response_variants_service');
const webhookIntegrationService = require('../services/webhook_integration_service');

class FeaturesController {
  /**
   * Get all features status
   */
  static async getAllFeatures(req, res) {
    try {
      const features = featureManagerBrain.getAllFeaturesStatus();
      res.json({ success: true, features });
    } catch (error) {
      logger.error('Failed to get features', { error: error.message });
      res.status(500).json({ error: error.message });
    }
  }

  /**
   * Enable a feature
   */
  static async enableFeature(req, res) {
    try {
      const { featureName } = req.body;
      const result = await featureManagerBrain.enableFeature(featureName);
      res.json(result);
    } catch (error) {
      logger.error('Failed to enable feature', { error: error.message });
      res.status(500).json({ error: error.message });
    }
  }

  /**
   * Disable a feature
   */
  static async disableFeature(req, res) {
    try {
      const { featureName } = req.body;
      const result = await featureManagerBrain.disableFeature(featureName);
      res.json(result);
    } catch (error) {
      logger.error('Failed to disable feature', { error: error.message });
      res.status(500).json({ error: error.message });
    }
  }

  /**
   * Get feature recommendations
   */
  static async getRecommendations(req, res) {
    try {
      const userProfile = req.userProfile || {};
      const recommendations = featureManagerBrain.recommendFeatures(userProfile);
      res.json({ success: true, recommendations });
    } catch (error) {
      logger.error('Failed to get recommendations', { error: error.message });
      res.status(500).json({ error: error.message });
    }
  }

  /**
   * Get system health
   */
  static async getHealth(req, res) {
    try {
      const health = featureManagerBrain.getSystemHealth();
      res.json({ success: true, health });
    } catch (error) {
      logger.error('Failed to get health', { error: error.message });
      res.status(500).json({ error: error.message });
    }
  }

  /**
   * Optimize features
   */
  static async optimizeFeatures(req, res) {
    try {
      const optimization = await featureManagerBrain.optimizeFeatureSet();
      res.json({ success: true, optimization });
    } catch (error) {
      logger.error('Failed to optimize features', { error: error.message });
      res.status(500).json({ error: error.message });
    }
  }

  // ====== CHANNEL INTEGRATION ======

  /**
   * Register a message channel
   */
  static async registerChannel(req, res) {
    try {
      const { channelType, config } = req.body;
      const result = await channelIntegrationService.registerChannel(channelType, config);
      res.json(result);
    } catch (error) {
      logger.error('Failed to register channel', { error: error.message });
      res.status(500).json({ error: error.message });
    }
  }

  /**
   * Get all channels
   */
  static async getChannels(req, res) {
    try {
      const channels = channelIntegrationService.getAllChannels();
      res.json({ success: true, channels });
    } catch (error) {
      logger.error('Failed to get channels', { error: error.message });
      res.status(500).json({ error: error.message });
    }
  }

  /**
   * Get channel health
   */
  static async getChannelHealth(req, res) {
    try {
      const health = channelIntegrationService.getChannelHealth();
      res.json({ success: true, health });
    } catch (error) {
      logger.error('Failed to get channel health', { error: error.message });
      res.status(500).json({ error: error.message });
    }
  }

  // ====== MULTI-AGENT ======

  /**
   * Create an agent
   */
  static async createAgent(req, res) {
    try {
      const agentConfig = req.body;
      const result = await multiAgentBrain.createAgent(agentConfig);
      res.json(result);
    } catch (error) {
      logger.error('Failed to create agent', { error: error.message });
      res.status(500).json({ error: error.message });
    }
  }

  /**
   * Get all agents
   */
  static async getAgents(req, res) {
    try {
      const agents = multiAgentBrain.getAllAgents();
      res.json({ success: true, agents });
    } catch (error) {
      logger.error('Failed to get agents', { error: error.message });
      res.status(500).json({ error: error.message });
    }
  }

  /**
   * Switch to agent
   */
  static async switchAgent(req, res) {
    try {
      const { agentId, context } = req.body;
      const result = await multiAgentBrain.switchAgent(agentId, context);
      res.json(result);
    } catch (error) {
      logger.error('Failed to switch agent', { error: error.message });
      res.status(500).json({ error: error.message });
    }
  }

  /**
   * Get agent metrics
   */
  static async getAgentMetrics(req, res) {
    try {
      const { agentId } = req.params;
      const metrics = multiAgentBrain.getAgentMetrics(agentId);
      res.json({ success: true, metrics });
    } catch (error) {
      logger.error('Failed to get agent metrics', { error: error.message });
      res.status(500).json({ error: error.message });
    }
  }

  // ====== SCHEDULED RESPONSES ======

  /**
   * Schedule a message
   */
  static async scheduleMessage(req, res) {
    try {
      const messageData = req.body;
      const result = await scheduledResponsesService.scheduleMessage(messageData);
      res.json(result);
    } catch (error) {
      logger.error('Failed to schedule message', { error: error.message });
      res.status(500).json({ error: error.message });
    }
  }

  /**
   * Get scheduled messages
   */
  static async getScheduledMessages(req, res) {
    try {
      const messages = scheduledResponsesService.getAllScheduled();
      res.json({ success: true, messages });
    } catch (error) {
      logger.error('Failed to get scheduled messages', { error: error.message });
      res.status(500).json({ error: error.message });
    }
  }

  // ====== ADVANCED SEARCH ======

  /**
   * Search conversations
   */
  static async search(req, res) {
    try {
      const { query, filters } = req.body;
      const results = await advancedSearchService.search(query, filters);
      res.json(results);
    } catch (error) {
      logger.error('Failed to search', { error: error.message });
      res.status(500).json({ error: error.message });
    }
  }

  /**
   * Save a search
   */
  static async saveSearch(req, res) {
    try {
      const { searchName, query, filters } = req.body;
      const result = await advancedSearchService.saveSearch(searchName, query, filters);
      res.json(result);
    } catch (error) {
      logger.error('Failed to save search', { error: error.message });
      res.status(500).json({ error: error.message });
    }
  }

  // ====== FEEDBACK LOOP ======

  /**
   * Record feedback
   */
  static async recordFeedback(req, res) {
    try {
      const { responseId, feedback } = req.body;
      const result = await feedbackLoopService.recordFeedback(responseId, feedback);
      res.json(result);
    } catch (error) {
      logger.error('Failed to record feedback', { error: error.message });
      res.status(500).json({ error: error.message });
    }
  }

  /**
   * Get feedback statistics
   */
  static async getFeedbackStats(req, res) {
    try {
      const stats = feedbackLoopService.getFeedbackStatistics();
      res.json({ success: true, stats });
    } catch (error) {
      logger.error('Failed to get feedback stats', { error: error.message });
      res.status(500).json({ error: error.message });
    }
  }

  /**
   * Get learning patterns
   */
  static async getLearningPatterns(req, res) {
    try {
      const patterns = feedbackLoopService.getLearningPatterns();
      res.json({ success: true, patterns });
    } catch (error) {
      logger.error('Failed to get learning patterns', { error: error.message });
      res.status(500).json({ error: error.message });
    }
  }

  // ====== BULK ACTIONS ======

  /**
   * Create bulk job
   */
  static async createBulkJob(req, res) {
    try {
      const jobConfig = req.body;
      const result = await bulkActionsService.createBulkJob(jobConfig);
      res.json(result);
    } catch (error) {
      logger.error('Failed to create bulk job', { error: error.message });
      res.status(500).json({ error: error.message });
    }
  }

  /**
   * Get bulk job status
   */
  static async getBulkJobStatus(req, res) {
    try {
      const { jobId } = req.params;
      const status = bulkActionsService.getJobStatus(jobId);
      res.json({ success: true, status });
    } catch (error) {
      logger.error('Failed to get job status', { error: error.message });
      res.status(500).json({ error: error.message });
    }
  }

  // ====== QUICK REPLIES ======

  /**
   * Create quick reply
   */
  static async createQuickReply(req, res) {
    try {
      const replyConfig = req.body;
      const result = await quickRepliesService.createQuickReply(replyConfig);
      res.json(result);
    } catch (error) {
      logger.error('Failed to create quick reply', { error: error.message });
      res.status(500).json({ error: error.message });
    }
  }

  /**
   * Get quick replies
   */
  static async getQuickReplies(req, res) {
    try {
      const replies = quickRepliesService.getAllQuickReplies();
      res.json({ success: true, replies });
    } catch (error) {
      logger.error('Failed to get quick replies', { error: error.message });
      res.status(500).json({ error: error.message });
    }
  }

  /**
   * Use quick reply
   */
  static async useQuickReply(req, res) {
    try {
      const { replyId, variables } = req.body;
      const result = await quickRepliesService.useQuickReply(replyId, variables);
      res.json(result);
    } catch (error) {
      logger.error('Failed to use quick reply', { error: error.message });
      res.status(500).json({ error: error.message });
    }
  }

  // ====== SENTIMENT ANALYSIS ======

  /**
   * Analyze sentiment
   */
  static async analyzeSentiment(req, res) {
    try {
      const { messageId, text } = req.body;
      const result = await sentimentAnalysisService.analyzeSentiment(messageId, text);
      res.json({ success: true, result });
    } catch (error) {
      logger.error('Failed to analyze sentiment', { error: error.message });
      res.status(500).json({ error: error.message });
    }
  }

  /**
   * Get sentiment statistics
   */
  static async getSentimentStats(req, res) {
    try {
      const stats = sentimentAnalysisService.getSentimentStatistics();
      res.json({ success: true, stats });
    } catch (error) {
      logger.error('Failed to get sentiment stats', { error: error.message });
      res.status(500).json({ error: error.message });
    }
  }

  // ====== COST OPTIMIZER ======

  /**
   * Get cost analysis
   */
  static async getCostAnalysis(req, res) {
    try {
      const costs = costOptimizerService.getTotalCost();
      res.json({ success: true, costs });
    } catch (error) {
      logger.error('Failed to get cost analysis', { error: error.message });
      res.status(500).json({ error: error.message });
    }
  }

  /**
   * Get optimization suggestions
   */
  static async getOptimizationSuggestions(req, res) {
    try {
      const suggestions = costOptimizerService.getOptimizationSuggestions();
      res.json({ success: true, suggestions });
    } catch (error) {
      logger.error('Failed to get suggestions', { error: error.message });
      res.status(500).json({ error: error.message });
    }
  }

  /**
   * Auto-optimize
   */
  static async autoOptimize(req, res) {
    try {
      const result = await costOptimizerService.autoOptimize();
      res.json(result);
    } catch (error) {
      logger.error('Failed to auto-optimize', { error: error.message });
      res.status(500).json({ error: error.message });
    }
  }

  // ====== RESPONSE VARIANTS ======

  /**
   * Generate variants
   */
  static async generateVariants(req, res) {
    try {
      const { messageContext, optionCount } = req.body;
      const result = await responseVariantsService.generateVariants(messageContext, optionCount);
      res.json(result);
    } catch (error) {
      logger.error('Failed to generate variants', { error: error.message });
      res.status(500).json({ error: error.message });
    }
  }

  /**
   * Select variant
   */
  static async selectVariant(req, res) {
    try {
      const { variantId, selectedIndex } = req.body;
      const result = await responseVariantsService.selectVariant(variantId, selectedIndex);
      res.json(result);
    } catch (error) {
      logger.error('Failed to select variant', { error: error.message });
      res.status(500).json({ error: error.message });
    }
  }

  // ====== WEBHOOKS ======

  /**
   * Register webhook
   */
  static async registerWebhook(req, res) {
    try {
      const webhookConfig = req.body;
      const result = await webhookIntegrationService.registerWebhook(webhookConfig);
      res.json(result);
    } catch (error) {
      logger.error('Failed to register webhook', { error: error.message });
      res.status(500).json({ error: error.message });
    }
  }

  /**
   * Get webhooks
   */
  static async getWebhooks(req, res) {
    try {
      const webhooks = webhookIntegrationService.getAllWebhooks();
      res.json({ success: true, webhooks });
    } catch (error) {
      logger.error('Failed to get webhooks', { error: error.message });
      res.status(500).json({ error: error.message });
    }
  }

  /**
   * Trigger webhook
   */
  static async triggerWebhook(req, res) {
    try {
      const { webhookId, eventData } = req.body;
      const result = await webhookIntegrationService.triggerWebhook(webhookId, eventData);
      res.json(result);
    } catch (error) {
      logger.error('Failed to trigger webhook', { error: error.message });
      res.status(500).json({ error: error.message });
    }
  }
}

module.exports = FeaturesController;
