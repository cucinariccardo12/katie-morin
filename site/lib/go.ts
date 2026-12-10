"use client";

/** Leave the page with a short fade, then go. The next page fades itself in (`.fade-in`, RouteFade). */
export function fadeTo(push: (href: string) => void, href: string) {
  document.documentElement.classList.add("leaving");
  window.setTimeout(() => push(href), 320);
}

/** How far a visitor has to keep scrolling past the end before the next page opens. */
export const PULL = 650;
