import { expect, test } from "@playwright/test";
import {
  fetchTestId,
  revalidate,
  startEphemeralRedis,
  startServer,
  stopEphemeralRedis,
  stopIsolatedNextServer,
  waitForRedisReady,
  type IsolatedNextServer,
  type IsolatedRedis,
} from "./helpers/servers";

// Next.js finishes `updateTags` shortly after the revalidation response, so
// the other instance is polled rather than asserted once.
const eventually = (fn: () => Promise<string>) =>
  expect.poll(fn, { timeout: 10_000 });

// Two `next start` processes sharing one Redis: entries and tag invalidations
// written by one instance must be visible to the other (refreshTags /
// getExpiration / get must consult Redis, not only process memory).
test.describe("two instances sharing Redis", () => {
  let redis: IsolatedRedis;
  let a: IsolatedNextServer;
  let b: IsolatedNextServer;

  test.beforeAll(async () => {
    redis = await startEphemeralRedis();
    await waitForRedisReady(redis.url);
    [a, b] = await Promise.all([
      startServer(redis.url),
      startServer(redis.url),
    ]);
  });

  test.afterAll(async () => {
    await Promise.all([stopIsolatedNextServer(a), stopIsolatedNextServer(b)]);
    await stopEphemeralRedis(redis);
  });

  test("an entry written by A is served by B", async ({ request }) => {
    const path = "/examples/use-cache-component";
    const fromA = await fetchTestId(request, a.baseURL + path, "cached-timestamp");
    const fromB = await fetchTestId(request, b.baseURL + path, "cached-timestamp");
    expect(fromB).toBe(fromA);
  });

  test("revalidateTag on A expires the entry for B", async ({ request }) => {
    const path = "/examples/use-cache-function";
    const first = await fetchTestId(request, a.baseURL + path, "cached-timestamp");
    expect(
      await fetchTestId(request, b.baseURL + path, "cached-timestamp"),
    ).toBe(first);

    await revalidate(request, a.baseURL, { tag: "cc-function", expire: 0 });

    await eventually(() =>
      fetchTestId(request, b.baseURL + path, "cached-timestamp"),
    ).not.toBe(first);
    const fromB = await fetchTestId(request, b.baseURL + path, "cached-timestamp");
    // ...and A now serves what B regenerated.
    expect(
      await fetchTestId(request, a.baseURL + path, "cached-timestamp"),
    ).toBe(fromB);
  });

  test('revalidateTag(tag, "max") on A makes B regenerate', async ({
    request,
  }) => {
    const path = "/examples/use-cache-function";
    const first = await fetchTestId(request, a.baseURL + path, "cached-timestamp");

    await revalidate(request, a.baseURL, { tag: "cc-function", profile: "max" });

    await eventually(() =>
      fetchTestId(request, b.baseURL + path, "cached-timestamp"),
    ).not.toBe(first);
  });

  test("revalidatePath on A invalidates soft tags for B", async ({
    request,
  }) => {
    const path = "/examples/paths/a";
    const first = await fetchTestId(request, a.baseURL + path, "cached-timestamp");
    expect(
      await fetchTestId(request, b.baseURL + path, "cached-timestamp"),
    ).toBe(first);

    await revalidate(request, a.baseURL, { path });

    await eventually(() =>
      fetchTestId(request, b.baseURL + path, "cached-timestamp"),
    ).not.toBe(first);
  });

  test("'use cache: remote' invalidation on A reaches B", async ({
    request,
  }) => {
    const path = "/examples/use-cache-remote";
    const first = await fetchTestId(request, a.baseURL + path, "cached-timestamp");
    await revalidate(request, a.baseURL, { tag: "cc-remote", expire: 0 });
    await eventually(() =>
      fetchTestId(request, b.baseURL + path, "cached-timestamp"),
    ).not.toBe(first);
  });
});
