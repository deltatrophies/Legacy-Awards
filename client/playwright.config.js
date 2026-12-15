import { defineConfig, devices } from "@playwright/test";
import { resolve } from "node:path";

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 30000,
  expect: { timeout: 5000 },
  use: {
    baseURL: "http://127.0.0.1:4173",
    trace: "on-first-retry",
  },
  webServer: [{
    command: "npm start",
    cwd: resolve(__dirname, "../server"),
    env: { PORT: "5000", LOG_LEVEL: "error" },
    url: "http://127.0.0.1:5000/api/health",
    reuseExistingServer: !process.env.CI,
    timeout: 60000,
  }, {
    command: process.env.E2E_SKIP_BUILD ? "npm run start -- --port 4173" : "npm run build && npm run start -- --port 4173",
    env: { NEXT_PUBLIC_CATALOG_MODE: "api", AWARD_ARTS_SSR_DATA_MODE: "client", AWARD_ARTS_API_ORIGIN: "http://127.0.0.1:5000", NEXT_PUBLIC_API_URL: "" },
    url: "http://127.0.0.1:4173",
    reuseExistingServer: !process.env.CI,
    timeout: 120000,
  }],
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
  ],
});
