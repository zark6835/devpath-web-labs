import { courseService } from "../services/index.js";
import { toaster } from "./Toaster.js";
import { number } from "./templates.js";

const STORAGE_KEY = "devpath:liked";

/**
 * Bonus: "like" a course with an optimistic UI update.
 * The counter and aria-pressed change immediately; PATCH /t5_courses/:id runs
 * in the background; if it fails, every button of that course rolls back.
 * Try it with ?fail=writes in the URL.
 */
export class LikeController {
  constructor(root = document) {
    this.pending = new Set();
    this.liked = new Set(LikeController.read());
    root.addEventListener("click", (event) => {
      const button = event.target.closest("[data-like]");
      if (button) {
        event.preventDefault();
        this.toggle(Number(button.dataset.like), button);
      }
    });
  }

  static read() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY)) ?? [];
    } catch {
      return [];
    }
  }

  isLiked(id) {
    return this.liked.has(id);
  }

  persist() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...this.liked]));
  }

  paint(id, liked, count) {
    document.querySelectorAll(`[data-like="${id}"]`).forEach((button) => {
      button.setAttribute("aria-pressed", String(liked));
      button.setAttribute("aria-label", button.getAttribute("aria-label").replace(/^(Add to|Remove from)/, liked ? "Remove from" : "Add to"));
      const counter = button.querySelector("[data-like-count]");
      if (counter) {
        counter.textContent = number(count);
      }
      button.classList.toggle("like-button--pop", liked);
    });
  }

  async toggle(id, button) {
    if (this.pending.has(id)) {
      return;
    }
    const counter = button.querySelector("[data-like-count]");
    const before = Number((counter?.textContent ?? "0").replace(/\D/g, ""));
    const wasLiked = this.liked.has(id);
    const after = before + (wasLiked ? -1 : 1);

    // 1) optimistic update
    this.pending.add(id);
    wasLiked ? this.liked.delete(id) : this.liked.add(id);
    this.persist();
    this.paint(id, !wasLiked, after);
    document.querySelectorAll(`[data-like="${id}"]`).forEach((b) => b.setAttribute("aria-busy", "true"));

    try {
      // 2) server confirms
      await courseService.patch(id, { likes: after });
    } catch (error) {
      // 3) rollback
      wasLiked ? this.liked.add(id) : this.liked.delete(id);
      this.persist();
      this.paint(id, wasLiked, before);
      toaster.show(`Couldn’t save your like — ${error.message}`, { type: "error" });
    } finally {
      this.pending.delete(id);
      document.querySelectorAll(`[data-like="${id}"]`).forEach((b) => b.removeAttribute("aria-busy"));
    }
  }
}
