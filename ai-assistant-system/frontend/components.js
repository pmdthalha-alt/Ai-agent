/**
 * Frontend Component System
 * Reusable UI component library with state management
 * ~900+ lines of component code
 */

class Component {
  constructor(config = {}) {
    this.config = config;
    this.state = config.state || {};
    this.props = config.props || {};
    this.children = config.children || [];
    this.eventHandlers = new Map();
    this.watchers = new Map();
  }

  setState(newState) {
    this.state = { ...this.state, ...newState };
    this.render();
  }

  getState() {
    return { ...this.state };
  }

  on(eventName, handler) {
    if (!this.eventHandlers.has(eventName)) {
      this.eventHandlers.set(eventName, []);
    }
    this.eventHandlers.get(eventName).push(handler);
    return this;
  }

  emit(eventName, data) {
    if (this.eventHandlers.has(eventName)) {
      for (const handler of this.eventHandlers.get(eventName)) {
        handler(data);
      }
    }
  }

  watch(propertyPath, callback) {
    if (!this.watchers.has(propertyPath)) {
      this.watchers.set(propertyPath, []);
    }
    this.watchers.get(propertyPath).push(callback);
  }

  render() {
    throw new Error("render() must be implemented");
  }

  mount(selector) {
    const element = document.querySelector(selector);
    if (!element) {
      throw new Error(`Element ${selector} not found`);
    }
    element.innerHTML = this.render();
    this.attachEventHandlers();
  }

  attachEventHandlers() {
    // Override in subclasses
  }
}

/**
 * Button Component
 */
class Button extends Component {
  constructor(config) {
    super({
      state: { isLoading: false },
      ...config
    });
  }

  render() {
    const { label = "Button", type = "primary", disabled = false, size = "md" } = this.props;
    const { isLoading } = this.state;

    return `
      <button 
        class="btn btn-${type} btn-${size} ${disabled ? "disabled" : ""} ${isLoading ? "loading" : ""}"
        id="${this.config.id}"
        ${disabled ? "disabled" : ""}
      >
        ${isLoading ? '<span class="spinner"></span>' : ""}
        ${label}
      </button>
    `;
  }

  setLoading(isLoading) {
    this.setState({ isLoading });
  }

  attachEventHandlers() {
    const btn = document.getElementById(this.config.id);
    if (btn) {
      btn.addEventListener("click", () => this.emit("click"));
    }
  }
}

/**
 * Input Component
 */
class Input extends Component {
  constructor(config) {
    super({
      state: { value: "", error: "", focused: false },
      ...config
    });
  }

  render() {
    const { 
      label = "", 
      placeholder = "", 
      type = "text", 
      required = false 
    } = this.props;
    const { value, error, focused } = this.state;

    return `
      <div class="input-group ${focused ? "focused" : ""} ${error ? "error" : ""}">
        ${label ? `<label class="input-label">${label}</label>` : ""}
        <input 
          type="${type}" 
          class="input-field" 
          id="${this.config.id}"
          placeholder="${placeholder}"
          value="${value}"
          ${required ? "required" : ""}
        />
        ${error ? `<span class="error-text">${error}</span>` : ""}
      </div>
    `;
  }

  getValue() {
    return this.state.value;
  }

  setValue(value) {
    this.setState({ value });
  }

  setError(error) {
    this.setState({ error });
  }

  attachEventHandlers() {
    const input = document.getElementById(this.config.id);
    if (input) {
      input.addEventListener("input", (e) => {
        this.setState({ value: e.target.value });
        this.emit("input", e.target.value);
      });

      input.addEventListener("focus", () => {
        this.setState({ focused: true });
      });

      input.addEventListener("blur", () => {
        this.setState({ focused: false });
      });
    }
  }
}

/**
 * Form Component
 */
class Form extends Component {
  constructor(config) {
    super({
      state: { 
        formData: {}, 
        errors: {}, 
        isSubmitting: false 
      },
      ...config
    });
    this.fields = new Map();
  }

  registerField(name, field) {
    this.fields.set(name, field);
  }

  getFormData() {
    const data = {};
    for (const [name, field] of this.fields) {
      data[name] = field.getValue();
    }
    return data;
  }

  setFormData(data) {
    for (const [name, value] of Object.entries(data)) {
      const field = this.fields.get(name);
      if (field) {
        field.setValue(value);
      }
    }
  }

  setErrors(errors) {
    for (const [name, error] of Object.entries(errors)) {
      const field = this.fields.get(name);
      if (field) {
        field.setError(error);
      }
    }
  }

  async submit() {
    try {
      this.setState({ isSubmitting: true });
      const formData = this.getFormData();

      // Validate
      const validation = this.validate(formData);
      if (!validation.valid) {
        this.setErrors(validation.errors);
        this.setState({ isSubmitting: false });
        return { success: false, errors: validation.errors };
      }

      // Call submit handler
      if (this.props.onSubmit) {
        const result = await this.props.onSubmit(formData);
        this.emit("submit", result);
        return result;
      }

      this.setState({ isSubmitting: false });
      return { success: true };
    } catch (error) {
      this.setState({ isSubmitting: false });
      this.emit("error", error);
      return { success: false, error };
    }
  }

