// ============================================
// ENVIRONMENT & CONFIGURATION LOADER
// Loads and validates environment variables
// ============================================

const fs = require('fs');
const path = require('path');

class ConfigLoader {
  constructor() {
    this.config = {};
    this.errors = [];
    this.warnings = [];
  }

  // Load .env file into process.env
  loadEnvFile(envPath = '.env') {
    if (!fs.existsSync(envPath)) {
      this.warnings.push(`⚠️  .env file not found at ${envPath}`);
      return;
    }

    try {
      const envContent = fs.readFileSync(envPath, 'utf-8');
      const lines = envContent.split('\n');
      
      for (const line of lines) {
        const trimmed = line.trim();
        
        // Skip empty lines and comments
        if (!trimmed || trimmed.startsWith('#')) continue;
        
        const [key, ...valueParts] = trimmed.split('=');
        const value = valueParts.join('=').trim();
        
        // Remove quotes if present
        const cleanValue = value.replace(/^["']|["']$/g, '');
        
        process.env[key.trim()] = cleanValue;
      }
      
      console.log('✅ .env file loaded successfully');
    } catch (error) {
      this.errors.push(`❌ Failed to load .env file: ${error.message}`);
    }
  }

  // Get all configuration
  getConfig() {
    return {
      // Server
      server: {
        nodeEnv: process.env.NODE_ENV || 'development',
        port: parseInt(process.env.PORT) || 3000,
        host: process.env.HOST || 'localhost',
      },

      // AI Provider
      aiProvider: {
        primary: process.env.PRIMARY_AI_PROVIDER || 'openai',
        openai: {
          apiKey: process.env.OPENAI_API_KEY,
          model: process.env.OPENAI_MODEL || 'gpt-4',
          temperature: parseFloat(process.env.OPENAI_TEMPERATURE) || 0.7,
          maxTokens: parseInt(process.env.OPENAI_MAX_TOKENS) || 2000,
        },
        azure: {
          apiKey: process.env.AZURE_OPENAI_KEY,
          endpoint: process.env.AZURE_OPENAI_ENDPOINT,
          deploymentId: process.env.AZURE_OPENAI_DEPLOYMENT_ID,
          modelName: process.env.AZURE_OPENAI_MODEL_NAME,
        },
        huggingface: {
          apiKey: process.env.HUGGINGFACE_API_KEY,
        },
        cohere: {
          apiKey: process.env.COHERE_API_KEY,
        },
        anthropic: {
          apiKey: process.env.ANTHROPIC_API_KEY,
        },
      },

      // API
      api: {
        rateLimitRequests: parseInt(process.env.RATE_LIMIT_REQUESTS) || 100,
        rateLimitWindow: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 60000,
        maxMonthlyCost: parseFloat(process.env.MAX_MONTHLY_COST_USD) || 100,
        warnAtCostPercentage: parseFloat(process.env.WARN_AT_COST_PERCENTAGE) || 80,
        requestTimeout: parseInt(process.env.API_REQUEST_TIMEOUT_MS) || 30000,
        retryAttempts: parseInt(process.env.API_RETRY_ATTEMPTS) || 3,
        retryDelay: parseInt(process.env.API_RETRY_DELAY_MS) || 1000,
      },

      // Database
      database: {
        path: process.env.DATABASE_PATH || './database',
        backupPath: process.env.BACKUP_PATH || './backups',
        backupInterval: parseInt(process.env.BACKUP_INTERVAL_HOURS) || 24,
        backupRetention: parseInt(process.env.BACKUP_RETENTION_DAYS) || 30,
      },

      // Logging
      logging: {
        level: process.env.LOG_LEVEL || 'info',
        dir: process.env.LOG_DIR || './logs',
        maxFiles: parseInt(process.env.LOG_MAX_FILES) || 30,
        fileSizeMB: parseInt(process.env.LOG_FILE_SIZE_MB) || 10,
      },

      // Security
      security: {
        tokenExpiration: parseInt(process.env.TOKEN_EXPIRATION_HOURS) || 24,
        tokenCleanup: parseInt(process.env.TOKEN_CLEANUP_INTERVAL_HOURS) || 1,
        encryptionKey: process.env.ENCRYPTION_KEY,
      },

      // Monitoring
      monitoring: {
        enabled: process.env.ENABLE_MONITORING === 'true',
        alertsEnabled: process.env.ENABLE_ALERTS === 'true',
        alertEmail: process.env.ALERT_EMAIL,
        slackWebhook: process.env.ALERT_SLACK_WEBHOOK,
      },

      // Performance
      performance: {
        cacheEnabled: process.env.CACHE_ENABLED === 'true',
        cacheTTL: parseInt(process.env.CACHE_TTL_SECONDS) || 3600,
        compressionEnabled: process.env.ENABLE_COMPRESSION === 'true',
      },

      // Automation
      automation: {
        enabled: process.env.AUTOMATION_ENABLED === 'true',
        messageInterval: parseInt(process.env.MESSAGE_PROCESSING_INTERVAL_MS) || 5000,
        memoryConsolidation: parseInt(process.env.MEMORY_CONSOLIDATION_INTERVAL_HOURS) || 1,
        dataCleanup: parseInt(process.env.DATA_CLEANUP_INTERVAL_HOURS) || 6,
      },

      // Feature flags
      features: {
        websocket: process.env.FEATURE_WEBSOCKET === 'true',
        multiLanguage: process.env.FEATURE_MULTI_LANGUAGE === 'true',
        ragKnowledgeBase: process.env.FEATURE_RAG_KNOWLEDGE_BASE === 'true',
        conversationExport: process.env.FEATURE_CONVERSATION_EXPORT === 'true',
        gdprCompliance: process.env.FEATURE_GDPR_COMPLIANCE === 'true',
      },

      // Development
      development: {
        debug: process.env.DEBUG === 'true',
        mockApiResponses: process.env.MOCK_API_RESPONSES === 'true',
        testMode: process.env.TEST_MODE === 'true',
      },
    };
  }

  // Validate critical configuration
  validate() {
    const config = this.getConfig();
    const isDev = config.server.nodeEnv === 'development';

    // Check primary AI provider
    if (!config.aiProvider.primary) {
      this.errors.push('❌ PRIMARY_AI_PROVIDER not set');
    }

    // Check OpenAI configuration if primary provider
    if (config.aiProvider.primary === 'openai') {
      if (!config.aiProvider.openai.apiKey) {
        this.errors.push('❌ OPENAI_API_KEY not set');
      }
    }

    // Check Azure configuration if primary provider
    if (config.aiProvider.primary === 'azure') {
      if (!config.aiProvider.azure.apiKey) {
        this.errors.push('❌ AZURE_OPENAI_KEY not set');
      }
      if (!config.aiProvider.azure.endpoint) {
        this.errors.push('❌ AZURE_OPENAI_ENDPOINT not set');
      }
    }

    // Check encryption key
    if (!config.security.encryptionKey && !isDev) {
      this.warnings.push('⚠️  ENCRYPTION_KEY not set (required for production)');
    }

    if (this.errors.length > 0) {
      console.error('\n❌ Configuration Errors:');
      this.errors.forEach(err => console.error(err));
      process.exit(1);
    }

    if (this.warnings.length > 0) {
      console.warn('\n⚠️  Configuration Warnings:');
      this.warnings.forEach(warn => console.warn(warn));
    }

    return true;
  }

  // Get single config value by path (e.g., 'aiProvider.openai.model')
  get(path, defaultValue = null) {
    const keys = path.split('.');
    let value = this.getConfig();

    for (const key of keys) {
      if (value && typeof value === 'object' && key in value) {
        value = value[key];
      } else {
        return defaultValue;
      }
    }

    return value;
  }

  // Print current configuration (safe - no secrets)
  printConfig() {
    const config = this.getConfig();
    console.log('\n📋 Current Configuration:');
    console.log('========================');
    console.log(`Environment: ${config.server.nodeEnv}`);
    console.log(`Server: ${config.server.host}:${config.server.port}`);
    console.log(`AI Provider: ${config.aiProvider.primary}`);
    console.log(`Logging Level: ${config.logging.level}`);
    console.log(`Cache Enabled: ${config.performance.cacheEnabled}`);
    console.log(`Automation Enabled: ${config.automation.enabled}`);
    console.log(`Monitoring Enabled: ${config.monitoring.enabled}`);
  }
}

module.exports = new ConfigLoader();
