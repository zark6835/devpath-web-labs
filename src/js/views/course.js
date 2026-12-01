import dayjs from "dayjs";
import { HashRouter } from "../core/router.js";
import { courseService, moduleService, reviewService } from "../services/index.js";
import {
  courseCard,
  duration,
  errorState,
  esc,
  icon,
  likeButton,
  money,
  number,
  picture,
  reviewCard,
  stars,
  capitalize
} from "../ui/templates.js";

/**
 * Course details (course.html#/item/:id). Old links course.html?id=1 are redirected.
 * Course, modules, reviews and related courses are loaded in parallel from the API.
 */
export class CoursePage {
  constructor(root, { likes }) {
    this.root = root;
    this.likes = likes;
    this.router = new HashRouter(
      { "/item/:id": (route) => this.show(Number(route.params.id), { section: route.query.get("section") }) },
      { fallback: "/item/1" }
    );
  }

  init() {
    const legacyId = new URLSearchParams(window.location.search).get("id");
    if (legacyId && !window.location.hash.startsWith("#/")) {
      history.replaceState(null, "", `${window.location.pathname}#/item/${legacyId}`);
    }
    this.root.addEventListener("click", (event) => {
      if (event.target.closest("[data-retry]")) {
        this.show(this.id, { force: true });
      }
    });
    this.router.start();
  }

