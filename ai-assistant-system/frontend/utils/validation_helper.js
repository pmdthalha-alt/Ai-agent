class ValidationHelper {
  static isEmail(email) {
    const regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return regex.test(email);
  }

  static isPhone(phone) {
    const regex = /^\+?1?\d{9,15}$/;
    return regex.test(phone.replace(/\D/g, ""));
  }

  static isStrongPassword(password) {
    const hasUpperCase = /[A-Z]/.test(password);
    const hasLowerCase = /[a-z]/.test(password);
    const hasNumber = /[0-9]/.test(password);
    const hasSpecial = /[!@#$%^&*]/.test(password);
    return password.length >= 8 && hasUpperCase && hasLowerCase && hasNumber && hasSpecial;
  }

  static isURL(url) {
    try {
      new URL(url);
      return true;
    } catch {
      return false;
    }
  }

  static isEmpty(value) {
    return value === null || value === undefined || value === "";
  }

  static isNumber(value) {
    return !isNaN(value) && value !== "";
  }

  static validateRange(value, min, max) {
    return value >= min && value <= max;
  }
}

module.exports = ValidationHelper;
