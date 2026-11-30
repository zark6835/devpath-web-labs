/** Adds `.is-visible` to `.reveal` elements when they scroll into view. */
export class Reveal {
  constructor(selector = ".reveal") {
    const items = document.querySelectorAll(selector);
    if (!("IntersectionObserver" in window)) {
      items.forEach((el) => el.classList.add("is-visible"));
      return;
    }
    this.observer = new IntersectionObserver((entries) => this.onIntersect(entries), {
      rootMargin: "0px 0px -10% 0px"
    });
    items.forEach((el) => this.observer.observe(el));
  }

  onIntersect(entries) {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("is-visible");
        this.observer.unobserve(entry.target);
      }
    });
  }
}
