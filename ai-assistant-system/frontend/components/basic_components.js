class Button {
  constructor(text, onclick, className = "btn-primary") {
    this.text = text;
    this.onclick = onclick;
    this.className = className;
  }

  render() {
    const button = document.createElement("button");
    button.textContent = this.text;
    button.className = `btn ${this.className}`;
    button.onclick = this.onclick;
    return button;
  }
}

class InputField {
  constructor(type = "text", placeholder = "", name = "") {
    this.type = type;
    this.placeholder = placeholder;
    this.name = name;
  }

  render() {
    const input = document.createElement("input");
    input.type = this.type;
    input.placeholder = this.placeholder;
    input.name = this.name;
    input.className = "input-field";
    return input;
  }
}

class Card {
  constructor(title, content) {
    this.title = title;
    this.content = content;
  }

  render() {
    const card = document.createElement("div");
    card.className = "card";
    card.innerHTML = `<h3>${this.title}</h3><p>${this.content}</p>`;
    return card;
  }
}

module.exports = { Button, InputField, Card };
