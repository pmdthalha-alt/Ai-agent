class MathHelper {
  static sum(arr) {
    return arr.reduce((total, num) => total + num, 0);
  }

  static average(arr) {
    return MathHelper.sum(arr) / arr.length;
  }

  static max(arr) {
    return Math.max(...arr);
  }

  static min(arr) {
    return Math.min(...arr);
  }

  static median(arr) {
    const sorted = [...arr].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 !== 0 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  }

  static percentage(value, total) {
    return (value / total) * 100;
  }

  static round(num, decimals = 0) {
    return Math.round(num * Math.pow(10, decimals)) / Math.pow(10, decimals);
  }

  static random(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  static factorial(n) {
    return n <= 1 ? 1 : n * MathHelper.factorial(n - 1);
  }

  static isPrime(n) {
    if (n <= 1) return false;
    for (let i = 2; i <= Math.sqrt(n); i++) {
      if (n % i === 0) return false;
    }
    return true;
  }
}

module.exports = MathHelper;
