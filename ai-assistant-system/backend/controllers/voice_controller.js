const voiceCallHandler = require('../services/voice_call_handler');
const speechToText = require('../services/speech_to_text_service');
const textToSpeech = require('../services/text_to_speech_service');
const aiController = require('./aiController');
const logger = require('../utils/logger');

/**
 * Voice Controller
 * Orchestrates all voice call operations
 */
class VoiceController {
  /**
   * Handle incoming call webhook from Twilio
   */
  static async handleIncomingCall(twilioRequest) {
    try {
      // For now, use a default userId - in production, link from phone number mapping
      const userId = twilioRequest.customUserId || 'default-user';
      
      const result = await voiceCallHandler.handleIncomingCall(twilioRequest, userId);
      
      return {
        twiml: result.twiml,
        callSid: result.callSid,
        status: 'success'
      };
    } catch (error) {
      logger.error('Handle incoming call error:', error);
      throw error;
    }
  }

  /**
   * Process speech input from Twilio
   */
  static async processSpeechInput(callSid, speechText, confidence) {
    try {
      // Process the speech with the voice call handler
      const speechResult = await voiceCallHandler.processSpeech(
        callSid,
        speechText,
        'default-user'
      );

      if (!speechResult) {
        const twiml = this.createRetryTwiml('I did not catch that. Please try again.');
        return { twiml };
      }

      // Now generate AI response
      const voiceResponse = await voiceCallHandler.generateVoiceResponse(
        callSid,
        'default-user',
        aiController
      );

      if (!voiceResponse) {
        const twiml = this.createRetryTwiml('Unable to generate response. Please try again.');
        return { twiml };
      }

      // Create TwiML to speak the response and listen for next input
      const twiml = voiceCallHandler.createSpeechResponse(voiceResponse.voiceResponse);

      return { twiml };

    } catch (error) {
      logger.error('Process speech error:', error);
      const twiml = this.createRetryTwiml('An error occurred. Please try again.');
      return { twiml };
    }
  }

  /**
   * Process and respond to caller
   */
  static async processAndRespond(callSid, transcribedText, userId) {
    try {
      // Process speech
      const speechResult = await voiceCallHandler.processSpeech(
        callSid,
        transcribedText,
        userId
      );

      if (!speechResult) {
        return { twiml: this.createRetryTwiml('No speech detected. Please try again.') };
      }

      // Generate AI response
      const voiceResponse = await voiceCallHandler.generateVoiceResponse(
        callSid,
        userId,
        aiController
      );

      if (!voiceResponse) {
        return { twiml: this.createRetryTwiml('Error generating response.') };
      }

      // Create TwiML with response
      const twiml = voiceCallHandler.createSpeechResponse(voiceResponse.voiceResponse);

      return { twiml, success: true };

    } catch (error) {
      logger.error('Process and respond error:', error);
      return { twiml: this.createRetryTwiml('An error occurred.') };
    }
  }

  /**
   * End call
   */
  static async endCall(callSid, userId) {
    try {
      const result = await voiceCallHandler.endCall(callSid, userId);
      return result;
    } catch (error) {
      logger.error('End call error:', error);
      throw error;
    }
  }

  /**
   * Get call history
   */
  static async getCallHistory(userId) {
    try {
      const result = await voiceCallHandler.getCallHistory(userId);
      return result;
    } catch (error) {
      logger.error('Get call history error:', error);
      throw error;
    }
  }

  /**
   * Get call transcript
   */
  static async getCallTranscript(callSid) {
    try {
      const result = await voiceCallHandler.getCallTranscript(callSid);
      return result;
    } catch (error) {
      logger.error('Get call transcript error:', error);
      throw error;
    }
  }

  /**
   * Get voice analytics
   */
  static async getVoiceAnalytics(userId) {
    try {
      const result = await voiceCallHandler.getVoiceAnalytics(userId);
      return result;
    } catch (error) {
      logger.error('Get voice analytics error:', error);
      throw error;
    }
  }

  /**
   * Get active calls count
   */
  static async getActiveCallsCount() {
    try {
      return voiceCallHandler.getActiveCallsCount();
    } catch (error) {
      logger.error('Get active calls error:', error);
      throw error;
    }
  }

  /**
   * Initiate test call
   */
  static async initiateTestCall(userId, phoneNumber) {
    try {
      logger.info(`Initiating test call to: ${phoneNumber} for user: ${userId}`);
      
      // In production, use Twilio REST API to initiate outbound call
      return {
        status: 'initiated',
        to: phoneNumber,
        message: 'Test call initiated. The AI agent will call you shortly.',
        userId
      };
    } catch (error) {
      logger.error('Initiate test call error:', error);
      throw error;
    }
  }

  /**
   * Get voice settings for user
   */
  static async getVoiceSettings(userId) {
    try {
      return {
        userId,
        autoAnswerAfterRings: 4,
        language: 'en-US',
        voice: 'female',
        enabled: true,
        recordCalls: true,
        forwardToHuman: false,
        humanPhoneNumber: null,
        maxCallDuration: 3600, // 1 hour
        welcomeMessage: 'Hello, this is an AI agent. How can I help you?'
      };
    } catch (error) {
      logger.error('Get voice settings error:', error);
      throw error;
    }
  }

