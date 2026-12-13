import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  experimental: {
    agentFeedback: true,
  },
  async rewrites() {
    const backendUrl = process.env.BACKEND_URL || "http://local-rag-backend:8000";
    return [
      {
        source: "/api",
        destination: `${backendUrl}/api/`,
      },
      {
        source: "/api/:path*",
        destination: `${backendUrl}/api/:path*`
      },
    ]
  },
  cacheComponents: true,
  partialPrefetching: true,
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
