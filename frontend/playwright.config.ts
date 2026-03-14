import { defineConfig, devices } from "@playwright/test";

const FRONTEND_PORT = "5173";
const BACKEND_PORT = "3002";
const BASE_URL = process.env.CI
  ? `http://127.0.0.1:${FRONTEND_PORT}`
  : `http://localhost:${FRONTEND_PORT}`;
const BACKEND_URL = process.env.CI
  ? `http://127.0.0.1:${BACKEND_PORT}`
  : `http://localhost:${BACKEND_PORT}`;

export default defineConfig({
  testDir: "./tests/e2e",
  globalTeardown: "./tests/e2e/fixtures/teardown.ts",
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: 1,
  reporter: "html",
  expect: {
    timeout: 10_000,
  },
  use: {
    baseURL: BASE_URL,
    trace: "on-first-retry",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
    {
      name: "firefox",
      use: { ...devices["Desktop Firefox"] },
    },
  ],
  webServer: [
    {
      command: `cd ../backend && NODE_ENV=e2e_test PORT=${BACKEND_PORT} npm run db:migrate && NODE_ENV=e2e_test PORT=${BACKEND_PORT} npm run db:seed && NODE_ENV=e2e_test PORT=${BACKEND_PORT} npm run dev`,
      url: `${BACKEND_URL}/api/categories`,
      reuseExistingServer: !process.env.CI,
      timeout: 30000,
    },
    {
      command: `VITE_API_URL=${BACKEND_URL} npm run dev -- --host 0.0.0.0 --port ${FRONTEND_PORT}`,
      url: BASE_URL,
      reuseExistingServer: !process.env.CI,
      timeout: 15000,
    },
  ],
});
