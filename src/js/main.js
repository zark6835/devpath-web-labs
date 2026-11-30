import { initI18n } from "./i18n.js";
import { Disclosure } from "./ui/disclosure.js";
import { Reveal } from "./ui/reveal.js";

document.documentElement.classList.add("js");
initI18n();

// Mobile / tablet navigation (burger)
const header = document.querySelector(".header");
const burger = document.querySelector(".header__burger");
new Disclosure({
  toggles: [burger],
  root: header,
  openClass: "header--menu-open",
  labels: burger ? { open: burger.getAttribute("aria-label"), close: "Close menu" } : null
});

// Catalog filters: bottom sheet below 1280px
const filters = document.querySelector(".filters");
const filtersSheet = new Disclosure({
  toggles: [document.querySelector(".toolbar__filters-toggle")],
  root: filters,
  openClass: "filters--open",
  closeOn: [document.querySelector(".filters__close")]
});
filters?.addEventListener("click", (event) => {
  // click on the dimmed backdrop closes the sheet
  if (event.target === filters && filtersSheet.isOpen) {
    filtersSheet.close();
  }
});

// Sign-in dialog (demo): native <dialog>, closes on Esc, backdrop click or submit
const signinDialog = document.querySelector("#signin-dialog");
document.querySelectorAll('[aria-controls="signin-dialog"]').forEach((btn) => {
  btn.addEventListener("click", () => {
    if (header?.classList.contains("header--menu-open")) {
      burger?.click();
    }
    signinDialog?.showModal();
  });
});
signinDialog?.addEventListener("click", (event) => {
  if (event.target === signinDialog) {
    signinDialog.close();
  }
});

new Reveal();
