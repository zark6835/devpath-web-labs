/**
 * Toggles a panel (mobile menu, filters sheet) via a button with aria-controls.
 * Adds `openClass` to `root`, syncs aria-expanded, locks page scroll,
 * closes on Escape / backdrop click and returns focus to the toggle.
 */
export class Disclosure {
  constructor({ toggles, root, openClass, closeOn = [], labels = null }) {
    this.toggles = toggles.filter(Boolean);
    this.root = root;
    this.openClass = openClass;
    this.closeOn = closeOn.filter(Boolean);
    this.labels = labels;
    this.isOpen = false;
    this.lastToggle = null;

    if (!this.root || this.toggles.length === 0) {
      return;
    }

    this.toggles.forEach((btn) => btn.addEventListener("click", () => this.toggle(btn)));
    this.closeOn.forEach((el) => el.addEventListener("click", () => this.close()));
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && this.isOpen) {
        this.close();
      }
    });
  }

  toggle(btn) {
    if (this.isOpen) {
      this.close();
    } else {
      this.open(btn);
    }
  }

  open(btn) {
    this.isOpen = true;
    this.lastToggle = btn;
    this.root.classList.add(this.openClass);
    document.body.classList.add("is-locked");
    this.sync();
  }

  close() {
    this.isOpen = false;
    this.root.classList.remove(this.openClass);
    document.body.classList.remove("is-locked");
    this.sync();
    this.lastToggle?.focus();
  }

  sync() {
    this.toggles.forEach((btn) => {
      btn.setAttribute("aria-expanded", String(this.isOpen));
      if (this.labels) {
        btn.setAttribute("aria-label", this.isOpen ? this.labels.close : this.labels.open);
      }
    });
  }
}
