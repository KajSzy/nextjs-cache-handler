import { expect, test } from "@playwright/test";
import {
  DEFAULT_PREFIX,
  expectEventuallyChanged,
  load,
  readText,
  REMOTE_PREFIX,
  revalidatePath,
  revalidateTag,
  scanEntryKeys,
  TAGS_MANIFEST_SUFFIX,
  withRedis,
} from "./helpers/cache";

// `cacheMaxMemorySize: 0` turns Next.js' built-in "use cache" handler into a
// no-op, so every "keeps the cached value" assertion below only passes when
// the entry really comes back from the configured Redis handler.

const IDS = ["request-timestamp", "cached-timestamp"] as const;

test.describe("component-level 'use cache'", () => {
  const path = "/examples/use-cache-component";

  test("serves the cached component while request-time content changes", async ({
    page,
  }) => {
    const first = await load(page, path, IDS);
    const second = await load(page, path, IDS);

    expect(second["request-timestamp"]).not.toBe(first["request-timestamp"]);
    expect(second["cached-timestamp"]).toBe(first["cached-timestamp"]);
  });

  test("stores the entry in Redis under the default handler prefix", async ({
    page,
  }) => {
    await load(page, path, IDS);
    expect((await scanEntryKeys(DEFAULT_PREFIX)).length).toBeGreaterThan(0);
  });

  test("revalidatePath invalidates the entry through soft tags", async ({
    page,
    request,
  }) => {
    const first = await load(page, path, IDS);
    await revalidatePath(request, path);
    const second = await load(page, path, IDS);
    expect(second["cached-timestamp"]).not.toBe(first["cached-timestamp"]);
  });
});

// Entries whose key depends on request data (here: searchParams) are never
// part of a prerendered shell, so Redis is the only place they can come from.
test("regenerates when the entry is removed from Redis", async ({ page }) => {
  const id = `redis-delete-${Date.now()}`;
  const path = `/examples/cache-key?id=${id}`;
  const first = await load(page, path, IDS);
  expect((await load(page, path, IDS))["cached-timestamp"]).toBe(
    first["cached-timestamp"],
  );

  await withRedis(async (client) => {
    // Keys embed the serialized arguments; delete only this entry.
    const keys = (await scanEntryKeys(DEFAULT_PREFIX)).filter((key) =>
      key.includes(id),
    );
    expect(keys).toHaveLength(1);
    await client.del(keys);
  });

  const second = await load(page, path, IDS);
  expect(second["cached-timestamp"]).not.toBe(first["cached-timestamp"]);

  const third = await load(page, path, IDS);
  expect(third["cached-timestamp"]).toBe(second["cached-timestamp"]);
});

test.describe("function-level 'use cache' + cacheTag", () => {
  const path = "/examples/use-cache-function";
  const tag = "cc-function";

  test("keeps the cached value across reloads", async ({ page }) => {
    const first = await load(page, path, IDS);
    const second = await load(page, path, IDS);
    expect(second["cached-timestamp"]).toBe(first["cached-timestamp"]);
  });

  test('revalidateTag(tag, "max") serves stale, then fresh', async ({
    page,
    request,
  }) => {
    const first = await load(page, path, IDS);
    await revalidateTag(request, tag, { profile: "max" });
    const fresh = await expectEventuallyChanged(
      page,
      path,
      "cached-timestamp",
      first["cached-timestamp"],
    );

    // The regenerated entry is cached again.
    const after = await load(page, path, IDS);
    expect(after["cached-timestamp"]).toBe(fresh);
  });

  test("revalidateTag(tag, { expire: 0 }) expires immediately", async ({
    page,
    request,
  }) => {
    const first = await load(page, path, IDS);
    await revalidateTag(request, tag, { expire: 0 });
    const second = await load(page, path, IDS);
    expect(second["cached-timestamp"]).not.toBe(first["cached-timestamp"]);
  });

  test("records the tag invalidation in Redis", async ({ request }) => {
    await revalidateTag(request, tag, { expire: 0 });
    await expect
      .poll(() =>
        withRedis((client) =>
          client.hGet(DEFAULT_PREFIX + TAGS_MANIFEST_SUFFIX, tag),
        ),
      )
      .not.toBeNull();
  });
});

