/**
 * Features Routes - API endpoints for all feature services
 */

const FeaturesController = require('../controllers/features_controller');

module.exports = (app) => {
  // Feature Management
  app.get('/api/features', FeaturesController.getAllFeatures);
  app.post('/api/features/enable', FeaturesController.enableFeature);
  app.post('/api/features/disable', FeaturesController.disableFeature);
  app.get('/api/features/recommendations', FeaturesController.getRecommendations);
  app.get('/api/features/health', FeaturesController.getHealth);
  app.post('/api/features/optimize', FeaturesController.optimizeFeatures);

  // Channel Integration
  app.post('/api/channels/register', FeaturesController.registerChannel);
  app.get('/api/channels', FeaturesController.getChannels);
  app.get('/api/channels/health', FeaturesController.getChannelHealth);

  // Multi-Agent Management
  app.post('/api/agents/create', FeaturesController.createAgent);
  app.get('/api/agents', FeaturesController.getAgents);
  app.post('/api/agents/switch', FeaturesController.switchAgent);
  app.get('/api/agents/:agentId/metrics', FeaturesController.getAgentMetrics);

  // Scheduled Responses
  app.post('/api/scheduled/create', FeaturesController.scheduleMessage);
  app.get('/api/scheduled/list', FeaturesController.getScheduledMessages);

  // Advanced Search
  app.post('/api/search/query', FeaturesController.search);
  app.post('/api/search/save', FeaturesController.saveSearch);

  // Feedback Loop
  app.post('/api/feedback/record', FeaturesController.recordFeedback);
  app.get('/api/feedback/stats', FeaturesController.getFeedbackStats);
  app.get('/api/feedback/patterns', FeaturesController.getLearningPatterns);

  // Bulk Actions
  app.post('/api/bulk/create-job', FeaturesController.createBulkJob);
  app.get('/api/bulk/job/:jobId', FeaturesController.getBulkJobStatus);

  // Quick Replies
  app.post('/api/quick-replies/create', FeaturesController.createQuickReply);
  app.get('/api/quick-replies/list', FeaturesController.getQuickReplies);
  app.post('/api/quick-replies/use', FeaturesController.useQuickReply);

  // Sentiment Analysis
  app.post('/api/sentiment/analyze', FeaturesController.analyzeSentiment);
  app.get('/api/sentiment/stats', FeaturesController.getSentimentStats);

  // Cost Optimizer
  app.get('/api/cost/analysis', FeaturesController.getCostAnalysis);
  app.get('/api/cost/suggestions', FeaturesController.getOptimizationSuggestions);
  app.post('/api/cost/optimize', FeaturesController.autoOptimize);

  // Response Variants
  app.post('/api/variants/generate', FeaturesController.generateVariants);
  app.post('/api/variants/select', FeaturesController.selectVariant);

  // Webhooks
  app.post('/api/webhooks/register', FeaturesController.registerWebhook);
  app.get('/api/webhooks/list', FeaturesController.getWebhooks);
  app.post('/api/webhooks/trigger', FeaturesController.triggerWebhook);
};
