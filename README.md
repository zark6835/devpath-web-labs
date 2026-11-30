# DevPath — Online IT Courses Catalog

Course project for «Веб-технології та веб-дизайн» (KPI, ННІ ПСА).
Author: Baibarza Myroslav, KN-43. Topic #5 — **Online IT Courses Catalog**.

- **Lab 1 (Figma):** [DevPath mockup — Desktop 1280 / Mobile 360](https://www.figma.com/design/xkoXdcYgg0KJTDNNr2RqSi/DevPath-%E2%80%94-Lab-1-%E2%80%94-Baibarza-KN-43)
- **Lab 1 (Figma, final design system used for Lab 3):** [DevPath design — Design System / Desktop 1280 / Mobile 360](https://www.figma.com/design/RAGdVeFqkRtRQjbkp6IavW/Untitled?node-id=0-1)
- **Lab 2 (HTML & semantics)** and **Lab 3 (SCSS, responsive, 7-1):** this repository, preview: `https://zark6835.github.io/devpath-web-labs/`

## Lab 3 — SCSS, responsive, 7-1

The Figma design from Lab 1 is implemented with SCSS only (no CSS framework). Tokens were taken
directly from the Figma variables / text styles / effect styles.

### Styles structure (`src/styles`, 7-1)

```
main.scss                 entry point, compiled by Vite (linked from every page)
abstracts/                no CSS output
  _variables.scss         Figma tokens: $colors, $spacers, $radii, $breakpoints, $type-scale, $shadows, grid
  _functions.scss         rem(), em(), space(), radius(), color(), blend()/fade() (CSS color-mix()),
                          shadow(), bp(), z(), duration(), col-width()
  _mixins.scss            respond()/respond-below(), container(), flex()/flex-center()/flex-between()/flex-column(),
                          grid()/grid-responsive()/grid-auto(), typography()/typography-responsive(), overline,
                          line-clamp(), focus-ring(), visually-hidden, surface(), card-hover(), transition(),
                          hero-shell, progress-bar(), stretched-link …
  _grid.scss              BONUS custom grid: make-container, make-row($gutters), make-col($span), make-col-offset,
                          make-col-responsive — gutters per breakpoint via --gutter
vendors/_normalize.scss   trimmed modern-normalize
themes/_light.scss        tokens -> CSS custom properties (--color-*, --gradient-*, --container-padding)
base/                     reset, typography, accessibility (skip link, sr-only), animations, utilities, print
layout/                   grid classes (.row/.col-*/.col-md-*/.col-lg-*), header, hero shell + sections, footer
components/               BEM blocks: button, badge/chip, form (input/select/checkbox/radio/field), search, dialog,
                          cards (category, review, author, feature, help), course-card, misc (logo, breadcrumbs,
                          section-head, meta, price, checklist, pagination, tabs, stats)
pages/                    home, courses (catalog), course (details), enroll
```

### Breakpoints (mobile-first)

| Range | Name | What changes |
|-------|------|--------------|
| 360–767 px | base | one column, burger menu (full-screen), filters as a bottom sheet, compact search bar |
| ≥ 768 px (`respond("md")`) | md | 2-column cards/categories, larger type (H1 64 → desktop), 2-column form rows |
| ≥ 1280 px (`respond("lg")`) | lg | desktop header with inline nav, 3 cards per row, catalog 3 + 9 columns, course & enrollment 8 + 4 columns with sticky aside |

Responsive images: every course cover is a `<picture>` with WebP + JPEG `srcset` (400w / 800w) and `sizes`
matched to the layout. Covers are generated from the Figma "Course Cover" component — `python3 scripts/make-covers.py`.

### Checklist

- [x] **7-1 architecture** (`abstracts`, `base`, `components`, `layout`, `pages`, `themes`, `vendors` + `main.scss`) and **BEM** naming
- [x] **Mixins** for grid, flex, container and typography; **functions** — `rem()` converter and `color-mix()` helpers: `fade("text-primary", 55%)` for the modal/sheet backdrop, `blend()` for the category icon border and CTA decor
- [x] **3 breakpoints**: 360…390, 768, 1280+; **WebP + srcset**
- [x] **Extra:** utility classes — spacing (`.u-mt-lg`, `.u-px-md`, `.u-gap-xs` …) and visibility (`.u-hidden-md-up`, `.u-hidden-lg-down`, `.u-sr-only`, `.u-print-only` …), used in the markup (e.g. `u-hidden-md-down` on the hero tags, `u-pt-md` on pagination); **print styles** (`base/_print.scss`)
- [x] **Extra:** animation system — `@keyframes appear / fade-in / fade-out / slide-in-{up,down,left,right}`, `.appear` with staggered delays, scroll `.reveal`, transitions on every interactive state; respects `prefers-reduced-motion`
- [x] **Bonus:** custom grid mixins (container / row / col with gutters) — used for the catalog (3 + 9) and enrollment (8 + 4) layouts, plus generated `.row`/`.col-*` classes
- [x] A11y: visible `:focus-visible` ring (Figma "Focus Ring"), skip link, `aria-expanded` on burger / filters toggle, Esc closes menus, contrast from the design tokens

Small JS for the responsive UI (ES modules, classes): `src/js/ui/disclosure.js` (burger menu, filters sheet),
`src/js/ui/reveal.js` (scroll reveal); "Sign in" opens a demo sign-in `<dialog>`.

## Pages

| Page | File | Key semantics |
|------|------|---------------|
| Home | `index.html` | `header/nav`, hero `section` + search `form[role=search]`, `dl` stats, category list, course cards (`article`), features, testimonials (`blockquote`), CTA |
| Courses | `courses.html` | breadcrumbs `nav`, filters `aside > form > fieldset/legend`, toolbar `form[role=search]` + `select`, results `section`, live result counter, pagination `nav` |
| Course details | `course.html` | `article` with **schema.org/Course microdata**, purchase `aside` (`data`, `del`), curriculum `ol > details/summary`, instructor, reviews (`blockquote`, `time`), related `aside` |
| Enrollment | `enroll.html` | steps `ol[aria-current=step]`, form with `fieldset/legend`, `label[for]`, `autocomplete`, radio plans, error message slot, summary `table` (`caption`, `th[scope]`, `tfoot`, `output`) |

All navigation uses **relative links** (`./courses.html`, `./course.html?id=1#instructor` …).
`npm run validate` checks HTML (html-validate) and that no relative link, image or `#anchor` is broken.

## Lab 2 checklist

- [x] 4 pages with semantic tags: `header`, `nav`, `main`, `section`, `article`, `aside`, `footer`, tables and forms
- [x] Responsive images: `picture` + `srcset`/`sizes`, WebP with JPEG fallback, `width/height`, `loading="lazy"`
- [x] `alt` for every image, `aria-label`/`aria-labelledby`/`aria-current`/`aria-expanded` for interactive elements, skip link
- [x] BEM class names, **no inline styles** (styles come in Lab 3)
- [x] **Extra:** EJS templating — header, footer, course card, picture and breadcrumbs are partials (`src/views/partials`), pages are rendered from `api/db.json`
- [x] **Extra:** schema.org microdata for `Course` (Offer, AggregateRating, Review, Person, Syllabus, CourseInstance)
- [x] **Bonus:** i18n via data attributes: `data-i18n`, `data-i18n-attr`, `data-i18n-args`; dictionaries `src/i18n/en.json`, `src/i18n/uk.json` (try `?lang=uk`)

## Quick start

```bash
npm install
npm run dev:vite      # EJS -> HTML (watch) + Vite + json-server
```
- App: http://localhost:5173
- API: http://localhost:5174

## Scripts

| Script | What it does |
|--------|--------------|
| `npm run html` | render `src/views/pages/*.ejs` → `index.html`, `courses.html`, `course.html`, `enroll.html` |
| `npm run dev:vite` | HTML watch + Vite dev server + json-server |
| `npm run lint` | ESLint (flat config `eslint.config.js`) |
| `npm run validate` | html-validate + broken links check |
| `npm run build:vite` | lint → html → validate → Vite build to `dist/` |
| `npm run deploy` | build and publish `dist/` to the `gh-pages` branch |

> The root `*.html` files are **generated**. Edit templates in `src/views/`, then run `npm run html`.

## Structure

```
api/                 db.json (t5_* data for this topic), routes.json
scripts/
  build-html.js      EJS renderer (server-side templating at build time)
  check-links.js     relative links / anchors checker
  make-covers.py     course covers (WebP/JPEG 400w/800w) from the Figma illustration
  make-images.py     instructor avatar
src/
  assets/images/     courses/, avatars/  (-400/-800 … .webp + .jpg)
  i18n/              en.json, uk.json
  js/                main.js, i18n.js (+ api/, core/ from the template)
  styles/            SCSS 7-1 (Lab 3, see above)
  views/
    partials/        head, header, footer, course-card, picture, breadcrumbs
    pages/           index, courses, course, enroll
```
