import { defineConfig } from "vitest/config";

// The Vitest config of the mutation lane (mutation.json at the root of the repository). It starts the tests of the charts, of the beats of a graph, of the colors of a sheet, of the elements of a page and of the maths of the bubbles and the cubes, because the lane mutates only them.
// The contract test of the catalog is also here: it mounts each chart from its record. It also mounts the scenes, which import their style sheets as text.
export default defineConfig({
  test: {
    include: ["src/charts/**/*.test.ts", "src/graph/rhythm-*.test.ts", "src/colors/**/*.test.ts", "src/dom/**/*.test.ts", "src/bubble/{fit,level,trail}.test.ts", "src/marks/cubes.test.ts", "src/catalog.test.ts"],
    css: { include: [/styles\/(scrubber|labels|floor|scenes)\.css/] },
  },
});
