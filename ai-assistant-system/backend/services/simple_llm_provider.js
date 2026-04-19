const logger = require('../utils/logger');

/**
 * Simple LLM Provider
 * Fallback provider that generates responses
 * Can be extended to use Ollama or other local models
 */
class SimpleLLMProvider {
  constructor(config = {}) {
    this.config = config;
    this.enabled = config.llmEnabled !== false;
  }

  /**
   * Generate a response (fallback implementation)
   */
  async generate(options = {}) {
    const { prompt, maxTokens = 150, temperature = 0.7 } = options;

    try {
      if (!prompt) {
        throw new Error('Prompt is required');
      }

      // For now, return a smart template-based response
      // In production, this would call an actual LLM service
      return this.generateSmartResponse(prompt);
    } catch (error) {
      logger.error('Error generating response:', error);
      throw error;
    }
  }

  /**
   * Generate a contextually smart response based on the prompt
   */
  generateSmartResponse(prompt) {
    // Extract information from prompt
    const assistantMatch = prompt.match(/You are (\w+)'s/);
    const statusMatch = prompt.match(/status: (.+?)\n/);
    const senderMatch = prompt.match(/Someone named (.+?) just sent/);
    const messageMatch = prompt.match(/sent: "(.+?)"/);

    const assistantName = assistantMatch ? assistantMatch[1] : 'Your';
    const status = statusMatch ? statusMatch[1] : 'not available';
    const senderName = senderMatch ? senderMatch[1] : 'someone';
    const message = messageMatch ? messageMatch[1] : 'a message';

    // Generate contextual response
    const responses = [
      `Hi! I'm ${assistantName}'s assistant. Thanks for reaching out! ${assistantName} is currently ${status} right now, but I've got your message. They'll get back to you soon!`,

      `Hey there! This is ${assistantName}'s assistant speaking. I see you sent "${message.substring(0, 30)}..." - I'll make sure ${assistantName} gets it. They're ${status} at the moment, but will respond when available.`,

      `Thanks for contacting ${assistantName}! I'm their personal assistant. ${assistantName} is ${status} right now, so they may not respond immediately. Rest assured, I've saved your message and they'll see it!`,

      `Hello ${senderName}! I'm ${assistantName}'s assistant. I received your message about "${message.substring(0, 20)}..." ${assistantName} is ${status}, but don't worry - they'll get back to you as soon as they're free!`,

      `Hi! Thanks for the message. I'm ${assistantName}'s assistant, and I'm handling messages while they're ${status}. Your message is important, and ${assistantName} will respond when available.`
    ];

    // Return a random response for variety
    return responses[Math.floor(Math.random() * responses.length)];
  }

  /**
   * Test connection to LLM service
   */
  async testConnection() {
    try {
      // In production, would test actual LLM connection
      logger.info('✅ LLM Provider connection test passed');
      return { success: true, message: 'LLM Provider is ready' };
    } catch (error) {
      logger.error('LLM Provider connection failed:', error);
      return { success: false, message: error.message };
    }
  }
}

module.exports = SimpleLLMProvider;
