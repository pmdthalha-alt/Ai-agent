// ============================================
// AZURE OPENAI API PROVIDER
// Integration with Azure OpenAI
// ============================================

const { AIProviderError, TimeoutError } = require('../utils/custom_errors');
const ErrorHandler = require('../utils/error_handler');
const TokenCounter = require('../utils/token_counter');

class AzureOpenAIProvider {
  constructor(config, logger) {
    this.config = config;
    this.logger = logger;
    this.apiKey = config.azure.apiKey;
    this.endpoint = config.azure.endpoint;
    this.deploymentId = config.azure.deploymentId;
    this.modelName = config.azure.modelName || 'gpt-4';
    this.timeout = config.api.requestTimeout;
    this.apiVersion = '2023-05-15';

    if (!this.apiKey || !this.endpoint || !this.deploymentId) {
      throw new Error('Azure OpenAI configuration incomplete');
    }
  }

  // Generate response using Azure OpenAI
  async generateResponse(messages, options = {}) {
    const {
      temperature = 0.7,
      maxTokens = 2000,
      topP = 1,
      frequencyPenalty = 0,
      presencePenalty = 0,
    } = options;

    const requestBody = {
      messages,
      temperature,
      max_tokens: maxTokens,
      top_p: topP,
      frequency_penalty: frequencyPenalty,
      presence_penalty: presencePenalty,
    };

    try {
      const requestId = `azure-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

      this.logger?.debug('Azure OpenAI API request', {
        requestId,
        deployment: this.deploymentId,
        messageCount: messages.length,
      });

      const response = await this.makeRequest('/chat/completions', requestBody, { requestId });

      const completion = response.choices?.[0]?.message?.content;
      if (!completion) {
        throw new AIProviderError(
          'No completion in Azure OpenAI response',
          'azure-openai',
          { response }
        );
      }

      const result = {
        content: completion,
        model: this.modelName,
        deployment: this.deploymentId,
        tokens: {
          prompt: response.usage?.prompt_tokens || 0,
          completion: response.usage?.completion_tokens || 0,
          total: response.usage?.total_tokens || 0,
        },
        finishReason: response.choices?.[0]?.finish_reason,
      };

      this.logger?.debug('Azure OpenAI response', {
        requestId,
        ...result.tokens,
      });

      return result;
    } catch (error) {
      if (error instanceof AIProviderError) throw error;

      const message = ErrorHandler.getErrorMessage(error);
      throw new AIProviderError(
        `Azure OpenAI API error: ${message}`,
        'azure-openai',
        { originalError: error.message }
      );
    }
  }

  // Make HTTP request to Azure OpenAI
  async makeRequest(endpoint, body, options = {}) {
    const { requestId, retries = this.config.api.retryAttempts } = options;

    const makeReq = async (attempt = 1) => {
      try {
        const url = `${this.endpoint.replace(/\/$/, '')}/openai/deployments/${this.deploymentId}${endpoint}?api-version=${this.apiVersion}`;

        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), this.timeout);

        const response = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'api-key': this.apiKey,
            'User-Agent': 'AI-Assistant/1.0',
          },
          body: JSON.stringify(body),
          signal: controller.signal,
        });

        clearTimeout(timeoutId);

        const data = await response.json();

        if (!response.ok) {
          if (response.status === 429) {
            const retryAfter = parseInt(response.headers.get('retry-after')) || 60;
            throw new AIProviderError(
              'Rate limited by Azure OpenAI',
              'azure-openai',
              { retryAfter, attempt }
            );
          }

          throw new AIProviderError(
            data.error?.message || 'Azure OpenAI API error',
            'azure-openai',
            { statusCode: response.status, error: data.error }
          );
        }

        return data;
      } catch (error) {
        if (error instanceof AIProviderError) throw error;

        if (error.name === 'AbortError') {
          throw new TimeoutError('Azure OpenAI request timeout');
        }

        // Retry on transient errors
        if (attempt < retries && this.isRetryable(error)) {
          const delay = this.config.api.retryDelay * Math.pow(2, attempt - 1);

          this.logger?.warn(`Azure OpenAI request failed, retrying (attempt ${attempt}/${retries})`, {
            error: error.message,
            delay,
            requestId,
          });

          await new Promise(resolve => setTimeout(resolve, delay));
          return makeReq(attempt + 1);
        }

        throw error;
      }
    };

    return makeReq();
  }

  // Check if error is retryable
  isRetryable(error) {
    if (error instanceof AIProviderError && error.details?.statusCode === 400) {
      return false;
    }
    return true;
  }

  // Count tokens for messages
  countTokens(messages) {
    return TokenCounter.countOpenAIMessages(messages, this.modelName);
  }

  // Estimate cost for a request
  estimateCost(inputTokens, outputTokens) {
    // Azure pricing is typically different from OpenAI
    // Adjust these based on your Azure pricing
    const pricingPerModel = {
      'gpt-4': { input: 0.03, output: 0.06 },
      'gpt-4-32k': { input: 0.06, output: 0.12 },
      'gpt-35-turbo': { input: 0.0005, output: 0.0015 },
    };

    const pricing = pricingPerModel[this.modelName] || pricingPerModel['gpt-35-turbo'];

    return {
      inputCost: (inputTokens / 1000) * pricing.input,
      outputCost: (outputTokens / 1000) * pricing.output,
      totalCost: (inputTokens / 1000) * pricing.input + (outputTokens / 1000) * pricing.output,
      model: this.modelName,
      provider: 'azure-openai',
    };
  }

  // Get model information
  getModelInfo() {
    return {
      provider: 'azure-openai',
      model: this.modelName,
      deployment: this.deploymentId,
      type: this.modelName.includes('4') ? 'gpt-4' : 'gpt-35',
      capabilities: [
        'text-generation',
        'reasoning',
        'code-generation',
        'multilingual',
      ],
    };
  }
}

module.exports = AzureOpenAIProvider;
