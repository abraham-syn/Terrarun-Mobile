import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // These unit tests exercise pure geospatial rules. Keeping them in Node
    // avoids an unnecessary browser-worker dependency in local and CI runs.
    environment: "node",
    pool: "forks",
    maxWorkers: 1,
    include: ["**/*.test.ts", "**/*.test.tsx"],
  },
});
