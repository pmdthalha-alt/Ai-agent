class FormHelper {
  static getFormData(formElement) {
    const formData = new FormData(formElement);
    return Object.fromEntries(formData);
  }

  static setFormData(formElement, data) {
    Object.keys(data).forEach((key) => {
      const input = formElement.querySelector(`[name="${key}"]`);
      if (input) input.value = data[key];
    });
  }

  static clearForm(formElement) {
    formElement.reset();
  }

  static disableForm(formElement) {
    Array.from(formElement.elements).forEach((el) => (el.disabled = true));
  }

  static enableForm(formElement) {
    Array.from(formElement.elements).forEach((el) => (el.disabled = false));
  }

  static validateForm(formElement) {
    return formElement.checkValidity();
  }

  static getFormErrors(formElement) {
    const errors = {};
    Array.from(formElement.elements).forEach((el) => {
      if (!el.checkValidity()) {
        errors[el.name] = el.validationMessage;
      }
    });
    return errors;
  }
}

module.exports = FormHelper;
