// ============================================
// AI PROVIDER FACTORY
// Manages and routes to different AI providers
// ============================================

const OpenAIProvider = require('./ai_providers/openai_provider');
const AzureOpenAIProvider = require('./ai_providers/azure_openai_provider');
const { AIProviderError, ConfigurationError } = require('../utils/custom_errors');

class AIProviderFactory {
  constructor(config, logger) {
    this.config = config;
    this.logger = logger;
    this.providers = {};
    this.currentProvider = null;

    // Initialize available providers
    this.initializeProviders();
  }

  // Initialize all available providers
  initializeProviders() {
    try {
      // OpenAI Provider
      if (this.config.aiProvider.openai?.apiKey) {
        try {
          this.providers.openai = new OpenAIProvider(this.config, this.logger);
          this.logger?.info('✅ OpenAI provider initialized');
        } catch (error) {
          this.logger?.warn('⚠️  OpenAI provider initialization failed', {
            error: error.message,
          });
        }
      }

      // Azure OpenAI Provider
      if (this.config.aiProvider.azure?.apiKey && this.config.aiProvider.azure?.endpoint) {
        try {
          this.providers.azure = new AzureOpenAIProvider(this.config, this.logger);
          this.logger?.info('✅ Azure OpenAI provider initialized');
        } catch (error) {
          this.logger?.warn('⚠️  Azure OpenAI provider initialization failed', {
            error: error.message,
          });
        }
      }

      // Set primary provider
      const primaryProvider = this.config.aiProvider.primary;
      if (!this.providers[primaryProvider]) {
        throw new ConfigurationError(
          `Primary provider '${primaryProvider}' not configured or failed to initialize`
        );
      }

      this.currentProvider = primaryProvider;
      this.logger?.info(`🎯 Primary AI provider set to: ${primaryProvider}`);
    } catch (error) {
      this.logger?.error('Failed to initialize AI providers', {
        error: error.message,
      });
      throw error;
    }
  }

  // Get current provider
  getProvider(providerName = null) {
    const name = providerName || this.currentProvider;

    if (!this.providers[name]) {
      throw new AIProviderError(
        `Provider '${name}' is not available`,
        name,
        { available: Object.keys(this.providers) }
      );
    }

    return this.providers[name];
  }

  // Switch provider
  switchProvider(providerName) {
    if (!this.providers[providerName]) {
      throw new AIProviderError(
        `Provider '${providerName}' is not available`,
        providerName,
        { available: Object.keys(this.providers) }
      );
    }

    this.currentProvider = providerName;
    this.logger?.info(`Switched to provider: ${providerName}`);

    return {
      success: true,
      provider: providerName,
      info: this.getProvider().getModelInfo(),
    };
  }

  // Generate response (use current provider)
  async generateResponse(messages, options = {}) {
    try {
      const provider = this.getProvider();
      const response = await provider.generateResponse(messages, options);

      // Track usage
      await this.trackUsage(this.currentProvider, response);

      return response;
    } catch (error) {
      if (error instanceof AIProviderError) {
        // Try fallback provider if primary fails
        return await this.generateResponseWithFallback(messages, options, error);
      }
      throw error;
    }
  }

  // Generate response with fallback
  async generateResponseWithFallback(messages, options, primaryError) {
    const availableProviders = Object.keys(this.providers).filter(
      p => p !== this.currentProvider
    );

    for (const providerName of availableProviders) {
      try {
        this.logger?.warn(`Attempting fallback provider: ${providerName}`, {
          primaryProvider: this.currentProvider,
          primaryError: primaryError.message,
        });

        const provider = this.providers[providerName];
        const response = await provider.generateResponse(messages, options);

        // Track usage
        await this.trackUsage(providerName, response);

        this.logger?.info(`Fallback provider succeeded: ${providerName}`);

        return {
          ...response,
          usedFallback: true,
          fallbackProvider: providerName,
        };
      } catch (fallbackError) {
        this.logger?.warn(`Fallback provider ${providerName} also failed`, {
          error: fallbackError.message,
        });
      }
    }

    // All providers failed
    throw new AIProviderError(
      'All AI providers failed',
      this.currentProvider,
      {
        primaryError: primaryError.message,
        availableProviders,
      }
    );
  }

  // Track usage (for cost tracking, analytics)
  async trackUsage(providerName, response) {
    try {
      const tokens = response.tokens || {};
      this.logger?.debug('API usage tracked', {
        provider: providerName,
        tokens,
      });
    } catch (error) {
      this.logger?.warn('Failed to track API usage', { error: error.message });
    }
  }

  // Count tokens for messages
  countTokens(messages, providerName = null) {
    const provider = this.getProvider(providerName);
    return provider.countTokens(messages);
  }

  // Estimate cost
  estimateCost(inputTokens, outputTokens, providerName = null) {
    const provider = this.getProvider(providerName);
    return provider.estimateCost(inputTokens, outputTokens);
  }

  // Get available providers
  getAvailableProviders() {
    return Object.entries(this.providers).map(([name, provider]) => ({
      name,
      current: name === this.currentProvider,
      info: provider.getModelInfo(),
    }));
  }

  // Get current provider info
  getCurrentProviderInfo() {
    const provider = this.getProvider();
    return {
      name: this.currentProvider,
      ...provider.getModelInfo(),
    };
  }

  // List all configured providers
  listProviders() {
    return {
      available: this.getAvailableProviders(),
      current: this.currentProvider,
      primaryProvider: this.config.aiProvider.primary,
    };
  }

  // Check provider health
  async checkProviderHealth(providerName = null) {
    try {
      const provider = this.getProvider(providerName);

      // Try a simple request to check health
      const testMessage = [
        { role: 'user', content: 'Say hello' }
      ];

      const start = Date.now();
      await provider.generateResponse(testMessage, { maxTokens: 10 });
      const responseTime = Date.now() - start;

      return {
        healthy: true,
        provider: providerName || this.currentProvider,
        responseTime,
      };
    } catch (error) {
      return {
        healthy: false,
        provider: providerName || this.currentProvider,
        error: error.message,
      };
    }
  }

  // Get usage summary
  async getUsageSummary() {
    const providers = this.getAvailableProviders();

    return {
      currentProvider: this.currentProvider,
      availableProviders: providers,
      summary: 'Multiple AI provider integration with fallback support',
    };
  }
}

module.exports = AIProviderFactory;
