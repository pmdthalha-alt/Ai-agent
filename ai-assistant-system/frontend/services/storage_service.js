class StorageService {
  constructor(prefix = "app_") {
    this.prefix = prefix;
  }

  set(key, value) {
    localStorage.setItem(`${this.prefix}${key}`, JSON.stringify(value));
  }

  get(key) {
    const item = localStorage.getItem(`${this.prefix}${key}`);
    return item ? JSON.parse(item) : null;
  }

  remove(key) {
    localStorage.removeItem(`${this.prefix}${key}`);
  }

  clear() {
    Object.keys(localStorage)
      .filter((key) => key.startsWith(this.prefix))
      .forEach((key) => localStorage.removeItem(key));
  }

  getAllKeys() {
    return Object.keys(localStorage)
      .filter((key) => key.startsWith(this.prefix))
      .map((key) => key.replace(this.prefix, ""));
  }

  exists(key) {
    return localStorage.getItem(`${this.prefix}${key}`) !== null;
  }
}

module.exports = StorageService;
