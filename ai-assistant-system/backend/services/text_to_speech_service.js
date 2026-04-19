const axios = require('axios');
const logger = require('../utils/logger');

/**
 * Text-to-Speech Service
 * Converts AI responses to natural voice using Google Cloud TTS or Azure
 */
class TextToSpeechService {
  constructor() {
    this.googleApiKey = process.env.GOOGLE_CLOUD_TTS_API_KEY;
    this.azureSpeechKey = process.env.AZURE_SPEECH_KEY;
    this.azureSpeechRegion = process.env.AZURE_SPEECH_REGION;
    this.voicePreferences = {
      google: {
        voiceGender: 'FEMALE',
        languageCode: 'en-US',
        name: 'en-US-Neural2-C'
      },
      azure: {
        voiceName: 'en-US-AriaNeural',
        language: 'en-US'
      }
    };
  }

  /**
   * Synthesize speech using Google Cloud TTS (primary)
   */
  async synthesizeWithGoogle(text, voiceName = null) {
    try {
      if (!this.googleApiKey) {
        logger.warn('Google TTS API key not configured');
        return null;
      }

      const voice = voiceName || this.voicePreferences.google.name;

      const response = await axios.post(
        `https://texttospeech.googleapis.com/v1/text:synthesize?key=${this.googleApiKey}`,
        {
          input: {
            text: text
          },
          voice: {
            languageCode: this.voicePreferences.google.languageCode,
            name: voice
          },
          audioConfig: {
            audioEncoding: 'MP3',
            pitch: 0,
            speakingRate: 1.0,
            volumeGainDb: 0
          }
        },
        {
          headers: {
            'Content-Type': 'application/json'
          },
          timeout: 30000
        }
      );

      if (response.data.audioContent) {
        logger.info(`Google TTS synthesized: "${text.substring(0, 50)}..."`);

        return {
          audio: response.data.audioContent,
          format: 'mp3',
          provider: 'google'
        };
      }

      return null;

    } catch (error) {
      logger.error('Google TTS error:', error.message);
      return null;
    }
  }

  /**
   * Synthesize speech using Azure Speech Services (fallback)
   */
  async synthesizeWithAzure(text, voiceName = null) {
    try {
      if (!this.azureSpeechKey || !this.azureSpeechRegion) {
        logger.warn('Azure Speech credentials not configured');
        return null;
      }

      const voice = voiceName || this.voicePreferences.azure.voiceName;

      const ssml = `
        <speak version='1.0' xml:lang='${this.voicePreferences.azure.language}'>
          <voice name='${voice}'>
            ${text}
          </voice>
        </speak>
      `;

      const response = await axios.post(
        `https://${this.azureSpeechRegion}.tts.speech.microsoft.com/cognitiveservices/v1`,
        ssml,
        {
          headers: {
            'Ocp-Apim-Subscription-Key': this.azureSpeechKey,
            'Content-Type': 'application/ssml+xml',
            'X-Microsoft-OutputFormat': 'audio-16khz-32kbitrate-mono-mp3'
          },
          responseType: 'arraybuffer',
          timeout: 30000
        }
      );

      logger.info(`Azure TTS synthesized: "${text.substring(0, 50)}..."`);

      return {
        audio: Buffer.from(response.data).toString('base64'),
        format: 'mp3',
        provider: 'azure'
      };

    } catch (error) {
      logger.error('Azure TTS error:', error.message);
      return null;
    }
  }

  /**
   * Main synthesis method - tries Google first, falls back to Azure
   */
  async synthesize(text, voiceName = null) {
    try {
      if (!text || text.trim() === '') {
        logger.warn('Empty text provided for synthesis');
        return null;
      }

      // Trim text if too long (API limits)
      if (text.length > 5000) {
        logger.warn(`Text too long (${text.length} chars), truncating to 5000`);
        text = text.substring(0, 5000);
      }

      // Try Google first
      let result = await this.synthesizeWithGoogle(text, voiceName);
      
      if (result) {
        return result;
      }

      // Fallback to Azure
      result = await this.synthesizeWithAzure(text, voiceName);
      
      if (result) {
        return result;
      }

      logger.warn('All TTS services failed');
      return null;

    } catch (error) {
      logger.error('Synthesis failed:', error);
      return null;
    }
  }

  /**
   * Get available voices
   */
  async getAvailableVoices() {
    return {
      google: [
        { code: 'en-US-Neural2-C', name: 'US English (Female)', gender: 'FEMALE' },
        { code: 'en-US-Neural2-E', name: 'US English (Female)', gender: 'FEMALE' },
        { code: 'en-US-Neural2-A', name: 'US English (Male)', gender: 'MALE' },
        { code: 'en-US-Neural2-D', name: 'US English (Male)', gender: 'MALE' }
      ],
      azure: [
        { code: 'en-US-AriaNeural', name: 'Aria (Female)' },
        { code: 'en-US-GuyNeural', name: 'Guy (Male)' },
        { code: 'en-US-JennyNeural', name: 'Jenny (Female)' },
        { code: 'en-US-AmberNeural', name: 'Amber (Female)' }
      ]
    };
  }

  /**
   * Set preferred voice
   */
  setPreferredVoice(provider, voiceName) {
    if (provider === 'google') {
      this.voicePreferences.google.name = voiceName;
    } else if (provider === 'azure') {
      this.voicePreferences.azure.voiceName = voiceName;
    }
    logger.info(`Preferred voice set to: ${provider} - ${voiceName}`);
    return true;
  }

  /**
   * Synthesize and save to file
   */
  async synthesizeAndSaveFile(text, filePath) {
    try {
      const result = await this.synthesize(text);
      
      if (!result) {
        throw new Error('Synthesis failed');
      }

      const fs = require('fs');
      const audioBuffer = Buffer.from(result.audio, 'base64');
      fs.writeFileSync(filePath, audioBuffer);

      logger.info(`Audio saved to: ${filePath}`);

      return {
        saved: true,
        filePath
      };

    } catch (error) {
      logger.error('Error saving audio file:', error);
      throw error;
    }
  }

  /**
   * Batch synthesis for multiple texts
   */
  async synthesizeBatch(textArray) {
    try {
      const results = await Promise.all(
        textArray.map(text => this.synthesize(text))
      );

      return {
        total: textArray.length,
        successful: results.filter(r => r !== null).length,
        results
      };

    } catch (error) {
      logger.error('Batch synthesis error:', error);
      throw error;
    }
  }

  /**
   * Get supported languages
   */
  getSupportedLanguages() {
    return [
      { code: 'en-US', name: 'English (US)' },
      { code: 'en-GB', name: 'English (UK)' },
      { code: 'es-ES', name: 'Spanish' },
      { code: 'fr-FR', name: 'French' },
      { code: 'de-DE', name: 'German' },
      { code: 'it-IT', name: 'Italian' },
      { code: 'pt-BR', name: 'Portuguese (Brazil)' },
      { code: 'ja-JP', name: 'Japanese' },
      { code: 'zh-CN', name: 'Chinese' }
    ];
  }

  /**
   * Set language for synthesis
   */
  setLanguage(languageCode) {
    this.voicePreferences.google.languageCode = languageCode;
    this.voicePreferences.azure.language = languageCode;
    logger.info(`Language set to: ${languageCode}`);
    return true;
  }

  /**
   * Estimate audio duration
   */
  estimateAudioDuration(text) {
    // Average speaking rate: ~150 words per minute = 2.5 words per second
    const wordCount = text.split(/\s+/).length;
    const estimatedSeconds = Math.ceil(wordCount / 2.5);
    return estimatedSeconds;
  }
}

module.exports = new TextToSpeechService();
