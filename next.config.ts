import type { NextConfig } from "next";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

/**
 * Live data by default whenever the build knows where the Prior API is, server-side or public. Fixed at build time.
 * The Cloudflare build sets NEXT_PUBLIC_PRIOR_DATA=live itself (see cf:build), since PRIOR_API_URL
 * is a Worker var there and only exists at runtime.
 */
const configured = process.env.PRIOR_API_URL || process.env.NEXT_PUBLIC_PRIOR_API_URL;
const dataMode = process.env.NEXT_PUBLIC_PRIOR_DATA || (configured ? "live" : "sample");

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  devIndicators: false,
  env: {
    NEXT_PUBLIC_PRIOR_DATA: dataMode,
    NEXT_PUBLIC_PRIOR_API_URL: process.env.NEXT_PUBLIC_PRIOR_API_URL ?? "",
  },
};

export default nextConfig;

// `next dev` only: exposes local Cloudflare bindings (wrangler.jsonc) to getCloudflareContext().
if (process.env.NODE_ENV === "development") void initOpenNextCloudflareForDev();
