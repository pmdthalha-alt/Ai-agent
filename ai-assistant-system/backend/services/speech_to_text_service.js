const axios = require('axios');
const logger = require('../utils/logger');

/**
 * Speech-to-Text Service
 * Converts caller's voice to text using Google Cloud Speech-to-Text
 * Fallback: Azure Speech Services
 */
class SpeechToTextService {
  constructor() {
    this.googleApiKey = process.env.GOOGLE_CLOUD_SPEECH_API_KEY;
    this.googleLanguage = 'en-US';
    this.azureSpeechKey = process.env.AZURE_SPEECH_KEY;
    this.azureSpeechRegion = process.env.AZURE_SPEECH_REGION;
  }

  /**
   * Transcribe audio using Google Cloud Speech-to-Text (primary)
   */
  async transcribeWithGoogle(audioContent, format = 'LINEAR16') {
    try {
      if (!this.googleApiKey) {
        logger.warn('Google API key not configured, skipping Google transcription');
        return null;
      }

      const response = await axios.post(
        `https://speech.googleapis.com/v1/speech:recognize?key=${this.googleApiKey}`,
        {
          config: {
            encoding: format,
            languageCode: this.googleLanguage,
            audioChannelCount: 1,
            model: 'default',
            useEnhanced: true,
            enableAutomaticPunctuation: true
          },
          audio: {
            content: audioContent
          }
        },
        {
          headers: {
            'Content-Type': 'application/json'
          },
          timeout: 30000
        }
      );

      if (response.data.results && response.data.results.length > 0) {
        const transcript = response.data.results
          .map(result => result.alternatives[0].transcript)
          .join(' ');

        const confidence = response.data.results[0]?.alternatives[0]?.confidence || 0.85;

        logger.info(`Google transcription successful: "${transcript}"`);

        return {
          text: transcript,
          confidence,
          provider: 'google'
        };
      }

      return null;

    } catch (error) {
      logger.error('Google transcription error:', error.message);
      return null;
    }
  }

  /**
   * Transcribe audio using Azure Speech Services (fallback)
   */
  async transcribeWithAzure(audioContent) {
    try {
      if (!this.azureSpeechKey || !this.azureSpeechRegion) {
        logger.warn('Azure Speech credentials not configured');
        return null;
      }

      const response = await axios.post(
        `https://${this.azureSpeechRegion}.stt.speech.microsoft.com/speech/recognition/conversation/cognitiveservices/v1?language=en-US`,
        audioContent,
        {
          headers: {
            'Ocp-Apim-Subscription-Key': this.azureSpeechKey,
            'Content-Type': 'audio/wav'
          },
          timeout: 30000
        }
      );

      if (response.data.RecognitionStatus === 'Success') {
        logger.info(`Azure transcription successful: "${response.data.DisplayText}"`);

        return {
          text: response.data.DisplayText,
          confidence: 0.85,
          provider: 'azure'
        };
      }

      return null;

    } catch (error) {
      logger.error('Azure transcription error:', error.message);
      return null;
    }
  }

  /**
   * Main transcription method - tries Google first, falls back to Azure
   */
  async transcribe(audioContent, format = 'LINEAR16') {
    try {
      // Try Google first
      let result = await this.transcribeWithGoogle(audioContent, format);
      
      if (result) {
        return result;
      }

      // Fallback to Azure
      result = await this.transcribeWithAzure(audioContent);
      
      if (result) {
        return result;
      }

      logger.warn('All transcription services failed');
      return {
        text: '[Unable to transcribe audio]',
        confidence: 0,
        provider: 'none'
      };

    } catch (error) {
      logger.error('Transcription failed:', error);
      return {
        text: '[Transcription error]',
        confidence: 0,
        provider: 'none'
      };
    }
  }

  /**
   * Transcribe from file path
   */
  async transcribeFromFile(filePath) {
    try {
      const fs = require('fs');
      const audioContent = fs.readFileSync(filePath);
      return await this.transcribe(audioContent);
    } catch (error) {
      logger.error('Error reading audio file:', error);
      throw error;
    }
  }

  /**
   * Transcribe from URL
   */
  async transcribeFromUrl(audioUrl) {
    try {
      const response = await axios.get(audioUrl, {
        responseType: 'arraybuffer',
        timeout: 30000
      });

      return await this.transcribe(response.data);
    } catch (error) {
      logger.error('Error downloading audio from URL:', error);
      throw error;
    }
  }

  /**
   * Batch transcription for multiple audio files
   */
  async transcribeBatch(audioArray) {
    try {
      const results = await Promise.all(
        audioArray.map(audio => this.transcribe(audio))
      );

      return {
        total: audioArray.length,
        successful: results.filter(r => r.text !== '[Unable to transcribe audio]').length,
        results
      };

    } catch (error) {
      logger.error('Batch transcription error:', error);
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
      { code: 'zh-CN', name: 'Chinese (Simplified)' }
    ];
  }

  /**
   * Set language for transcription
   */
  setLanguage(languageCode) {
    const supported = this.getSupportedLanguages().map(l => l.code);
    if (supported.includes(languageCode)) {
      this.googleLanguage = languageCode;
      logger.info(`Language set to: ${languageCode}`);
      return true;
    }
    logger.warn(`Language not supported: ${languageCode}`);
    return false;
  }
}

module.exports = new SpeechToTextService();
