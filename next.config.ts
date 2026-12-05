import { createMDX } from "fumadocs-mdx/next";
import type { NextConfig } from "next";

const isProd = process.env.NODE_ENV === "production";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  enablePrerenderSourceMaps: false,
  pageExtensions: ["tsx", "ts", "jsx", "js"],
  experimental: {
    turbopackSourceMaps: !isProd,
    staticGenerationMinPagesPerWorker: 4,
  },
  turbopack: {
    resolveAlias: {
      "@/registry/__generated__/demos": {
        browser: "./src/registry/__generated__/demos.ts",
        default: "./src/registry/empty-loaders.ts",
      },
      "@/registry/__generated__/shows": {
        browser: "./src/registry/__generated__/shows.ts",
        default: "./src/registry/empty-loaders.ts",
      },
    },
    rules: {
      "*.css": {
        condition: { not: "foreign" },
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      {
        source: "/art/:file*",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
    ];
  },
  async redirects() {
    return [
      { source: "/components", destination: "/docs/components", permanent: true },
      { source: "/components/:slug", destination: "/docs/components/:slug", permanent: true },
      { source: "/zh/components", destination: "/zh/docs/components", permanent: true },
      { source: "/zh/components/:slug", destination: "/zh/docs/components/:slug", permanent: true },
    ];
  },
};

const withMDX = createMDX({ macro: false });

export default withMDX(nextConfig);
