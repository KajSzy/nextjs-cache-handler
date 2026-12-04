import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e/isolated",
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI
    ? [["github"], ["junit", { outputFile: "test-results/junit-e2e-isolated.xml" }]]
    : "list",
  // Container start + one or two `next start` boots per spec.
  timeout: 120_000,
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  // No `webServer`: each spec starts its own Redis container(s) and
  // `next start` process(es) via ./e2e/isolated/helpers/isolated-server.ts.
});
