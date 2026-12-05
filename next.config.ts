import type { NextConfig } from "next";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

/**
 * Live data by default whenever the server knows where the Prior API is. Fixed at build time.
 * The Cloudflare build sets NEXT_PUBLIC_PRIOR_DATA=live itself (see cf:build), since PRIOR_API_URL
 * is a Worker var there and only exists at runtime.
 */
const dataMode = process.env.NEXT_PUBLIC_PRIOR_DATA || (process.env.PRIOR_API_URL ? "live" : "sample");

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  devIndicators: false,
  env: { NEXT_PUBLIC_PRIOR_DATA: dataMode },
};

export default nextConfig;

// `next dev` only: exposes local Cloudflare bindings (wrangler.jsonc) to getCloudflareContext().
if (process.env.NODE_ENV === "development") void initOpenNextCloudflareForDev();
