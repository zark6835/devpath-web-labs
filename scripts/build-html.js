import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { resolve, dirname, basename } from "node:path";
import { fileURLToPath } from "node:url";
import ejs from "ejs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const viewsDir = resolve(root, "src/views");
const pagesDir = resolve(viewsDir, "pages");

const dict = JSON.parse(readFileSync(resolve(root, "src/i18n/en.json"), "utf8"));

const missingKeys = new Set();

function t(key) {
  const value = key.split(".").reduce((acc, part) => (acc ? acc[part] : undefined), dict);
  if (typeof value !== "string") {
    missingKeys.add(key);
    return key;
  }
  return value;
}

const i18n = (key) => `data-i18n="${key}"`;

const img = (path) => `./src/assets/images/${path}`;

const icon = (name, className = "") =>
  `<svg class="icon${className ? ` ${className}` : ""}" aria-hidden="true" focusable="false"><use href="#i-${name}"></use></svg>`;
const stars = (className = "") =>
  `<span class="stars${className ? ` ${className}` : ""}" aria-hidden="true">${icon("star").repeat(5)}</span>`;

const helpers = { t, i18n, img, icon, stars };

// Lab 4: pages contain only static content and placeholders —
// courses, categories, reviews, plans … are loaded at runtime from json-server.
const pages = {
  index: { page: "home", title: t("meta.home.title"), description: t("meta.home.description") },
  courses: { page: "courses", title: t("meta.courses.title"), description: t("meta.courses.description") },
  course: { page: "course", title: t("meta.course.title"), description: t("meta.course.description") },
  enroll: { page: "enroll", title: t("meta.enroll.title"), description: t("meta.enroll.description") }
};

const files = readdirSync(pagesDir).filter((f) => f.endsWith(".ejs"));

for (const file of files) {
  const name = basename(file, ".ejs");
  const data = { ...helpers, ...pages[name] };
  const html = await ejs.renderFile(resolve(pagesDir, file), data, { root: viewsDir });
  writeFileSync(resolve(root, `${name}.html`), html);
  console.log(`✓ ${name}.html`);
}

if (missingKeys.size) {
  console.error(`✗ Missing i18n keys: ${[...missingKeys].join(", ")}`);
  process.exit(1);
}
