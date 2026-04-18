/**
 * AI Engine Service
 * Integrates with OpenAI, Claude, or other AI providers
 * Handles message sending, response streaming, and token counting
 * 
 * Setup:
 * 1. Install: npm install openai
 * 2. Get API key from OpenAI (https://platform.openai.com/api-keys)
 * 3. Add to .env: OPENAI_API_KEY=sk-...
 */

const logger = require('../utils/logger');

class AIEngineService {
    constructor() {
        this.provider = process.env.AI_PROVIDER || 'openai'; // openai, claude, etc.
        this.apiKey = process.env.OPENAI_API_KEY || '';
        this.model = process.env.AI_MODEL || 'gpt-4-turbo'; // gpt-4, gpt-3.5-turbo, claude-3-opus
        this.maxTokens = parseInt(process.env.AI_MAX_TOKENS || '2000');
        this.temperature = parseFloat(process.env.AI_TEMPERATURE || '0.7');
        
        // Initialize client based on provider
        if (this.provider === 'openai' && this.apiKey) {
            try {
                const OpenAI = require('openai');
                this.client = new OpenAI({ apiKey: this.apiKey });
            } catch (error) {
                logger.warn('OpenAI library not installed. Install with: npm install openai');
                this.client = null;
            }
        }

        // Conversation context for multi-turn conversations
        this.conversationContexts = new Map();
        this.systemPrompts = this.initializeSystemPrompts();
    }

    /**
     * Initialize system prompts for different conversation types
     */
    initializeSystemPrompts() {
        return {
            default: `You are an AI assistant designed to be helpful, harmless, and honest. 
                      You provide accurate information and thoughtful responses to user questions.
                      You should be concise but thorough, and always maintain a friendly tone.`,
            
            code: `You are an expert programming assistant. You help with code writing, debugging, 
                   and technical questions. You provide clear code examples and explanations.
                   Always use proper syntax highlighting and best practices.`,
            
            creative: `You are a creative writing assistant. You help with storytelling, brainstorming, 
                       and creative projects. You encourage imagination and provide constructive feedback.`,
            
            tutor: `You are an educational tutor. You explain concepts clearly, provide examples, 
                    ask probing questions, and encourage learning. Adapt your explanations to the student's level.`,
            
            professional: `You are a professional business consultant. You provide strategic advice, 
                          help with decision-making, and offer professional insights. Be objective and data-driven.`
        };
    }

    /**
     * Send message and get AI response
     * @param {string} conversationId - Conversation ID
     * @param {Array} messages - Message history
     * @param {string} userMessage - Current user message
     * @param {Object} options - Additional options
     */
    async sendMessage(conversationId, messages, userMessage, options = {}) {
        try {
            if (!this.client) {
                return this.getMockResponse(userMessage);
            }

            const systemPrompt = options.systemPrompt || this.systemPrompts.default;
            
            // Build message history for context
            const messageHistory = messages.map(msg => ({
                role: msg.role === 'assistant' ? 'assistant' : 'user',
                content: msg.content
            }));

            // Add current message
            messageHistory.push({
                role: 'user',
                content: userMessage
            });

            logger.info(`Sending message to ${this.provider}: ${userMessage.substring(0, 50)}...`);

            if (this.provider === 'openai') {
                return await this.sendToOpenAI(systemPrompt, messageHistory, options);
            } else if (this.provider === 'claude') {
                return await this.sendToClaude(systemPrompt, messageHistory, options);
            } else {
                return this.getMockResponse(userMessage);
            }

        } catch (error) {
            logger.error(`AI Engine error: ${error.message}`);
            throw new Error(`Failed to get AI response: ${error.message}`);
        }
    }

