import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;
const baseURL = `http://localhost:${PORT}`;

// Workers load this file again but inherit the variable, so each run has one temporary directory.
process.env.E2E_DB_DIR ??= mkdtempSync(path.join(tmpdir(), "nextnotes-e2e-"));

export default defineConfig({
  testDir: "./e2e",
  globalTeardown: "./e2e/global-teardown.ts",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: "list",
  use: { baseURL, trace: "retain-on-failure" },
  // The headless shell also runs in sandboxes that block the Unix sockets full Chrome needs.
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    // Tests the production build, because Next.js allows only one dev server per project folder.
    command: `npm run build && npm run start -- -p ${PORT}`,
    url: baseURL,
    // Never reuse a server: it could be using the real database.
    reuseExistingServer: false,
    timeout: 180_000,
    env: {
      DB_PATH: path.join(process.env.E2E_DB_DIR, "app.db"),
      BETTER_AUTH_URL: baseURL,
      BETTER_AUTH_SECRET: "e2e-only-secret-that-is-never-used-in-production",
    },
  },
});
