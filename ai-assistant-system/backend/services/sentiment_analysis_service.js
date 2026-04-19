/**
 * Sentiment Analysis Service - Detect tone and emotion in messages
 */

const logger = require('../utils/logger');

class SentimentAnalysisService {
  constructor() {
    this.sentimentScores = new Map();
    this.emotionDetection = new Map();
    this.conversationSentiments = new Map();
    this.sentimentTrends = [];
  }

  /**
   * Analyze sentiment of a message
   */
  async analyzeSentiment(messageId, text) {
    try {
      const sentiment = this.detectSentiment(text);
      const emotions = this.detectEmotions(text);
      const tone = this.detectTone(text);

      const analysis = {
        messageId,
        text: text.substring(0, 100),
        sentiment,
        emotions,
        tone,
        analyzedAt: new Date(),
        confidence: this.calculateConfidence(sentiment, emotions),
      };

      this.sentimentScores.set(messageId, sentiment);
      this.emotionDetection.set(messageId, emotions);

      logger.info(`Sentiment analyzed`, { messageId, sentiment: sentiment.label });
      return analysis;
    } catch (error) {
      logger.error(`Failed to analyze sentiment`, { error: error.message });
      throw error;
    }
  }

  /**
   * Detect sentiment polarity
   */
  detectSentiment(text) {
    const positiveWords = ['good', 'great', 'excellent', 'love', 'wonderful', 'amazing', 'perfect', 'happy', 'glad'];
    const negativeWords = ['bad', 'terrible', 'awful', 'hate', 'horrible', 'worst', 'angry', 'sad', 'disappointed'];

    const lowerText = text.toLowerCase();
    let score = 0;

    positiveWords.forEach(word => {
      if (lowerText.includes(word)) score += 1;
    });

    negativeWords.forEach(word => {
      if (lowerText.includes(word)) score -= 1;
    });

    // Normalize to -1 to 1
    const normalized = Math.max(-1, Math.min(1, score / 5));

    return {
      score: parseFloat(normalized.toFixed(2)),
      label: this.classifySentiment(normalized),
      positiveCount: positiveWords.reduce((count, word) => 
        count + (lowerText.includes(word) ? 1 : 0), 0),
      negativeCount: negativeWords.reduce((count, word) =>
        count + (lowerText.includes(word) ? 1 : 0), 0),
    };
  }

  /**
   * Classify sentiment label
   */
  classifySentiment(score) {
    if (score > 0.5) return 'very positive';
    if (score > 0.1) return 'positive';
    if (score < -0.5) return 'very negative';
    if (score < -0.1) return 'negative';
    return 'neutral';
  }

  /**
   * Detect emotions in text
   */
  detectEmotions(text) {
    const emotions = {
      joy: 0,
      sadness: 0,
      anger: 0,
      fear: 0,
      surprise: 0,
      disgust: 0,
    };

    const emotionWords = {
      joy: ['happy', 'excited', 'wonderful', 'great', 'love'],
      sadness: ['sad', 'miserable', 'depressed', 'unhappy', 'terrible'],
      anger: ['angry', 'furious', 'rage', 'hate', 'annoyed'],
      fear: ['afraid', 'scared', 'worried', 'nervous', 'anxious'],
      surprise: ['surprised', 'shocked', 'amazed', 'astonished', 'unexpected'],
      disgust: ['disgusting', 'gross', 'repulsed', 'yuck', 'revolting'],
    };

    const lowerText = text.toLowerCase();

    Object.entries(emotionWords).forEach(([emotion, words]) => {
      words.forEach(word => {
        if (lowerText.includes(word)) {
          emotions[emotion]++;
        }
      });
    });

    // Find dominant emotion
    const dominant = Object.entries(emotions)
      .reduce((max, [emotion, count]) =>
        count > emotions[max[0]] ? [emotion, count] : max
      )[0];

    return {
      scores: emotions,
      dominantEmotion: dominant,
      hasEmotions: Object.values(emotions).some(count => count > 0),
    };
  }

  /**
   * Detect tone
   */
  detectTone(text) {
    const hasExclamation = text.includes('!');
    const hasQuestion = text.includes('?');
    const hasCapitals = /[A-Z]{2,}/.test(text);
    const length = text.length;

    let tone = 'neutral';

    if (hasCapitals && hasExclamation) {
      tone = 'emphatic';
    } else if (hasQuestion) {
      tone = 'inquisitive';
    } else if (hasExclamation) {
      tone = 'enthusiastic';
    } else if (length < 20) {
      tone = 'brief';
    } else if (length > 200) {
      tone = 'detailed';
    }

    return {
      label: tone,
      hasEmphasis: hasCapitals,
      hasQuestions: hasQuestion,
      hasExclamations: hasExclamation,
    };
  }

  /**
   * Calculate confidence score
   */
  calculateConfidence(sentiment, emotions) {
    const sentimentConfidence = Math.abs(sentiment.score) * 0.5;
    const emotionConfidence = (Object.values(emotions.scores).reduce((a, b) => a + b) / 6) * 0.5;
    return (sentimentConfidence + emotionConfidence).toFixed(2);
  }

  /**
   * Analyze conversation sentiment
   */
  async analyzeConversationSentiment(conversationId, messages) {
    try {
      const sentiments = [];
      
      for (const message of messages) {
        const analysis = await this.analyzeSentiment(message.id, message.text);
        sentiments.push(analysis);
      }

      const avgSentiment = sentiments.reduce((sum, s) => sum + s.sentiment.score, 0) / sentiments.length;
      
      const conversationAnalysis = {
        conversationId,
        messageCount: messages.length,
        averageSentiment: avgSentiment.toFixed(2),
        overallTone: this.classifySentiment(avgSentiment),
        sentiments,
        analyzedAt: new Date(),
      };

      this.conversationSentiments.set(conversationId, conversationAnalysis);
      return conversationAnalysis;
    } catch (error) {
      logger.error(`Failed to analyze conversation sentiment`, { error: error.message });
      throw error;
    }
  }

  /**
   * Get sentiment trends
   */
  getSentimentTrends(timeWindowDays = 7) {
    const cutoffDate = new Date(Date.now() - timeWindowDays * 24 * 60 * 60 * 1000);
    
    const trends = [];
    this.conversationSentiments.forEach((analysis, conversationId) => {
      if (analysis.analyzedAt >= cutoffDate) {
        trends.push({
          conversationId,
          sentiment: analysis.overallTone,
          score: analysis.averageSentiment,
          timestamp: analysis.analyzedAt,
        });
      }
    });

    return trends.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
  }

  /**
   * Get sentiment statistics
   */
  getSentimentStatistics() {
    const scores = Array.from(this.sentimentScores.values());
    
    if (scores.length === 0) {
      return {
        averageSentiment: 0,
        totalAnalyzed: 0,
        distribution: {},
      };
    }

    const avgScore = scores.reduce((sum, s) => sum + s.score, 0) / scores.length;
    
    const distribution = {
      positive: scores.filter(s => s.label === 'positive' || s.label === 'very positive').length,
      neutral: scores.filter(s => s.label === 'neutral').length,
      negative: scores.filter(s => s.label === 'negative' || s.label === 'very negative').length,
    };

    return {
      averageSentiment: avgScore.toFixed(2),
      totalAnalyzed: scores.length,
      distribution,
      percentages: {
        positive: ((distribution.positive / scores.length) * 100).toFixed(2),
        neutral: ((distribution.neutral / scores.length) * 100).toFixed(2),
        negative: ((distribution.negative / scores.length) * 100).toFixed(2),
      },
    };
  }
}

module.exports = new SentimentAnalysisService();
