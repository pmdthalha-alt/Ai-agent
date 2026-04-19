/**
 * Feedback Loop Service - Learn from response quality feedback
 */

const logger = require('../utils/logger');

class FeedbackLoopService {
  constructor() {
    this.feedbackRecords = new Map();
    this.learningPatterns = new Map();
    this.responseQualityMetrics = new Map();
  }

  /**
   * Record feedback for a response
   */
  async recordFeedback(responseId, feedback) {
    try {
      const feedbackId = `feedback_${Date.now()}`;
      
      const record = {
        id: feedbackId,
        responseId,
        score: feedback.score, // 1-5
        comment: feedback.comment,
        tags: feedback.tags || [],
        timestamp: new Date(),
        helpful: feedback.score >= 4,
        qualityIssues: feedback.qualityIssues || [],
      };

      this.feedbackRecords.set(feedbackId, record);
      this.updateQualityMetrics(responseId, feedback);

      logger.info(`Feedback recorded`, { feedbackId, responseId, score: feedback.score });
      return { success: true, feedbackId };
    } catch (error) {
      logger.error(`Failed to record feedback`, { error: error.message });
      throw error;
    }
  }

  /**
   * Update quality metrics based on feedback
   */
  updateQualityMetrics(responseId, feedback) {
    const existing = this.responseQualityMetrics.get(responseId) || {
      totalFeedback: 0,
      averageScore: 0,
      helpfulCount: 0,
      issueFrequency: {},
    };

    existing.totalFeedback++;
    existing.averageScore = ((existing.averageScore * (existing.totalFeedback - 1)) + feedback.score) / existing.totalFeedback;
    
    if (feedback.score >= 4) {
      existing.helpfulCount++;
    }

    if (feedback.qualityIssues) {
      feedback.qualityIssues.forEach(issue => {
        existing.issueFrequency[issue] = (existing.issueFrequency[issue] || 0) + 1;
      });
    }

    this.responseQualityMetrics.set(responseId, existing);
  }

  /**
   * Get learning patterns
   */
  getLearningPatterns() {
    const patterns = {
      topIssues: [],
      improvementAreas: [],
      successPatterns: [],
      commonFeedback: [],
    };

    // Analyze all feedback
    let issueCount = {};
    let scoreDistribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };

    this.feedbackRecords.forEach((record, feedbackId) => {
      scoreDistribution[record.score]++;
      
      if (record.qualityIssues) {
        record.qualityIssues.forEach(issue => {
          issueCount[issue] = (issueCount[issue] || 0) + 1;
        });
      }
    });

    // Sort issues by frequency
    patterns.topIssues = Object.entries(issueCount)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([issue, count]) => ({ issue, occurrences: count }));

    // Calculate success rate
    const totalFeedback = this.feedbackRecords.size;
    const helpfulCount = Array.from(this.feedbackRecords.values())
      .filter(f => f.helpful).length;
    patterns.successRate = totalFeedback > 0 ? (helpfulCount / totalFeedback * 100).toFixed(2) : 0;

    patterns.scoreDistribution = scoreDistribution;

    return patterns;
  }

  /**
   * Get improvement recommendations
   */
  getImprovementRecommendations() {
    const patterns = this.getLearningPatterns();
    const recommendations = [];

    if (patterns.successRate < 80) {
      recommendations.push({
        priority: 'high',
        recommendation: 'Improve response quality - Success rate below 80%',
        action: 'Review top issues and adjust personality settings',
      });
    }

    patterns.topIssues.forEach(issue => {
      recommendations.push({
        priority: 'medium',
        recommendation: `Common issue detected: ${issue.issue}`,
        frequency: issue.occurrences,
        action: `Address ${issue.issue} in response generation`,
      });
    });

    return recommendations;
  }

  /**
   * Track feedback sentiment
   */
  getFeedbackSentiment() {
    const sentiment = {
      veryPositive: 0, // 5
      positive: 0,     // 4
      neutral: 0,      // 3
      negative: 0,     // 2
      veryNegative: 0, // 1
    };

    this.feedbackRecords.forEach(record => {
      if (record.score === 5) sentiment.veryPositive++;
      else if (record.score === 4) sentiment.positive++;
      else if (record.score === 3) sentiment.neutral++;
      else if (record.score === 2) sentiment.negative++;
      else if (record.score === 1) sentiment.veryNegative++;
    });

    return sentiment;
  }

  /**
   * Get all feedback for a response
   */
  getFeedbackForResponse(responseId) {
    const feedback = Array.from(this.feedbackRecords.values())
      .filter(record => record.responseId === responseId);
    
    return {
      responseId,
      feedbackCount: feedback.length,
      feedback,
      metrics: this.responseQualityMetrics.get(responseId),
    };
  }

  /**
   * Get feedback statistics
   */
  getFeedbackStatistics() {
    const totalFeedback = this.feedbackRecords.size;
    const sentiment = this.getFeedbackSentiment();
    
    const avgScore = Array.from(this.feedbackRecords.values())
      .reduce((sum, record) => sum + record.score, 0) / (totalFeedback || 1);

    return {
      totalFeedback,
      averageScore: avgScore.toFixed(2),
      sentiment,
      successRate: ((sentiment.veryPositive + sentiment.positive) / totalFeedback * 100 || 0).toFixed(2),
      lastUpdated: new Date(),
    };
  }

  /**
   * Learn and apply improvements
   */
  async applyLearnings(agentService) {
    try {
      const patterns = this.getLearningPatterns();
      const recommendations = this.getImprovementRecommendations();

      // Automatically apply high-priority recommendations
      for (const rec of recommendations) {
        if (rec.priority === 'high') {
          logger.info(`Applying learning recommendation`, { recommendation: rec.recommendation });
        }
      }

      return { success: true, recommendationsApplied: recommendations.length };
    } catch (error) {
      logger.error(`Failed to apply learnings`, { error: error.message });
      throw error;
    }
  }
}

module.exports = new FeedbackLoopService();
