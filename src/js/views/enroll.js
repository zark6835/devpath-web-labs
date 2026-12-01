import dayjs from "dayjs";
import { HashRouter } from "../core/router.js";
import { FormValidator } from "../ui/FormValidator.js";
import { toaster } from "../ui/Toaster.js";
import { courseService, enrollmentService, planService, promoService } from "../services/index.js";
import { esc, errorState, icon, money, picture } from "../ui/templates.js";

const DRAFT_KEY = "devpath:enroll-draft";
const HISTORY_KEY = "devpath:enrollments";

/**
 * Enrollment (enroll.html#/item/:id):
 *  - course + plans + promo codes from the API, live order total;
 *  - validation: required, pattern, min/max, minlength/maxlength (FormValidator);
 *  - the draft is saved to localStorage on every change and restored on load;
 *  - submit -> POST /t5_enrollments, the result is also kept in localStorage.
 */
export class EnrollPage {
  constructor(root) {
    this.root = root;
    this.form = root.querySelector('[data-form="enroll"]');
    this.promoForm = root.querySelector('[data-form="promo"]');
    this.validator = new FormValidator(this.form);
    this.promoValidator = new FormValidator(this.promoForm, {
      messages: { promo: { patternMismatch: "Use 4–12 letters or digits." } }
    });
    this.bind = (name) => root.querySelectorAll(`[data-bind="${name}"]`);
    this.promo = null;
    this.router = new HashRouter({ "/item/:id": (route) => this.load(Number(route.params.id)) }, { fallback: "/item/1" });
  }

  init() {
    const legacyId = new URLSearchParams(window.location.search).get("course");
    if (legacyId && !window.location.hash.startsWith("#/")) {
      history.replaceState(null, "", `${window.location.pathname}#/item/${legacyId}`);
    }
    const start = this.form.elements.start;
    start.min = dayjs().add(1, "day").format("YYYY-MM-DD");
    start.max = dayjs().add(6, "month").format("YYYY-MM-DD");
    start.value ||= dayjs().add(7, "day").format("YYYY-MM-DD");

    this.restoreDraft();
    this.form.addEventListener("input", () => this.onChange());
    this.form.addEventListener("change", () => this.onChange());
    this.form.addEventListener("submit", (event) => this.submit(event));
    this.promoForm.addEventListener("submit", (event) => this.applyPromo(event));
    this.router.start();
  }

  async load(id) {
    this.courseId = id;
    this.form.elements.courseId.value = id;
    this.bind("summary").forEach((el) => el.setAttribute("aria-busy", "true"));
    try {
      const [course, plans] = await Promise.all([courseService.getFull(id), planService.all()]);
      this.course = course;
      this.plans = plans;
      this.renderCourse(course);
      this.renderPlans(plans);
      this.updateTotal();
    } catch (error) {
      this.root.querySelector('[data-list="plans"]').innerHTML = errorState(error.message);
      this.root.querySelector("[data-retry]")?.addEventListener("click", () => this.load(id));
      toaster.show(error.message, { type: "error" });
    } finally {
      this.bind("summary").forEach((el) => el.setAttribute("aria-busy", "false"));
    }
  }

  renderCourse(c) {
    document.title = `Enroll in ${c.title} — DevPath`;
    this.bind("course-title").forEach((el) => (el.textContent = c.title));
    this.bind("course-link").forEach((el) => el.setAttribute("href", `./course.html#/item/${c.id}`));
    this.bind("crumb-course").forEach((el) => {
      el.setAttribute("href", `./course.html#/item/${c.id}`);
      el.textContent = c.title;
    });
    this.bind("summary-course")[0].innerHTML = `
      ${picture({
        dir: "courses",
        name: c.slug,
        widths: [400, 800],
        size: [400, 214],
        sizes: "104px",
        alt: `${c.thumbLabel} course cover`,
        className: "summary__thumb",
        lazy: false
      })}
      <figcaption class="summary__caption">
        <a class="summary__course-title" href="./course.html#/item/${c.id}">${esc(c.title)}</a>
        <span class="summary__author">${esc(c.instructor.name)} · ${c.lessons} lessons</span>
      </figcaption>`;
  }

  renderPlans(plans) {
    const saved = this.draft?.plan ?? plans[0].id;
    const list = this.root.querySelector('[data-list="plans"]');
    list.innerHTML = plans
      .map(
        (plan) => `
      <div class="plan-option">
        <input class="plan-option__input" type="radio" id="plan-${esc(plan.id)}" name="plan" value="${esc(plan.id)}"
               aria-describedby="plan-${esc(plan.id)}-desc"${plan.id === saved ? " checked" : ""} required />
        <label class="plan-option__label" for="plan-${esc(plan.id)}">
          <span class="plan-option__name">${esc(plan.name)}</span>
          <data class="plan-option__price" value="${this.course.price + plan.extra}">${money(this.course.price + plan.extra)}</data>
        </label>
        <p class="plan-option__desc" id="plan-${esc(plan.id)}-desc">${esc(plan.description)}</p>
        <ul class="plan-option__features checklist checklist--small" role="list">
          ${plan.features.map((f) => `<li class="checklist__item">${esc(f)}</li>`).join("")}
        </ul>
      </div>`
      )
      .join("");
    list.setAttribute("aria-busy", "false");
  }

  selectedPlan() {
    const id = this.form.elements.plan?.value;
    return this.plans?.find((p) => p.id === id) ?? this.plans?.[0];
  }

  totals() {
    const plan = this.selectedPlan();
    const subtotal = this.course.price + (plan?.extra ?? 0);
    const discount = this.promo ? Math.round((subtotal * this.promo.discount) / 100) : 0;
    return { plan, subtotal, discount, total: subtotal - discount };
  }