  async show(id, { force = false, section = null } = {}) {
    this.id = id;
    this.root.setAttribute("aria-busy", "true");
    this.root.classList.add("is-loading");
    try {
      const course = await (force ? courseService.withRelations(await courseService.get(id, { force })) : courseService.getFull(id));
      const [modules, reviews, related] = await Promise.all([
        moduleService.list({ courseId: id, _sort: "position" }),
        reviewService.list({ courseId: id, _sort: "date", _order: "desc" }),
        courseService.list({ categoryId: course.categoryId, id_ne: id, _sort: "students", _order: "desc", _limit: 3 })
      ]);
      let relatedItems = related.items;
      if (relatedItems.length < 3) {
        const extra = await courseService.list({ id_ne: id, _sort: "rating", _order: "desc", _limit: 6 });
        relatedItems = [...relatedItems, ...extra.items.filter((c) => !relatedItems.some((r) => r.id === c.id))].slice(0, 3);
      }
      this.render(course, modules.items, reviews.items, await courseService.withRelations(relatedItems));
      document.title = `${course.title} — DevPath`;
    } catch (error) {
      this.root.innerHTML = `<section class="hero"><div class="container course-error">${
        error.status === 404
          ? `<div class="state" role="alert"><p class="state__title">Course not found</p><p class="state__text">There is no course with id ${esc(id)}.</p><a class="button button--primary button--small" href="./courses.html#/list">Browse all courses</a></div>`
          : errorState(error.message)
      }</div></section>`;
    } finally {
      this.root.setAttribute("aria-busy", "false");
      this.root.classList.remove("is-loading");
    }
    const target = section && document.getElementById(section);
    if (target) {
      target.closest("section, .card")?.scrollIntoView({ behavior: "smooth", block: "start" });
    } else if (window.scrollY > 0) {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  render(c, modules, reviews, related) {
    const discount = c.oldPrice ? Math.round((1 - c.price / c.oldPrice) * 100) : 0;
    const liked = this.likes.isLiked(c.id);
    const totalMinutes = modules.reduce((sum, m) => {
      const [, h = 0, min = 0] = m.duration.match(/PT(?:(\d+)H)?(?:(\d+)M)?/) ?? [];
      return sum + Number(h) * 60 + Number(min);
    }, 0);
    const bars = [5, 4, 3, 2, 1].map((star) => {
      const pct = reviews.length ? Math.round((reviews.filter((r) => r.rating === star).length / reviews.length) * 100) : 0;
      return [star, pct];
    });

    this.root.innerHTML = `
      <section class="course-hero hero" aria-labelledby="course-title">
        <div class="course-hero__inner container">
          <div class="course-hero__info">
            <nav class="breadcrumbs" aria-label="Breadcrumb">
              <ol class="breadcrumbs__list">
                <li class="breadcrumbs__item"><a class="breadcrumbs__link" href="./index.html">Home</a>${icon("chevron-right", "breadcrumbs__sep")}</li>
                <li class="breadcrumbs__item"><a class="breadcrumbs__link" href="./courses.html#/list">Courses</a>${icon("chevron-right", "breadcrumbs__sep")}</li>
                <li class="breadcrumbs__item"><a class="breadcrumbs__link" href="./courses.html#/list?category=${esc(c.category.slug)}">${esc(c.category.name)}</a>${icon("chevron-right", "breadcrumbs__sep")}</li>
                <li class="breadcrumbs__item"><span class="breadcrumbs__current" aria-current="page">${esc(c.title)}</span></li>
              </ol>
            </nav>
            <ul class="course-hero__badges" role="list">
              <li class="badge badge--outline">${esc(c.category.name)}</li>
              <li class="badge badge--tint">${capitalize(c.level)}</li>
              ${c.students > 10000 ? '<li class="badge badge--warning">Bestseller</li>' : ""}
              ${c.price === 0 ? '<li class="badge badge--success">Free</li>' : ""}
            </ul>
            <h1 class="course-hero__title" id="course-title">${esc(c.title)}</h1>
            <p class="course-hero__lead">${esc(c.description)}</p>
            <ul class="course-hero__meta meta" role="list">
              <li class="meta__item meta__item--rating">
                ${stars()} <strong class="meta__value">${c.rating}</strong><span class="visually-hidden"> out of 5</span>
                <span>(${number(c.reviewsCount)} reviews)</span>
              </li>
              <li class="meta__item">${icon("users", "meta__icon")} ${number(c.students)} students</li>
              <li class="meta__item">${icon("calendar", "meta__icon")} Updated <time datetime="${esc(c.updated)}">${dayjs(`${c.updated}-01`).format("MMM YYYY")}</time></li>
            </ul>
            <div class="course-hero__author author">
              <span class="author__avatar author__avatar--xl" aria-hidden="true">${esc(c.instructor.initials)}</span>
              <p class="author__text">
                <span class="author__name">Created by <a class="author__link" href="#instructor">${esc(c.instructor.name)}</a></span>
                <span class="author__caption">${esc(c.instructor.role)}</span>
              </p>
            </div>
          </div>
          <figure class="course-hero__preview preview">
            ${picture({
              dir: "courses",
              name: c.slug,
              widths: [400, 800],
              size: [400, 214],
              sizes: "(min-width: 1280px) 482px, calc(100vw - 48px)",
              alt: `${c.title} — course preview`,
              className: "preview__image",
              lazy: false
            })}
            <figcaption class="preview__caption">
              <a class="preview__play" href="#curriculum">
                <span class="preview__play-icon">${icon("play-circle")}</span> Preview this course
              </a>
            </figcaption>
          </figure>
        </div>
      </section>

      <div class="course__body container">
        <aside class="course__aside" aria-labelledby="purchase-title">
          <div class="purchase card">
            <h2 class="purchase__title visually-hidden" id="purchase-title">Price and enrollment</h2>
            <p class="purchase__price price price--large">
              <data class="price__current" value="${c.price}">${money(c.price)}</data>
              ${c.oldPrice ? `<del class="price__old"><span class="visually-hidden">Old price </span>$${c.oldPrice}</del>` : ""}
              ${discount > 0 ? `<span class="price__badge badge badge--success">${discount}% off</span>` : ""}
            </p>
            ${c.oldPrice ? `<p class="purchase__deadline">${icon("clock")} Early-bird price ends in 2 days</p>` : ""}
            <a class="purchase__enroll button button--primary button--block" href="./enroll.html#/item/${c.id}">
              Enroll now ${icon("arrow-right", "button__icon")}
            </a>
            ${likeButton(c, liked, "purchase__like")}
            <p class="purchase__guarantee u-text-center">30-day money-back guarantee</p>
            <hr class="purchase__divider divider" />
            <h3 class="purchase__includes-title">This course includes</h3>
            <ul class="purchase__includes icon-list" role="list">
              <li class="icon-list__item">${icon("play-circle")} <span>${c.hours} hours of on-demand video</span></li>
              <li class="icon-list__item">${icon("book")} <span>${c.exercises} coding exercises</span></li>
              <li class="icon-list__item">${icon("briefcase")} <span>${c.projects} portfolio projects</span></li>
              <li class="icon-list__item">${icon("award")} <span>Certificate of completion</span></li>
              <li class="icon-list__item">${icon("infinity")} <span>Lifetime access</span></li>
            </ul>
          </div>
          <section class="help-card" aria-labelledby="help-title">
            <h3 class="help-card__title" id="help-title">${icon("message")} <span>Questions about enrollment?</span></h3>
            <p class="help-card__text">Write to us — we reply within 24 hours: <a class="help-card__link" href="mailto:info@devpath.example">info@devpath.example</a></p>
          </section>
        </aside>

        <div class="course__main">
          <nav class="course__tabs tabs" aria-label="Course sections">
            <ul class="tabs__list" role="list">
              ${[
                ["outcomes", "Overview"],
                ["curriculum", "Curriculum"],
                ["instructor", "Instructor"],
                ["reviews", "Reviews"]
              ]
                .map(([id, label], i) => `<li><a class="tabs__link${i === 0 ? " tabs__link--active" : ""}" href="#${id}"${i === 0 ? ' aria-current="true"' : ""}>${label}</a></li>`)
                .join("")}
            </ul>
          </nav>

          <section class="course__section outcomes card" id="outcomes" aria-labelledby="outcomes-title">
            <h2 class="outcomes__title" id="outcomes-title">What you’ll learn</h2>
            <ul class="outcomes__list checklist" role="list">
              ${c.outcomes.map((item) => `<li class="checklist__item">${esc(item)}</li>`).join("")}
            </ul>
          </section>

          <section class="course__section curriculum" id="curriculum" aria-labelledby="curriculum-title">
            <header class="curriculum__head">
              <h2 class="curriculum__title" id="curriculum-title">Course curriculum</h2>
              <p class="curriculum__summary">${modules.length} sections · ${c.lessons} lessons ·
                <time datetime="PT${Math.floor(totalMinutes / 60)}H${totalMinutes % 60}M">${duration(`PT${Math.floor(totalMinutes / 60)}H${totalMinutes % 60}M`)}</time> total length</p>
            </header>
            <ol class="curriculum__list" role="list">
              ${modules
                .map(
                  (m, i) => `
                <li class="curriculum__item">
                  <details class="module"${i === 0 ? " open" : ""}>
                    <summary class="module__summary">
                      ${icon("chevron-down", "module__chevron")}
                      <span class="module__title"><span class="module__number">Module ${m.position} ·</span> ${esc(m.title)}</span>
                      <span class="module__info">${m.lessons} lessons · <time datetime="${esc(m.duration)}">${duration(m.duration)}</time></span>
                    </summary>
                    <ul class="module__topics">
                      ${m.topics.map((topic) => `<li class="module__topic">${icon("play-circle", "module__topic-icon")} ${esc(topic)}</li>`).join("")}
                    </ul>
                  </details>
                </li>`
                )
                .join("")}
            </ol>
          </section>

          <section class="course__section instructor card" id="instructor" aria-labelledby="instructor-title">
            <h2 class="instructor__heading visually-hidden" id="instructor-title">Your instructor</h2>
            <div class="instructor__card">
              ${
                c.instructor.avatar
                  ? picture({
                      dir: "avatars",
                      name: c.instructor.avatar,
                      widths: [80, 160],
                      size: [80, 80],
                      sizes: "72px",
                      alt: `Photo of ${c.instructor.name}`,
                      className: "instructor__avatar"
                    })
                  : `<span class="author__avatar instructor__initials" aria-hidden="true">${esc(c.instructor.initials)}</span>`
              }
              <div class="instructor__bio">
                <h3 class="instructor__name">${esc(c.instructor.name)}</h3>
                <p class="instructor__role">${esc(c.instructor.role)} · ${c.instructor.experienceYears}+ years of experience</p>
              </div>
            </div>
            ${c.instructor.bio ? `<p class="instructor__text">${esc(c.instructor.bio)}</p>` : ""}
          </section>

          <section class="course__section reviews" id="reviews" aria-labelledby="reviews-title">
            <h2 class="reviews__title" id="reviews-title">Student reviews</h2>
            <div class="reviews__summary card">
              <p class="reviews__score">
                <strong class="reviews__score-value">${c.rating}</strong>
                ${stars("stars--large")}
                <span class="reviews__score-count">${number(c.reviewsCount)} reviews</span>
              </p>
              <ul class="reviews__bars rating-bars" role="list">
                ${bars
                  .map(
                    ([star, pct]) => `
                  <li class="rating-bars__row">
                    <span class="rating-bars__star">${star}<span class="visually-hidden"> stars</span></span>
                    <progress class="rating-bars__bar" max="100" value="${pct}">${pct}%</progress>
                    <span class="rating-bars__pct">${pct}%</span>
                  </li>`
                  )
                  .join("")}
              </ul>
            </div>
            ${
              reviews.length
                ? `<ul class="reviews__list" role="list">${reviews.map((r) => `<li class="reviews__item">${reviewCard(r)}</li>`).join("")}</ul>`
                : '<p class="reviews__empty">No reviews yet — be the first to share your experience.</p>'
            }
          </section>
        </div>
      </div>

      <section class="course__related related section" aria-labelledby="related-title">
        <div class="container">
          <header class="section-head">
            <div class="section-head__text">
              <p class="section-head__overline">Keep learning</p>
              <h2 class="section-head__title" id="related-title">Related courses</h2>
            </div>
            <a class="section-head__link button button--ghost" href="./courses.html#/list?category=${esc(c.category.slug)}">
              View all courses ${icon("arrow-right", "button__icon")}
            </a>
          </header>
          <ul class="related__list course-list" role="list">
            ${related
              .map(
                (rc) => `<li class="course-list__item">${courseCard(rc, {
                  liked: this.likes.isLiked(rc.id),
                  sizes: "(min-width: 1280px) 340px, (min-width: 768px) 45vw, calc(100vw - 48px)"
                })}</li>`
              )
              .join("")}
          </ul>
        </div>
      </section>`;
  }
}
