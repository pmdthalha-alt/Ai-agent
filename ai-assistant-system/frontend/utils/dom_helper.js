class DOMHelper {
  static querySelector(selector) {
    return document.querySelector(selector);
  }

  static querySelectorAll(selector) {
    return document.querySelectorAll(selector);
  }

  static getElementById(id) {
    return document.getElementById(id);
  }

  static createElement(tag, className = "", innerHTML = "") {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (innerHTML) el.innerHTML = innerHTML;
    return el;
  }

  static appendChild(parent, child) {
    if (typeof child === "string") {
      parent.innerHTML += child;
    } else {
      parent.appendChild(child);
    }
  }

  static removeChild(parent, child) {
    if (parent.contains(child)) parent.removeChild(child);
  }

  static addClass(el, className) {
    el.classList.add(className);
  }

  static removeClass(el, className) {
    el.classList.remove(className);
  }

  static toggleClass(el, className) {
    el.classList.toggle(className);
  }

  static hasClass(el, className) {
    return el.classList.contains(className);
  }

  static setText(el, text) {
    el.textContent = text;
  }

  static setHTML(el, html) {
    el.innerHTML = html;
  }

  static show(el) {
    el.style.display = "";
  }

  static hide(el) {
    el.style.display = "none";
  }

  static on(el, event, callback) {
    el.addEventListener(event, callback);
  }

  static off(el, event, callback) {
    el.removeEventListener(event, callback);
  }
}

module.exports = DOMHelper;
