import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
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
