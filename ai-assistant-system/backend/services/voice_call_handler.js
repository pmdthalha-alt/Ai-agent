const twilio = require('twilio');
const logger = require('../utils/logger');

/**
 * Voice Call Handler Service
 * Manages incoming calls, speech-to-text, AI response, text-to-speech
 */
class VoiceCallHandler {
  constructor() {
    this.accountSid = process.env.TWILIO_ACCOUNT_SID;
    this.authToken = process.env.TWILIO_AUTH_TOKEN;
    this.phoneNumber = process.env.TWILIO_PHONE_NUMBER;
    this.client = twilio(this.accountSid, this.authToken);
    this.activeCalls = new Map(); // Track active calls
    this.callTranscripts = new Map(); // Store call history
  }

  /**
   * Initialize voice webhook routes
   */
  initializeVoiceWebhooks() {
    try {
      logger.info('Voice webhooks initialized');
      return {
        incomingCallUrl: '/api/voice/incoming-call',
        speechRecognitionUrl: '/api/voice/process-speech',
        endCallUrl: '/api/voice/end-call'
      };
    } catch (error) {
      logger.error('Voice webhook initialization failed:', error);
      throw error;
    }
  }

  /**
   * Handle incoming call - answer after 4 rings
   */
  async handleIncomingCall(twilioRequest, userId) {
    try {
      const callSid = twilioRequest.CallSid;
      const fromNumber = twilioRequest.From;
      const toNumber = twilioRequest.To;

      // Create TwiML response to answer call
      const twiml = new twilio.twiml.VoiceResponse();
      
      // Greet caller
      twiml.say('Hello, this is an AI agent. Please say your message after the beep.', {
        voice: 'Polly',
        language: 'en-US'
      });

      // Start recording and gathering speech
      const gather = twiml.gather({
        numDigits: 1,
        action: '/api/voice/process-speech',
        method: 'POST',
        timeout: 10,
        speechTimeout: 5,
        speechModel: 'numbers_and_commands',
        language: 'en-US'
      });

      // Record the speech
      gather.record({
        transcribe: true,
        transcribeCallback: '/api/voice/transcription-callback',
        playBeep: true,
        maxSpeechTime: 30
      });

      // Store call info
      this.activeCalls.set(callSid, {
        userId,
        fromNumber,
        toNumber,
        startTime: new Date(),
        transcript: [],
        responses: []
      });

      logger.info(`Incoming call accepted: ${callSid} from ${fromNumber}`);
      
      return {
        twiml: twiml.toString(),
        callSid,
        status: 'answered'
      };

    } catch (error) {
      logger.error('Error handling incoming call:', error);
      throw error;
    }
  }

  /**
   * Process speech from caller and generate AI response
   */
  async processSpeech(callSid, transcribedText, userId) {
    try {
      if (!transcribedText || transcribedText.trim() === '') {
        logger.warn(`No speech detected for call ${callSid}`);
        return null;
      }

      // Get call info
      const callInfo = this.activeCalls.get(callSid);
      if (!callInfo) {
        throw new Error(`Call ${callSid} not found`);
      }

      // Add to transcript
      callInfo.transcript.push({
        speaker: 'caller',
        text: transcribedText,
        timestamp: new Date()
      });

      logger.info(`Speech received for call ${callSid}: "${transcribedText}"`);

      return {
        callSid,
        transcribedText,
        readyForAI: true
      };

    } catch (error) {
      logger.error('Error processing speech:', error);
      throw error;
    }
  }

  /**
   * Generate AI response and convert to speech
   */
  async generateVoiceResponse(callSid, userId, aiController) {
    try {
      const callInfo = this.activeCalls.get(callSid);
      if (!callInfo) {
        throw new Error(`Call ${callSid} not found`);
      }

      // Get last caller message
      const lastCallerMessage = callInfo.transcript
        .reverse()
        .find(item => item.speaker === 'caller');

      if (!lastCallerMessage) {
        throw new Error('No caller message found');
      }

      // Generate AI response using existing AI controller
      const aiResponse = await aiController.generateResponse({
        userId,
        userMessage: lastCallerMessage.text,
        conversationHistory: callInfo.transcript.map(t => ({
          role: t.speaker === 'caller' ? 'user' : 'assistant',
          content: t.text
        }))
      });

      // Add to call transcript
      callInfo.transcript.push({
        speaker: 'agent',
        text: aiResponse.response,
        timestamp: new Date()
      });

      callInfo.responses.push({
        input: lastCallerMessage.text,
        output: aiResponse.response,
        timestamp: new Date()
      });

      logger.info(`AI response generated for call ${callSid}`);

      return {
        callSid,
        voiceResponse: aiResponse.response,
        readyToSpeak: true
      };

    } catch (error) {
      logger.error('Error generating voice response:', error);
      throw error;
    }
  }

