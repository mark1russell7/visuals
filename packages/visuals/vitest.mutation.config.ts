import { defineConfig } from "vitest/config";

// The Vitest config of the mutation lane (mutation.json at the root of the repository). It starts only the tests of the charts, because the lane mutates only the charts.
export default defineConfig({
  test: {
    include: ["src/charts/**/*.test.ts"],
  },
});
