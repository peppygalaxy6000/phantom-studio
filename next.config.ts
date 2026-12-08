import type { NextConfig } from "next";

// Local app: every route reads live local state (SQLite, files), so nothing is cached or prerendered.
const nextConfig: NextConfig = {
  cacheComponents: false,
  serverExternalPackages: [],
  devIndicators: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
