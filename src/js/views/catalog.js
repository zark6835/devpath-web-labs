import { HashRouter } from "../core/router.js";
import { ListView } from "../ui/ListView.js";
import { Paginator } from "../ui/Paginator.js";
import { courseCard, esc, icon } from "../ui/templates.js";
import { categoryService, courseService } from "../services/index.js";
import { PAGE_SIZE } from "../services/CourseService.js";

const MULTI = ["category", "price", "duration"];
const LEVELS = { beginner: "Beginner", intermediate: "Intermediate", advanced: "Advanced" };
const DURATION_LABELS = { short: "Under 10 h", medium: "10–40 h", long: "40+ h" };

/**
 * Catalog page (courses.html#/list?...).
 * The whole UI state lives in the URL hash, so filters survive reloads,
 * back/forward works and a filtered list can be shared as a link.
 */
export class CatalogPage {
  constructor(root, { likes }) {
    this.root = root;
    this.likes = likes;
    this.state = CatalogPage.defaults();
    this.requestId = 0;

    this.toolbar = root.querySelector('[data-form="toolbar"]');
    this.filters = root.querySelector('[data-form="filters"]');
    this.count = root.querySelector('[data-bind="count"]');
    this.chips = root.querySelector('[data-list="chips"]');
    this.categoriesBox = root.querySelector('[data-list="filter-categories"]');
    this.applyButton = root.querySelector('[data-bind="apply"]');

    this.list = new ListView(root.querySelector('[data-list="courses"]'), {
      itemClass: "course-list__item",
      renderItem: (course) =>
        courseCard(course, {
          liked: this.likes.isLiked(course.id),
          sizes: "(min-width: 1280px) 262px, (min-width: 768px) 45vw, calc(100vw - 48px)"
        }),
      empty: {
        title: "No courses match your filters",
        text: "Try removing a filter or searching for something else.",
        action: '<button class="button button--secondary button--small" type="button" data-clear>Clear all filters</button>'
      },
      onRetry: () => {
        if (!this.categories) {
          this.renderCategoryFilters().then(() => this.syncForm());
        }
        this.load({ force: true });
      }
    });
    this.paginator = new Paginator(root.querySelector('[data-bind="pagination"]'), {
      onChange: (page) => this.update({ page }, { keepPage: true, scroll: true })
    });
    this.router = new HashRouter({ "/list": (route) => this.onRoute(route) }, { fallback: "/list" });
  }

  static defaults() {
    return { q: "", category: [], level: "all", price: [], rating: "", duration: [], sort: "popular", page: 1 };
  }

  static fromQuery(query) {
    const state = CatalogPage.defaults();
    for (const [key, value] of query) {
      if (MULTI.includes(key)) {
        state[key] = value.split(",").filter(Boolean);
      } else if (key === "page") {
        state.page = Math.max(1, Number.parseInt(value, 10) || 1);
      } else if (key in state) {
        state[key] = value;
      }
    }
    return state;
  }

  async init() {
    this.migrateSearchParams();
    this.bindEvents();
    await this.renderCategoryFilters();
    this.router.start();
  }

  /** courses.html?q=react (home search form) -> courses.html#/list?q=react */
  migrateSearchParams() {
    const search = new URLSearchParams(window.location.search);
    const known = ["q", "category", "level", "sort"].filter((key) => search.has(key));
    if (known.length && !window.location.hash.startsWith("#/")) {
      const query = Object.fromEntries(known.map((key) => [key, search.get(key)]));
      const rest = new URLSearchParams([...search].filter(([key]) => !known.includes(key))).toString();
      history.replaceState(null, "", `${window.location.pathname}${rest ? `?${rest}` : ""}${HashRouter.build("/list", query)}`);
    }
  }

  bindEvents() {
    let timer;
    this.toolbar.addEventListener("submit", (event) => {
      event.preventDefault();
      this.update({ q: this.toolbar.elements.q.value.trim() });
    });
    this.toolbar.elements.q.addEventListener("input", () => {
      clearTimeout(timer);
      timer = setTimeout(() => this.update({ q: this.toolbar.elements.q.value.trim() }), 350);
    });
    this.toolbar.elements.sort.addEventListener("change", (event) => this.update({ sort: event.target.value }));

    // filters apply instantly; "Show results" only closes the mobile sheet
    this.filters.addEventListener("change", () => this.update(this.readFilters()));
    this.filters.addEventListener("submit", (event) => {
      event.preventDefault();
      this.root.querySelector(".filters__close")?.click();
    });
    this.filters.addEventListener("reset", () => setTimeout(() => this.update(this.readFilters())));

    this.root.addEventListener("click", (event) => {
      const chip = event.target.closest("[data-remove]");
      if (chip) {
        const [key, value] = chip.dataset.remove.split(":");
        const current = this.state[key];
        this.update({ [key]: Array.isArray(current) ? current.filter((v) => v !== value) : CatalogPage.defaults()[key] });
      }
      if (event.target.closest("[data-clear]")) {
        this.update({ ...CatalogPage.defaults(), sort: this.state.sort });
      }
    });
  }

