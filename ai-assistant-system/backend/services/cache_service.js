// ============================================
// CACHE SERVICE
// Response and data caching layer
// ============================================

const NodeCache = require('node-cache');

class CacheService {
  constructor(config, logger) {
    this.config = config;
    this.logger = logger;
    this.enabled = config.performance.cacheEnabled;
    this.ttl = config.performance.cacheTTL;
    
    // Initialize cache with TTL in seconds
    this.cache = new NodeCache({
      stdTTL: this.ttl,
      checkperiod: Math.round(this.ttl / 6),
    });

    this.stats = {
      hits: 0,
      misses: 0,
      sets: 0,
      deletes: 0,
    };
  }

  // Get value from cache
  get(key) {
    if (!this.enabled) return null;

    const value = this.cache.get(key);
    if (value) {
      this.stats.hits++;
      this.logger?.debug(`Cache hit: ${key}`);
    } else {
      this.stats.misses++;
      this.logger?.debug(`Cache miss: ${key}`);
    }
    return value;
  }

  // Set value in cache
  set(key, value, ttl = null) {
    if (!this.enabled) return true;

    try {
      const cacheOptions = ttl ? [key, value, ttl] : [key, value];
      this.cache.set(...cacheOptions);
      this.stats.sets++;
      this.logger?.debug(`Cache set: ${key}`, { ttl: ttl || this.ttl });
      return true;
    } catch (error) {
      this.logger?.warn(`Cache set failed: ${key}`, { error: error.message });
      return false;
    }
  }

  // Delete key from cache
  delete(key) {
    if (!this.enabled) return;

    try {
      this.cache.del(key);
      this.stats.deletes++;
      this.logger?.debug(`Cache delete: ${key}`);
    } catch (error) {
      this.logger?.warn(`Cache delete failed: ${key}`, { error: error.message });
    }
  }

  // Clear all cache
  flush() {
    if (!this.enabled) return;

    try {
      this.cache.flushAll();
      this.logger?.info('Cache flushed');
    } catch (error) {
      this.logger?.warn('Cache flush failed', { error: error.message });
    }
  }

  // Get or set (if not exists)
  getOrSet(key, fn, ttl = null) {
    if (!this.enabled) {
      return fn();
    }

    const cached = this.get(key);
    if (cached) return cached;

    const value = fn();
    this.set(key, value, ttl);
    return value;
  }

  // Async get or set
  async getOrSetAsync(key, fn, ttl = null) {
    if (!this.enabled) {
      return await fn();
    }

    const cached = this.get(key);
    if (cached) return cached;

    const value = await fn();
    this.set(key, value, ttl);
    return value;
  }

  // Get cache statistics
  getStats() {
    const keys = this.cache.keys();
    const hitRate = this.stats.hits + this.stats.misses > 0
      ? (this.stats.hits / (this.stats.hits + this.stats.misses) * 100).toFixed(2)
      : 0;

    return {
      enabled: this.enabled,
      keys: keys.length,
      hits: this.stats.hits,
      misses: this.stats.misses,
      sets: this.stats.sets,
      deletes: this.stats.deletes,
      hitRate: `${hitRate}%`,
    };
  }

  // Create cache key from parameters
  createKey(prefix, ...params) {
    return `${prefix}:${params.map(p => 
      typeof p === 'string' ? p : JSON.stringify(p)
    ).join(':')}`;
  }

  // Cache user data
  cacheUserData(userId, userData, ttl = this.ttl) {
    const key = this.createKey('user', userId);
    return this.set(key, userData, ttl);
  }

  // Get cached user data
  getCachedUserData(userId) {
    const key = this.createKey('user', userId);
    return this.get(key);
  }

  // Invalidate user cache
  invalidateUserCache(userId) {
    const key = this.createKey('user', userId);
    this.delete(key);
  }

  // Cache conversation
  cacheConversation(conversationId, messages, ttl = this.ttl) {
    const key = this.createKey('conversation', conversationId);
    return this.set(key, messages, ttl);
  }

  // Get cached conversation
  getCachedConversation(conversationId) {
    const key = this.createKey('conversation', conversationId);
    return this.get(key);
  }

  // Cache AI response
  cacheAIResponse(hash, response, ttl = this.ttl) {
    const key = this.createKey('response', hash);
    return this.set(key, response, ttl);
  }

  // Get cached AI response
  getCachedAIResponse(hash) {
    const key = this.createKey('response', hash);
    return this.get(key);
  }

  // Cache API response
  cacheApiResponse(endpoint, params, response, ttl = this.ttl) {
    const key = this.createKey('api', endpoint, JSON.stringify(params));
    return this.set(key, response, ttl);
  }

  // Get cached API response
  getCachedApiResponse(endpoint, params) {
    const key = this.createKey('api', endpoint, JSON.stringify(params));
    return this.get(key);
  }

  // Clear all user caches
  clearAllUserCaches() {
    const keys = this.cache.keys().filter(k => k.startsWith('user:'));
    keys.forEach(k => this.delete(k));
    this.logger?.info('All user caches cleared', { count: keys.length });
  }

  // Clear all conversation caches
  clearAllConversationCaches() {
    const keys = this.cache.keys().filter(k => k.startsWith('conversation:'));
    keys.forEach(k => this.delete(k));
    this.logger?.info('All conversation caches cleared', { count: keys.length });
  }
}

module.exports = CacheService;
