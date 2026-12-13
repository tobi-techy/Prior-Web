"use client";

import { useEffect } from "react";

/**
 * Motion for the product components only: the console in the hero and the UI demo in each section.
 * Headlines, copy and section cards keep their existing behaviour (see Reveal).
 */
const COMPONENTS = ".mk-dash .mk-app, .mk-ui, .mk-pbstack, .mk-term";
/** Rows and panes inside a component that follow it in, one after another. */
const PARTS = [
  ":scope > .mk-dside > *",
  ":scope > .mk-dmain > *",
  ":scope .mk-dtable tbody tr",
  ":scope > .mk-mem-old",
  ":scope > .mk-mem-front",
  ":scope > .mk-pane__top",
  ":scope li",
  ":scope tbody tr",
  ":scope .mk-flow > li",
  ":scope > .mk-pane",
].join(", ");

export function CardMotion() {
  useEffect(() => {
    if (!("IntersectionObserver" in window) || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const root = document.querySelector(".mk-root");
    if (!root) return;
    const comps = Array.from(root.querySelectorAll<HTMLElement>(COMPONENTS)).filter(
      (el) => !el.parentElement?.closest(COMPONENTS),
    );
    comps.forEach((el) => {
      el.classList.add("mk-cm-comp");
      // Siblings in one grid (the bento cards) land a beat apart when they enter together.
      const grid = el.closest(".mk-bento, .mk-csteps");
      const peers = grid ? Array.from(grid.querySelectorAll(".mk-cm-comp")) : [el];
      el.style.setProperty("--cm-i", String(Math.max(0, peers.indexOf(el)) % 3));
      Array.from(el.querySelectorAll<HTMLElement>(PARTS))
        .slice(0, 14)
        .forEach((part, j) => {
          part.classList.add("mk-cm-part");
          part.style.setProperty("--cm-j", String(j));
        });
    });
    root.classList.add("mk-cm");
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          e.target.classList.add("cm-in");
          io.unobserve(e.target);
        }),
      { threshold: 0.2 },
    );
    comps.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);
  return null;
}
