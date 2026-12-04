import createUseCacheRedisHandler from "@fortedigital/nextjs-cache-handler/use-cache/redis";
import { redisClient } from "./redis-client.mjs";

// cacheHandlers.remote - "use cache: remote"
export default createUseCacheRedisHandler({
  client: redisClient,
  keyPrefix: "cache-components:use-cache-remote:",
});
