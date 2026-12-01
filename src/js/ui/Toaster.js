/** Small notifications in an aria-live region (success / error). */
export class Toaster {
  constructor() {
    this.root = document.createElement("div");
    this.root.className = "toaster";
    this.root.setAttribute("role", "status");
    this.root.setAttribute("aria-live", "polite");
    document.body.append(this.root);
  }

  show(message, { type = "info", timeout = 3500 } = {}) {
    const toast = document.createElement("p");
    toast.className = `toast toast--${type}`;
    toast.textContent = message;
    this.root.append(toast);
    setTimeout(() => {
      toast.classList.add("toast--leaving");
      toast.addEventListener("animationend", () => toast.remove(), { once: true });
      setTimeout(() => toast.remove(), 600);
    }, timeout);
  }
}

export const toaster = new Toaster();
