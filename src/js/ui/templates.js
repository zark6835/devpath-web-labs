/**
 * HTML templates for data coming from the API. They reuse the BEM blocks
 * from Lab 3 (course-card, review-card, category-card …), so the SCSS is shared.
 * Every value from the API goes through esc().
 */
import dayjs from "dayjs";

const covers = import.meta.glob("../../assets/images/courses/*.{webp,jpg}", {
  eager: true,
  query: "?url",
  import: "default"
});
const avatars = import.meta.glob("../../assets/images/avatars/*.{webp,jpg}", {
  eager: true,
  query: "?url",
  import: "default"
});

export const esc = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);

export const money = (value) => (Number(value) === 0 ? "Free" : `$${value}`);
export const number = (value) => Number(value).toLocaleString("en-US");
export const capitalize = (value) => String(value).charAt(0).toUpperCase() + String(value).slice(1);

export const icon = (name, className = "") =>
  `<svg class="icon${className ? ` ${className}` : ""}" aria-hidden="true" focusable="false"><use href="#i-${name}"></use></svg>`;

export const stars = (className = "") =>
  `<span class="stars${className ? ` ${className}` : ""}" aria-hidden="true">${icon("star").repeat(5)}</span>`;

/** ISO 8601 duration (PT4H10M) -> "4h 10m" */
export const duration = (iso) => {
  const [, h = 0, m = 0] = String(iso).match(/PT(?:(\d+)H)?(?:(\d+)M)?/) ?? [];
  return [Number(h) ? `${h}h` : "", Number(m) ? `${m}m` : ""].filter(Boolean).join(" ") || "—";
};

const asset = (map, dir, name) => map[`../../assets/images/${dir}/${name}`];

/** <picture> with WebP + JPEG srcset, same markup as partials/picture.ejs */
export function picture({ dir, name, widths, size, sizes, alt, className, lazy = true }) {
  const set = (ext) => widths.map((w) => `${asset(dir === "avatars" ? avatars : covers, dir, `${name}-${w}.${ext}`)} ${w}w`).join(", ");
  const src = asset(dir === "avatars" ? avatars : covers, dir, `${name}-${widths[0]}.jpg`);
  return `<picture class="${className}">
    <source type="image/webp" srcset="${set("webp")}" sizes="${sizes}" />
    <img class="${className}-img" src="${src}" srcset="${set("jpg")}" sizes="${sizes}" width="${size[0]}" height="${size[1]}"
         alt="${esc(alt)}"${lazy ? ' loading="lazy" decoding="async"' : ' fetchpriority="high"'} />
  </picture>`;
}

export const courseUrl = (id) => `./course.html#/item/${id}`;

/** Like button (bonus: optimistic update). Pressed state comes from localStorage. */
export const likeButton = (course, liked, className = "") => `
  <button class="like-button${className ? ` ${className}` : ""}" type="button" data-like="${course.id}"
          aria-pressed="${liked}" aria-label="${liked ? "Remove from" : "Add to"} favorites: ${esc(course.title)}">
    ${icon("heart", "like-button__icon")}
    <span class="like-button__count" data-like-count>${number(course.likes ?? 0)}</span>
  </button>`;

