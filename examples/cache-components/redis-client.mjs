import { createClient } from "redis";
import { PHASE_PRODUCTION_BUILD } from "next/constants.js";
import { getClientInfoTag } from "@fortedigital/nextjs-cache-handler/helpers/getClientInfoTag";

/**
 * One Redis client per process, shared by `cache-handler.mjs` and the
 * "use cache" handlers. Not connected during `next build`: the handlers treat
 * a client that is not ready as an empty cache, so the build never needs
 * Redis.
 */
export const redisClient = createClient({
  url: process.env.REDIS_URL,
  pingInterval: 10_000,
  clientInfoTag: getClientInfoTag(),
});

redisClient.on("error", (error) => {
  if (process.env.NEXT_PRIVATE_DEBUG_CACHE !== undefined) {
    console.warn("Redis error", error);
  }
});

/**
 * Resolves to whether the client connected within 5s; never rejects.
 * `connect()` itself keeps retrying in the background when Redis is down, and
 * the "use cache" handlers start using the client as soon as it is ready.
 */
export const redisReady =
  process.env.NEXT_PHASE === PHASE_PRODUCTION_BUILD
    ? Promise.resolve(false)
    : Promise.race([
        redisClient.connect().then(
          () => true,
          () => false,
        ),
        new Promise((resolve) => setTimeout(resolve, 5_000, false)),
      ]);
