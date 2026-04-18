const logger = require("../utils/logger");

class StorageService {
  constructor() {
    this.storage = new Map();
  }

  async set(key, value) {
    this.storage.set(key, value);
    logger.info(`Storage updated: ${key}`);
    return value;
  }

  async get(key) {
    return this.storage.get(key);
  }

  async delete(key) {
    return this.storage.delete(key);
  }

  async has(key) {
    return this.storage.has(key);
  }

  async getAll() {
    return Object.fromEntries(this.storage);
  }

  async clear() {
    this.storage.clear();
  }

  async getSize() {
    return this.storage.size;
  }

  async incrementKey(key, amount = 1) {
    const current = this.storage.get(key) || 0;
    this.storage.set(key, current + amount);
    return current + amount;
  }

  async appendToList(key, value) {
    const list = this.storage.get(key) || [];
    list.push(value);
    this.storage.set(key, list);
    return list;
  }
}

module.exports = StorageService;
