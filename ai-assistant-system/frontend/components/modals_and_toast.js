class Modal {
  constructor(title, content, onClose = () => {}) {
    this.title = title;
    this.content = content;
    this.onClose = onClose;
    this.isOpen = false;
  }

  open() {
    this.isOpen = true;
    const modal = document.createElement("div");
    modal.className = "modal open";
    modal.id = "modal";
    modal.innerHTML = `
      <div class="modal-content">
        <div class="modal-header">
          <h2>${this.title}</h2>
          <button class="close-btn" onclick="document.getElementById('modal').remove();">×</button>
        </div>
        <div class="modal-body">${this.content}</div>
      </div>
    `;
    document.body.appendChild(modal);
  }

  close() {
    this.isOpen = false;
    const modal = document.getElementById("modal");
    if (modal) modal.remove();
    this.onClose();
  }
}

class Toast {
  constructor(message, type = "info", duration = 3000) {
    this.message = message;
    this.type = type;
    this.duration = duration;
  }

  show() {
    const toast = document.createElement("div");
    toast.className = `toast toast-${this.type}`;
    toast.textContent = this.message;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), this.duration);
  }
}

module.exports = { Modal, Toast };