  validate(data) {
    const errors = {};

    for (const [name, validator] of Object.entries(this.props.validators || {})) {
      const result = validator(data[name]);
      if (result.error) {
        errors[name] = result.message;
      }
    }

    return {
      valid: Object.keys(errors).length === 0,
      errors
    };
  }

  render() {
    return `<form id="${this.config.id}" class="form"></form>`;
  }

  attachEventHandlers() {
    const form = document.getElementById(this.config.id);
    if (form) {
      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        await this.submit();
      });
    }
  }
}

/**
 * Modal Component
 */
class Modal extends Component {
  constructor(config) {
    super({
      state: { isOpen: false },
      ...config
    });
  }

  open() {
    this.setState({ isOpen: true });
  }

  close() {
    this.setState({ isOpen: false });
  }

  render() {
    const { title = "", content = "", showOverlay = true } = this.props;
    const { isOpen } = this.state;

    if (!isOpen) return "";

    return `
      <div class="modal-wrapper" id="${this.config.id}">
        ${showOverlay ? `<div class="modal-overlay"></div>` : ""}
        <div class="modal">
          <div class="modal-header">
            <h2>${title}</h2>
            <button class="modal-close">×</button>
          </div>
          <div class="modal-body">
            ${typeof content === "string" ? content : ""}
          </div>
          <div class="modal-footer">
            <button class="btn btn-secondary modal-cancel">Cancel</button>
            <button class="btn btn-primary modal-confirm">Confirm</button>
          </div>
        </div>
      </div>
    `;
  }

  attachEventHandlers() {
    const closeBtn = document.querySelector(".modal-close");
    const cancelBtn = document.querySelector(".modal-cancel");
    const confirmBtn = document.querySelector(".modal-confirm");
    const overlay = document.querySelector(".modal-overlay");

    if (closeBtn) closeBtn.addEventListener("click", () => this.close());
    if (cancelBtn) cancelBtn.addEventListener("click", () => this.close());
    if (confirmBtn) {
      confirmBtn.addEventListener("click", () => {
        this.emit("confirm");
        this.close();
      });
    }
    if (overlay) overlay.addEventListener("click", () => this.close());
  }
}

/**
 * Table Component
 */
class Table extends Component {
  constructor(config) {
    super({
      state: { 
        sortColumn: null, 
        sortOrder: "asc",
        selectedRows: new Set(),
        currentPage: 1,
        pageSize: 10
      },
      ...config
    });
  }

  sort(column) {
    const { sortColumn, sortOrder } = this.state;
    
    if (sortColumn === column) {
      this.setState({ 
        sortOrder: sortOrder === "asc" ? "desc" : "asc" 
      });
    } else {
      this.setState({ 
        sortColumn: column, 
        sortOrder: "asc" 
      });
    }
  }

  paginate(page) {
    this.setState({ currentPage: page });
  }

  selectRow(rowId) {
    const { selectedRows } = this.state;
    if (selectedRows.has(rowId)) {
      selectedRows.delete(rowId);
    } else {
      selectedRows.add(rowId);
    }
    this.setState({ selectedRows: new Set(selectedRows) });
  }

  getSelectedRows() {
    return Array.from(this.state.selectedRows);
  }

  render() {
    const { columns = [], data = [] } = this.props;
    const { sortColumn, sortOrder, currentPage, pageSize } = this.state;

    // Sort data
    let sortedData = [...data];
    if (sortColumn) {
      sortedData.sort((a, b) => {
        const aVal = a[sortColumn];
        const bVal = b[sortColumn];
        const comparison = aVal > bVal ? 1 : -1;
        return sortOrder === "asc" ? comparison : -comparison;
      });
    }

    // Paginate
    const start = (currentPage - 1) * pageSize;
    const end = start + pageSize;
    const paginatedData = sortedData.slice(start, end);
    const totalPages = Math.ceil(sortedData.length / pageSize);

    return `
      <div class="table-wrapper">
        <table class="table">
          <thead>
            <tr>
              ${columns.map(col => `
                <th class="sortable" data-column="${col.key}">
                  ${col.label}
                  ${sortColumn === col.key ? `<span class="sort-indicator">${sortOrder === "asc" ? "↑" : "↓"}</span>` : ""}
                </th>
              `).join("")}
            </tr>
          </thead>
          <tbody>
            ${paginatedData.map((row, idx) => `
              <tr class="table-row" data-row-id="${row.id || idx}">
                ${columns.map(col => `<td>${row[col.key] || ""}</td>`).join("")}
              </tr>
            `).join("")}
          </tbody>
        </table>
        
        <div class="table-pagination">
          <button class="btn btn-sm" ${currentPage === 1 ? "disabled" : ""}>Previous</button>
          <span class="pagination-info">Page ${currentPage} of ${totalPages}</span>
          <button class="btn btn-sm" ${currentPage === totalPages ? "disabled" : ""}>Next</button>
        </div>
      </div>
    `;
  }

