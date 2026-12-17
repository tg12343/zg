import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@zingpay/shared"],
  poweredByHeader: false,
  compress: true,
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
