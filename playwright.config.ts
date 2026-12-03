import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests/browser",
  workers: 1,
  retries: 0,
  timeout: 120000,
  expect: { timeout: 15000 },
  use: { baseURL: "http://127.0.0.1:3000", channel: "chrome", headless: true },
  reporter: "list",
});
