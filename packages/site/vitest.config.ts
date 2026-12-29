import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // A heavy test takes 2 to 4 s on a shared machine of CI, and one time it took 5.4 s. The default limit of Vitest is 5 s. A limit is for a test that hangs.
    testTimeout: 30_000,
    include: ["src/**/*.{test,spec}.{ts,tsx}", "bench/**/*.test.ts"],
  },
});