export function courseCard(course, { sizes, liked = false, headingLevel = 3 } = {}) {
  const h = headingLevel;
  return `
  <article class="course-card" data-course-id="${course.id}" aria-labelledby="course-card-title-${course.id}">
    ${picture({
      dir: "courses",
      name: course.slug,
      widths: [400, 800],
      size: [400, 214],
      sizes,
      alt: `${course.thumbLabel} course cover`,
      className: "course-card__thumb"
    })}
    ${likeButton(course, liked, "course-card__like")}
    <div class="course-card__body">
      <p class="course-card__tag badge badge--outline">${esc(course.category?.name)}</p>
      <h${h} class="course-card__title" id="course-card-title-${course.id}">
        <a class="course-card__title-link" href="${courseUrl(course.id)}">${esc(course.title)}</a>
      </h${h}>
      <p class="course-card__desc">${esc(course.description)}</p>
      <p class="course-card__author author author--small">
        <span class="author__avatar" aria-hidden="true">${esc(course.instructor?.initials)}</span>
        <span class="author__name">${esc(course.instructor?.name)}</span>
      </p>
      <ul class="course-card__meta meta" role="list">
        <li class="meta__item meta__item--strong">
          ${icon("star", "meta__icon meta__icon--star")}
          <span class="visually-hidden">Rated ${course.rating} out of 5</span><span aria-hidden="true">${course.rating}</span>
        </li>
        <li class="meta__item">${icon("book", "meta__icon")} ${course.lessons} lessons</li>
        <li class="meta__item">${icon("clock", "meta__icon")} <time datetime="PT${course.hours}H">${course.hours} hours</time></li>
        <li class="meta__item">${icon("bar-chart", "meta__icon")} ${capitalize(course.level)}</li>
      </ul>
      <div class="course-card__footer">
        <span class="course-card__link" aria-hidden="true">View course details →</span>
        <p class="course-card__price price"><data value="${course.price}">${money(course.price)}</data></p>
      </div>
    </div>
  </article>`;
}

export function categoryCard(category) {
  return `
  <a class="category-card" href="./courses.html#/list?category=${esc(category.slug)}">
    <span class="category-card__icon icon-tile">${icon(category.icon)}</span>
    <span class="category-card__text">
      <span class="category-card__name">${esc(category.name)}</span>
      <span class="category-card__desc">${esc(category.description)}</span>
    </span>
    <span class="category-card__count">${category.coursesCount} ${category.coursesCount === 1 ? "course" : "courses"}</span>
    ${icon("chevron-right", "category-card__arrow")}
  </a>`;
}

export function reviewCard(review, { caption } = {}) {
  const initials = review.author
    .split(" ")
    .map((part) => part[0])
    .join("")
    .replace(".", "");
  return `
  <article class="review-card">
    <p class="review-card__rating">
      <span class="stars" aria-hidden="true">${icon("star").repeat(review.rating)}${icon("star", "stars__empty").repeat(5 - review.rating)}</span>
      <span class="visually-hidden">Rated ${review.rating} out of 5</span>
    </p>
    <blockquote class="review-card__quote"><p>“${esc(review.text)}”</p></blockquote>
    <footer class="review-card__footer author">
      <span class="author__avatar author__avatar--large" aria-hidden="true">${esc(initials)}</span>
      <span class="author__text">
        <span class="author__name">${esc(review.author)}</span>
        ${
          caption
            ? `<span class="author__caption">${esc(caption)}</span>`
            : `<time class="author__caption" datetime="${esc(review.date)}">${dayjs(review.date).format("MMM D, YYYY")}</time>`
        }
      </span>
    </footer>
  </article>`;
}

export const skeletonCard = () => `
  <div class="skeleton-card" aria-hidden="true">
    <span class="skeleton skeleton--media"></span>
    <span class="skeleton skeleton--badge"></span>
    <span class="skeleton skeleton--title"></span>
    <span class="skeleton skeleton--text"></span>
    <span class="skeleton skeleton--text skeleton--short"></span>
  </div>`;

export const skeletonRow = () => `
  <div class="skeleton-card skeleton-card--row" aria-hidden="true">
    <span class="skeleton skeleton--tile"></span>
    <span class="skeleton skeleton--text"></span>
  </div>`;

export const errorState = (message) => `
  <div class="state state--error" role="alert">
    <span class="state__icon">${icon("info")}</span>
    <p class="state__title">Couldn’t load data</p>
    <p class="state__text">${esc(message)}</p>
    <button class="button button--secondary button--small" type="button" data-retry>Try again</button>
  </div>`;

export const emptyState = ({ title = "Nothing here yet", text = "", action = "" } = {}) => `
  <div class="state">
    <span class="state__icon">${icon("search")}</span>
    <p class="state__title">${esc(title)}</p>
    ${text ? `<p class="state__text">${esc(text)}</p>` : ""}
    ${action}
  </div>`;
