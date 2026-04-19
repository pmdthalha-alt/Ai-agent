const voiceController = require('../controllers/voice_controller');
const logger = require('../utils/logger');
const { sendJson } = require('../utils/http');

/**
 * Voice Agent Routes
 * Handles all Twilio voice webhooks and voice call operations
 */

const createHandler = (handler) => {
  return async (request, response) => {
    try {
      const body = await new Promise((resolve, reject) => {
        let data = '';
        request.on('data', (chunk) => {
          data += chunk;
        });
        request.on('end', () => {
          try {
            resolve(data ? JSON.parse(data) : {});
          } catch (e) {
            resolve(data ? { raw: data } : {});
          }
        });
        request.on('error', reject);
      });
      
      await handler(request, response, body);
    } catch (error) {
      logger.error('Handler error:', error);
      sendJson(response, 500, { error: error.message });
    }
  };
};

module.exports = [
  // ============================================
  // TWILIO WEBHOOK ENDPOINTS (Unauthenticated)
  // ============================================
  
  {
    method: 'POST',
    path: '/api/voice/incoming-call',
    handler: createHandler(async (request, response, body) => {
      logger.info(`Incoming call from: ${body.From}`);
      const result = await voiceController.handleIncomingCall(body);
      response.writeHead(200, { 'Content-Type': 'application/xml' });
      response.end(result.twiml);
    })
  },

  {
    method: 'POST',
    path: '/api/voice/transcription-callback',
    handler: createHandler(async (request, response, body) => {
      logger.info(`Transcription received for call: ${body.CallSid}`);
      const result = await voiceController.processSpeechInput(
        body.CallSid,
        body.SpeechResult,
        body.Confidence
      );
      response.writeHead(200, { 'Content-Type': 'application/xml' });
      response.end(result.twiml);
    })
  },

  {
    method: 'POST',
    path: '/api/voice/process-speech',
    handler: createHandler(async (request, response, body) => {
      const result = await voiceController.processAndRespond(
        body.CallSid,
        body.transcribedText,
        body.userId
      );
      response.writeHead(200, { 'Content-Type': 'application/xml' });
      response.end(result.twiml);
    })
  },

  {
    method: 'POST',
    path: '/api/voice/end-call',
    handler: createHandler(async (request, response, body) => {
      logger.info(`Call ended: ${body.CallSid}`);
      const result = await voiceController.endCall(body.CallSid, body.userId);
      sendJson(response, 200, result);
    })
  },

  // ============================================
  // AUTHENTICATED API ENDPOINTS
  // ============================================

  {
    method: 'GET',
    path: '/api/voice/history',
    handler: createHandler(async (request, response, body) => {
      const result = await voiceController.getCallHistory('default-user');
      sendJson(response, 200, result);
    })
  },

  {
    method: 'GET',
    path: '/api/voice/transcript/:callSid',
    handler: createHandler(async (request, response, body) => {
      const callSid = request.url.split('/').pop().split('?')[0];
      const result = await voiceController.getCallTranscript(callSid);
      sendJson(response, 200, result);
    })
  },

  {
    method: 'GET',
    path: '/api/voice/analytics',
    handler: createHandler(async (request, response, body) => {
      const result = await voiceController.getVoiceAnalytics('default-user');
      sendJson(response, 200, result);
    })
  },

  {
    method: 'GET',
    path: '/api/voice/active-calls',
    handler: createHandler(async (request, response, body) => {
      const count = await voiceController.getActiveCallsCount();
      sendJson(response, 200, { activeCalls: count });
    })
  },

  {
    method: 'POST',
    path: '/api/voice/test-call',
    handler: createHandler(async (request, response, body) => {
      const result = await voiceController.initiateTestCall('default-user', body.phoneNumber);
      sendJson(response, 200, result);
    })
  },

  {
    method: 'GET',
    path: '/api/voice/settings',
    handler: createHandler(async (request, response, body) => {
      const settings = await voiceController.getVoiceSettings('default-user');
      sendJson(response, 200, settings);
    })
  },

  {
    method: 'PUT',
    path: '/api/voice/settings',
    handler: createHandler(async (request, response, body) => {
      const result = await voiceController.updateVoiceSettings('default-user', body);
      sendJson(response, 200, result);
    })
  },

  {
    method: 'POST',
    path: '/api/voice/agent-instructions',
    handler: createHandler(async (request, response, body) => {
      const result = await voiceController.setAgentInstructions('default-user', body);
      sendJson(response, 200, result);
    })
  },

  {
    method: 'GET',
    path: '/api/voice/agent-instructions',
    handler: createHandler(async (request, response, body) => {
      const instructions = await voiceController.getAgentInstructions('default-user');
      sendJson(response, 200, instructions);
    })
  },

  {
    method: 'POST',
    path: '/api/voice/forward-to-human',
    handler: createHandler(async (request, response, body) => {
      const result = await voiceController.forwardCallToHuman(
        body.callSid,
        body.phoneNumber
      );
      sendJson(response, 200, result);
    })
  },

  {
    method: 'DELETE',
    path: '/api/voice/call/:callSid',
    handler: createHandler(async (request, response, body) => {
      const callSid = request.url.split('/').pop().split('?')[0];
      const result = await voiceController.deleteCallRecord(callSid);
      sendJson(response, 200, result);
    })
  },

  {
    method: 'GET',
    path: '/api/voice/export',
    handler: createHandler(async (request, response, body) => {
      const url = new URL(request.url, `http://${request.headers.host}`);
      const format = url.searchParams.get('format') || 'json';
      const startDate = url.searchParams.get('startDate');
      const endDate = url.searchParams.get('endDate');
      
      const result = await voiceController.exportCallData(
        'default-user',
        format,
        startDate,
        endDate
      );
      
      if (format === 'csv') {
        response.writeHead(200, {
          'Content-Type': 'text/csv',
          'Content-Disposition': 'attachment; filename="calls.csv"'
        });
      } else {
        response.writeHead(200, { 'Content-Type': 'application/json' });
      }
      response.end(result);
    })
  },

  {
    method: 'GET',
    path: '/api/voice/quality/:callSid',
    handler: createHandler(async (request, response, body) => {
      const callSid = request.url.split('/').pop().split('?')[0];
      const result = await voiceController.getCallQualityMetrics(callSid);
      sendJson(response, 200, result);
    })
  },

  {
    method: 'GET',
    path: '/api/voice/status',
    handler: createHandler(async (request, response, body) => {
      const status = await voiceController.getVoiceAgentStatus('default-user');
      sendJson(response, 200, status);
    })
  },

  {
    method: 'POST',
    path: '/api/voice/toggle',
    handler: createHandler(async (request, response, body) => {
      const result = await voiceController.toggleVoiceAgent('default-user', body.enabled);
      sendJson(response, 200, result);
    })
  }
];
