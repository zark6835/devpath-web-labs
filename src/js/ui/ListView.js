import { skeletonCard, errorState, emptyState } from "./templates.js";

/**
 * Renders a list of items into a container and handles loading / error / empty states.
 */
export class ListView {
  constructor(root, { renderItem, itemClass = "", skeleton = skeletonCard, empty = {}, onRetry = null }) {
    this.root = root;
    this.renderItem = renderItem;
    this.itemClass = itemClass;
    this.skeleton = skeleton;
    this.empty = empty;
    this.onRetry = onRetry;
  }

  setBusy(busy) {
    this.root.setAttribute("aria-busy", String(busy));
  }

  showLoading(count = 3) {
    this.setBusy(true);
    this.root.innerHTML = Array.from({ length: count }, () => `<li class="${this.itemClass}">${this.skeleton()}</li>`).join("");
  }

  showError(error) {
    this.setBusy(false);
    this.root.innerHTML = `<li class="list-state">${errorState(error.message)}</li>`;
    this.root.querySelector("[data-retry]")?.addEventListener("click", () => this.onRetry?.());
  }

  render(items) {
    this.setBusy(false);
    if (!items.length) {
      this.root.innerHTML = `<li class="list-state">${emptyState(this.empty)}</li>`;
      return;
    }
    this.root.innerHTML = items.map((item, i) => `<li class="${this.itemClass}">${this.renderItem(item, i)}</li>`).join("");
  }
}