  /**
   * Create TwiML response with AI-generated speech
   */
  createSpeechResponse(aiResponse) {
    try {
      const twiml = new twilio.twiml.VoiceResponse();

      // Speak the AI response with natural voice
      twiml.say(aiResponse, {
        voice: 'Polly',
        language: 'en-US'
      });

      // Listen for next message
      const gather = twiml.gather({
        numDigits: 1,
        action: '/api/voice/process-speech',
        method: 'POST',
        timeout: 10,
        speechTimeout: 5,
        language: 'en-US'
      });

      gather.say('What else would you like to say?', {
        voice: 'Polly'
      });

      gather.record({
        transcribe: true,
        transcribeCallback: '/api/voice/transcription-callback',
        playBeep: true,
        maxSpeechTime: 30
      });

      return twiml.toString();

    } catch (error) {
      logger.error('Error creating speech response:', error);
      throw error;
    }
  }

  /**
   * End call and save transcript
   */
  async endCall(callSid, userId) {
    try {
      const callInfo = this.activeCalls.get(callSid);
      
      if (callInfo) {
        callInfo.endTime = new Date();
        callInfo.duration = (callInfo.endTime - callInfo.startTime) / 1000; // seconds

        // Store call record
        this.callTranscripts.set(callSid, {
          userId,
          ...callInfo
        });

        // Remove from active calls
        this.activeCalls.delete(callSid);

        logger.info(`Call ended: ${callSid}, Duration: ${callInfo.duration}s`);
      }

      return {
        callSid,
        status: 'ended',
        saved: true
      };

    } catch (error) {
      logger.error('Error ending call:', error);
      throw error;
    }
  }

  /**
   * Get call history for user
   */
  async getCallHistory(userId) {
    try {
      const userCalls = Array.from(this.callTranscripts.values())
        .filter(call => call.userId === userId)
        .sort((a, b) => b.startTime - a.startTime);

      return {
        totalCalls: userCalls.length,
        calls: userCalls
      };

    } catch (error) {
      logger.error('Error retrieving call history:', error);
      throw error;
    }
  }

  /**
   * Get specific call transcript
   */
  async getCallTranscript(callSid) {
    try {
      const callInfo = this.callTranscripts.get(callSid);
      
      if (!callInfo) {
        throw new Error(`Call ${callSid} not found`);
      }

      return {
        callSid,
        transcript: callInfo.transcript,
        responses: callInfo.responses,
        duration: callInfo.duration,
        startTime: callInfo.startTime,
        endTime: callInfo.endTime
      };

    } catch (error) {
      logger.error('Error retrieving call transcript:', error);
      throw error;
    }
  }

  /**
   * Get active calls count
   */
  getActiveCallsCount() {
    return this.activeCalls.size;
  }

  /**
   * Get voice analytics
   */
  async getVoiceAnalytics(userId) {
    try {
      const userCalls = Array.from(this.callTranscripts.values())
        .filter(call => call.userId === userId);

      const totalDuration = userCalls.reduce((sum, call) => sum + (call.duration || 0), 0);
      const averageDuration = userCalls.length > 0 ? totalDuration / userCalls.length : 0;

      return {
        totalCalls: userCalls.length,
        totalDuration,
        averageDuration,
        activeCalls: this.getActiveCallsCount(),
        callsList: userCalls.slice(0, 10) // Last 10 calls
      };

    } catch (error) {
      logger.error('Error getting voice analytics:', error);
      throw error;
    }
  }

  /**
   * Forward call to human if needed
   */
  async forwardToHuman(callSid, humanPhoneNumber) {
    try {
      const twiml = new twilio.twiml.VoiceResponse();
      
      twiml.say('Connecting you to a human representative.', {
        voice: 'Polly'
      });

      twiml.dial(humanPhoneNumber);

      logger.info(`Call ${callSid} forwarded to human: ${humanPhoneNumber}`);

      return {
        callSid,
        forwarded: true,
        to: humanPhoneNumber
      };

    } catch (error) {
      logger.error('Error forwarding call:', error);
      throw error;
    }
  }

  /**
   * Record call metric
   */
  async recordCallMetric(callSid, metric, value) {
    try {
      const callInfo = this.activeCalls.get(callSid);
      
      if (callInfo) {
        if (!callInfo.metrics) {
          callInfo.metrics = {};
        }
        callInfo.metrics[metric] = value;
        logger.info(`Metric recorded for call ${callSid}: ${metric} = ${value}`);
      }

      return { recorded: true };

    } catch (error) {
      logger.error('Error recording call metric:', error);
      throw error;
    }
  }
}

module.exports = new VoiceCallHandler();
