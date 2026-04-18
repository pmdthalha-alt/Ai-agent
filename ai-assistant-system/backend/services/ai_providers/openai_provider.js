// ============================================
// OPENAI API PROVIDER
// Integration with OpenAI GPT-4, GPT-3.5
// ============================================

const { AIProviderError, TimeoutError } = require('../utils/custom_errors');
const ErrorHandler = require('../utils/error_handler');
const TokenCounter = require('../utils/token_counter');

class OpenAIProvider {
  constructor(config, logger) {
    this.config = config;
    this.logger = logger;
    this.baseUrl = 'https://api.openai.com/v1';
    this.model = config.openai.model;
    this.apiKey = config.openai.apiKey;
    this.timeout = config.api.requestTimeout;
    
    if (!this.apiKey) {
      throw new Error('OpenAI API key not configured');
    }
  }

  // Generate response using OpenAI
  async generateResponse(messages, options = {}) {
    const {
      temperature = this.config.openai.temperature,
      maxTokens = this.config.openai.maxTokens,
      topP = 1,
      frequencyPenalty = 0,
      presencePenalty = 0,
      stream = false,
    } = options;

    const requestBody = {
      model: this.model,
      messages,
      temperature,
      max_tokens: maxTokens,
      top_p: topP,
      frequency_penalty: frequencyPenalty,
      presence_penalty: presencePenalty,
      stream,
    };

    try {
      // Add request ID for tracking
      const requestId = `openai-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
      
      this.logger?.debug('OpenAI API request', {
        requestId,
        model: this.model,
        messageCount: messages.length,
      });

      const response = await this.makeRequest('/chat/completions', requestBody, { requestId });

      // Extract response
      const completion = response.choices?.[0]?.message?.content;
      if (!completion) {
        throw new AIProviderError(
          'No completion in OpenAI response',
          'openai',
          { response }
        );
      }

      const result = {
        content: completion,
        model: response.model,
        tokens: {
          prompt: response.usage?.prompt_tokens || 0,
          completion: response.usage?.completion_tokens || 0,
          total: response.usage?.total_tokens || 0,
        },
        finishReason: response.choices?.[0]?.finish_reason,
      };

      this.logger?.debug('OpenAI API response', {
        requestId,
        ...result.tokens,
      });

      return result;
    } catch (error) {
      if (error instanceof AIProviderError) throw error;

      const message = ErrorHandler.getErrorMessage(error);
      throw new AIProviderError(
        `OpenAI API error: ${message}`,
        'openai',
        { originalError: error.message }
      );
    }
  }

  // Make HTTP request to OpenAI
  async makeRequest(endpoint, body, options = {}) {
    const { requestId, retries = this.config.api.retryAttempts } = options;

    const makeReq = async (attempt = 1) => {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), this.timeout);

        const response = await fetch(`${this.baseUrl}${endpoint}`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${this.apiKey}`,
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
              'Rate limited by OpenAI',
              'openai',
              { retryAfter, attempt }
            );
          }

          throw new AIProviderError(
            data.error?.message || 'OpenAI API error',
            'openai',
            { statusCode: response.status, error: data.error }
          );
        }

        return data;
      } catch (error) {
        if (error instanceof AIProviderError) throw error;

        if (error.name === 'AbortError') {
          throw new TimeoutError('OpenAI request timeout');
        }

        // Retry on transient errors
        if (attempt < retries && this.isRetryable(error)) {
          const delay = this.config.api.retryDelay * Math.pow(2, attempt - 1);
          
          this.logger?.warn(`OpenAI request failed, retrying (attempt ${attempt}/${retries})`, {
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
    // Don't retry validation errors
    if (error instanceof AIProviderError && error.details?.statusCode === 400) {
      return false;
    }

    // Retry on network errors, timeouts, 5xx
    return true;
  }

  // Count tokens for messages
  countTokens(messages) {
    return TokenCounter.countOpenAIMessages(messages, this.model);
  }

  // Estimate cost for a request
  estimateCost(inputTokens, outputTokens) {
    const pricingPerModel = {
      'gpt-4': { input: 0.03, output: 0.06 },
      'gpt-4-32k': { input: 0.06, output: 0.12 },
      'gpt-3.5-turbo': { input: 0.0005, output: 0.0015 },
    };

    const pricing = pricingPerModel[this.model] || pricingPerModel['gpt-3.5-turbo'];
    
    return {
      inputCost: (inputTokens / 1000) * pricing.input,
      outputCost: (outputTokens / 1000) * pricing.output,
      totalCost: (inputTokens / 1000) * pricing.input + (outputTokens / 1000) * pricing.output,
      model: this.model,
    };
  }

  // Get model information
  getModelInfo() {
    return {
      provider: 'openai',
      model: this.model,
      type: this.model.includes('4') ? 'gpt-4' : 'gpt-3.5',
      maxTokens: this.config.openai.maxTokens,
      temperature: this.config.openai.temperature,
      capabilities: [
        'text-generation',
        'reasoning',
        'code-generation',
        'multilingual',
      ],
    };
  }
}

module.exports = OpenAIProvider;
