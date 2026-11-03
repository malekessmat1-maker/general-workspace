import { defineConfig } from "vitest/config";

// convex-test runs every Convex function in an edge-runtime VM, as the docs require.
export default defineConfig({
  test: {
    environment: "edge-runtime",
    include: ["convex/**/*.test.ts"],
    server: { deps: { inline: ["convex-test"] } },
    pool: "forks",
    poolOptions: { forks: { singleFork: true } },
  },
});
