// The import boundaries of the workspace (@mark1russell7/boundaries): another package is imported only
// through an entry of its package.json. Start the check with `pnpm check:boundaries`.
import { boundaries, defaultOptions, type Config } from "@mark1russell7/boundaries";
import spaces from "./spaces.json" with { type: "json" };

const root = import.meta.dirname;

// The default options remove each module of node_modules from the graph, so a rule cannot name three.js.
// This list keeps those modules as leaves: the analysis reads their names, and it does not follow their imports.
const defaults = defaultOptions(root)["exclude"] as { readonly path: readonly string[] };
const exclude = defaults.path.filter((path) => !path.includes("node_modules"));

const config: Config = boundaries(root, {
  spaces,
  options: { exclude: { path: exclude } },
  forbidden: [
    {
      name: "data-entry-no-three",
      severity: "error",
      comment:
        "The entries `.`, `./marks`, `./capacity`, `./lens`, `./zoom`, `./bubble`, `./tour`, `./scrubber`, `./graph`, `./slabs`, `./terrain`, `./work-graph`, `./edge-tower`, `./globe-still`, `./colors`, `./dom`, `./charts`, `./catalog`, `./scenes/globe-still`, `./scenes/graph`, `./scenes/lens-lanes` and `./scenes/scrubber` of @mark1russell7/visuals import no three.js, also not through a different file. The entries `.`, `./marks` and `./capacity` are data and maths: a package with no browser imports them. The scrubber is a control for each page, also a page with no 3D picture. The entry `./graph` is for a flat picture, which needs no three.js. The entries `./slabs` and `./globe-still` give the still of a board and of a globe, with no browser. The entry `./charts` has the flat charts of a page, and each chart has an entry of its own below `./charts/`.",
      from: { path: "^packages/visuals/src/(index|marks|capacity|lens|zoom|bubble|tour|scrubber|graph|slabs|terrain|work-graph|edge-tower|globe-still|colors|dom|catalog|charts|scenes/(globe-still|graph|lens-lanes|scrubber)|charts/(bars|catalog|core|fan|lanes|line|queue|ranges|table))\\.ts$" },
      to: { path: "(^|/)node_modules/(@types/)?three(/|$)", reachable: true },
    },
  ],
});
export default config;
