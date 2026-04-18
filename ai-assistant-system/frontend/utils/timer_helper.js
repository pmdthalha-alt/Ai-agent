class TimerHelper {
  static setTimeout(callback, delay) {
    return setTimeout(callback, delay);
  }

  static clearTimeout(id) {
    clearTimeout(id);
  }

  static setInterval(callback, interval) {
    return setInterval(callback, interval);
  }

  static clearInterval(id) {
    clearInterval(id);
  }

  static debounce(callback, delay) {
    let timeout;
    return function (...args) {
      clearTimeout(timeout);
      timeout = setTimeout(() => callback(...args), delay);
    };
  }

  static throttle(callback, limit) {
    let inThrottle;
    return function (...args) {
      if (!inThrottle) {
        callback(...args);
        inThrottle = true;
        setTimeout(() => (inThrottle = false), limit);
      }
    };
  }

  static delay(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  static now() {
    return Date.now();
  }

  static sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}

module.exports = TimerHelper;
