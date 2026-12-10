import type { MetadataRoute } from "next";

/** The one public page. The console, auth screens and shared cases are deliberately absent: they are noindex. */
const site = () => (process.env.NEXT_PUBLIC_SITE_URL || process.env.BETTER_AUTH_URL || "https://prior.dev").replace(/\/$/, "");

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  return [{ url: `${site()}/`, lastModified: now, changeFrequency: "weekly", priority: 1 }];
}
