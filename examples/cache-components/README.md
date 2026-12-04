# Cache Components example

Next.js 16 app with `cacheComponents: true` that stores:

- `'use cache'` and `'use cache: remote'` entries in Redis through `cacheHandlers` and `@fortedigital/nextjs-cache-handler/use-cache/redis` ([`use-cache-handler.mjs`](./use-cache-handler.mjs), [`use-cache-remote-handler.mjs`](./use-cache-remote-handler.mjs)).
- Static shells and route handler responses through `cacheHandler` ([`cache-handler.mjs`](./cache-handler.mjs)).

All three share one Redis client ([`redis-client.mjs`](./redis-client.mjs)), which is not connected during `next build`.

Caching only applies to production builds:

```bash
pnpm build && pnpm start
```

## Tests

```bash
pnpm test:e2e            # needs Redis at REDIS_URL (default redis://127.0.0.1:6379) and a prior build
pnpm test:e2e:isolated   # needs Docker; starts its own Redis containers and servers
```

Every example page renders a request timestamp (changes on every request) next to a cached timestamp (changes only when the entry is regenerated). The suites cover tags, `updateTag`, `revalidatePath` soft tags, `cacheLife` TTLs, `'use cache: remote'`, cache keys, nested entries, large and binary payloads, restarts, two instances sharing Redis, and Redis outages.
