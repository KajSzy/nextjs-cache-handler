import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // Incremental cache: static shells (PPR), route handlers, ISR.
  cacheHandler: require.resolve("./cache-handler.mjs"),
  // "use cache" / "use cache: remote" entries.
  cacheHandlers: {
    default: require.resolve("./use-cache-handler.mjs"),
    remote: require.resolve("./use-cache-remote-handler.mjs"),
  },
  cacheMaxMemorySize: 0, // disable default in-memory caching
  cacheLife: {
    // Short enough to observe time-based revalidation in an e2e test.
    short: {
      stale: 1,
      revalidate: 3,
      expire: 120,
    },
  },
};

export default nextConfig;
