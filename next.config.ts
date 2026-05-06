import type { NextConfig } from "next";

const config: NextConfig = {
  reactStrictMode: true,
  images: { unoptimized: true },
  experimental: {
    serverActions: { bodySizeLimit: "100mb" },
  },
  // Expose Vercel detection to the client. When deployed to Vercel, the
  // VERCEL env var is automatically set to "1" at build time. Locally it's
  // undefined, so the client falls back to unlimited upload quality.
  env: {
    NEXT_PUBLIC_IS_VERCEL: process.env.VERCEL ?? "",
  },
};

export default config;
