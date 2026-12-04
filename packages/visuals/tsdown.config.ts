import { defineConfig } from "tsdown";

// The build for npm: ES modules in build/, with their declarations. The workspace uses the source (main is src/index.ts).
export default defineConfig({
  entry: ["src/index.ts", "src/three.ts", "src/globe.ts", "src/globe-still.ts", "src/marks.ts", "src/markers.ts", "src/scrubber.ts", "src/labels.ts", "src/graph.ts", "src/slabs.ts", "src/orbits.ts"],
  outDir: "build",
  format: "esm",
  platform: "neutral",
  fixedExtension: false,
  sourcemap: true,
  dts: true,
  publint: true,
});
