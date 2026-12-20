import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "browser",
  timeout: 90000,
  use: { channel: "chrome", baseURL: "http://127.0.0.1:4193" },
});
