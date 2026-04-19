/**
 * Multi-Agent Brain System - Manage multiple AI personalities
 * Each agent has its own personality, tone, and communication style
 */

const logger = require('../utils/logger');

class MultiAgentBrain {
  constructor() {
    this.agents = new Map();
    this.activeAgent = null;
    this.agentProfiles = new Map();
    this.agentContexts = new Map();
    this.agentSwitchHistory = [];
  }

  /**
   * Create a new agent
   */
  async createAgent(agentConfig) {
    try {
      const agentId = `agent_${Date.now()}`;
      
      const agent = {
        id: agentId,
        name: agentConfig.name,
        description: agentConfig.description,
        personality: agentConfig.personality || {},
        tone: agentConfig.tone || 'professional',
        context: agentConfig.context || 'general',
        missionStatement: agentConfig.missionStatement,
        customPrompt: agentConfig.customPrompt,
        createdAt: new Date(),
        usageCount: 0,
        successRate: 100,
        avgResponseTime: 0,
      };

      this.agents.set(agentId, agent);
      this.agentProfiles.set(agentId, {
        learningData: [],
        feedback: [],
        responseHistory: [],
      });
      this.agentContexts.set(agentId, {
        conversationCount: 0,
        lastActive: null,
        activeWith: [],
      });

      logger.info(`Agent created: ${agent.name}`, { agentId });
      return { success: true, agent };
    } catch (error) {
      logger.error(`Failed to create agent`, { error: error.message });
      throw error;
    }
  }

  /**
   * Switch to an agent for specific context
   */
  async switchAgent(agentId, context) {
    try {
      const agent = this.agents.get(agentId);
      if (!agent) {
        throw new Error(`Agent not found: ${agentId}`);
      }

      const previousAgent = this.activeAgent;
      this.activeAgent = agentId;

      this.agentSwitchHistory.push({
        from: previousAgent,
        to: agentId,
        context,
        timestamp: new Date(),
      });

      logger.info(`Agent switched: ${agent.name}`, { agentId, context });
      return { success: true, agent, context };
    } catch (error) {
      logger.error(`Failed to switch agent`, { error: error.message });
      throw error;
    }
  }

  /**
   * Get active agent
   */
  getActiveAgent() {
    if (!this.activeAgent) {
      // Return default agent if none set
      const firstAgent = Array.from(this.agents.values())[0];
      return firstAgent || null;
    }
    return this.agents.get(this.activeAgent);
  }

  /**
   * Update agent personality
   */
  async updateAgentPersonality(agentId, personalityUpdate) {
    try {
      const agent = this.agents.get(agentId);
      if (!agent) {
        throw new Error(`Agent not found: ${agentId}`);
      }

      agent.personality = { ...agent.personality, ...personalityUpdate };
      agent.updatedAt = new Date();

      logger.info(`Agent personality updated`, { agentId });
      return { success: true, agent };
    } catch (error) {
      logger.error(`Failed to update agent personality`, { error: error.message });
      throw error;
    }
  }

  /**
   * Get all agents
   */
  getAllAgents() {
    return Array.from(this.agents.values());
  }

  /**
   * Delete an agent
   */
  async deleteAgent(agentId) {
    try {
      this.agents.delete(agentId);
      this.agentProfiles.delete(agentId);
      this.agentContexts.delete(agentId);

      if (this.activeAgent === agentId) {
        this.activeAgent = Array.from(this.agents.keys())[0] || null;
      }

      logger.info(`Agent deleted`, { agentId });
      return { success: true };
    } catch (error) {
      logger.error(`Failed to delete agent`, { error: error.message });
      throw error;
    }
  }

  /**
   * Route message to appropriate agent based on context
   */
  async routeToApproprateAgent(message, context) {
    const matchedAgent = this.findBestAgentForContext(context);
    if (matchedAgent) {
      await this.switchAgent(matchedAgent.id, context);
    }
    return this.getActiveAgent();
  }

  /**
   * Find best agent for given context
   */
  findBestAgentForContext(context) {
    let bestMatch = null;
    let bestScore = -1;

    this.agents.forEach((agent, agentId) => {
      const score = this.calculateContextMatch(agent, context);
      if (score > bestScore) {
        bestScore = score;
        bestMatch = agent;
      }
    });

    return bestMatch;
  }

  /**
   * Calculate how well an agent matches a context
   */
  calculateContextMatch(agent, context) {
    let score = 0;

    if (agent.context === context.type) score += 5;
    if (agent.tone === context.tone) score += 3;
    if (agent.context === 'general') score += 1;

    return score;
  }

  /**
   * Get agent performance metrics
   */
  getAgentMetrics(agentId) {
    const agent = this.agents.get(agentId);
    const profile = this.agentProfiles.get(agentId);
    const context = this.agentContexts.get(agentId);

    if (!agent) {
      throw new Error(`Agent not found: ${agentId}`);
    }

    return {
      agentId,
      name: agent.name,
      usageCount: agent.usageCount,
      successRate: agent.successRate,
      avgResponseTime: agent.avgResponseTime,
      conversationCount: context.conversationCount,
      feedbackCount: profile.feedback.length,
      averageFeedbackScore: this.calculateAverageFeedback(profile.feedback),
    };
  }

  /**
   * Calculate average feedback score
   */
  calculateAverageFeedback(feedback) {
    if (feedback.length === 0) return 0;
    const total = feedback.reduce((sum, f) => sum + (f.score || 0), 0);
    return (total / feedback.length).toFixed(2);
  }

  /**
   * Record agent usage
   */
  recordAgentUsage(agentId, metadata = {}) {
    const agent = this.agents.get(agentId);
    if (agent) {
      agent.usageCount++;
      agent.lastUsedAt = new Date();
    }
  }

  /**
   * Record feedback for agent
   */
  recordFeedback(agentId, feedback) {
    const profile = this.agentProfiles.get(agentId);
    if (profile) {
      profile.feedback.push({
        score: feedback.score,
        comment: feedback.comment,
        timestamp: new Date(),
      });
    }
  }
}

module.exports = new MultiAgentBrain();
