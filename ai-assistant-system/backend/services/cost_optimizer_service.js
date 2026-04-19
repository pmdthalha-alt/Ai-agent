/**
 * Cost Optimizer Service - Automatically switch models to save money
 */

const logger = require('../utils/logger');

class CostOptimizerService {
  constructor() {
    this.modelCosts = new Map();
    this.usageHistory = [];
    this.optimizationStrategies = new Map();
    this.costSavingsLog = [];
    this.initializeModelCosts();
  }

  /**
   * Initialize model cost data
   */
  initializeModelCosts() {
    const models = {
      'gpt-4': { costPerToken: 0.00003, name: 'GPT-4', quality: 'high', speed: 'slow' },
      'gpt-4-turbo': { costPerToken: 0.00001, name: 'GPT-4 Turbo', quality: 'high', speed: 'medium' },
      'gpt-3.5-turbo': { costPerToken: 0.000002, name: 'GPT-3.5 Turbo', quality: 'medium', speed: 'fast' },
      'claude-3-opus': { costPerToken: 0.000015, name: 'Claude 3 Opus', quality: 'high', speed: 'medium' },
      'claude-3-sonnet': { costPerToken: 0.000004, name: 'Claude 3 Sonnet', quality: 'medium', speed: 'fast' },
      'claude-3-haiku': { costPerToken: 0.00000025, name: 'Claude 3 Haiku', quality: 'low', speed: 'fastest' },
    };

    models.forEach((data, model) => {
      this.modelCosts.set(model, data);
    });
  }

  /**
   * Recommend most cost-effective model
   */
  recommendModel(requirements) {
    let bestModel = null;
    let bestScore = -Infinity;

    this.modelCosts.forEach((data, model) => {
      let score = 0;

      // Quality preference (0-40 points)
      if (requirements.qualityLevel === 'high' && data.quality === 'high') score += 40;
      else if (requirements.qualityLevel === 'medium' && data.quality === 'medium') score += 25;
      else if (requirements.qualityLevel === 'low' && data.quality === 'low') score += 20;

      // Speed preference (0-30 points)
      if (requirements.speedRequired === 'fast' && data.speed === 'fast') score += 30;
      else if (requirements.speedRequired === 'medium' && data.speed === 'medium') score += 20;

      // Cost efficiency (0-30 points)
      const costScore = (1 - data.costPerToken * 1000000) * 30;
      score += Math.max(0, costScore);

      if (score > bestScore) {
        bestScore = score;
        bestModel = { model, data, score: score.toFixed(2) };
      }
    });

    return bestModel;
  }

  /**
   * Calculate cost for a request
   */
  calculateCost(model, inputTokens, outputTokens) {
    const modelData = this.modelCosts.get(model);
    if (!modelData) {
      throw new Error(`Unknown model: ${model}`);
    }

    const totalTokens = inputTokens + outputTokens;
    const cost = totalTokens * modelData.costPerToken;

    return {
      model,
      inputTokens,
      outputTokens,
      totalTokens,
      cost: parseFloat(cost.toFixed(6)),
      costPerThousandTokens: parseFloat((cost / totalTokens * 1000).toFixed(4)),
    };
  }

  /**
   * Compare costs between models
   */
  compareCosts(inputTokens, outputTokens) {
    const comparisons = [];

    this.modelCosts.forEach((data, model) => {
      const cost = this.calculateCost(model, inputTokens, outputTokens);
      comparisons.push(cost);
    });

    // Sort by cost
    comparisons.sort((a, b) => a.cost - b.cost);

    return {
      inputTokens,
      outputTokens,
      comparisons,
      cheapest: comparisons[0],
      mostExpensive: comparisons[comparisons.length - 1],
      potentialSavings: (comparisons[comparisons.length - 1].cost - comparisons[0].cost).toFixed(6),
    };
  }

