import createUseCacheRedisHandler from "@fortedigital/nextjs-cache-handler/use-cache/redis";
import { redisClient } from "./redis-client.mjs";

// cacheHandlers.default - "use cache"
export default createUseCacheRedisHandler({
  client: redisClient,
  keyPrefix: "cache-components:use-cache:",
});
