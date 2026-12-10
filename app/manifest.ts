import type { MetadataRoute } from "next";

/** Install metadata. The app is a console, not a PWA: no service worker, so no offline claims. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "prior · console",
    short_name: "prior",
    description: "Memory and tracing for trading agents: cases, playbooks and rules.",
    start_url: "/console/overview",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#0b0b0c",
    icons: [{ src: "/favicon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }],
  };
}
