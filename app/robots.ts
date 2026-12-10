import type { MetadataRoute } from "next";

/**
 * Crawlers may index the marketing pages and nothing else. The console is a private operator tool
 * (its layout already sends noindex) and a shared case is one operator's trade record, so both are
 * disallowed here as well as by their own headers.
 */
const site = () => (process.env.NEXT_PUBLIC_SITE_URL || process.env.BETTER_AUTH_URL || "https://prior.dev").replace(/\/$/, "");

export default function robots(): MetadataRoute.Robots {
  const base = site();
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/console", "/console/", "/api/", "/onboarding", "/share/", "/sign-in", "/sign-up"],
      },
    ],
    sitemap: `${base}/sitemap.xml`,
    host: base,
  };
}
