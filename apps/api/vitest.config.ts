import { existsSync } from "node:fs";
import { defineConfig } from "vitest/config";

// Pick up TEST_DATABASE_URL from the repo's .env when it exists.
if (existsSync("../../.env")) process.loadEnvFile("../../.env");

export default defineConfig({
  test: {
    globalSetup: ["./test/global-setup.ts"],
    fileParallelism: false,
    testTimeout: 20000,
    hookTimeout: 120000,
  },
});
