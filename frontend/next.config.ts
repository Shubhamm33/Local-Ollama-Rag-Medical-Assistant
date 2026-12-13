import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  experimental: {
    agentFeedback: true,
    // /api rewrites to the backend time out after 30s by default.
    // Embedding a PDF or a local LLM answer can take longer, so allow 5 minutes.
    proxyTimeout: 300_000,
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
