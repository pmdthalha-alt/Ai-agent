// ============================================
// API COST TRACKER
// Track and monitor API spending
// ============================================

const { readCollection, writeCollection } = require('../database/jsonStore');
const TokenCounter = require('../utils/token_counter');

class CostTracker {
  constructor(config, logger) {
    this.config = config;
    this.logger = logger;
    this.maxMonthlyCost = config.api.maxMonthlyCost;
    this.warnThreshold = config.api.warnAtCostPercentage;
  }

  // Record API usage
  async recordApiCall(userId, model, inputTokens, outputTokens, cost) {
    try {
      const now = new Date();
      const year = now.getFullYear();
      const month = String(now.getMonth() + 1).padStart(2, '0');
      const periodKey = `${year}-${month}`;

      const apiUsage = await readCollection('api_usage');
      
      if (!apiUsage[userId]) {
        apiUsage[userId] = {};
      }

      if (!apiUsage[userId][periodKey]) {
        apiUsage[userId][periodKey] = {
          calls: 0,
          inputTokens: 0,
          outputTokens: 0,
          totalTokens: 0,
          totalCost: 0,
          byModel: {},
          firstCall: now,
          lastCall: now,
        };
      }

      const period = apiUsage[userId][periodKey];
      
      period.calls++;
      period.inputTokens += inputTokens;
      period.outputTokens += outputTokens;
      period.totalTokens += inputTokens + outputTokens;
      period.totalCost += cost;
      period.lastCall = now;

      if (!period.byModel[model]) {
        period.byModel[model] = {
          calls: 0,
          tokens: 0,
          cost: 0,
        };
      }

      period.byModel[model].calls++;
      period.byModel[model].tokens += inputTokens + outputTokens;
      period.byModel[model].cost += cost;

      await writeCollection('api_usage', apiUsage);

      // Check if warning threshold exceeded
      const percentageUsed = (period.totalCost / this.maxMonthlyCost) * 100;
      
      if (percentageUsed > this.warnThreshold) {
        this.logger?.warn('API cost threshold exceeded', {
          userId,
          period: periodKey,
          spent: period.totalCost,
          limit: this.maxMonthlyCost,
          percentage: Math.round(percentageUsed),
        });
      }

      return {
        success: true,
        period: periodKey,
        spent: period.totalCost,
        remaining: this.maxMonthlyCost - period.totalCost,
      };
    } catch (error) {
      this.logger?.error('Failed to record API usage', { error: error.message });
      return { success: false, error: error.message };
    }
  }

  // Get current usage
  async getCurrentUsage(userId) {
    try {
      const now = new Date();
      const year = now.getFullYear();
      const month = String(now.getMonth() + 1).padStart(2, '0');
      const periodKey = `${year}-${month}`;

      const apiUsage = await readCollection('api_usage');
      
      if (!apiUsage[userId]?.[periodKey]) {
        return {
          calls: 0,
          tokens: 0,
          cost: 0,
          spent: 0,
          remaining: this.maxMonthlyCost,
          percentageUsed: 0,
          period: periodKey,
        };
      }

      const period = apiUsage[userId][periodKey];
      const percentageUsed = (period.totalCost / this.maxMonthlyCost) * 100;

      return {
        calls: period.calls,
        tokens: period.totalTokens,
        cost: period.totalCost,
        spent: period.totalCost,
        remaining: this.maxMonthlyCost - period.totalCost,
        percentageUsed: Math.round(percentageUsed),
        period: periodKey,
        byModel: period.byModel,
        firstCall: period.firstCall,
        lastCall: period.lastCall,
      };
    } catch (error) {
      this.logger?.error('Failed to get user usage', { error: error.message });
      return null;
    }
  }

