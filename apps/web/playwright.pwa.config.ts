import { defineConfig } from "@playwright/test";
process.env.TEST_PASSWORD ||= crypto.randomUUID();
export default defineConfig({
  testDir: "./compat",
  workers: 1,
  timeout: 55000,
  expect: { timeout: 8000 },
  projects: (["chromium", "firefox", "webkit"] as const).map((browserName) => ({
    name: browserName,
    use: { browserName },
  })),
  use: { baseURL: "http://localhost:3100" },
  webServer: [
    {
      command: "pnpm --filter api exec tsx src/fixture.ts",
      url: "http://127.0.0.1:4100/health",
      env: { FIXTURE_PORT: "4100" },
    },
    { command: "pnpm start", url: "http://localhost:3100" },
  ],
});
