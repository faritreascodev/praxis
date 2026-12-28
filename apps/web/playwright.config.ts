import { defineConfig } from "@playwright/test";
process.env.TEST_PASSWORD ||= crypto.randomUUID();
export default defineConfig({
  testDir: "./tests",
  use: {
    baseURL: "http://localhost:3100",
    channel: process.env.BROWSER_CHANNEL,
  },
  webServer: [
    {
      command: "pnpm --filter api exec tsx src/fixture.ts",
      url: "http://127.0.0.1:4111/health",
    },
    {
      command: "pnpm dev",
      url: "http://localhost:3100",
      env: { API_INTERNAL: "http://127.0.0.1:4111" },
    },
  ],
});