    /**
     * Send message to OpenAI API
     */
    async sendToOpenAI(systemPrompt, messages, options) {
        try {
            const response = await this.client.chat.completions.create({
                model: options.model || this.model,
                messages: [
                    {
                        role: 'system',
                        content: systemPrompt
                    },
                    ...messages
                ],
                temperature: options.temperature || this.temperature,
                max_tokens: options.maxTokens || this.maxTokens,
                top_p: 0.9,
                presence_penalty: 0.6,
                frequency_penalty: 0.5,
                stream: false
            });

            const aiResponse = response.choices[0]?.message?.content || '';
            const tokensUsed = response.usage?.total_tokens || 0;

            logger.info(`OpenAI response: ${aiResponse.substring(0, 50)}...`);

            return {
                success: true,
                response: aiResponse,
                tokensUsed: tokensUsed,
                model: response.model,
                provider: 'openai',
                metadata: {
                    promptTokens: response.usage?.prompt_tokens,
                    completionTokens: response.usage?.completion_tokens,
                    totalTokens: tokensUsed
                }
            };

        } catch (error) {
            logger.error(`OpenAI API error: ${error.message}`);
            throw error;
        }
    }

    /**
     * Send message to Claude API (Anthropic)
     * Placeholder for future implementation
     */
    async sendToClaude(systemPrompt, messages, options) {
        // TODO: Implement Claude integration
        // Requires: npm install @anthropic-ai/sdk
        logger.warn('Claude integration not yet implemented');
        return this.getMockResponse(messages[messages.length - 1].content);
    }

    /**
     * Get mock AI response for testing
     */
    getMockResponse(userMessage) {
        // Generate contextual mock responses for testing
        const mockResponses = {
            hello: 'Hello! How can I help you today?',
            how: 'I\'m doing well, thank you for asking! How can I assist you?',
            help: 'I can help with a wide range of topics. What would you like assistance with?',
            code: 'I can help with coding questions. What programming language or topic are you interested in?',
            default: 'That\'s an interesting question. Could you provide more details so I can give you a better answer?'
        };

        const lowerMessage = userMessage.toLowerCase();
        let response = mockResponses.default;

        if (lowerMessage.includes('hello') || lowerMessage.includes('hi')) {
            response = mockResponses.hello;
        } else if (lowerMessage.includes('how are you')) {
            response = mockResponses.how;
        } else if (lowerMessage.includes('help')) {
            response = mockResponses.help;
        } else if (lowerMessage.includes('code') || lowerMessage.includes('program')) {
            response = mockResponses.code;
        }

        logger.info(`Using mock response: ${response.substring(0, 50)}...`);

        return {
            success: true,
            response: response,
            tokensUsed: this.estimateTokens(userMessage + response),
            model: 'mock',
            provider: 'mock',
            metadata: {
                isMockResponse: true,
                note: 'Set OPENAI_API_KEY environment variable to use real AI'
            }
        };
    }

    /**
     * Estimate token count (rough estimate)
     * Actual tokenization requires: npm install js-tiktoken
     */
    estimateTokens(text) {
        // Rough estimate: ~4 characters per token
        return Math.ceil(text.length / 4);
    }

    /**
     * Stream AI response (for real-time updates)
     */
    async streamMessage(conversationId, messages, userMessage, onChunk, options = {}) {
        try {
            if (!this.client) {
                // Mock streaming response
                const mockResponse = this.getMockResponse(userMessage);
                const words = mockResponse.response.split(' ');
                
                for (const word of words) {
                    onChunk(word + ' ');
                    await new Promise(resolve => setTimeout(resolve, 50));
                }

                return mockResponse;
            }

            if (this.provider !== 'openai') {
                return await this.sendMessage(conversationId, messages, userMessage, options);
            }

            const systemPrompt = options.systemPrompt || this.systemPrompts.default;
            const messageHistory = messages.map(msg => ({
                role: msg.role === 'assistant' ? 'assistant' : 'user',
                content: msg.content
            }));

            messageHistory.push({
                role: 'user',
                content: userMessage
            });

            let fullResponse = '';
            let totalTokens = 0;

            const stream = await this.client.chat.completions.create({
                model: options.model || this.model,
                messages: [
                    {
                        role: 'system',
                        content: systemPrompt
                    },
                    ...messageHistory
                ],
                temperature: options.temperature || this.temperature,
                max_tokens: options.maxTokens || this.maxTokens,
                stream: true
            });

            for await (const chunk of stream) {
                const content = chunk.choices[0]?.delta?.content || '';
                if (content) {
                    fullResponse += content;
                    onChunk(content);
                }
            }

            totalTokens = this.estimateTokens(userMessage + fullResponse);

            return {
                success: true,
                response: fullResponse,
                tokensUsed: totalTokens,
                model: options.model || this.model,
                provider: 'openai',
                metadata: {
                    streamed: true,
                    totalTokens: totalTokens
                }
            };

        } catch (error) {
            logger.error(`Stream error: ${error.message}`);
            throw error;
        }
    }