  readFilters() {
    const data = new FormData(this.filters);
    return {
      category: data.getAll("category"),
      level: data.get("level") || "all",
      price: data.getAll("price"),
      rating: data.get("rating") || "",
      duration: data.getAll("duration")
    };
  }

  /** Changes state through the URL — the router then calls onRoute() */
  update(patch, { keepPage = false, scroll = false } = {}) {
    const next = { ...this.state, ...patch };
    if (!keepPage) {
      next.page = 1;
    }
    const defaults = CatalogPage.defaults();
    const query = Object.fromEntries(
      Object.entries(next).filter(([key, value]) => JSON.stringify(value) !== JSON.stringify(defaults[key]))
    );
    this.scrollOnRender = scroll;
    this.router.navigate("/list", query);
  }

  onRoute(route) {
    this.state = CatalogPage.fromQuery(route.query);
    this.syncForm();
    this.renderChips();
    this.load();
  }

  async renderCategoryFilters() {
    this.categoriesBox.setAttribute("aria-busy", "true");
    try {
      const categories = await categoryService.all();
      this.categories = categories;
      const legend = this.categoriesBox.querySelector("legend").outerHTML;
      this.categoriesBox.innerHTML =
        legend +
        categories
          .map(
            (c) => `
          <div class="filters__option">
            <div class="checkbox">
              <input class="checkbox__input" type="checkbox" id="category-${esc(c.slug)}" name="category" value="${esc(c.slug)}" />
              <label class="checkbox__label" for="category-${esc(c.slug)}">${esc(c.name)}</label>
            </div>
            <span class="filters__count">${c.coursesCount}</span>
          </div>`
          )
          .join("");
    } catch (error) {
      this.categoriesBox.querySelectorAll(".skeleton, .field__error").forEach((el) => el.remove());
      this.categoriesBox.insertAdjacentHTML("beforeend", `<p class="field__error">${esc(error.message)}</p>`);
    } finally {
      this.categoriesBox.setAttribute("aria-busy", "false");
    }
  }

  /** Reflect state in the controls (after reload / back button) */
  syncForm() {
    const { elements } = this.filters;
    this.toolbar.elements.q.value = this.state.q;
    this.toolbar.elements.sort.value = this.state.sort;
    [...elements].forEach((input) => {
      if (input.type === "checkbox") {
        input.checked = (this.state[input.name] ?? []).includes(input.value);
      } else if (input.type === "radio") {
        input.checked = String(this.state[input.name] ?? "") === input.value;
      }
    });
  }

  renderChips() {
    const label = (key, value) => {
      if (key === "category") {
        return this.categories?.find((c) => c.slug === value)?.name ?? value;
      }
      if (key === "duration") {
        return DURATION_LABELS[value];
      }
      if (key === "price") {
        return value === "free" ? "Free" : "Paid";
      }
      if (key === "rating") {
        return `★ ${value}+`;
      }
      if (key === "level") {
        return LEVELS[value];
      }
      return `“${value}”`;
    };
    const chips = [];
    if (this.state.q) {
      chips.push(["q", this.state.q]);
    }
    MULTI.forEach((key) => this.state[key].forEach((value) => chips.push([key, value])));
    if (this.state.level !== "all") {
      chips.push(["level", this.state.level]);
    }
    if (this.state.rating) {
      chips.push(["rating", this.state.rating]);
    }
    this.chips.innerHTML = chips.length
      ? chips
          .map(
            ([key, value]) => `
        <li><button class="chip chip--selected" type="button" data-remove="${key}:${esc(value)}">
          ${esc(label(key, value))} <span class="visually-hidden">(remove filter)</span>${icon("close", "chip__icon")}
        </button></li>`
          )
          .join("") + '<li><button class="toolbar__clear link-button" type="button" data-clear>Clear all</button></li>'
      : "";
  }

  async load({ force = false } = {}) {
    const id = ++this.requestId;
    this.list.showLoading(PAGE_SIZE);
    this.count.textContent = "Loading courses…";
    try {
      const { items, total } = await courseService.search(this.state, { force });
      if (id !== this.requestId) {
        return; // a newer request has started — ignore this response
      }
      const lastPage = Math.max(1, Math.ceil(total / PAGE_SIZE));
      if (this.state.page > lastPage) {
        this.update({ page: lastPage }, { keepPage: true });
        return;
      }
      this.list.render(items);
      this.paginator.render({ page: this.state.page, total, limit: PAGE_SIZE });
      const from = total ? (this.state.page - 1) * PAGE_SIZE + 1 : 0;
      this.count.textContent = total
        ? `Showing ${from}–${from + items.length - 1} of ${total} ${total === 1 ? "course" : "courses"}`
        : "No courses found";
      if (this.applyButton) {
        this.applyButton.textContent = `Show ${total} ${total === 1 ? "result" : "results"}`;
      }
      if (this.scrollOnRender) {
        this.scrollOnRender = false;
        this.root.querySelector(".catalog__results").scrollIntoView({ behavior: "smooth", block: "start" });
      }
    } catch (error) {
      if (id === this.requestId) {
        this.list.showError(error);
        this.paginator.render({ page: 1, total: 0, limit: PAGE_SIZE });
        this.count.textContent = "Couldn’t load courses";
      }
    }
  }
}

