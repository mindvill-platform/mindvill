import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // CSV imports send a few hundred rows through a Server Action
  experimental: { serverActions: { bodySizeLimit: "3mb" } },
  // Short links people type or expect: mindvill.com/terms, /privacy, /refunds
  async redirects() {
    return [
      ...["terms", "privacy", "refunds"].map((doc) => ({ source: `/${doc}`, destination: `/legal/${doc}`, permanent: true })),
      // Courses moved out of Products into their own workspace
      { source: "/dashboard/products/:course/lessons/:rest*", destination: "/dashboard/courses/:course", permanent: false },
      { source: "/register", destination: "/signup", permanent: false },
    ];
  },
  // No other site may show ours inside its own page (a trick to steal clicks), and browsers
  // shouldn't guess file types or tell other sites which page a visitor came from
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
      ],
    }];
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
