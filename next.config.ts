import type { NextConfig } from "next";

/** Live data by default whenever the server knows where the Prior API is. */
const dataMode = process.env.NEXT_PUBLIC_PRIOR_DATA ?? (process.env.PRIOR_API_URL ? "live" : "sample");

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  devIndicators: false,
  env: {
    NEXT_PUBLIC_PRIOR_DATA: dataMode,
    NEXT_PUBLIC_PRIOR_API_URL: process.env.NEXT_PUBLIC_PRIOR_API_URL ?? process.env.PRIOR_API_URL ?? "",
  },
};

export default nextConfig;
