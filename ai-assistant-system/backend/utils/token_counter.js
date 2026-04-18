// ============================================
// TOKEN COUNTER & ESTIMATOR
// Count tokens for different AI models
// ============================================

class TokenCounter {
  // Rough token counting (1 token ≈ 4 characters for English)
  static countTokensRough(text) {
    if (typeof text !== 'string') return 0;
    return Math.ceil(text.length / 4);
  }

  // Count tokens in OpenAI messages
  static countOpenAIMessages(messages, model = 'gpt-4') {
    let totalTokens = 0;

    // Add tokens for message format overhead
    const messagesOverhead = messages.length * 4;
    totalTokens += messagesOverhead;

    // Count tokens for each message
    messages.forEach(msg => {
      // Role tokens (user/assistant/system)
      totalTokens += 1;

      // Content tokens
      if (msg.content) {
        totalTokens += this.countTokensRough(msg.content);
      }

      // Name tokens (if present)
      if (msg.name) {
        totalTokens += 1;
      }
    });

    return totalTokens;
  }

  // Estimate tokens for a string
  static estimateTokens(text, model = 'gpt-4') {
    const baseTokens = this.countTokensRough(text);

    // Adjust based on model (rough estimates)
    const tokenMultipliers = {
      'gpt-4': 1,
      'gpt-4-32k': 1,
      'gpt-3.5-turbo': 1.1, // Slightly less efficient
      'gpt-3.5': 1.15,
    };

    const multiplier = tokenMultipliers[model] || 1;
    return Math.ceil(baseTokens * multiplier);
  }

  // Estimate cost for API call
  static estimateApiCost(inputTokens, outputTokens, model = 'gpt-4') {
    const pricing = {
      'gpt-4': {
        inputPrice: 0.03,      // $0.03 per 1K input tokens
        outputPrice: 0.06,     // $0.06 per 1K output tokens
      },
      'gpt-4-32k': {
        inputPrice: 0.06,
        outputPrice: 0.12,
      },
      'gpt-3.5-turbo': {
        inputPrice: 0.0005,
        outputPrice: 0.0015,
      },
      'gpt-3.5': {
        inputPrice: 0.0015,
        outputPrice: 0.002,
      },
    };

    const modelPricing = pricing[model] || pricing['gpt-3.5-turbo'];
    
    const inputCost = (inputTokens / 1000) * modelPricing.inputPrice;
    const outputCost = (outputTokens / 1000) * modelPricing.outputPrice;

    return {
      inputCost: Math.round(inputCost * 10000) / 10000,  // 4 decimal places
      outputCost: Math.round(outputCost * 10000) / 10000,
      totalCost: Math.round((inputCost + outputCost) * 10000) / 10000,
      model,
    };
  }

  // Check if tokens within limits
  static checkTokenLimits(tokens, model = 'gpt-4') {
    const limits = {
      'gpt-4': 8000,
      'gpt-4-32k': 32000,
      'gpt-3.5-turbo': 4000,
      'gpt-3.5': 4000,
    };

    const limit = limits[model] || 4000;
    
    return {
      tokens,
      limit,
      isWithinLimit: tokens < limit,
      percentageUsed: Math.round((tokens / limit) * 100),
      tokensRemaining: Math.max(0, limit - tokens),
    };
  }

  // Format tokens for display
  static formatTokens(count) {
    if (count < 1000) {
      return `${count} tokens`;
    }
    return `${(count / 1000).toFixed(1)}K tokens`;
  }

  // Format cost for display
  static formatCost(cost) {
    if (cost < 0.01) {
      return `$${(cost * 1000).toFixed(2)}m`;  // Millicents
    }
    if (cost < 1) {
      return `$${(cost * 100).toFixed(1)}¢`;   // Cents
    }
    return `$${cost.toFixed(4)}`;
  }

  // Get usage report
  static generateUsageReport(apiCalls) {
    if (!Array.isArray(apiCalls) || apiCalls.length === 0) {
      return {
        totalCalls: 0,
        totalInputTokens: 0,
        totalOutputTokens: 0,
        totalTokens: 0,
        totalCost: 0,
        averageCostPerCall: 0,
        mostExpensiveModel: null,
      };
    }

    const report = {
      totalCalls: apiCalls.length,
      totalInputTokens: 0,
      totalOutputTokens: 0,
      totalTokens: 0,
      totalCost: 0,
      costByModel: {},
      callsByModel: {},
    };

    apiCalls.forEach(call => {
      report.totalInputTokens += call.inputTokens || 0;
      report.totalOutputTokens += call.outputTokens || 0;
      report.totalCost += call.cost || 0;

      const model = call.model || 'unknown';
      report.costByModel[model] = (report.costByModel[model] || 0) + (call.cost || 0);
      report.callsByModel[model] = (report.callsByModel[model] || 0) + 1;
    });

    report.totalTokens = report.totalInputTokens + report.totalOutputTokens;
    report.averageCostPerCall = report.totalCost / report.totalCalls;
    report.mostExpensiveModel = Object.keys(report.costByModel).reduce(
      (max, model) => report.costByModel[model] > report.costByModel[max] ? model : max
    );

    return report;
  }
}

module.exports = TokenCounter;
