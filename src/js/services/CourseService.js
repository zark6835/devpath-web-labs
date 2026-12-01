import { ItemService } from "./ItemService.js";

export const PAGE_SIZE = 6;

const SORTS = {
  popular: { _sort: "students", _order: "desc" },
  rating: { _sort: "rating,students", _order: "desc,desc" },
  newest: { _sort: "updated", _order: "desc" },
  "price-asc": { _sort: "price", _order: "asc" },
  "price-desc": { _sort: "price", _order: "desc" }
};

// hours ranges of the "Duration" filter
const DURATIONS = { short: [0, 9], medium: [10, 40], long: [41, 999] };

/**
 * Courses + joins with categories and instructors (json-server's _expand
 * doesn't work with the t5_ prefixed collections, so the join is done here
 * from two cached requests).
 */
export class CourseService extends ItemService {
  constructor(resource, { categoryService, instructorService, ...options }) {
    super(resource, options);
    this.categories = categoryService;
    this.instructors = instructorService;
  }

  async withRelations(courses) {
    const [categories, instructors] = await Promise.all([this.categories.all(), this.instructors.all()]);
    const join = (course) => ({
      ...course,
      category: categories.find((c) => c.id === course.categoryId),
      instructor: instructors.find((i) => i.id === course.instructorId)
    });
    return Array.isArray(courses) ? courses.map(join) : join(courses);
  }

  /** Converts the catalog UI state into json-server query params */
  async toParams(state) {
    const params = { ...(SORTS[state.sort] ?? SORTS.popular), _page: state.page ?? 1, _limit: state.limit ?? PAGE_SIZE };
    if (state.q) {
      params.q = state.q;
    }
    if (state.category?.length) {
      const categories = await this.categories.all();
      params.categoryId = state.category
        .map((slug) => categories.find((c) => c.slug === slug)?.id)
        .filter(Boolean);
    }
    if (state.level && state.level !== "all") {
      params.level = state.level;
    }
    if (state.price?.length === 1) {
      Object.assign(params, state.price[0] === "free" ? { price: 0 } : { price_gte: 1 });
    }
    if (state.rating) {
      params.rating_gte = state.rating;
    }
    const ranges = (state.duration ?? []).map((d) => DURATIONS[d]).filter(Boolean);
    if (ranges.length) {
      params.hours_gte = Math.min(...ranges.map((r) => r[0]));
      params.hours_lte = Math.max(...ranges.map((r) => r[1]));
    }
    return params;
  }

  async search(state, options) {
    const { items, total, fromCache } = await this.list(await this.toParams(state), options);
    return { items: await this.withRelations(items), total, fromCache };
  }

  async getFull(id) {
    return this.withRelations(await this.get(id));
  }
}
