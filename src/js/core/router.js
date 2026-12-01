/**
 * Minimal hash router: "#/list?page=2", "#/item/1".
 *   const router = new HashRouter({ "/list": showList, "/item/:id": showItem }, { fallback: "/list" });
 *   router.start();
 *   router.navigate("/list", { page: 2 });
 * In-page anchors (#reviews) keep working: they scroll without touching the route.
 */
export class HashRouter {
  constructor(routes, { fallback = null } = {}) {
    this.routes = Object.entries(routes).map(([pattern, handler]) => ({
      pattern,
      handler,
      regex: new RegExp(`^${pattern.replace(/:(\w+)/g, "(?<$1>[^/]+)")}$`)
    }));
    this.fallback = fallback;
    this.current = null;
    this.onHashChange = () => this.resolve();
  }

  static parse(hash = window.location.hash) {
    const [path, search = ""] = hash.replace(/^#/, "").split("?");
    return { path: path || "", query: new URLSearchParams(search) };
  }

  static build(path, query = {}) {
    const params = new URLSearchParams();
    Object.entries(query).forEach(([key, value]) => {
      if (value === undefined || value === null || value === "" || (Array.isArray(value) && !value.length)) {
        return;
      }
      params.set(key, Array.isArray(value) ? value.join(",") : String(value));
    });
    const qs = params.toString();
    return `#${path}${qs ? `?${qs}` : ""}`;
  }

  start() {
    window.addEventListener("hashchange", this.onHashChange);
    document.addEventListener("click", (event) => this.interceptAnchors(event));
    this.resolve();
    return this;
  }

  navigate(path, query = {}, { replace = false } = {}) {
    const hash = HashRouter.build(path, query);
    if (hash === window.location.hash) {
      this.resolve();
    } else if (replace) {
      history.replaceState(null, "", hash);
      this.resolve();
    } else {
      window.location.hash = hash;
    }
  }

  resolve() {
    const { path, query } = HashRouter.parse();
    if (path && !path.startsWith("/")) {
      return; // plain anchor such as #main — not a route
    }
    for (const route of this.routes) {
      const match = path.match(route.regex);
      if (match) {
        this.current = { path, params: match.groups ?? {}, query };
        route.handler(this.current);
        return;
      }
    }
    if (this.fallback) {
      this.navigate(this.fallback, {}, { replace: true });
    }
  }

  /** "#reviews" style links would replace the route — scroll to the target instead */
  interceptAnchors(event) {
    const link = event.target.closest('a[href^="#"]');
    if (!link || link.getAttribute("href").startsWith("#/") || link.getAttribute("href") === "#") {
      return;
    }
    const target = document.getElementById(link.getAttribute("href").slice(1));
    if (target && HashRouter.parse().path.startsWith("/")) {
      event.preventDefault();
      target.scrollIntoView({ behavior: "smooth", block: "start" });
      target.setAttribute("tabindex", "-1");
      target.focus({ preventScroll: true });
    }
  }
}
