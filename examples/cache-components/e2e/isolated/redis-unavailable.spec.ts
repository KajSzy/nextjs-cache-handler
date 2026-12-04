import { expect, test } from "@playwright/test";
import {
  fetchTestId,
  pauseRedis,
  startEphemeralRedis,
  startServer,
  stopEphemeralRedis,
  stopIsolatedNextServer,
  unpauseRedis,
  waitForRedisReady,
  type IsolatedNextServer,
  type IsolatedRedis,
} from "./helpers/servers";

const PATH = "/examples/use-cache-function";

// The handler must degrade to "no cache" instead of failing requests or
// hanging until Next.js' "use cache" timeout.
test.describe("Redis is unreachable when the server starts", () => {
  let server: IsolatedNextServer;

  test.beforeAll(async () => {
    // Nothing listens on port 1.
    server = await startServer("redis://127.0.0.1:1");
  });

  test.afterAll(async () => {
    await stopIsolatedNextServer(server);
  });

  test("pages still render", async ({ request }) => {
    const first = await fetchTestId(request, server.baseURL + PATH, "cached-timestamp");
    const second = await fetchTestId(request, server.baseURL + PATH, "cached-timestamp");
    expect(first).toBeTruthy();
    expect(second).toBeTruthy();
  });

  test("revalidation endpoints still succeed", async ({ request }) => {
    const response = await request.post(`${server.baseURL}/api/revalidate`, {
      data: { tag: "cc-function", expire: 0 },
    });
    expect(response.ok()).toBeTruthy();
  });
});

test.describe("Redis stops responding while the server runs", () => {
  let redis: IsolatedRedis;
  let server: IsolatedNextServer;

  test.beforeAll(async () => {
    redis = await startEphemeralRedis();
    await waitForRedisReady(redis.url);
    server = await startServer(redis.url);
  });

  test.afterAll(async () => {
    await unpauseRedis(redis.containerName).catch(() => {});
    await stopIsolatedNextServer(server);
    await stopEphemeralRedis(redis);
  });

  test("requests are answered within the handler timeout and recover afterwards", async ({
    request,
  }) => {
    const cached = await fetchTestId(request, server.baseURL + PATH, "cached-timestamp");

    await pauseRedis(redis.containerName);
    const started = Date.now();
    const duringOutage = await fetchTestId(
      request,
      server.baseURL + PATH,
      "cached-timestamp",
    );
    expect(duringOutage).toBeTruthy();
    // Each Redis call is bounded by the default 5s timeout, and a request
    // makes a few of them in sequence (ISR get, "use cache" get, tag
    // checks). Before the fix this request hung until Redis came back.
    expect(Date.now() - started).toBeLessThan(30_000);

    await unpauseRedis(redis.containerName);
    await expect
      .poll(
        () => fetchTestId(request, server.baseURL + PATH, "cached-timestamp"),
        { timeout: 20_000 },
      )
      .toBeTruthy();
    expect(cached).toBeTruthy();
  });
});
