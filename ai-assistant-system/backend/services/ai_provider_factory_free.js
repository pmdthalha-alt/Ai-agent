// ============================================
// UPDATED AI PROVIDER FACTORY
// Supports: OpenAI, Azure, Local LLM (Ollama)
// Default: Local LLM (FREE!)
// ============================================

const OpenAIProvider = require('./ai_providers/openai_provider');
const AzureOpenAIProvider = require('./ai_providers/azure_openai_provider');
const LocalLLMProvider = require('./ai_providers/local_llm_provider');
const { AIProviderError } = require('../utils/custom_errors');

class AIProviderFactory {
  constructor(config, logger) {
    this.config = config;
    this.logger = logger;
    this.providers = {};
    this.primaryProvider = null;
    this.fallbackProviders = [];

    // Initialize all available providers
    this.initializeProviders();

    if (!this.primaryProvider) {
      throw new Error('No AI providers configured!');
    }

    this.logger?.info('✅ AI Provider Factory initialized', {
      primary: this.primaryProvider,
      fallback: this.fallbackProviders,
    });
  }

  // Initialize all configured providers
  initializeProviders() {
    const { aiProvider, localLLM } = this.config;

    // Always add Local LLM (FREE!)
    if (localLLM?.enabled !== false) {
      try {
        this.providers['local-llm'] = new LocalLLMProvider(this.config, this.logger);
        this.logger?.info('✅ Local LLM Provider available (FREE!)');
      } catch (error) {
        this.logger?.warn('Local LLM Provider failed to initialize', error.message);
      }
    }

    // Add OpenAI if configured
    if (aiProvider?.openai?.enabled && aiProvider.openai.apiKey) {
      try {
        this.providers['openai'] = new OpenAIProvider(this.config, this.logger);
        this.logger?.info('✅ OpenAI Provider available');
      } catch (error) {
        this.logger?.warn('OpenAI Provider failed to initialize', error.message);
      }
    }

    // Add Azure OpenAI if configured
    if (aiProvider?.azure?.enabled && aiProvider.azure.apiKey) {
      try {
        this.providers['azure'] = new AzureOpenAIProvider(this.config, this.logger);
        this.logger?.info('✅ Azure OpenAI Provider available');
      } catch (error) {
        this.logger?.warn('Azure Provider failed to initialize', error.message);
      }
    }

    // Set primary provider (prefer local-llm, then openai, then azure)
    this.primaryProvider = aiProvider?.primary || 'local-llm';

    if (this.providers[this.primaryProvider]) {
      this.logger?.info(`🎯 Primary provider: ${this.primaryProvider}`);
    } else {
      // Fallback to first available provider
      const available = Object.keys(this.providers)[0];
      if (available) {
        this.primaryProvider = available;
        this.logger?.warn(`Primary provider not available, using: ${available}`);
      }
    }

    // Set fallback providers
    this.fallbackProviders = Object.keys(this.providers).filter(
      p => p !== this.primaryProvider
    );
  }

  // Get response from primary or fallback provider
  async generateResponse(messages, options = {}) {
    const { useProvider = this.primaryProvider } = options;

    try {
      // Try primary provider
      const provider = this.providers[useProvider];

      if (!provider) {
        throw new AIProviderError(
          `Provider "${useProvider}" not available`,
          useProvider
        );
      }

      this.logger?.debug(`Using ${useProvider} provider`);
      const response = await provider.generateResponse(messages, options);

      return response;
    } catch (error) {
      this.logger?.warn(`Provider ${useProvider} failed`, error.message);

      // Try fallback providers
      if (this.fallbackProviders.length > 0) {
        this.logger?.info('⚠️ Trying fallback providers...');

        for (const fallbackProvider of this.fallbackProviders) {
          try {
            this.logger?.info(`Attempting fallback: ${fallbackProvider}`);
            const response = await this.providers[fallbackProvider].generateResponse(
              messages,
              options
            );

            this.logger?.info(`✅ Fallback succeeded with ${fallbackProvider}`);
            return response;
          } catch (fallbackError) {
            this.logger?.warn(`Fallback ${fallbackProvider} also failed`, fallbackError.message);
            continue;
          }
        }
      }

      // All providers failed
      throw new AIProviderError(
        'All AI providers failed. Check logs for details.',
        'factory',
        {
          primaryError: error.message,
          availableProviders: Object.keys(this.providers),
          instructions: this.getSetupInstructions(),
        }
      );
    }
  }

  // Generate with automatic fallback
  async generateResponseWithFallback(messages, options = {}) {
    return this.generateResponse(messages, options);
  }

  // Switch provider
  switchProvider(provider) {
    if (!this.providers[provider]) {
      throw new AIProviderError(
        `Provider "${provider}" not available`,
        'factory'
      );
    }

    this.primaryProvider = provider;
    this.logger?.info(`✅ Switched to ${provider}`);

    return {
      provider: this.primaryProvider,
      info: this.providers[provider].getModelInfo(),
    };
  }

  // Get current provider info
  getCurrentProviderInfo() {
    const provider = this.providers[this.primaryProvider];

    if (!provider) {
      return { error: 'No provider available' };
    }

    return {
      current: this.primaryProvider,
      info: provider.getModelInfo(),
      available: Object.keys(this.providers),
      fallback: this.fallbackProviders,
    };
  }

  // Get all providers
  getAvailableProviders() {
    return Object.entries(this.providers).map(([name, provider]) => ({
      name,
      info: provider.getModelInfo(),
      current: name === this.primaryProvider,
    }));
  }

  // Count tokens
  countTokens(messages) {
    const provider = this.providers[this.primaryProvider];
    if (!provider) {
      throw new Error('No provider available');
    }

    return provider.countTokens(messages);
  }

  // Estimate cost
  estimateCost(inputTokens, outputTokens) {
    const provider = this.providers[this.primaryProvider];
    if (!provider) {
      throw new Error('No provider available');
    }

    return provider.estimateCost(inputTokens, outputTokens);
  }

  // Check provider health
  async checkProviderHealth() {
    const health = {};

    for (const [name, provider] of Object.entries(this.providers)) {
      try {
        if (provider.checkModelAvailable) {
          health[name] = await provider.checkModelAvailable();
        } else {
          health[name] = { status: 'ok' };
        }
      } catch (error) {
        health[name] = {
          status: 'error',
          error: error.message,
        };
      }
    }

    return health;
  }

  // Get setup instructions
  getSetupInstructions() {
    return {
      localLLM: {
        description: 'Free, runs on your machine',
        steps: [
          '1. Download Ollama: https://ollama.ai',
          '2. Install and run the application',
          '3. Open terminal and run: ollama serve',
          '4. In another terminal: ollama pull mistral',
          '5. System will automatically use it',
        ],
      },
      openai: {
        description: 'Paid API (GPT-4, GPT-3.5)',
        steps: [
          '1. Get API key from https://openai.com/api',
          '2. Set OPENAI_API_KEY in .env',
          '3. Set PRIMARY_AI_PROVIDER=openai',
          '4. Restart server',
        ],
      },
      azure: {
        description: 'Paid API (Azure OpenAI)',
        steps: [
          '1. Create Azure OpenAI resource',
          '2. Get endpoint and API key',
          '3. Set environment variables in .env',
          '4. Set PRIMARY_AI_PROVIDER=azure',
          '5. Restart server',
        ],
      },
    };
  }
}

module.exports = AIProviderFactory;