    /**
     * Generate conversation title from first message
     */
    async generateTitle(firstMessage) {
        try {
            if (!this.client) {
                // Mock title generation
                return firstMessage.substring(0, 60) + (firstMessage.length > 60 ? '...' : '');
            }

            const response = await this.client.chat.completions.create({
                model: this.model,
                messages: [
                    {
                        role: 'system',
                        content: 'Generate a brief, concise title (5-10 words) for a conversation based on the user\'s first message. Return only the title, nothing else.'
                    },
                    {
                        role: 'user',
                        content: firstMessage
                    }
                ],
                max_tokens: 20,
                temperature: 0.5
            });

            const title = response.choices[0]?.message?.content?.trim() || firstMessage.substring(0, 50);
            return title;

        } catch (error) {
            logger.error(`Title generation error: ${error.message}`);
            return firstMessage.substring(0, 50);
        }
    }

    /**
     * Check if AI is configured and available
     */
    isConfigured() {
        return this.client !== null && this.apiKey !== '';
    }

    /**
     * Get AI configuration info
     */
    getConfig() {
        return {
            provider: this.provider,
            model: this.model,
            maxTokens: this.maxTokens,
            temperature: this.temperature,
            isConfigured: this.isConfigured(),
            availableModels: this.getAvailableModels()
        };
    }

    /**
     * Get available models for the provider
     */
    getAvailableModels() {
        if (this.provider === 'openai') {
            return [
                'gpt-4-turbo',
                'gpt-4',
                'gpt-3.5-turbo',
                'gpt-3.5-turbo-16k'
            ];
        } else if (this.provider === 'claude') {
            return [
                'claude-3-opus',
                'claude-3-sonnet',
                'claude-3-haiku'
            ];
        }
        return [];
    }

    /**
     * Set system prompt type
     */
    setSystemPromptType(type) {
        return this.systemPrompts[type] || this.systemPrompts.default;
    }

    /**
     * Estimate cost of AI response
     */
    estimateCost(tokensUsed) {
        // OpenAI pricing (April 2024)
        const pricingPerMTok = {
            'gpt-4-turbo': { input: 0.01, output: 0.03 },
            'gpt-4': { input: 0.03, output: 0.06 },
            'gpt-3.5-turbo': { input: 0.0005, output: 0.0015 },
            'claude-3-opus': { input: 0.015, output: 0.075 },
            'claude-3-sonnet': { input: 0.003, output: 0.015 },
            'claude-3-haiku': { input: 0.00025, output: 0.00125 }
        };

        const pricing = pricingPerMTok[this.model] || { input: 0, output: 0 };
        // Rough estimate: 50% input, 50% output
        const estimatedCost = (tokensUsed / 1000000) * ((pricing.input + pricing.output) / 2);
        
        return {
            estimatedTokens: tokensUsed,
            estimatedCost: estimatedCost.toFixed(6),
            currency: 'USD'
        };
    }
}

module.exports = AIEngineService;
