import type { NextConfig } from "next";

/** Live data by default whenever the build knows where the Prior API is, server-side or public. */
const configured = process.env.PRIOR_API_URL || process.env.NEXT_PUBLIC_PRIOR_API_URL;
const dataMode = process.env.NEXT_PUBLIC_PRIOR_DATA ?? (configured ? "live" : "sample");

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
