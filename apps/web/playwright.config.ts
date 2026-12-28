import { defineConfig } from "@playwright/test";
process.env.TEST_PASSWORD ||= crypto.randomUUID();
// Other ports let the tests run while the application is in use.
const web = process.env.WEB_PORT || "3100";
const origin = "http://localhost:" + web;
export default defineConfig({
  testDir: "./tests",
  use: {
    baseURL: origin,
    channel: process.env.BROWSER_CHANNEL,
  },
  webServer: [
    {
      command: "pnpm --filter api exec tsx src/fixture.ts",
      url: "http://127.0.0.1:4111/health",
      env: { ORIGIN: origin },
    },
    {
      command: "pnpm exec next dev -p " + web,
      url: origin,
      env: { API_INTERNAL: "http://127.0.0.1:4111" },
    },
  ],
});
