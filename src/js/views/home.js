import { ListView } from "../ui/ListView.js";
import { courseCard, categoryCard, reviewCard, skeletonCard, skeletonRow } from "../ui/templates.js";
import { categoryService, courseService, reviewService } from "../services/index.js";

/** Home: categories, popular courses and latest reviews — all from the API */
export class HomePage {
  constructor(root, { likes }) {
    this.likes = likes;
    this.lists = {
      categories: new ListView(root.querySelector('[data-list="categories"]'), {
        itemClass: "categories__item",
        skeleton: skeletonRow,
        renderItem: categoryCard,
        onRetry: () => this.loadCategories()
      }),
      popular: new ListView(root.querySelector('[data-list="popular"]'), {
        itemClass: "course-list__item",
        skeleton: skeletonCard,
        renderItem: (course) =>
          courseCard(course, {
            liked: this.likes.isLiked(course.id),
            sizes: "(min-width: 1280px) 340px, (min-width: 768px) 45vw, calc(100vw - 48px)"
          }),
        onRetry: () => this.loadPopular()
      }),
      reviews: new ListView(root.querySelector('[data-list="reviews"]'), {
        itemClass: "testimonials__item",
        renderItem: (review) => reviewCard(review, { caption: review.course?.title }),
        onRetry: () => this.loadReviews()
      })
    };
  }

  init() {
    this.loadCategories();
    this.loadPopular();
    this.loadReviews();
  }

  async load(list, fetcher) {
    try {
      list.render(await fetcher());
    } catch (error) {
      list.showError(error);
    }
  }

  loadCategories() {
    this.lists.categories.showLoading(6);
    return this.load(this.lists.categories, () => categoryService.all());
  }

  loadPopular() {
    this.lists.popular.showLoading(3);
    return this.load(this.lists.popular, async () => (await courseService.search({ sort: "popular", limit: 3 })).items);
  }

  loadReviews() {
    this.lists.reviews.showLoading(3);
    return this.load(this.lists.reviews, async () => {
      const { items } = await reviewService.list({ rating: 5, _sort: "date", _order: "desc", _limit: 3 });
      const courses = await Promise.all(items.map((r) => courseService.get(r.courseId)));
      return items.map((review, i) => ({ ...review, course: courses[i] }));
    });
  }
}
