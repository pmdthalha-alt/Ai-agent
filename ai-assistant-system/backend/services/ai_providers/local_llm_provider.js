// ============================================
// LOCAL LLM SERVICE
// Uses Ollama or local models - COMPLETELY FREE
// No API costs, runs on your own machine
// ============================================

const { AIProviderError, TimeoutError } = require('../utils/custom_errors');
const ErrorHandler = require('../utils/error_handler');
const TokenCounter = require('../utils/token_counter');

class LocalLLMProvider {
  constructor(config, logger) {
    this.config = config;
    this.logger = logger;
    
    // Local LLM settings
    this.ollamaUrl = config.localLLM?.ollamaUrl || 'http://localhost:11434';
    this.model = config.localLLM?.model || 'mistral'; // Free model
    this.timeout = config.api.requestTimeout;
    this.maxTokens = config.localLLM?.maxTokens || 2000;
    this.temperature = config.localLLM?.temperature || 0.7;

    this.logger?.info('✅ Local LLM Provider initialized', {
      ollamaUrl: this.ollamaUrl,
      model: this.model,
      maxTokens: this.maxTokens,
    });
  }

  // Generate response using local model
  async generateResponse(messages, options = {}) {
    const {
      temperature = this.temperature,
      maxTokens = this.maxTokens,
    } = options;

    try {
      const requestId = `local-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

      // Format messages for local model
      const prompt = this.formatPrompt(messages);

      this.logger?.debug('Local LLM API request', {
        requestId,
        model: this.model,
        promptLength: prompt.length,
      });

      const startTime = Date.now();
      const response = await this.makeRequest(prompt, temperature, maxTokens, { requestId });
      const responseTime = Date.now() - startTime;

      if (!response?.response) {
        throw new AIProviderError(
          'No response from local LLM',
          'local-llm',
          { response }
        );
      }

      // Estimate tokens (simple counting)
      const inputTokens = TokenCounter.countTokensRough(prompt);
      const outputTokens = TokenCounter.countTokensRough(response.response);

      const result = {
        content: response.response.trim(),
        model: this.model,
        provider: 'local-llm',
        tokens: {
          prompt: inputTokens,
          completion: outputTokens,
          total: inputTokens + outputTokens,
        },
        responseTime,
        cost: 0, // FREE! No API costs
      };

      this.logger?.debug('Local LLM response', {
        requestId,
        responseTime,
        tokens: result.tokens,
      });

      return result;
    } catch (error) {
      if (error instanceof AIProviderError) throw error;

      const message = ErrorHandler.getErrorMessage(error);
      throw new AIProviderError(
        `Local LLM error: ${message}`,
        'local-llm',
        { originalError: error.message }
      );
    }
  }

  // Make request to Ollama
  async makeRequest(prompt, temperature, maxTokens, options = {}) {
    const { requestId } = options;

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), this.timeout);

      const response = await fetch(`${this.ollamaUrl}/api/generate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: this.model,
          prompt,
          stream: false,
          temperature,
          num_predict: maxTokens,
          top_k: 40,
          top_p: 0.9,
        }),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        if (response.status === 404) {
          throw new AIProviderError(
            `Model "${this.model}" not found. Install with: ollama pull ${this.model}`,
            'local-llm',
            { instructions: `Run: ollama pull ${this.model}` }
          );
        }

        throw new AIProviderError(
          `Local LLM API error (${response.status})`,
          'local-llm',
          { statusCode: response.status }
        );
      }

      const data = await response.json();
      return data;
    } catch (error) {
      if (error instanceof AIProviderError) throw error;

      if (error.name === 'AbortError') {
        throw new TimeoutError('Local LLM request timeout');
      }

      // Check if Ollama is running
      if (error.message.includes('ECONNREFUSED')) {
        throw new AIProviderError(
          `Cannot connect to Ollama at ${this.ollamaUrl}. Make sure Ollama is running!`,
          'local-llm',
          {
            instructions: [
              '1. Download Ollama: https://ollama.ai',
              '2. Install and run it',
              '3. Run: ollama serve',
              `4. In another terminal: ollama pull ${this.model}`,
              '5. Try again',
            ],
          }
        );
      }

      throw error;
    }
  }

  // Format messages into prompt
  formatPrompt(messages) {
    let prompt = '';

    // System message
    const systemMsg = messages.find(m => m.role === 'system');
    if (systemMsg) {
      prompt += `System: ${systemMsg.content}\n\n`;
    }

    // Conversation history
    for (const msg of messages) {
      if (msg.role === 'system') continue;

      const role = msg.role === 'user' ? 'User' : 'Assistant';
      prompt += `${role}: ${msg.content}\n`;
    }

    prompt += 'Assistant: ';
    return prompt;
  }

  // Count tokens
  countTokens(messages) {
    const prompt = this.formatPrompt(messages);
    return TokenCounter.countTokensRough(prompt);
  }

  // Cost estimation (ZERO COST!)
  estimateCost(inputTokens, outputTokens) {
    return {
      inputCost: 0,
      outputCost: 0,
      totalCost: 0,
      model: this.model,
      provider: 'local-llm',
      note: '✅ FREE - Running locally, no API costs!',
    };
  }

  // Get model information
  getModelInfo() {
    return {
      provider: 'local-llm',
      model: this.model,
      type: 'open-source',
      maxTokens: this.maxTokens,
      temperature: this.temperature,
      cost: 'FREE ✅',
      capabilities: [
        'text-generation',
        'conversation',
        'code-generation',
        'multilingual',
      ],
      setup: 'Local installation (Ollama)',
      ollamaUrl: this.ollamaUrl,
    };
  }

  // Check if model is available
  async checkModelAvailable() {
    try {
      this.logger?.info(`Checking if model "${this.model}" is available...`);

      const response = await fetch(`${this.ollamaUrl}/api/tags`);
      const data = await response.json();

      const models = data.models || [];
      const modelAvailable = models.some(m => m.name.includes(this.model));

      if (!modelAvailable) {
        this.logger?.warn(`Model "${this.model}" not found. Available models:`, models);
        return {
          available: false,
          model: this.model,
          availableModels: models.map(m => m.name),
          instructions: `Install with: ollama pull ${this.model}`,
        };
      }

      this.logger?.info(`✅ Model "${this.model}" is available`);
      return {
        available: true,
        model: this.model,
        availableModels: models.map(m => m.name),
      };
    } catch (error) {
      this.logger?.error('Failed to check models', {
        error: error.message,
        instructions: 'Make sure Ollama is running (ollama serve)',
      });

      return {
        available: false,
        error: error.message,
        instructions: 'Ollama might not be running. Start it with: ollama serve',
      };
    }
  }
}

module.exports = LocalLLMProvider;
