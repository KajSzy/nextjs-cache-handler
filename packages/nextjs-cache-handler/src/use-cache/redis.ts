import type { RedisClientType } from "@redis/client";
import type {
  CacheEntry,
  CacheHandler,
} from "next/dist/server/lib/cache-handlers/types";
import type { RedisClusterCacheAdapter } from "../helpers/redisClusterAdapter";
import { withAbortSignalProxy } from "../helpers/withAbortSignalProxy";

export type { CacheEntry, CacheHandler };

export type CreateUseCacheRedisHandlerOptions = {
  /**
   * The Redis client. It does not have to be connected yet: while
   * `client.isReady` is false every read is a miss and every write is
   * skipped, so `next build` and server start never wait for Redis.
   */
  client: RedisClientType | RedisClusterCacheAdapter;
  /**
   * Prefix for every key this handler writes. Use different prefixes for
   * handlers registered under different `cacheHandlers` kinds.
   *
   * @default 'use-cache:'
   */
  keyPrefix?: string;
  /**
   * Timeout in milliseconds for each Redis call. On timeout a read is a miss
   * and a write is dropped. Set to 0 to disable.
   *
   * @default 5000
   */
  timeoutMs?: number;
};

/** Hash (relative to `keyPrefix`) mapping each tag to its revalidation times. */
export const TAGS_MANIFEST_KEY = "__tags__";

type StoredEntry = Omit<CacheEntry, "value"> & { value: string };

/** Revalidation times of a tag, in ms since the epoch. */
type TagState = { stale?: number; expired?: number };

/**
 * Creates a Redis-backed handler for Next.js `cacheHandlers`
 * (`'use cache'`, `'use cache: remote'`, `'use cache: <name>'`).
 *
 * Export the result as the default export of the module referenced in
 * `next.config` `cacheHandlers`.
 */
export default function createHandler({
  client: innerClient,
  keyPrefix = "use-cache:",
  timeoutMs = 5_000,
}: CreateUseCacheRedisHandlerOptions): CacheHandler {
  const client = withAbortSignalProxy(innerClient);
  const tagsKey = keyPrefix + TAGS_MANIFEST_KEY;
  const pendingSets = new Map<string, Promise<void>>();
  const debug =
    process.env.NEXT_PRIVATE_DEBUG_CACHE !== undefined
      ? console.debug.bind(console, `UseCacheRedisHandler(${keyPrefix}):`)
      : undefined;

  // `next build` prerenders call the handler too. Never touch Redis there:
  // the build must not depend on it, and a production REDIS_URL injected into
  // a CI build would receive entries. Checked per call, as `NEXT_PHASE` is
  // set after the module is imported. Not imported from `next/constants`
  // because that fails in ESM.
  const isAvailable = () =>
    client.isReady && process.env.NEXT_PHASE !== "phase-production-build";

  const redis = () =>
    client.withAbortSignal(
      timeoutMs > 0 ? AbortSignal.timeout(timeoutMs) : undefined,
    );

  async function readTags(tags: string[]): Promise<TagState[]> {
    if (tags.length === 0) return [];
    const values = await redis().hmGet(tagsKey, tags);
    return values.map((value) => (value ? JSON.parse(value) : {}));
  }

  return {
    async get(cacheKey) {
      await pendingSets.get(cacheKey);

      if (!isAvailable()) {
        debug?.("get", cacheKey, "client not ready");
        return undefined;
      }

      try {
        const stored = await redis().get(keyPrefix + cacheKey);
        if (!stored) {
          debug?.("get", cacheKey, "not found");
          return undefined;
        }

        const { value, ...entry }: StoredEntry = JSON.parse(stored);
        const now = Date.now();
        let { revalidate } = entry;

        for (const { stale = 0, expired } of await readTags(entry.tags)) {
          if (expired !== undefined && expired <= now && expired > entry.timestamp) {
            debug?.("get", cacheKey, "had expired tag");
            return undefined;
          }
          if (stale > entry.timestamp) {
            revalidate = -1;
          }
        }

        const bytes = Buffer.from(value, "base64");
        debug?.("get", cacheKey, "found", { ...entry, revalidate });

        return {
          ...entry,
          revalidate,
          value: new ReadableStream<Uint8Array>({
            start(controller) {
              controller.enqueue(new Uint8Array(bytes));
              controller.close();
            },
          }),
        };
      } catch (error) {
        debug?.("get", cacheKey, "failed", error);
        return undefined;
      }
    },

    async set(cacheKey, pendingEntry) {
      let resolvePending = () => {};
      pendingSets.set(
        cacheKey,
        new Promise((resolve) => (resolvePending = resolve)),
      );

      try {
        const entry = await pendingEntry;
        // Read the stream even when the entry is not stored, so it is
        // released.
        const value = Buffer.from(
          await new Response(entry.value).arrayBuffer(),
        ).toString("base64");

        // An entry with `expire: 0` is dynamic and never served from cache.
        if (entry.expire === 0) {
          debug?.("set", cacheKey, "skipped dynamic entry");
          return;
        }

        if (!isAvailable()) {
          debug?.("set", cacheKey, "client not ready");
          return;
        }

        const stored: StoredEntry = { ...entry, value };
        await redis().set(
          keyPrefix + cacheKey,
          JSON.stringify(stored),
          Number.isFinite(entry.expire)
            ? { EX: Math.max(1, Math.ceil(entry.expire)) }
            : undefined,
        );
        debug?.("set", cacheKey, "done");
      } catch (error) {
        // An errored value stream or a failed write: keep nothing.
        debug?.("set", cacheKey, "failed", error);
      } finally {
        resolvePending();
        pendingSets.delete(cacheKey);
      }
    },

    async refreshTags() {
      // Tag state is read from Redis in `get` and `getExpiration`.
    },

    async getExpiration(tags) {
      if (!isAvailable() || tags.length === 0) return 0;

      try {
        const now = Date.now();
        const expirations = (await readTags(tags)).map(({ expired = 0 }) =>
          expired <= now ? expired : 0,
        );
        return Math.max(0, ...expirations);
      } catch (error) {
        debug?.("getExpiration", tags, "failed", error);
        return 0;
      }
    },

    async updateTags(tags, durations) {
      if (!isAvailable() || tags.length === 0) {
        debug?.("updateTags", tags, "skipped");
        return;
      }

      try {
        const now = Date.now();
        const states = await readTags(tags);
        const updates: Record<string, string> = {};

        tags.forEach((tag, index) => {
          const state = { ...states[index] };
          if (durations) {
            state.stale = now;
            if (durations.expire !== undefined) {
              state.expired = now + durations.expire * 1000;
            }
          } else {
            state.expired = now;
          }
          updates[tag] = JSON.stringify(state);
        });

        await redis().hSet(tagsKey, updates);
        debug?.("updateTags", tags, durations);
      } catch (error) {
        debug?.("updateTags", tags, "failed", error);
      }
    },
  };
}