  // Get all usage statistics
  async getAllUsageStats() {
    try {
      const apiUsage = await readCollection('api_usage');
      const stats = {
        totalUsers: Object.keys(apiUsage).length,
        totalCalls: 0,
        totalTokens: 0,
        totalCost: 0,
        byModel: {},
        byUser: {},
      };

      for (const [userId, periods] of Object.entries(apiUsage)) {
        let userCost = 0;
        let userCalls = 0;

        for (const period of Object.values(periods)) {
          stats.totalCalls += period.calls;
          stats.totalTokens += period.totalTokens;
          stats.totalCost += period.totalCost;
          userCost += period.totalCost;
          userCalls += period.calls;

          for (const [model, modelData] of Object.entries(period.byModel)) {
            if (!stats.byModel[model]) {
              stats.byModel[model] = { calls: 0, tokens: 0, cost: 0 };
            }
            stats.byModel[model].calls += modelData.calls;
            stats.byModel[model].tokens += modelData.tokens;
            stats.byModel[model].cost += modelData.cost;
          }
        }

        stats.byUser[userId] = {
          calls: userCalls,
          cost: userCost,
          percentage: (userCost / stats.totalCost) * 100,
        };
      }

      return stats;
    } catch (error) {
      this.logger?.error('Failed to get usage stats', { error: error.message });
      return null;
    }
  }

  // Check if user exceeded budget
  async checkBudgetExceeded(userId) {
    try {
      const usage = await this.getCurrentUsage(userId);
      
      return {
        exceeded: usage.spent >= this.maxMonthlyCost,
        spent: usage.spent,
        limit: this.maxMonthlyCost,
        remaining: usage.remaining,
        percentageUsed: usage.percentageUsed,
      };
    } catch (error) {
      this.logger?.error('Failed to check budget', { error: error.message });
      return { exceeded: false, error: error.message };
    }
  }

  // Get cost breakdown by model
  async getCostBreakdown(userId) {
    try {
      const usage = await this.getCurrentUsage(userId);
      
      if (!usage.byModel) {
        return [];
      }

      const breakdown = Object.entries(usage.byModel).map(([model, data]) => ({
        model,
        calls: data.calls,
        tokens: data.tokens,
        cost: data.cost,
        percentage: (data.cost / usage.cost) * 100,
      }));

      return breakdown.sort((a, b) => b.cost - a.cost);
    } catch (error) {
      this.logger?.error('Failed to get cost breakdown', { error: error.message });
      return [];
    }
  }

  // Estimate cost for upcoming request
  async estimateCost(model, messageCount, averageMessageLength = 100) {
    const estimatedTokens = messageCount * (averageMessageLength / 4) * 1.2; // 20% margin
    const costEst = TokenCounter.estimateApiCost(estimatedTokens, estimatedTokens * 0.5, model);
    
    return {
      model,
      estimatedInputTokens: Math.round(estimatedTokens),
      estimatedOutputTokens: Math.round(estimatedTokens * 0.5),
      estimatedCost: costEst.totalCost,
      formatted: TokenCounter.formatCost(costEst.totalCost),
    };
  }

  // Get spending trend
  async getSpendingTrend(userId, months = 3) {
    try {
      const apiUsage = await readCollection('api_usage');
      const userUsage = apiUsage[userId] || {};
      const trend = [];

      for (let i = months - 1; i >= 0; i--) {
        const date = new Date();
        date.setMonth(date.getMonth() - i);
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const periodKey = `${year}-${month}`;

        const period = userUsage[periodKey] || {
          calls: 0,
          totalTokens: 0,
          totalCost: 0,
        };

        trend.push({
          period: periodKey,
          calls: period.calls,
          tokens: period.totalTokens,
          cost: period.totalCost,
        });
      }

      return trend;
    } catch (error) {
      this.logger?.error('Failed to get spending trend', { error: error.message });
      return [];
    }
  }

  // Format cost for display
  formatCost(cost) {
    return TokenCounter.formatCost(cost);
  }

  // Get cost report
  async generateReport(userId) {
    try {
      const usage = await this.getCurrentUsage(userId);
      const breakdown = await this.getCostBreakdown(userId);
      const trend = await this.getSpendingTrend(userId, 6);

      return {
        currentPeriod: usage.period,
        totalSpent: usage.cost,
        remaining: usage.remaining,
        percentageUsed: usage.percentageUsed,
        limit: this.maxMonthlyCost,
        totalCalls: usage.calls,
        totalTokens: usage.tokens,
        byModel: breakdown,
        trend: trend,
        status: usage.cost >= this.maxMonthlyCost ? 'exceeded' : 
                usage.percentageUsed > this.warnThreshold ? 'warning' : 'normal',
      };
    } catch (error) {
      this.logger?.error('Failed to generate report', { error: error.message });
      return null;
    }
  }
}

module.exports = CostTracker;
