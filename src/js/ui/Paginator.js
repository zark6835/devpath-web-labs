import { icon } from "./templates.js";

/**
 * Page buttons for the catalog (BEM block .pagination from Lab 3).
 * Shows first, last, current ±1 and "…" gaps.
 */
export class Paginator {
  constructor(root, { onChange }) {
    this.root = root;
    this.onChange = onChange;
    this.root.addEventListener("click", (event) => {
      const button = event.target.closest("[data-page]");
      if (button && !button.disabled) {
        this.onChange(Number(button.dataset.page));
      }
    });
  }

  static pages(page, totalPages) {
    const set = new Set([1, totalPages, page - 1, page, page + 1]);
    const list = [...set].filter((p) => p >= 1 && p <= totalPages).sort((a, b) => a - b);
    return list.flatMap((p, i) => (i && p - list[i - 1] > 1 ? ["gap", p] : [p]));
  }

  render({ page, total, limit }) {
    const totalPages = Math.max(1, Math.ceil(total / limit));
    this.root.hidden = totalPages <= 1;
    if (totalPages <= 1) {
      this.root.innerHTML = "";
      return;
    }
    const arrow = (dir, target, disabled) => `
      <li class="pagination__item">
        <button class="pagination__link pagination__link--arrow" type="button" data-page="${target}" ${disabled ? "disabled" : ""}>
          ${icon(dir === "prev" ? "chevron-left" : "chevron-right")}
          <span class="visually-hidden">${dir === "prev" ? "Previous page" : "Next page"}</span>
        </button>
      </li>`;
    const items = Paginator.pages(page, totalPages)
      .map((p) =>
        p === "gap"
          ? '<li class="pagination__item pagination__item--gap" aria-hidden="true">…</li>'
          : `<li class="pagination__item">
               <button class="pagination__link${p === page ? " pagination__link--active" : ""}" type="button" data-page="${p}"
                 aria-label="Page ${p}"${p === page ? ' aria-current="page"' : ""}>${p}</button>
             </li>`
      )
      .join("");
    this.root.innerHTML = `<ul class="pagination__list">${arrow("prev", page - 1, page === 1)}${items}${arrow("next", page + 1, page === totalPages)}</ul>`;
  }
}