test("updateTag in a Server Action returns fresh data in the same response", async ({
  page,
}) => {
  const path = "/examples/update-tag";
  // On a cold cache the first write can land after the next request starts;
  // wait until two loads in a row are served from the same entry.
  let first: Record<(typeof IDS)[number], string | null>;
  await expect(async () => {
    first = await load(page, path, IDS);
    const second = await load(page, path, IDS);
    expect(second["cached-timestamp"]).toBe(first["cached-timestamp"]);
  }).toPass({ timeout: 10_000 });

  await page.getByRole("button", { name: /updateTag/ }).click();
  // While the action re-renders, old and new content can briefly coexist.
  await expect
    .poll(() => page.getByTestId("cached-timestamp").allTextContents())
    .toEqual([expect.not.stringMatching(first!["cached-timestamp"]!)]);

  const afterAction = await readText(page, "cached-timestamp");
  const reloaded = await load(page, path, IDS);
  expect(reloaded["cached-timestamp"]).toBe(afterAction);
});

test.describe("multiple tags per entry", () => {
  const path = "/examples/multiple-tags";
  const ids = [
    "request-timestamp",
    "cached-timestamp-multi",
    "cached-timestamp-unrelated",
  ] as const;

  for (const tag of ["cc-multi-a", "cc-multi-b"]) {
    test(`"${tag}" invalidates the entry but not unrelated entries`, async ({
      page,
      request,
    }) => {
      const first = await load(page, path, ids);
      await revalidateTag(request, tag, { expire: 0 });
      const second = await load(page, path, ids);

      expect(second["cached-timestamp-multi"]).not.toBe(
        first["cached-timestamp-multi"],
      );
      expect(second["cached-timestamp-unrelated"]).toBe(
        first["cached-timestamp-unrelated"],
      );
    });
  }
});

test.describe("nested 'use cache'", () => {
  const path = "/examples/nested";
  const ids = [
    "request-timestamp",
    "cached-timestamp-outer",
    "cached-timestamp-inner",
  ] as const;

  test("inner tag invalidates the outer entry too", async ({
    page,
    request,
  }) => {
    const first = await load(page, path, ids);
    await revalidateTag(request, "cc-nested-inner", { expire: 0 });
    const second = await load(page, path, ids);

    expect(second["cached-timestamp-inner"]).not.toBe(
      first["cached-timestamp-inner"],
    );
    expect(second["cached-timestamp-outer"]).not.toBe(
      first["cached-timestamp-outer"],
    );
  });

  test("outer tag reuses the cached inner entry", async ({
    page,
    request,
  }) => {
    const first = await load(page, path, ids);
    await revalidateTag(request, "cc-nested-outer", { expire: 0 });
    const second = await load(page, path, ids);

    expect(second["cached-timestamp-outer"]).not.toBe(
      first["cached-timestamp-outer"],
    );
    expect(second["cached-timestamp-inner"]).toBe(
      first["cached-timestamp-inner"],
    );
  });
});

test("arguments are part of the cache key", async ({ page, request }) => {
  const ids = ["cached-id", "cached-timestamp"] as const;
  const one = await load(page, "/examples/cache-key?id=1", ids);
  const two = await load(page, "/examples/cache-key?id=2", ids);

  expect(one["cached-id"]).toBe("1");
  expect(two["cached-id"]).toBe("2");
  expect(two["cached-timestamp"]).not.toBe(one["cached-timestamp"]);

  const oneAgain = await load(page, "/examples/cache-key?id=1", ids);
  expect(oneAgain["cached-timestamp"]).toBe(one["cached-timestamp"]);

  await revalidateTag(request, "cc-key-1", { expire: 0 });

  const oneFresh = await load(page, "/examples/cache-key?id=1", ids);
  const twoAgain = await load(page, "/examples/cache-key?id=2", ids);
  expect(oneFresh["cached-timestamp"]).not.toBe(one["cached-timestamp"]);
  expect(twoAgain["cached-timestamp"]).toBe(two["cached-timestamp"]);
});

