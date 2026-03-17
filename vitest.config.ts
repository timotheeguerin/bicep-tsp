import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    testTimeout: 60_000,
    include: ["dist/test/**/*.test.js", "dist/test/*.test.js"],
  },
});
