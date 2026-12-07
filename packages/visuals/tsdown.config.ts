import { defineConfig } from "tsdown";

/**
 * The size budget of the entry `./charts`: the bytes of its JavaScript before compression, with each chunk that it imports.
 * A page with no 3D picture loads this entry. The build stops when the entry is larger than the budget.
 * The entry has approximately 31,000 bytes with its first chart, the fan.
 * Increase the budget only for a new chart, and write the reason in the pull request.
 */
const CHARTS_BUDGET = 36_000;

/** The file of the entry `./charts` in the build. */
const CHARTS_FILE = "charts.js";

// The build for npm: ES modules in build/, with their declarations. The workspace uses the source (main is src/index.ts).
export default defineConfig({
  entry: ["src/index.ts", "src/three.ts", "src/globe.ts", "src/globe-still.ts", "src/marks.ts", "src/markers.ts", "src/scrubber.ts", "src/labels.ts", "src/graph.ts", "src/slabs.ts", "src/orbits.ts", "src/charts.ts"],
  outDir: "build",
  format: "esm",
  platform: "neutral",
  fixedExtension: false,
  sourcemap: true,
  dts: true,
  publint: true,
  hooks: {
    "build:done": ({ chunks }) => {
      const code = new Map(chunks.flatMap((chunk) => (chunk.type === "chunk" ? [[chunk.fileName, chunk] as const] : [])));
      if (!code.has(CHARTS_FILE)) throw new Error(`The build has no file ${CHARTS_FILE}, so the size budget of the entry ./charts has no measure.`);
      // The entry and each chunk that it imports, also through a different chunk. A package of node_modules is not a chunk.
      const seen = new Set<string>();
      const queue = [CHARTS_FILE];
      let bytes = 0;
      for (let file = queue.pop(); file !== undefined; file = queue.pop()) {
        const chunk = code.get(file);
        if (chunk === undefined || seen.has(file)) continue;
        seen.add(file);
        bytes += Buffer.byteLength(chunk.code);
        queue.push(...chunk.imports);
      }
      if (bytes > CHARTS_BUDGET) {
        throw new Error(`The entry ./charts has ${String(bytes)} bytes of JavaScript in ${[...seen].join(", ")}. Its budget is ${String(CHARTS_BUDGET)} bytes.`);
      }
      console.log(`The entry ./charts has ${String(bytes)} bytes of JavaScript. Its budget is ${String(CHARTS_BUDGET)} bytes.`);
    },
  },
});
