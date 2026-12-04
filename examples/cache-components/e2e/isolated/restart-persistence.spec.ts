import { expect, test } from "@playwright/test";
import {
  fetchTestId,
  startEphemeralRedis,
  startServer,
  stopEphemeralRedis,
  stopIsolatedNextServer,
  waitForRedisReady,
  type IsolatedNextServer,
  type IsolatedRedis,
} from "./helpers/servers";

// An in-memory handler loses everything on restart. Redis must not.
test.describe("'use cache' entries survive a server restart", () => {
  let redis: IsolatedRedis;
  let server: IsolatedNextServer | undefined;

  test.beforeAll(async () => {
    redis = await startEphemeralRedis();
    await waitForRedisReady(redis.url);
  });

  test.afterAll(async () => {
    await stopIsolatedNextServer(server);
    await stopEphemeralRedis(redis);
  });

  for (const path of [
    "/examples/use-cache-component",
    "/examples/use-cache-remote",
  ]) {
    test(path, async ({ request }) => {
      server = await startServer(redis.url);
      const before = await fetchTestId(
        request,
        server.baseURL + path,
        "cached-timestamp",
      );

      await stopIsolatedNextServer(server);
      server = await startServer(redis.url);

      const after = await fetchTestId(
        request,
        server.baseURL + path,
        "cached-timestamp",
      );
      expect(after).toBe(before);

      await stopIsolatedNextServer(server);
      server = undefined;
    });
  }
});
