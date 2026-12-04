import { expect, test } from "@playwright/test";
import { expectEventuallyChanged, load, revalidateTag } from "./helpers/cache";

// Fully static output is stored through `cacheHandler` (the incremental
// cache), not `cacheHandlers`. These tests cover that both handlers work
// together under `cacheComponents: true`.

test("prerendered page keeps its 'use cache' output across reloads", async ({
  page,
}) => {
  const path = "/examples/static-shell";
  const first = await load(page, path, ["cached-timestamp"]);
  const second = await load(page, path, ["cached-timestamp"]);
  expect(second["cached-timestamp"]).toBe(first["cached-timestamp"]);
});

test("revalidateTag regenerates the prerendered page", async ({
  page,
  request,
}) => {
  const path = "/examples/static-shell";
  const first = await load(page, path, ["cached-timestamp"]);
  await revalidateTag(request, "cc-static-shell", { profile: "max" });
  await expectEventuallyChanged(
    page,
    path,
    "cached-timestamp",
    first["cached-timestamp"],
  );
});

test("GET route handler with 'use cache' is cached and revalidated by tag", async ({
  request,
}) => {
  const get = async () =>
    (await (await request.get("/api/cached-route")).json()) as {
      createdAt: string;
    };

  const first = await get();
  expect((await get()).createdAt).toBe(first.createdAt);

  await revalidateTag(request, "cc-route", { profile: "max" });
  await expect
    .poll(async () => (await get()).createdAt, { timeout: 15_000 })
    .not.toBe(first.createdAt);
});
