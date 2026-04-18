class ValidationHelper {
  static validateEmail(email) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }

  static validatePhoneNumber(phone) {
    const phoneRegex = /^\+?1?\d{9,15}$/;
    return phoneRegex.test(phone.replace(/\D/g, ""));
  }

  static validatePassword(password) {
    return password.length >= 8 && /[A-Z]/.test(password) && /[0-9]/.test(password);
  }

  static validateUsername(username) {
    return /^[a-zA-Z0-9_-]{3,20}$/.test(username);
  }

  static validateJSON(data) {
    try {
      JSON.parse(data);
      return true;
    } catch {
      return false;
    }
  }

  static sanitizeInput(input) {
    return input.replace(/[<>\"']/g, "");
  }

  static validateLength(input, min, max) {
    return input.length >= min && input.length <= max;
  }

  static validateInteger(value, min, max) {
    const num = parseInt(value);
    return !isNaN(num) && num >= min && num <= max;
  }
}

module.exports = ValidationHelper;
