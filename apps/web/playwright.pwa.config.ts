import { defineConfig } from "@playwright/test";
process.env.TEST_PASSWORD ||= crypto.randomUUID();
// With another API_PORT, build first with API_INTERNAL set to that port.
const web = process.env.WEB_PORT || "3100";
const api = process.env.API_PORT || "4100";
const origin = "http://localhost:" + web;
export default defineConfig({
  testDir: "./compat",
  workers: 1,
  timeout: 55000,
  expect: { timeout: 8000 },
  projects: (["chromium", "firefox", "webkit"] as const).map((browserName) => ({
    name: browserName,
    use: { browserName },
  })),
  use: { baseURL: origin },
  webServer: [
    {
      command: "pnpm --filter api exec tsx src/fixture.ts",
      url: "http://127.0.0.1:" + api + "/health",
      env: { FIXTURE_PORT: api, ORIGIN: origin },
    },
    { command: "pnpm exec next start -p " + web, url: origin },
  ],
});
