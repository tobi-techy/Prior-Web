"use client";

import { useEffect } from "react";

/** Fades each .mk-reveal block up once as it enters the viewport. Off under reduced motion. */
export function Reveal() {
  useEffect(() => {
    if (!("IntersectionObserver" in window) || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const root = document.querySelector(".mk-root");
    root?.classList.add("mk-js");
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("is-in");
            io.unobserve(e.target);
          }
        }),
      { threshold: 0.12 },
    );
    document.querySelectorAll(".mk-reveal").forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);
  return null;
}
