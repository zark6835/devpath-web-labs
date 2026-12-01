/**
 * Form validation on top of the Constraint Validation API (required, pattern,
 * min / max, minlength / maxlength, type=email) with readable English messages.
 * Errors are shown in <p data-error-for="name">, fields get aria-invalid;
 * on submit the first invalid field receives focus.
 */
const DEFAULT_MESSAGES = {
  valueMissing: "This field is required.",
  typeMismatch: "Please enter a valid email address.",
  patternMismatch: "Please match the requested format.",
  tooShort: (el) => `Please enter at least ${el.minLength} characters.`,
  tooLong: (el) => `Please use no more than ${el.maxLength} characters.`,
  rangeUnderflow: (el) => `The value must be ${el.min} or more.`,
  rangeOverflow: (el) => `The value must be ${el.max} or less.`,
  stepMismatch: "Please enter a whole number."
};

const FIELD_MESSAGES = {
  firstName: { patternMismatch: "Use letters, spaces, apostrophes or hyphens only." },
  lastName: { patternMismatch: "Use letters, spaces, apostrophes or hyphens only." },
  phone: { patternMismatch: "Use 10–18 digits, e.g. +380 67 123 45 67." },
  start: {
    rangeUnderflow: "The start date can’t be in the past.",
    rangeOverflow: "Please choose a date within the next 6 months."
  },
  terms: { valueMissing: "Please accept the terms to continue." },
  plan: { valueMissing: "Please choose a plan." }
};

export class FormValidator {
  constructor(form, { messages = {} } = {}) {
    this.form = form;
    this.messages = { ...FIELD_MESSAGES, ...messages };
    this.touched = new Set();
    form.addEventListener("blur", (event) => this.onBlur(event), true);
    form.addEventListener("input", (event) => this.onInput(event));
    form.addEventListener("change", (event) => this.onInput(event));
  }

  fields() {
    return [...this.form.elements].filter((el) => el.name && el.willValidate);
  }

  onBlur(event) {
    const field = event.target;
    if (field.name && field.willValidate && (field.value || field.required)) {
      this.touched.add(field.name);
      this.check(field);
    }
  }

  onInput(event) {
    const field = event.target;
    if (this.touched.has(field.name)) {
      this.check(field);
    }
  }

  messageFor(field) {
    const { validity } = field;
    for (const key of Object.keys(DEFAULT_MESSAGES)) {
      if (validity[key]) {
        const custom = this.messages[field.name]?.[key] ?? DEFAULT_MESSAGES[key];
        return typeof custom === "function" ? custom(field) : custom;
      }
    }
    return field.validationMessage;
  }

  check(field) {
    if (field.checkValidity()) {
      this.clearError(field);
      return true;
    }
    this.showError(field, this.messageFor(field));
    return false;
  }

  errorBox(field) {
    return this.form.querySelector(`[data-error-for="${field.name}"]`);
  }

  showError(field, message) {
    const group = field instanceof RadioNodeList ? [...field] : [field];
    group.forEach((el) => el.setAttribute("aria-invalid", "true"));
    const box = this.errorBox(group[0]);
    if (box) {
      box.textContent = message;
      box.hidden = false;
    }
  }

  clearError(field) {
    field.removeAttribute("aria-invalid");
    const box = this.errorBox(field);
    if (box) {
      box.hidden = true;
      box.textContent = "";
    }
  }

  validate() {
    const invalid = this.fields().filter((field) => {
      this.touched.add(field.name);
      return !this.check(field);
    });
    invalid[0]?.focus();
    return invalid.length === 0;
  }
}