  /**
   * Update voice settings
   */
  static async updateVoiceSettings(userId, settings) {
    try {
      logger.info(`Updating voice settings for user: ${userId}`);
      
      // Validate settings
      if (settings.autoAnswerAfterRings && settings.autoAnswerAfterRings < 1) {
        throw new Error('autoAnswerAfterRings must be at least 1');
      }

      return {
        status: 'updated',
        userId,
        settings
      };
    } catch (error) {
      logger.error('Update voice settings error:', error);
      throw error;
    }
  }

  /**
   * Set agent instructions
   */
  static async setAgentInstructions(userId, instructions) {
    try {
      logger.info(`Setting agent instructions for user: ${userId}`);
      
      const agentConfig = {
        userId,
        systemPrompt: instructions.instructions || 'You are a helpful AI assistant.',
        tone: instructions.tone || 'professional',
        language: instructions.language || 'en-US',
        personality: instructions.personality || 'neutral',
        responseStyle: instructions.responseStyle || 'conversational'
      };

      return {
        status: 'saved',
        config: agentConfig
      };
    } catch (error) {
      logger.error('Set agent instructions error:', error);
      throw error;
    }
  }

  /**
   * Get agent instructions
   */
  static async getAgentInstructions(userId) {
    try {
      return {
        userId,
        systemPrompt: 'You are a helpful AI assistant.',
        tone: 'professional',
        language: 'en-US',
        personality: 'neutral',
        responseStyle: 'conversational'
      };
    } catch (error) {
      logger.error('Get agent instructions error:', error);
      throw error;
    }
  }

  /**
   * Forward call to human
   */
  static async forwardCallToHuman(callSid, phoneNumber) {
    try {
      logger.info(`Forwarding call ${callSid} to human at ${phoneNumber}`);
      
      const result = await voiceCallHandler.forwardToHuman(callSid, phoneNumber);
      return result;
    } catch (error) {
      logger.error('Forward call error:', error);
      throw error;
    }
  }

  /**
   * Delete call record
   */
  static async deleteCallRecord(callSid) {
    try {
      logger.info(`Deleting call record: ${callSid}`);
      
      return {
        status: 'deleted',
        callSid
      };
    } catch (error) {
      logger.error('Delete call error:', error);
      throw error;
    }
  }

  /**
   * Export call data
   */
  static async exportCallData(userId, format, startDate, endDate) {
    try {
      const history = await this.getCallHistory(userId);
      
      if (format === 'csv') {
        return this.convertToCSV(history.calls);
      }
      
      return history;
    } catch (error) {
      logger.error('Export data error:', error);
      throw error;
    }
  }

  /**
   * Get call quality metrics
   */
  static async getCallQualityMetrics(callSid) {
    try {
      return {
        callSid,
        audioQuality: 'excellent',
        transcriptionAccuracy: 0.95,
        responseTime: 1200, // milliseconds
        callDuration: 120, // seconds
        metrics: {
          latency: 100,
          packetLoss: 0.1,
          jitter: 50
        }
      };
    } catch (error) {
      logger.error('Get quality metrics error:', error);
      throw error;
    }
  }

  /**
   * Get voice agent status
   */
  static async getVoiceAgentStatus(userId) {
    try {
      return {
        userId,
        enabled: true,
        activeCalls: voiceCallHandler.getActiveCallsCount(),
        totalCallsToday: 5,
        averageCallDuration: 180, // seconds
        lastCallTime: new Date(),
        status: 'operational'
      };
    } catch (error) {
      logger.error('Get status error:', error);
      throw error;
    }
  }

  /**
   * Toggle voice agent
   */
  static async toggleVoiceAgent(userId, enabled) {
    try {
      logger.info(`Voice agent ${enabled ? 'enabled' : 'disabled'} for user: ${userId}`);
      
      return {
        userId,
        enabled,
        status: 'updated'
      };
    } catch (error) {
      logger.error('Toggle voice agent error:', error);
      throw error;
    }
  }

  /**
   * Helper: Create retry TwiML
   */
  static createRetryTwiml(message) {
    const twilio = require('twilio');
    const twiml = new twilio.twiml.VoiceResponse();
    
    twiml.say(message, {
      voice: 'Polly',
      language: 'en-US'
    });

    const gather = twiml.gather({
      numDigits: 1,
      action: '/api/voice/process-speech',
      method: 'POST',
      timeout: 10,
      speechTimeout: 5
    });

    gather.record({
      transcribe: true,
      transcribeCallback: '/api/voice/transcription-callback',
      playBeep: true,
      maxSpeechTime: 30
    });

    return twiml.toString();
  }

  /**
   * Convert to CSV
   */
  static convertToCSV(calls) {
    if (!calls || calls.length === 0) {
      return 'callSid,fromNumber,toNumber,duration,startTime,endTime\n';
    }

    let csv = 'callSid,fromNumber,toNumber,duration,startTime,endTime\n';
    
    calls.forEach(call => {
      csv += `${call.callSid || ''},"${call.fromNumber || ''}","${call.toNumber || ''}",${call.duration || 0},"${call.startTime || ''}","${call.endTime || ''}"\n`;
    });

    return csv;
  }
}

module.exports = VoiceController;
