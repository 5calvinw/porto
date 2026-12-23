import type { NextConfig } from "next";

const config: NextConfig = {
  // Comma-separated hosts allowed to load dev assets, e.g. a Tailscale IP.
  allowedDevOrigins: process.env.DEV_ORIGINS?.split(",") ?? [],
  devIndicators: false,
};

export default config;