  /**
   * Log usage and cost
   */
  recordUsage(model, inputTokens, outputTokens) {
    const cost = this.calculateCost(model, inputTokens, outputTokens);
    
    this.usageHistory.push({
      timestamp: new Date(),
      model,
      cost: cost.cost,
      tokens: cost.totalTokens,
    });

    return cost;
  }

  /**
   * Get total cost spent
   */
  getTotalCost(fromDate = null, toDate = null) {
    let filtered = this.usageHistory;

    if (fromDate) {
      filtered = filtered.filter(u => u.timestamp >= fromDate);
    }

    if (toDate) {
      filtered = filtered.filter(u => u.timestamp <= toDate);
    }

    const total = filtered.reduce((sum, u) => sum + u.cost, 0);
    const byModel = {};

    filtered.forEach(u => {
      if (!byModel[u.model]) {
        byModel[u.model] = { cost: 0, count: 0 };
      }
      byModel[u.model].cost += u.cost;
      byModel[u.model].count++;
    });

    return {
      totalCost: parseFloat(total.toFixed(6)),
      byModel,
      usageCount: filtered.length,
      dateRange: { fromDate, toDate },
    };
  }

  /**
   * Get optimization suggestions
   */
  getOptimizationSuggestions() {
    const suggestions = [];
    const totalCost = this.getTotalCost();

    if (totalCost.byModel) {
      Object.entries(totalCost.byModel).forEach(([model, data]) => {
        const cheaper = this.findCheaperAlternative(model);
        if (cheaper && cheaper.cost < this.modelCosts.get(model).costPerToken * 1000) {
          const potentialSavings = (this.modelCosts.get(model).costPerToken - cheaper.costPerToken) * data.count * 1000;
          suggestions.push({
            currentModel: model,
            suggestedModel: cheaper.model,
            potentialMonthlySavings: parseFloat(potentialSavings.toFixed(6)),
            reason: `${cheaper.model} is ${((1 - cheaper.costPerToken / this.modelCosts.get(model).costPerToken) * 100).toFixed(1)}% cheaper`,
          });
        }
      });
    }

    return suggestions;
  }

  /**
   * Find cheaper alternative model
   */
  findCheaperAlternative(currentModel) {
    const currentCost = this.modelCosts.get(currentModel);
    let cheapest = null;

    this.modelCosts.forEach((data, model) => {
      if (model !== currentModel && data.costPerToken < currentCost.costPerToken) {
        if (!cheapest || data.costPerToken < cheapest.costPerToken) {
          cheapest = { model, ...data };
        }
      }
    });

    return cheapest;
  }

  /**
   * Auto-optimize based on usage patterns
   */
  async autoOptimize() {
    const suggestions = this.getOptimizationSuggestions();
    const changes = [];

    for (const suggestion of suggestions) {
      changes.push({
        timestamp: new Date(),
        from: suggestion.currentModel,
        to: suggestion.suggestedModel,
        estimatedMonthlySavings: suggestion.potentialMonthlySavings,
        applied: true,
      });

      this.costSavingsLog.push(changes[changes.length - 1]);
      logger.info(`Model switch for cost optimization`, suggestion);
    }

    return {
      success: true,
      changesApplied: changes.length,
      changes,
      estimatedTotalSavings: changes.reduce((sum, c) => sum + c.estimatedMonthlySavings, 0),
    };
  }

  /**
   * Get cost trends
   */
  getCostTrends(days = 30) {
    const cutoffDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    const filtered = this.usageHistory.filter(u => u.timestamp >= cutoffDate);

    const trends = {};
    filtered.forEach(u => {
      const date = u.timestamp.toISOString().split('T')[0];
      if (!trends[date]) {
        trends[date] = { cost: 0, count: 0 };
      }
      trends[date].cost += u.cost;
      trends[date].count++;
    });

    return {
      periodDays: days,
      dailyTrends: trends,
      totalCost: filtered.reduce((sum, u) => sum + u.cost, 0).toFixed(6),
    };
  }
}

module.exports = new CostOptimizerService();
