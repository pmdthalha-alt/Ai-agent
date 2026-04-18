const voiceService = require("../services/voice_service");
const authService = require("../services/auth_service");
const { sendJson, readJsonBody } = require("../utils/http");
const logger = require("../utils/logger");

/**
 * Synthesize text to speech
 */
async function synthesizeVoice(request, response) {
  try {
    const payload = await readJsonBody(request);
    const { text, provider, voice, rate, pitch, userId } = payload;

    if (!text) {
      return sendJson(response, 400, {
        success: false,
        message: "Text is required"
      });
    }

    if (userId) {
      await authService.verifyAccess({
        userId,
        token: authService.extractToken(request, payload)
      });
    }

    const result = await voiceService.synthesize(text, {
      provider,
      voice,
      rate: rate || 1,
      pitch: pitch || 1
    });

    if (result.type === "web-speech") {
      // Return web speech instruction for client-side synthesis
      return sendJson(response, 200, {
        success: true,
        instruction: result,
        message: "Use Web Speech API to synthesize on client"
      });
    }

    // Return audio buffer for server-side synthesis
    response.writeHead(200, {
      "Content-Type": result.contentType,
      "Content-Length": result.audio.length
    });
    response.end(result.audio);
  } catch (error) {
    await logger.error("Voice synthesis error", { error: error.message });
    return sendJson(response, 500, {
      success: false,
      message: error.message
    });
  }
}

/**
 * Get available voices
 */
async function getAvailableVoices(request, response, context) {
  try {
    const { provider = "azure" } = context.query;

    const voices = await voiceService.getAvailableVoices(provider);

    return sendJson(response, 200, {
      success: true,
      provider,
      voices
    });
  } catch (error) {
    return sendJson(response, 500, {
      success: false,
      message: error.message
    });
  }
}

/**
 * Speech to text (placeholder - typically done client-side)
 */
async function recognizeVoice(request, response) {
  try {
    const payload = await readJsonBody(request);
    const { audioBase64, language = "en-US" } = payload;

    if (!audioBase64) {
      return sendJson(response, 400, {
        success: false,
        message: "Audio data required"
      });
    }

    // TODO: Integrate with Google Cloud Speech-to-Text or Azure Speech Service
    // This is a placeholder for the integration

    return sendJson(response, 200, {
      success: true,
      message: "Speech recognition integration coming soon",
      recognized_text: "Integration needed"
    });
  } catch (error) {
    await logger.error("Speech recognition error", { error: error.message });
    return sendJson(response, 500, {
      success: false,
      message: error.message
    });
  }
}

module.exports = [
  { method: "POST", path: "/voice/synthesize", handler: synthesizeVoice },
  { method: "GET", path: "/voice/available-voices", handler: getAvailableVoices },
  { method: "POST", path: "/voice/recognize", handler: recognizeVoice }
];
