import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Pin the workspace root: a stray lockfile in the home dir otherwise makes
  // Turbopack infer the wrong root (affects .env loading / output tracing).
  turbopack: {
    root: import.meta.dirname,
  },
};

export default nextConfig;