  updateTotal() {
    if (!this.course || !this.plans) {
      return;
    }
    const { plan, discount, total } = this.totals();
    const set = (name, text) => this.bind(name).forEach((el) => (el.textContent = text));
    set("price", money(this.course.price));
    set("plan-name", plan.name);
    set("plan-price", plan.extra ? `+$${plan.extra}` : "$0");
    this.bind("discount-row")[0].hidden = !this.promo;
    set("promo-code", this.promo ? `(${this.promo.code})` : "");
    set("discount", `−$${discount}`);
    set("total", money(total));
  }

  onChange() {
    this.updateTotal();
    const goals = this.form.elements.goals;
    this.bind("counter")[0].textContent = `${goals.value.length} / ${goals.maxLength}`;
    clearTimeout(this.draftTimer);
    this.draftTimer = setTimeout(() => this.saveDraft(), 400);
  }

  // --- localStorage draft --------------------------------------------------------
  saveDraft() {
    const data = Object.fromEntries(new FormData(this.form));
    delete data.courseId;
    localStorage.setItem(DRAFT_KEY, JSON.stringify({ ...data, savedAt: Date.now() }));
    this.bind("draft")[0].textContent = `Draft saved at ${dayjs().format("HH:mm")}`;
  }

  restoreDraft() {
    try {
      this.draft = JSON.parse(localStorage.getItem(DRAFT_KEY));
    } catch {
      this.draft = null;
    }
    if (!this.draft) {
      return;
    }
    Object.entries(this.draft).forEach(([name, value]) => {
      const field = this.form.elements[name];
      if (!field || name === "plan") {
        return;
      }
      if (field instanceof RadioNodeList) {
        field.value = value;
      } else if (field.type === "checkbox") {
        field.checked = Boolean(value);
      } else {
        field.value = value;
      }
    });
    this.bind("draft")[0].textContent = `Draft restored from ${dayjs(this.draft.savedAt).format("MMM D, HH:mm")}`;
  }

  // --- promo code ------------------------------------------------------------------
  async applyPromo(event) {
    event.preventDefault();
    if (!this.promoValidator.validate()) {
      return;
    }
    const input = this.promoForm.elements.promo;
    const code = input.value.trim().toUpperCase();
    const button = this.bind("promo-apply")[0];
    button.disabled = true;
    try {
      const { items } = await promoService.list({ code });
      if (!items.length) {
        this.promo = null;
        this.promoValidator.showError(input, "This promo code doesn’t exist.");
      } else {
        this.promo = items[0];
        this.promoValidator.clearError(input);
        toaster.show(`Promo code ${code} applied: −${this.promo.discount}%`, { type: "success" });
      }
      this.updateTotal();
    } catch (error) {
      this.promoValidator.showError(input, error.message);
    } finally {
      button.disabled = false;
    }
  }

  // --- submit ----------------------------------------------------------------------
  async submit(event) {
    event.preventDefault();
    if (!this.validator.validate()) {
      toaster.show("Please fix the highlighted fields.", { type: "error" });
      return;
    }
    const button = this.bind("submit")[0];
    button.disabled = true;
    button.setAttribute("aria-busy", "true");
    const data = Object.fromEntries(new FormData(this.form));
    const { plan, total, discount } = this.totals();
    const payload = {
      courseId: this.courseId,
      planId: plan.id,
      firstName: data.firstName.trim(),
      lastName: data.lastName.trim(),
      email: data.email.trim(),
      phone: data.phone.trim(),
      experience: data.experience,
      start: data.start,
      hoursPerWeek: Number(data.hours),
      schedule: data.schedule,
      goals: data.goals.trim(),
      newsletter: data.news === "yes",
      promoCode: this.promo?.code ?? null,
      discount,
      total,
      createdAt: new Date().toISOString()
    };
    try {
      const saved = await enrollmentService.create(payload);
      const history = JSON.parse(localStorage.getItem(HISTORY_KEY) ?? "[]");
      localStorage.setItem(HISTORY_KEY, JSON.stringify([...history, saved]));
      localStorage.removeItem(DRAFT_KEY);
      this.showSuccess(saved);
    } catch (error) {
      toaster.show(`Enrollment failed — ${error.message} Your draft is kept.`, { type: "error" });
    } finally {
      button.disabled = false;
      button.removeAttribute("aria-busy");
    }
  }

  showSuccess(saved) {
    const steps = this.bind("steps")[0].children;
    steps[1].className = "steps__item steps__item--done";
    steps[1].removeAttribute("aria-current");
    steps[1].querySelector(".steps__number").innerHTML = icon("check");
    steps[2].className = "steps__item steps__item--current";
    steps[2].setAttribute("aria-current", "step");

    this.form.hidden = true;
    const box = this.bind("success")[0];
    box.hidden = false;
    box.innerHTML = `
      <div class="state state--success" role="status">
        <span class="state__icon">${icon("check")}</span>
        <p class="state__title">You’re enrolled, ${esc(saved.firstName)}!</p>
        <p class="state__text">Enrollment #${saved.id} for <strong>${esc(this.course.title)}</strong> starts on
          ${dayjs(saved.start).format("MMMM D, YYYY")}. We’ve sent the details to ${esc(saved.email)}.</p>
        <div class="state__actions">
          <a class="button button--primary button--small" href="./course.html#/item/${this.course.id}">Back to the course</a>
          <a class="button button--secondary button--small" href="./courses.html#/list">Browse more courses</a>
        </div>
      </div>`;
    box.focus();
    toaster.show("Enrollment confirmed", { type: "success" });
  }
}
