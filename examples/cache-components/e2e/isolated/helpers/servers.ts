import path from "node:path";
import { exec as execCallback } from "node:child_process";
import { promisify } from "node:util";
import { expect, type APIRequestContext } from "@playwright/test";
import {
  startIsolatedNextServer,
  waitForHttpReady,
} from "../../../../redis-minimal/e2e/isolated/helpers/isolated-server";

export {
  startEphemeralRedis,
  stopEphemeralRedis,
  stopIsolatedNextServer,
  waitForRedisReady,
  type IsolatedNextServer,
  type IsolatedRedis,
} from "../../../../redis-minimal/e2e/isolated/helpers/isolated-server";

const exec = promisify(execCallback);
const APP_DIR = path.resolve(__dirname, "..", "..", "..");

/** Starts `next start` for this example against `redisUrl` and waits for HTTP. */
export async function startServer(redisUrl: string) {
  const server = await startIsolatedNextServer({
    cwd: APP_DIR,
    env: { REDIS_URL: redisUrl },
  });
  await waitForHttpReady(server.baseURL, { timeoutMs: 60_000 });
  return server;
}

export async function pauseRedis(containerName: string) {
  await exec(`docker pause ${containerName}`);
}

export async function unpauseRedis(containerName: string) {
  await exec(`docker unpause ${containerName}`);
}

/** Reads a `data-testid` value from the server-rendered HTML. */
export async function fetchTestId(
  request: APIRequestContext,
  url: string,
  testId: string,
) {
  const response = await request.get(url);
  expect(response.status()).toBe(200);
  const html = await response.text();
  const match = html.match(
    new RegExp(`data-testid="${testId}"[^>]*>([^<]*)<`),
  );
  expect(match, `${testId} in ${url}`).not.toBeNull();
  return match![1];
}

export async function revalidate(
  request: APIRequestContext,
  baseURL: string,
  data: Record<string, unknown>,
) {
  const response = await request.post(`${baseURL}/api/revalidate`, { data });
  expect(response.ok()).toBeTruthy();
}
