import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // CSV imports send a few hundred rows through a Server Action
  experimental: { serverActions: { bodySizeLimit: "3mb" } },
  // Short links people type or expect: mindvill.com/terms, /privacy, /refunds
  async redirects() {
    return ["terms", "privacy", "refunds"].map((doc) => ({ source: `/${doc}`, destination: `/legal/${doc}`, permanent: true }));
  },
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
