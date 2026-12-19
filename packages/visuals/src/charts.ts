// The entry `./charts`: each chart together, for a page with a bundler. Each chart has an entry of its own.
// A page with no bundler loads `./charts/bars`, `./charts/fan`, `./charts/flow`, `./charts/lanes`, `./charts/line`, `./charts/queue`, `./charts/ranges` or `./charts/table`, so it does not load the code of a chart that it does not show.
export * from "./charts/bars.ts";
export * from "./charts/core.ts";
export * from "./charts/fan.ts";
export * from "./charts/flow.ts";
export * from "./charts/lanes.ts";
export * from "./charts/line.ts";
export * from "./charts/queue.ts";
export * from "./charts/ranges.ts";
export * from "./charts/table.ts";
