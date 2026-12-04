import { expect, type APIRequestContext, type Page } from "@playwright/test";
import { createClient } from "redis";

export const REDIS_URL = process.env.REDIS_URL ?? "redis://127.0.0.1:6379";

/** Key prefixes configured in use-cache-handler.mjs / use-cache-remote-handler.mjs */
export const DEFAULT_PREFIX = "cache-components:use-cache:";
export const REMOTE_PREFIX = "cache-components:use-cache-remote:";
/** Hash holding per-tag revalidation timestamps, relative to a handler's prefix */
export const TAGS_MANIFEST_SUFFIX = "__tags__";

export async function readText(page: Page, testId: string) {
  const locator = page.getByTestId(testId).first();
  await expect(locator).not.toBeEmpty();
  return locator.textContent();
}

/** Loads (or reloads) `path` and returns the given test ids' text. */
export async function load<T extends string>(
  page: Page,
  path: string,
  testIds: readonly T[],
): Promise<Record<T, string | null>> {
  await page.goto(path);
  const entries = await Promise.all(
    testIds.map(async (id) => [id, await readText(page, id)] as const),
  );
  return Object.fromEntries(entries) as Record<T, string | null>;
}

export async function revalidateTag(
  request: APIRequestContext,
  tag: string,
  options: { profile?: string; expire?: number } = {},
) {
  const response = await request.post("/api/revalidate", {
    data: { tag, ...options },
  });
  expect(response.ok()).toBeTruthy();
}

export async function revalidatePath(
  request: APIRequestContext,
  path: string,
  type?: "page" | "layout",
) {
  const response = await request.post("/api/revalidate", {
    data: { path, type },
  });
  expect(response.ok()).toBeTruthy();
}

/**
 * Reloads until `testId` differs from `previous`. `revalidateTag(tag, "max")`
 * is stale-while-revalidate: the first request after it may still get the
 * old value while the entry regenerates in the background.
 */
export async function expectEventuallyChanged(
  page: Page,
  path: string,
  testId: string,
  previous: string | null,
  timeout = 15_000,
) {
  let latest: string | null = previous;
  await expect(async () => {
    await page.goto(path);
    latest = await readText(page, testId);
    expect(latest).not.toBe(previous);
  }).toPass({ timeout, intervals: [250, 500, 1_000] });
  return latest;
}

export async function withRedis<T>(
  fn: (client: ReturnType<typeof createClient>) => Promise<T>,
  url = REDIS_URL,
): Promise<T> {
  const client = createClient({ url });
  await client.connect();
  try {
    return await fn(client);
  } finally {
    await client.quit().catch(() => {});
  }
}

/** Entry keys written by a use-cache handler (excludes its tags manifest). */
export async function scanEntryKeys(prefix: string, url = REDIS_URL) {
  return withRedis(async (client) => {
    const keys: string[] = [];
    for await (const batch of client.scanIterator({
      MATCH: `${prefix}*`,
      COUNT: 1000,
    })) {
      keys.push(...batch);
    }
    return keys.filter((key) => key !== prefix + TAGS_MANIFEST_SUFFIX);
  }, url);
}
