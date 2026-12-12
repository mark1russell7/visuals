import { defineConfig } from "tsdown";

/**
 * The size budgets of the flat charts: one budget for each view, in bytes of JavaScript before compression.
 * The measure of a view is the file of its entry with each chunk that the file imports. So it includes the code that the views share.
 * A page with no bundler loads the entry of one view. It does not load the code of the other views.
 * The build stops when a view is larger than its budget.
 *
 * The rule is one budget for each view. A new view comes with its own entry and its own budget.
 * Do not put a second view under the budget of a view.
 * Increase a budget only for a new part of its view, and write the reason in the pull request.
 * Write the measured size and its date next to each budget.
 *
 * The entry `./charts` gives each view together, for a page with a bundler. It has no budget, and the build tells its size.
 */
const VIEW_BUDGETS: ReadonlyMap<string, number> = new Map([
  // Measured: 35,925 bytes on 2026-12-07.
  ["charts/fan", 36_000],
  // Measured: 40,121 bytes on 2026-12-07.
  ["charts/lanes", 42_000],
  // Measured: 37,095 bytes on 2026-12-12.
  ["charts/queue", 40_000],
  // Measured: RANGES_MEASURED bytes on 2026-12-12.
  ["charts/ranges", 40_000],
]);

/** The entry that gives each view together. */
const CHARTS_ENTRY = "charts";

/** The part of a chunk of the build that the measure reads. */
interface BuiltCode {
  readonly code: string;
  readonly imports: readonly string[];
}

/** The measure of an entry: its bytes of JavaScript, and the files that have them. */
interface Load {
  readonly bytes: number;
  readonly files: readonly string[];
}

/**
 * This function measures an entry: its file and each chunk that the file imports, also through a different chunk.
 * A package of node_modules is not a chunk, so it is not in the measure.
 */
function loadOf(code: ReadonlyMap<string, BuiltCode>, entry: string): Load {
  const file = `${entry}.js`;
  if (!code.has(file)) throw new Error(`The build has no file ${file}, so the entry ./${entry} has no measure.`);
  const seen = new Set<string>();
  const queue = [file];
  let bytes = 0;
  for (let next = queue.pop(); next !== undefined; next = queue.pop()) {
    const chunk = code.get(next);
    if (chunk === undefined || seen.has(next)) continue;
    seen.add(next);
    bytes += Buffer.byteLength(chunk.code);
    queue.push(...chunk.imports);
  }
  return { bytes, files: [...seen] };
}

// The build for npm: ES modules in build/, with their declarations. The workspace uses the source (main is src/index.ts).
export default defineConfig({
  entry: [
    "src/index.ts",
    "src/three.ts",
    "src/globe.ts",
    "src/globe-still.ts",
    "src/marks.ts",
    "src/markers.ts",
    "src/scrubber.ts",
    "src/labels.ts",
    "src/graph.ts",
    "src/slabs.ts",
    "src/orbits.ts",
    "src/charts.ts",
    "src/charts/core.ts",
    "src/charts/fan.ts",
    "src/charts/lanes.ts",
    "src/charts/queue.ts",
    "src/charts/ranges.ts",
  ],
  outDir: "build",
  format: "esm",
  platform: "neutral",
  fixedExtension: false,
  sourcemap: true,
  dts: true,
  publint: true,
  hooks: {
    "build:done": ({ chunks }) => {
      const code = new Map<string, BuiltCode>(chunks.flatMap((chunk) => (chunk.type === "chunk" ? [[chunk.fileName, chunk] as const] : [])));
      const over: string[] = [];
      const sizes: string[] = [];
      for (const [entry, budget] of VIEW_BUDGETS) {
        const { bytes, files } = loadOf(code, entry);
        const text = `The entry ./${entry} has ${String(bytes)} bytes of JavaScript in ${files.join(", ")}. Its budget is ${String(budget)} bytes.`;
        (bytes > budget ? over : sizes).push(text);
      }
      sizes.push(`The entry ./${CHARTS_ENTRY} has ${String(loadOf(code, CHARTS_ENTRY).bytes)} bytes of JavaScript. It has no budget: each view has its own.`);
      console.log(sizes.join("\n"));
      if (over.length > 0) throw new Error(over.join("\n"));
    },
  },
});