test.describe("custom cacheLife profile", () => {
  const path = "/examples/cache-life";

  test("revalidates after the profile's revalidate window", async ({
    page,
  }) => {
    const first = await load(page, path, IDS);
    const second = await load(page, path, IDS);
    expect(second["cached-timestamp"]).toBe(first["cached-timestamp"]);

    // revalidate: 3s - no explicit invalidation needed.
    await expectEventuallyChanged(
      page,
      path,
      "cached-timestamp",
      first["cached-timestamp"],
      20_000,
    );
  });

  test("sets a Redis TTL derived from the profile's expire", async ({
    page,
  }) => {
    await load(page, path, IDS);
    const ttls = await withRedis(async (client) =>
      Promise.all(
        (await scanEntryKeys(DEFAULT_PREFIX)).map((key) => client.pTTL(key)),
      ),
    );
    // expire: 120s. Other entries in this suite live for a year or longer.
    expect(ttls.some((ttl) => ttl > 0 && ttl <= 120_000)).toBe(true);
  });
});

test.describe("'use cache: remote'", () => {
  const path = "/examples/use-cache-remote";

  test("is served from the remote handler", async ({ page }) => {
    const first = await load(page, path, IDS);
    const second = await load(page, path, IDS);
    expect(second["cached-timestamp"]).toBe(first["cached-timestamp"]);
    expect((await scanEntryKeys(REMOTE_PREFIX)).length).toBeGreaterThan(0);
  });

  test("revalidateTag reaches the remote handler", async ({
    page,
    request,
  }) => {
    const first = await load(page, path, IDS);
    await revalidateTag(request, "cc-remote", { expire: 0 });
    const second = await load(page, path, IDS);
    expect(second["cached-timestamp"]).not.toBe(first["cached-timestamp"]);
  });
});

test("large text and binary payloads survive the Redis round trip", async ({
  page,
}) => {
  const path = "/examples/large-payload";
  const ids = [
    "cached-timestamp",
    "text-length",
    "text-hash-stored",
    "text-hash-read",
    "bytes-hash-stored",
    "bytes-hash-read",
  ] as const;

  await load(page, path, ids);
  // Second load is a cache hit: the value was read back from Redis.
  const hit = await load(page, path, ids);
  const third = await load(page, path, ids);

  expect(third["cached-timestamp"]).toBe(hit["cached-timestamp"]);
  expect(Number(hit["text-length"])).toBeGreaterThan(500_000);
  expect(hit["text-hash-read"]).toBe(hit["text-hash-stored"]);
  expect(hit["bytes-hash-read"]).toBe(hit["bytes-hash-stored"]);
});

test.describe("revalidatePath with soft tags", () => {
  const a = "/examples/paths/a";
  const b = "/examples/paths/b";

  test("a page path only invalidates that page", async ({ page, request }) => {
    const firstA = await load(page, a, IDS);
    const firstB = await load(page, b, IDS);

    await revalidatePath(request, a);

    const secondA = await load(page, a, IDS);
    const secondB = await load(page, b, IDS);
    expect(secondA["cached-timestamp"]).not.toBe(firstA["cached-timestamp"]);
    expect(secondB["cached-timestamp"]).toBe(firstB["cached-timestamp"]);
  });

  test("a layout path invalidates every page below it", async ({
    page,
    request,
  }) => {
    const firstA = await load(page, a, IDS);
    const firstB = await load(page, b, IDS);

    await revalidatePath(request, "/examples/paths", "layout");

    const secondA = await load(page, a, IDS);
    const secondB = await load(page, b, IDS);
    expect(secondA["cached-timestamp"]).not.toBe(firstA["cached-timestamp"]);
    expect(secondB["cached-timestamp"]).not.toBe(firstB["cached-timestamp"]);
  });
});
