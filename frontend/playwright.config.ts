import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests against a production build (`npm run build && npm start -- -p 3100`).
 * Set PLAYWRIGHT_CHROME to use an installed Chrome. Needs a signed-up, onboarded account
 * (E2E_EMAIL / E2E_PASSWORD).
 */
export default defineConfig({
  testDir: "tests/e2e",
  timeout: 60_000,
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3100",
    launchOptions: process.env.PLAYWRIGHT_CHROME ? { executablePath: process.env.PLAYWRIGHT_CHROME } : {},
  },
  projects: [
    { name: "setup", testMatch: /auth\.setup\.ts/ },
    { name: "desktop", use: { ...devices["Desktop Chrome"] }, dependencies: ["setup"] },
    { name: "phone", use: { ...devices["Pixel 7"] }, dependencies: ["setup"] },
  ],
});
