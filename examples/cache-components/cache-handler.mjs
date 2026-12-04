import { CacheHandler } from "@fortedigital/nextjs-cache-handler";
import createLruHandler from "@fortedigital/nextjs-cache-handler/local-lru";
import createRedisHandler from "@fortedigital/nextjs-cache-handler/redis-strings";
import { redisClient, redisReady } from "./redis-client.mjs";

// cacheHandler - static shells, route handlers and ISR.
CacheHandler.onCreation(async () => {
  if (!(await redisReady)) {
    return { handlers: [createLruHandler()] };
  }

  return {
    handlers: [
      createRedisHandler({
        client: redisClient,
        keyPrefix: "cache-components:",
      }),
    ],
  };
});

export default CacheHandler;