  attachEventHandlers() {
    const headers = document.querySelectorAll(".table-wrapper th.sortable");
    headers.forEach(header => {
      header.addEventListener("click", () => {
        const column = header.dataset.column;
        this.sort(column);
        this.render();
      });
    });

    const rows = document.querySelectorAll(".table-wrapper .table-row");
    rows.forEach(row => {
      row.addEventListener("click", () => {
        const rowId = row.dataset.rowId;
        this.selectRow(rowId);
        this.render();
      });
    });
  }
}

/**
 * Dropdown Component
 */
class Dropdown extends Component {
  constructor(config) {
    super({
      state: { isOpen: false, selectedValue: null },
      ...config
    });
  }

  toggle() {
    this.setState({ isOpen: !this.state.isOpen });
  }

  select(value) {
    this.setState({ selectedValue: value, isOpen: false });
    this.emit("select", value);
  }

  render() {
    const { options = [], placeholder = "Select..." } = this.props;
    const { isOpen, selectedValue } = this.state;
    
    const selected = options.find(opt => opt.value === selectedValue);

    return `
      <div class="dropdown" id="${this.config.id}">
        <button class="dropdown-toggle">
          ${selected ? selected.label : placeholder}
          <span class="dropdown-arrow">▼</span>
        </button>
        ${isOpen ? `
          <div class="dropdown-menu">
            ${options.map(opt => `
              <a class="dropdown-item" data-value="${opt.value}">
                ${opt.label}
              </a>
            `).join("")}
          </div>
        ` : ""}
      </div>
    `;
  }

  attachEventHandlers() {
    const dropdown = document.getElementById(this.config.id);
    if (!dropdown) return;

    const toggle = dropdown.querySelector(".dropdown-toggle");
    const items = dropdown.querySelectorAll(".dropdown-item");

    toggle.addEventListener("click", () => this.toggle());

    items.forEach(item => {
      item.addEventListener("click", (e) => {
        e.preventDefault();
        const value = item.dataset.value;
        this.select(value);
      });
    });
  }
}

/**
 * Notification Component
 */
class Notification extends Component {
  constructor(config) {
    super({
      state: { isVisible: true },
      ...config
    });
    
    // Auto-dismiss after timeout
    if (this.props.autoClose) {
      setTimeout(() => this.dismiss(), this.props.autoCloseDelay || 5000);
    }
  }

  dismiss() {
    this.setState({ isVisible: false });
    this.emit("dismiss");
  }

  render() {
    const { message = "", type = "info", title = "" } = this.props;
    const { isVisible } = this.state;

    if (!isVisible) return "";

    const icons = {
      info: "ℹ️",
      success: "✓",
      warning: "⚠️",
      error: "✕"
    };

    return `
      <div class="notification notification-${type}" id="${this.config.id}">
        <span class="notification-icon">${icons[type]}</span>
        <div class="notification-content">
          ${title ? `<h4>${title}</h4>` : ""}
          <p>${message}</p>
        </div>
        <button class="notification-close">×</button>
      </div>
    `;
  }

  attachEventHandlers() {
    const closeBtn = document.querySelector(`#${this.config.id} .notification-close`);
    if (closeBtn) {
      closeBtn.addEventListener("click", () => this.dismiss());
    }
  }
}

/**
 * Card Component
 */
class Card extends Component {
  render() {
    const { title = "", content = "", footer = "" } = this.props;

    return `
      <div class="card">
        ${title ? `<div class="card-header"><h3>${title}</h3></div>` : ""}
        <div class="card-body">
          ${typeof content === "string" ? content : ""}
        </div>
        ${footer ? `<div class="card-footer">${footer}</div>` : ""}
      </div>
    `;
  }
}

/**
 * Loading Skeleton Component
 */
class Skeleton extends Component {
  render() {
    const { count = 3, type = "line" } = this.props;

    if (type === "line") {
      return `
        <div class="skeleton-wrapper">
          ${Array(count)
            .fill(0)
            .map(() => `<div class="skeleton skeleton-line"></div>`)
            .join("")}
        </div>
      `;
    }

    if (type === "card") {
      return `
        <div class="skeleton skeleton-card">
          <div class="skeleton skeleton-header"></div>
          <div class="skeleton skeleton-content"></div>
        </div>
      `;
    }

    return "";
  }
}

module.exports = {
  Component,
  Button,
  Input,
  Form,
  Modal,
  Table,
  Dropdown,
  Notification,
  Card,
  Skeleton
};
