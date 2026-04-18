/**
 * Chat Controller
 * Handles conversation and message management
 */

const AIEngineService = require('../services/ai_engine');
const logger = require('../utils/logger');

class ChatController {
    constructor() {
        this.aiEngine = new AIEngineService();
    }

    /**
     * GET /api/conversations
     * Get all conversations for user
     */
    async getConversations(req, res, db) {
        try {
            const userId = req.userId; // Set by auth middleware

            if (!userId) {
                res.writeHead(401, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({
                    success: false,
                    error: 'Unauthorized'
                }));
                return;
            }

            // Query database
            const conversations = await db.find('conversations', 
                { userId: userId }, 
                { sort: { updatedAt: -1 }, limit: 50 }
            );

            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify(conversations));

        } catch (error) {
            logger.error(`Get conversations error: ${error.message}`);
            res.writeHead(500, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({
                success: false,
                error: 'Internal server error'
            }));
        }
    }

    /**
     * POST /api/conversations
     * Create new conversation
     */
    async createConversation(req, res, db) {
        try {
            const userId = req.userId;
            const { title } = req.body;

            if (!userId) {
                res.writeHead(401, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({
                    success: false,
                    error: 'Unauthorized'
                }));
                return;
            }

            if (!title) {
                res.writeHead(400, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({
                    success: false,
                    error: 'Title is required'
                }));
                return;
            }

            // Create conversation in database
            const conversation = {
                userId: userId,
                title: title,
                description: null,
                isArchived: false,
                isPinned: false,
                createdAt: new Date(),
                updatedAt: new Date(),
                lastMessageAt: null
            };

            const result = await db.insertOne('conversations', conversation);

            res.writeHead(201, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({
                _id: result.insertedId,
                ...conversation
            }));

        } catch (error) {
            logger.error(`Create conversation error: ${error.message}`);
            res.writeHead(500, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({
                success: false,
                error: 'Internal server error'
            }));
        }
    }

    /**
     * DELETE /api/conversations/:id
     * Delete conversation
     */
    async deleteConversation(req, res, db) {
        try {
            const userId = req.userId;
            const conversationId = req.params.id;

            if (!userId) {
                res.writeHead(401, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({
                    success: false,
                    error: 'Unauthorized'
                }));
                return;
            }

            // Soft delete by marking as archived
            await db.updateOne('conversations', 
                { _id: conversationId, userId: userId },
                { isArchived: true }
            );

            // Delete all messages in conversation
            await db.deleteOne('messages', { conversationId: conversationId });

            logger.info(`Conversation deleted: ${conversationId}`);

            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({
                success: true,
                message: 'Conversation deleted'
            }));

        } catch (error) {
            logger.error(`Delete conversation error: ${error.message}`);
            res.writeHead(500, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({
                success: false,
                error: 'Internal server error'
            }));
        }
    }

    /**
     * POST /api/conversations/:id/pin
     * Pin/unpin conversation
     */
    async pinConversation(req, res, db) {
        try {
            const userId = req.userId;
            const conversationId = req.params.id;

            if (!userId) {
                res.writeHead(401, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({
                    success: false,
                    error: 'Unauthorized'
                }));
                return;
            }

            // Get current state and toggle
            const conversation = await db.findOne('conversations', 
                { _id: conversationId, userId: userId }
            );

            if (!conversation) {
                res.writeHead(404, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({
                    success: false,
                    error: 'Conversation not found'
                }));
                return;
            }

            const newPinnedState = !conversation.isPinned;
            await db.updateOne('conversations',
                { _id: conversationId },
                { isPinned: newPinnedState }
            );

            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({
                success: true,
                isPinned: newPinnedState
            }));

        } catch (error) {
            logger.error(`Pin conversation error: ${error.message}`);
            res.writeHead(500, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({
                success: false,
                error: 'Internal server error'
            }));
        }
    }

    /**
     * GET /api/conversations/:id/messages
     * Get messages for conversation
     */
    async getMessages(req, res, db) {
        try {
            const userId = req.userId;
            const conversationId = req.params.id;

            if (!userId) {
                res.writeHead(401, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({
                    success: false,
                    error: 'Unauthorized'
                }));
                return;
            }

            // Verify user owns this conversation
            const conversation = await db.findOne('conversations',
                { _id: conversationId, userId: userId }
            );

            if (!conversation) {
                res.writeHead(404, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({
                    success: false,
                    error: 'Conversation not found'
                }));
                return;
            }

            // Get messages
            const messages = await db.find('messages',
                { conversationId: conversationId },
                { sort: { createdAt: 1 }, limit: 1000 }
            );

            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify(messages));

        } catch (error) {
            logger.error(`Get messages error: ${error.message}`);
            res.writeHead(500, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({
                success: false,
                error: 'Internal server error'
            }));
        }
    }

    /**
     * POST /api/conversations/:id/messages
     * Send message and get AI response
     */
    async sendMessage(req, res, db) {
        try {
            const userId = req.userId;
            const conversationId = req.params.id;
            const { content, systemPrompt } = req.body;

            if (!userId) {
                res.writeHead(401, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({
                    success: false,
                    error: 'Unauthorized'
                }));
                return;
            }

            if (!content || !content.trim()) {
                res.writeHead(400, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({
                    success: false,
                    error: 'Message content is required'
                }));
                return;
            }

            // Verify conversation exists and belongs to user
            const conversation = await db.findOne('conversations',
                { _id: conversationId, userId: userId }
            );

            if (!conversation) {
                res.writeHead(404, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({
                    success: false,
                    error: 'Conversation not found'
                }));
                return;
            }

            // Get conversation history for context
            const messageHistory = await db.find('messages',
                { conversationId: conversationId },
                { sort: { createdAt: -1 }, limit: 10 }
            );

            // Reverse to get chronological order
            messageHistory.reverse();

            // Store user message
            const userMessage = {
                conversationId: conversationId,
                userId: userId,
                content: content,
                role: 'user',
                tokens: this.estimateTokens(content),
                createdAt: new Date()
            };

            await db.insertOne('messages', userMessage);

            logger.info(`User message sent: ${content.substring(0, 50)}...`);

            // Get AI response
            let aiResponse = null;
            let aiTokens = 0;

            try {
                const aiResult = await this.aiEngine.sendMessage(
                    conversationId,
                    messageHistory,
                    content,
                    { systemPrompt }
                );

                aiResponse = aiResult.response;
                aiTokens = aiResult.tokensUsed;

            } catch (aiError) {
                logger.error(`AI Engine error: ${aiError.message}`);
                // Use fallback response
                aiResponse = 'Sorry, I encountered an error processing your message. Please try again.';
                aiTokens = 50;
            }

            // Store AI response
            const assistantMessage = {
                conversationId: conversationId,
                userId: null, // AI doesn't have a user ID
                content: aiResponse,
                role: 'assistant',
                tokens: aiTokens,
                createdAt: new Date()
            };

            await db.insertOne('messages', assistantMessage);

            // Update conversation's last message time
            await db.updateOne('conversations',
                { _id: conversationId },
                { lastMessageAt: new Date() }
            );

            logger.info(`AI response generated: ${aiResponse.substring(0, 50)}...`);

            // Return response
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({
                success: true,
                message: userMessage,
                aiResponse: aiResponse,
                tokensUsed: aiTokens + this.estimateTokens(content),
                timestamp: new Date()
            }));

        } catch (error) {
            logger.error(`Send message error: ${error.message}`);
            res.writeHead(500, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({
                success: false,
                error: 'Internal server error'
            }));
        }
    }

    /**
     * DELETE /api/conversations/:id/messages/:messageId
     * Delete a message
     */
    async deleteMessage(req, res, db) {
        try {
            const userId = req.userId;
            const { id: conversationId, messageId } = req.params;

            if (!userId) {
                res.writeHead(401, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({
                    success: false,
                    error: 'Unauthorized'
                }));
                return;
            }

            // Verify conversation belongs to user
            const conversation = await db.findOne('conversations',
                { _id: conversationId, userId: userId }
            );

            if (!conversation) {
                res.writeHead(404, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({
                    success: false,
                    error: 'Conversation not found'
                }));
                return;
            }

            // Delete message
            await db.deleteOne('messages',
                { _id: messageId, conversationId: conversationId }
            );

            logger.info(`Message deleted: ${messageId}`);

            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({
                success: true,
                message: 'Message deleted'
            }));

        } catch (error) {
            logger.error(`Delete message error: ${error.message}`);
            res.writeHead(500, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({
                success: false,
                error: 'Internal server error'
            }));
        }
    }

    /**
     * PUT /api/conversations/:id/messages/:messageId
     * Edit a message
     */
    async editMessage(req, res, db) {
        try {
            const userId = req.userId;
            const { id: conversationId, messageId } = req.params;
            const { content } = req.body;

            if (!userId) {
                res.writeHead(401, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({
                    success: false,
                    error: 'Unauthorized'
                }));
                return;
            }

            if (!content || !content.trim()) {
                res.writeHead(400, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({
                    success: false,
                    error: 'Content is required'
                }));
                return;
            }

            // Verify conversation belongs to user
            const conversation = await db.findOne('conversations',
                { _id: conversationId, userId: userId }
            );

            if (!conversation) {
                res.writeHead(404, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({
                    success: false,
                    error: 'Conversation not found'
                }));
                return;
            }

            // Get message to verify it's a user message
            const message = await db.findOne('messages',
                { _id: messageId, conversationId: conversationId }
            );

            if (!message) {
                res.writeHead(404, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({
                    success: false,
                    error: 'Message not found'
                }));
                return;
            }

            if (message.role !== 'user') {
                res.writeHead(403, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({
                    success: false,
                    error: 'Can only edit user messages'
                }));
                return;
            }

            // Update message
            await db.updateOne('messages',
                { _id: messageId },
                { content: content, editedAt: new Date() }
            );

            logger.info(`Message edited: ${messageId}`);

            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({
                success: true,
                message: { ...message, content, editedAt: new Date() }
            }));

        } catch (error) {
            logger.error(`Edit message error: ${error.message}`);
            res.writeHead(500, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({
                success: false,
                error: 'Internal server error'
            }));
        }
    }

    /**
     * GET /api/conversations/:id
     * Get single conversation details
     */
    async getConversation(req, res, db) {
        try {
            const userId = req.userId;
            const conversationId = req.params.id;

            if (!userId) {
                res.writeHead(401, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({
                    success: false,
                    error: 'Unauthorized'
                }));
                return;
            }

            const conversation = await db.findOne('conversations',
                { _id: conversationId, userId: userId }
            );

            if (!conversation) {
                res.writeHead(404, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({
                    success: false,
                    error: 'Conversation not found'
                }));
                return;
            }

            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify(conversation));

        } catch (error) {
            logger.error(`Get conversation error: ${error.message}`);
            res.writeHead(500, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({
                success: false,
                error: 'Internal server error'
            }));
        }
    }

    /**
     * Helper: Estimate token count
     */
    estimateTokens(text) {
        // Rough estimate: ~4 characters per token
        return Math.ceil(text.length / 4);
    }
}

module.exports = ChatController;
