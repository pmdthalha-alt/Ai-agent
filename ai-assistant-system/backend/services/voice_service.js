const https = require("https");
const { createHttpError } = require("../utils/http");
const logger = require("../utils/logger");
const config = require("../config");

/**
 * Voice Service - Handles Text-to-Speech and Speech-to-Text
 * Supports: Web Speech API (browser-side), Azure Cognitive Services (server-side), Google Cloud Speech
 */

class VoiceService {
  constructor() {
    this.providers = {
      azure: this.synthesizeAzure.bind(this),
      google: this.synthesizeGoogle.bind(this),
      webspeech: this.synthesizeWebSpeech.bind(this)
    };
  }

  /**
   * Text-to-Speech using Azure Cognitive Services
   */
  async synthesizeAzure(text, options = {}) {
    const {
      language = "en-US",
      voice = "en-US-AriaNeural",
      rate = 1.0,
      pitch = 1.0
    } = options;

    if (!config.voice.azure.key) {
      throw createHttpError("Azure Cognitive Services key not configured", 500);
    }

    const ssmlText = `
      <speak version='1.0' xml:lang='${language}'>
        <voice name='${voice}'>
          <prosody rate='${rate}' pitch='${pitch * 100}%'>
            ${this.escapeXml(text)}
          </prosody>
        </voice>
      </speak>
    `.trim();

    return new Promise((resolve, reject) => {
      const options = {
        hostname: config.voice.azure.endpoint,
        path: "/cognitiveservices/v1",
        method: "POST",
        headers: {
          "Ocp-Apim-Subscription-Key": config.voice.azure.key,
          "Content-Type": "application/ssml+xml",
          "X-Microsoft-OutputFormat": "audio-16khz-32kbitrate-mono-mp3"
        }
      };

      const req = https.request(options, (res) => {
        let data = "";
        res.on("data", (chunk) => {
          data += chunk;
        });
        res.on("end", () => {
          if (res.statusCode === 200) {
            resolve({
              audio: Buffer.from(data, "binary"),
              format: "mp3",
              contentType: "audio/mpeg",
              provider: "azure"
            });
          } else {
            reject(createHttpError(`Azure TTS failed: ${res.statusCode}`, 500));
          }
        });
      });

      req.on("error", reject);
      req.write(ssmlText);
      req.end();
    });
  }

  /**
   * Text-to-Speech using Google Cloud Speech
   */
  async synthesizeGoogle(text, options = {}) {
    if (!config.voice.google.apiKey) {
      throw createHttpError("Google Cloud API key not configured", 500);
    }

    const { language = "en-US", voice = "en-US-Standard-A" } = options;

    const payload = {
      input: { text },
      voice: {
        languageCode: language,
        name: voice
      },
      audioConfig: {
        audioEncoding: "MP3",
        pitch: options.pitch || 0,
        speakingRate: options.rate || 1.0
      }
    };

    return new Promise((resolve, reject) => {
      const reqOptions = {
        hostname: "texttospeech.googleapis.com",
        path: "/v1/text:synthesize?key=" + config.voice.google.apiKey,
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        }
      };

      const req = https.request(reqOptions, (res) => {
        let data = "";
        res.on("data", (chunk) => {
          data += chunk;
        });
        res.on("end", () => {
          if (res.statusCode === 200) {
            const result = JSON.parse(data);
            resolve({
              audio: Buffer.from(result.audioContent, "base64"),
              format: "mp3",
              contentType: "audio/mpeg",
              provider: "google"
            });
          } else {
            reject(createHttpError(`Google TTS failed: ${res.statusCode}`, 500));
          }
        });
      });

      req.on("error", reject);
      req.write(JSON.stringify(payload));
      req.end();
    });
  }

  /**
   * Client-side Web Speech API (returns instructions for browser)
   */
  synthesizeWebSpeech(text, options = {}) {
    return {
      type: "web-speech",
      text,
      options: {
        rate: options.rate || 1,
        pitch: options.pitch || 1,
        volume: options.volume || 1,
        voice: options.voice || null
      },
      provider: "webspeech"
    };
  }

  /**
   * Main synthesis method - chooses best provider
   */
  async synthesize(text, options = {}) {
    const provider = options.provider || config.voice.defaultProvider || "webspeech";

    if (!text || typeof text !== "string") {
      throw createHttpError("Text is required for TTS", 400);
    }

    try {
      if (provider === "azure") {
        return await this.synthesizeAzure(text, options);
      } else if (provider === "google") {
        return await this.synthesizeGoogle(text, options);
      } else {
        return this.synthesizeWebSpeech(text, options);
      }
    } catch (error) {
      await logger.error("TTS synthesis failed", { provider, error: error.message });
      throw error;
    }
  }

  /**
   * Escape XML special characters for SSML
   */
  escapeXml(text) {
    return text
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&apos;");
  }

  /**
   * Get available voices from provider
   */
  async getAvailableVoices(provider = "azure") {
    if (provider === "azure") {
      return config.voice.azure.voices || [
        { name: "en-US-AriaNeural", language: "en-US", gender: "Female" },
        { name: "en-US-GuyNeural", language: "en-US", gender: "Male" }
      ];
    } else if (provider === "google") {
      return config.voice.google.voices || [
        { name: "en-US-Standard-A", language: "en-US", gender: "Male" },
        { name: "en-US-Standard-C", language: "en-US", gender: "Female" }
      ];
    }
    return [];
  }
}

module.exports = new VoiceService();
