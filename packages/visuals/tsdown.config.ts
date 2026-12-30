import { createPrinter } from "@mark1russell7/text/print";
import { defineConfig, type UserConfig } from "tsdown";
import { exportFaults, ignoreFaults, sceneFaults, shapeFaults, type BuiltCode, type BuiltModule } from "./tools/build-gates.ts";
import { rawText } from "./tools/raw-text.ts";

/** The printer of the sizes that the build tells to a person. */
const PRINTER = createPrinter({ out: process.stdout, err: process.stderr });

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
 * A budget is its measured size times 1.1, rounded up to the next 100 bytes. So the budget catches a growth of 10 %.
 * When a view gets smaller, lower its budget in the same pull request.
 *
 * The entry `./charts` gives each view together, for a page with a bundler. It has no budget, and the build tells its size.
 */
const VIEW_BUDGETS: ReadonlyMap<string, number> = new Map([
  // Measured: 43,328 bytes on 2026-12-18, with no doc comments. 43,328 × 1.1 = 47,661. The model places each text, so the view needs no second layout.
  // The earlier measure was 32,920 bytes on 2026-12-15. The view now draws reference lines, a marked bar and notes, selects a bar and records each part that it does not draw.
  // The records go to the logger of the page. Only in Node, the view loads the logger of otel-ts.
  // The measure was 46,742 bytes on 2026-12-19, with the shared selection.
  // The measure is 47,271 bytes at the end of 2026-12-19. The budget stays at 43,328 × 1.1, because the entry fits.
  // Measured: 48,035 bytes on 2026-12-22, with no doc comments. 48,035 × 1.1 = 52,839. A press now gives the focus with no focus ring until the first key.
  // The measure is 52,483 bytes on 2026-12-29, with the titles of the axes and the telemetry. The budget stays at 48,035 × 1.1, because the entry fits.
  ["charts/bars", 52_900],
  // Measured: 7,543 bytes on 2026-12-19, with no doc comments. 7,543 × 1.1 = 8,297. The fit chip: a sign of the shape of its tone and its word.
  // Measured: 18,286 bytes on 2026-12-21, with no doc comments. 18,286 × 1.1 = 20,115. The view now has `mountChips` for the catalog of splay, with the read of the rows and a span and the metrics of each render.
  ["charts/chips", 20_200],
  // Measured: 23,367 bytes on 2026-12-20, with no doc comments. 23,367 × 1.1 = 25,703. It includes the strongly connected components of collections, which find a loop of the tasks.
  // Measured: 33,608 bytes on 2026-12-20, with no doc comments. 33,608 × 1.1 = 36,969. The view now draws the spread of the finish of the runs:
  // the bins in three bands, the ticks of the shared axis and a table of the bands. It includes the quantiles of `@mark1russell7/rigor-statistics`.
  // The measure is 34,659 bytes on 2026-12-21, with `linearHistogram` of `@mark1russell7/rigor-statistics` for the bins. The budget stays, because the entry fits.
  // Measured: 42,394 bytes on 2026-12-21, with no doc comments. 42,394 × 1.1 = 46,633. The view now has `mountDag` for the catalog of splay, with the read of the rows.
  ["charts/dag", 46_700],
  // Measured: 42,610 bytes on 2026-12-22, with no doc comments. 42,610 × 1.1 = 46,871. The dot plot: its model, its view and `mountDots`.
  // Measured: 49,305 bytes on 2026-12-24, with no doc comments. 49,305 × 1.1 = 54,236. The view now has the shared selection of the viewers of a page.
  // Measured: 58,238 bytes on 2026-12-25, with no doc comments. 58,238 × 1.1 = 64,062. A dot can be a link or have a cross, and `dotsStill` gives the chart as HTML text.
  ["charts/dots", 64_100],
  // Measured: 25,752 bytes on 2026-12-12, with no doc comments. 25,752 × 1.1 = 28,327.
  // Measured: 45,434 bytes on 2026-12-21, with no doc comments. 45,434 × 1.1 = 49,977. The view now has `mountFan` for the catalog of splay, with the read of the rows, the axis of the time, a table of the values and a span and the metrics of each render.
  ["charts/fan", 50_000],
  // Measured: 48,737 bytes on 2026-12-19, with no doc comments. 48,737 × 1.1 = 53,611.
  // It includes the table view of `./charts/table`, about 17,000 bytes: the chart shows the table when it has no picture.
  // It also includes the strongly connected components of `@mark1russell7/collections/graph`, which find the loops of a flow.
  // Measured: 56,084 bytes on 2026-12-19, with no doc comments. 56,084 × 1.1 = 61,692. The table view in the flow now has the link cell and the render telemetry.
  // Measured: 63,863 bytes on 2026-12-21, with no doc comments. 63,863 × 1.1 = 70,249. The flow has the table view, and that view now sorts and filters its rows.
  // Measured: 70,544 bytes on 2026-12-25, with no doc comments. 70,544 × 1.1 = 77,598. The table view of the flow now has the content of a page in its cells and the cards.
  ["charts/flow", 77_600],
  // Measured: 161,265 bytes on 2026-12-19, with no doc comments, and 43,533 bytes after gzip. 161,265 × 1.1 = 177,392.
  // The view has its own entry and budget, because the layout engine `ireko` is approximately 105,000 bytes of it.
  // A page that shows a different chart from its own entry does not load `ireko`.
  // The router of `@mark1russell7/highways` is approximately 1,090,000 bytes, so it is not in this entry: `./charts/graph-routes` gives it to a page with a bundler.
  // The first measure was 154,904 bytes. The view and the table view in the fallback now have the render telemetry.
  // Measured: 179,782 bytes on 2026-12-24, with no doc comments. 179,782 × 1.1 = 197,761. The view now has the shared selection of the viewers of a page.
  ["charts/graph", 197_800],
  // Measured: 31,437 bytes on 2026-12-21, with no doc comments. 31,437 × 1.1 = 34,581.
  // The first measure was 27,815 bytes. The view now has the render telemetry.
  // Measured: 35,921 bytes on 2026-12-24, with no doc comments. 35,921 × 1.1 = 39,514. The view now has the shared selection of the viewers of a page.
  ["charts/heat", 39_600],
  // Measured: 44,064 bytes on 2026-12-24, with no doc comments. 44,064 × 1.1 = 48,471. The switch between a chart and its table, with the table view of `./charts/table`.
  ["charts/forms", 48_500],
  // Measured: 10,423 bytes on 2026-12-19, with no doc comments. 10,423 × 1.1 = 11,465. The held bar: a text with each value and a thin bar.
  // Measured: 21,848 bytes on 2026-12-21, with no doc comments. 21,848 × 1.1 = 24,033. The view now has `mountHeld` for the catalog of splay, with the read of the rows and a span and the metrics of each render.
  ["charts/held", 24_100],
  // Measured: 39,329 bytes on 2026-12-19, with no doc comments. 39,329 × 1.1 = 43,262. The view now draws the data of the shape `lanes`:
  // the map to the lanes, `mountLanes`, the axis of the time in UTC and the logger. A page loads the code of the table only for data that the chart cannot draw.
  // The earlier measure was 28,326 bytes on 2026-12-12.
  // Measured: 44,233 bytes on 2026-12-21, with no doc comments. 44,233 × 1.1 = 48,656. The rows now give the series, and thus the color, of each bar.
  // Measured: 57,892 bytes on 2026-12-22, with no doc comments. 57,892 × 1.1 = 63,682. The view now shows live data: nine groups with patterns, used parts,
  // markers, a capacity that changes, bars with an id, and elements that stay when the data changes.
  ["charts/lanes", 63_700],
  // Measured: 15,422 bytes on 2026-12-20, with no doc comments. 15,422 × 1.1 = 16,964. The lens bar, with its shared choice and the render telemetry.
  // The measure is 16,490 bytes on 2026-12-20, with `mountLensBar` for the catalog of splay. The budget stays, because the entry fits.
  ["charts/lenses", 17_000],
  // Measured: 25,645 bytes on 2026-12-12, with no doc comments. 25,645 × 1.1 = 28,210.
  // Measured: 46,717 bytes on 2026-12-19, with no doc comments. 46,717 × 1.1 = 51,389. The view has two plots and an axis of the time.
  // The measure was 41,899 bytes on 2026-12-18. The view now has a selection that it shares with other viewers, with the dots of the selected points.
  // The earlier measure was 33,501 bytes on 2026-12-15. The view now draws reference lines, dashed series and axis limits, and records each part that it does not draw.
  // The records go to the logger of the page. Only in Node, the view loads the logger of otel-ts.
  // The measure was 50,258 bytes on 2026-12-19, with a span and the metrics of each render.
  // The measure is 50,977 bytes at the end of 2026-12-19. The budget stays, because the entry fits.
  // Measured: 51,550 bytes on 2026-12-21, with no doc comments. 51,550 × 1.1 = 56,705. A page now gives the sequence of the series, so a filter keeps their colors.
  // Measured: 57,954 bytes on 2026-12-29, with no doc comments. 57,954 × 1.1 = 63,749. The view now has lines with steps, titles of the axes and two points of a series at one time.
  ["charts/line", 63_800],
  // Measured: 14,397 bytes on 2026-12-22, with no doc comments. 14,397 × 1.1 = 15,837. The marks that only some line charts need: areas, named times and names of the lines.
  ["charts/line-layers", 15_900],
  // Measured: 39,718 bytes on 2026-12-21, with no doc comments. 39,718 × 1.1 = 43,690. The view now has `mountQueue` for the catalog of splay, with the read of the rows, the log records and a span and the metrics of each render.
  ["charts/queue", 43_700],
  // Measured: 28,332 bytes on 2026-12-12, with no doc comments. 28,332 × 1.1 = 31,166.
  // Measured: 43,917 bytes on 2026-12-21, with no doc comments. 43,917 × 1.1 = 48,309. The view now has `mountRanges` for the catalog of splay, with the read of the rows, the log records and a span and the metrics of each render.
  ["charts/ranges", 48_400],
  // Measured: 80,448 bytes on 2026-12-24, with no doc comments. 80,448 × 1.1 = 88,493. It includes the exact fractions of `@mark1russell7/rational`
  // and the table of the shapes, because the table of the times is a part of the chart.
  ["charts/rhythm", 88_500],
  // Measured: 26,639 bytes on 2026-12-20, with no doc comments. 26,639 × 1.1 = 29,302. It includes the quantiles and the mean of `@mark1russell7/rigor-statistics`.
  // The measure is 28,692 bytes on 2026-12-20, with `mountRollout` for the catalog of splay. The budget stays, because the entry fits.
  // Measured: 30,083 bytes on 2026-12-21, with no doc comments. 30,083 × 1.1 = 33,092. The ridges now count the costs with `linearHistogram` of
  // `@mark1russell7/rigor-statistics` and not with a local loop. The shared function also examines its range and each value.
  ["charts/rollout", 33_100],
  // Measured: 18,436 bytes on 2026-12-20, with no doc comments. 18,436 × 1.1 = 20,279. The player of a tick function, with the check for less motion.
  // Measured: 27,423 bytes on 2026-12-21, with no doc comments. 27,423 × 1.1 = 30,165. The view now has `mountStepper` for the catalog of splay, with the read of the rows.
  ["charts/stepper", 30_200],
  // Measured: 16,067 bytes on 2026-12-15, with no doc comments. It includes the code of `@mark1russell7/optional/read`.
  // The first measure was 15,242 bytes, and 15,242 × 1.1 = 16,766.
  // Measured: 21,391 bytes on 2026-12-19. 21,391 × 1.1 = 23,530. The view now has a selection that it shares with other viewers, with the keys of its rows.
  // Measured: 23,456 bytes on 2026-12-19. 23,456 × 1.1 = 25,802. The view now shows a link in each cell of a column of the kind `link`.
  // Measured: 24,951 bytes on 2026-12-19. 24,951 × 1.1 = 27,446. The view now records a span and the metrics of each render, when the page gives its telemetry.
  // Measured: 27,506 bytes on 2026-12-19, with no doc comments. 27,506 × 1.1 = 30,257. The view has the link cell and the render telemetry together.
  // Measured: 34,577 bytes on 2026-12-21, with no doc comments. 34,577 × 1.1 = 38,035. The view now has `mountTable` for the catalog of splay, with the log records.
  // Measured: 40,655 bytes on 2026-12-21, with no doc comments. 40,655 × 1.1 = 44,721. A person can now sort and filter the rows, also with `mountTable`.
  ["charts/table", 44_800],
  // Measured: 70,655 bytes on 2026-12-21, with no doc comments. 70,655 × 1.1 = 77,721. The picture uses the models of the line chart and of the lanes,
  // so a page that also shows these charts loads the larger part of the code one time only.
  // Measured: 78,671 bytes on 2026-12-29, with no doc comments. 78,671 × 1.1 = 86,538. The model of the lines now has steps and two points of a series at one time.
  ["charts/timeline", 86_600],
  // Measured: 48,662 bytes on 2026-12-25, with no doc comments. 48,662 × 1.1 = 53,529. The waves of live signals: their model, their view and `mountWaves`.
  ["charts/waves", 53_600],
]);

/** The entry that gives each view together. */
const CHARTS_ENTRY = "charts";

/**
 * The entry of one file: the bar chart, the line chart, their shared parts and the table view.
 * A page with no bundler that shows these charts loads one file, not one file for each entry and chunk.
 * The build makes it in a pass of its own, so the file imports no chunk. It is not a view, so it has its own budget.
 */
const BUNDLE_ENTRY = "charts/bundle";

/**
 * The size budget of the entry of one file, in bytes of JavaScript before compression. The rule of `VIEW_BUDGETS` applies.
 * Measured: 88,040 bytes on 2026-12-19, with no doc comments. 88,040 × 1.1 = 96,844.
 * The measure is 95,120 bytes on 2026-12-21. The views have since got the render telemetry and the link cell. 95,120 × 1.1 = 104,632.
 *
 * The measure is 101,849 bytes on 2026-12-22, with the sort and the filter of the table. The budget stays, because the entry fits.
 * Measured: 105,748 bytes on 2026-12-25. 105,748 × 1.1 = 116,323. The table got the content of a page in its cells, and the rows as cards.
 */
const BUNDLE_BUDGET = 116_400;

/**
 * The size budgets of the records and of the scenes, in the same measure as the views. The rule is the same: the measured size times 1.1, rounded up to the next 100 bytes.
 * A scene has the walk through its records and the table of its data, approximately 65,000 bytes that the scenes share.
 * The measure does not have the packages that a scene imports, for example three.js.
 */
const SCENE_BUDGETS: ReadonlyMap<string, number> = new Map([
  // Measured: 125,226 bytes on 2026-12-22, with the two records of a lens. 125,226 × 1.1 = 137,749.
  // Measured: 139,524 bytes on 2026-12-24. 139,524 × 1.1 = 153,476. It has the records of the forms and of the rhythms, and the part of each entry with no record.
  // Measured: 158,268 bytes on 2026-12-28. 158,268 × 1.1 = 174,095. It has the records of the waves, the terrain, the work graph and the towers of edges.
  ["catalog", 174_100],
  // Measured: 69,215 bytes on 2026-12-22, with the flat form of the tokens. 69,215 × 1.1 = 76,136.
  ["capacity", 76_200],
  // Measured: 40,936 bytes on 2026-12-22, with no doc comments. 40,936 × 1.1 = 45,030.
  ["capacity-stage", 45_100],
  // Measured: 4,963 bytes on 2026-12-25, with no doc comments. 4,963 × 1.1 = 5,459.
  ["colors", 5_500],
  // Measured: 5,252 bytes on 2026-12-25, with no doc comments. 5,252 × 1.1 = 5,777.
  // Measured: 7,275 bytes on 2026-12-25, with no doc comments. 7,275 × 1.1 = 8,003. The entry now has `treeMarkup`, with the escape of HTML text.
  ["dom", 8_100],
  // Measured: 25,213 bytes on 2026-12-23, with no doc comments. 25,213 × 1.1 = 27,734.
  ["graph/canvas", 27_800],
  // Measured: 73,264 bytes on 2026-12-24, with no doc comments. 73,264 × 1.1 = 80,591. Most of it is the painter, which `./graph` also has.
  ["graph/rhythm", 80_600],
  // Measured: 52,178 bytes on 2026-12-22, with no doc comments. 52,178 × 1.1 = 57,396.
  ["lens", 57_400],
  // Measured: 100,135 bytes on 2026-12-22, with no doc comments. 100,135 × 1.1 = 110,149.
  ["lens-stage", 110_200],
  // Measured: 63,789 bytes on 2026-12-29, with the cubes on a stage. 63,789 × 1.1 = 70,168.
  ["markers", 70_200],
  // Measured: 25,983 bytes on 2026-12-29, with the cube form of a node and of an edge. 25,983 × 1.1 = 28,581.
  ["marks", 28_600],
  // Measured: 191,580 bytes on 2026-12-21, with no doc comments. 191,580 × 1.1 = 210,738.
  // The measure is 201,641 bytes on 2026-12-23, with only the shape of the scene. The budget stays, because 201,641 × 1.1 is more than the budget.
  ["scenes/capacity", 210_800],
  // Measured: 186,069 bytes on 2026-12-21, with no doc comments. 186,069 × 1.1 = 204,676.
  ["scenes/floor", 204_700],
  // Measured: 179,099 bytes on 2026-12-21, with no doc comments. 179,099 × 1.1 = 197,009.
  ["scenes/globe", 197_100],
  // Measured: 128,237 bytes on 2026-12-22, with the shape of a lens in the check of the rows. 128,237 × 1.1 = 141,061.
  // Measured: 115,543 bytes on 2026-12-23, with only the shape of the scene. 115,543 × 1.1 = 127,097.
  ["scenes/globe-still", 127_100],
  // Measured: 270,996 bytes on 2026-12-21, with no doc comments. 270,996 × 1.1 = 298,096. The layout engine `ireko` is approximately 105,000 bytes of it.
  ["scenes/graph", 298_100],
  // Measured: 235,193 bytes on 2026-12-22, with no doc comments. 235,193 × 1.1 = 258,712.
  // Measured: 227,343 bytes on 2026-12-23, with only the shape of the scene. 227,343 × 1.1 = 250,077.
  ["scenes/lens", 250_100],
  // Measured: 142,630 bytes on 2026-12-22, with no doc comments. 142,630 × 1.1 = 156,893.
  // Measured: 130,331 bytes on 2026-12-23, with only the shape of the scene. 130,331 × 1.1 = 143,364.
  ["scenes/lens-lanes", 143_400],
  // Measured: 199,631 bytes on 2026-12-21, with no doc comments. 199,631 × 1.1 = 219,594.
  ["scenes/orbits", 219_600],
  // Measured: 118,874 bytes on 2026-12-22, with the shape of a lens in the check of the rows. 118,874 × 1.1 = 130,761.
  // Measured: 103,890 bytes on 2026-12-23, with only the shape of the scene. 103,890 × 1.1 = 114,279.
  ["scenes/scrubber", 114_300],
  // Measured: 153,180 bytes on 2026-12-22, with the shape of a lens in the check of the rows. 153,180 × 1.1 = 168,498.
  // Measured: 139,318 bytes on 2026-12-23, with only the shape of the scene. 139,318 × 1.1 = 153,250.
  ["scenes/slabs", 153_300],
  // Measured: 164,000 bytes on 2026-12-22, with the shape of a lens in the check of the rows. 164,000 × 1.1 = 180,400.
  // Measured: 151,057 bytes on 2026-12-23, with only the shape of the scene. 151,057 × 1.1 = 166,163.
  ["scenes/stage", 166_200],
  // Measured: 149,279 bytes on 2026-12-25, with no doc comments. 149,279 × 1.1 = 164,207. It draws with three.js.
  ["scenes/terrain", 164_300],
  // Measured: 22,056 bytes on 2026-12-25, with no doc comments. 22,056 × 1.1 = 24,262. It has the model, the check, the texts and the still.
  ["terrain", 24_300],
  // Measured: 274,065 bytes on 2026-12-25, with no doc comments. 274,065 × 1.1 = 301,472. It draws with three.js, and it has the layout engine of the graph chart.
  ["scenes/work-graph", 301_500],
  // Measured: 159,307 bytes on 2026-12-25, with no doc comments. 159,307 × 1.1 = 175,238. Most of it is the layout engine of the graph chart.
  ["work-graph", 175_300],
  // Measured: 279,936 bytes on 2026-12-28, with no doc comments. 279,936 × 1.1 = 307,930. It draws with three.js, and it has the layout engine of the graph chart.
  ["scenes/edge-tower", 308_000],
  // Measured: 133,931 bytes on 2026-12-28, with no doc comments. 133,931 × 1.1 = 147,325. Most of it is the layout engine of the graph chart.
  ["edge-tower", 147_400],
  // Measured: 22,673 bytes on 2026-12-22, with no doc comments and with the tick stepper. 22,673 × 1.1 = 24,940.
  ["tour", 25_000],
  // Measured: 38,019 bytes on 2026-12-25, with no doc comments. 38,019 × 1.1 = 41,821. The layer uses the model of the waves and the places of the labels.
  ["waves-stage", 41_900],
  // Measured: 27,907 bytes on 2026-12-22, with no doc comments. 27,907 × 1.1 = 30,698.
  ["zoom", 30_700],
  // Measured: 62,392 bytes on 2026-12-22, with no doc comments. 62,392 × 1.1 = 68,631.
  ["zoom-stage", 68_700],
  // Measured: 12,509 bytes on 2026-12-29, with no doc comments. 12,509 × 1.1 = 13,760.
  ["bubble", 13_800],
  // Measured: 81,626 bytes on 2026-12-29, with the code of the stage. 81,626 × 1.1 = 89,789.
  ["bubble-stage", 89_800],
]);

/** The entries outside the views that a page with no bundler loads from a CDN. They import no package. */
const NO_PACKAGE: readonly string[] = ["floor", "catalog", "colors", "dom", "scenes/scrubber"];

/**
 * The comments of the built JavaScript. The `.js` files have no doc comments, so a page loads only code.
 * The `.d.ts` files keep the doc comments for the editor of a user.
 * The legal comments and the annotations, for example `@__PURE__`, stay: a bundler reads them.
 */
const JS_COMMENTS = { legal: true, annotation: true, jsdoc: false } as const;

/**
 * The package entry that the build copies into its files. A page with no bundler cannot find a package by its name.
 * `./charts/table` uses two small functions of this entry, so the build gives their code to the page.
 */
const BUNDLED = "@mark1russell7/optional/read";

/** The package of the two escape functions of the flat pictures. The build copies only their code, so a user does not install the package. */
const BUNDLED_TEXT = "@mark1russell7/text";

/** The entry of the DOM helpers of splay. `./dom` gives them, so the build copies their code. A page with no bundler then loads `./dom` with no package. */
const BUNDLED_DOM = "@mark1russell7/splay/dom";

/** The entry of the graph functions of collections. `./charts/flow` finds the loops of a flow with its strongly connected components, so the build copies their code. */
const BUNDLED_GRAPH = "@mark1russell7/collections/graph";

/** The package of the quantiles and the means of `./charts/rollout`. The build copies only their code. */
const BUNDLED_STATISTICS = "@mark1russell7/rigor-statistics";
/**
 * The layout engine of the graph view. `./charts/graph` uses it, so the build gives its code to the page.
 * The router of `@mark1russell7/highways` is not in the build: `./charts/graph-routes` imports the package, for a page with a bundler.
 */
const BUNDLED_LAYOUT = "ireko";

/** The package of the exact fractions. `./charts/rhythm` gives each time with no rounding, so the build copies only the code that it uses. It uses `@mark1russell7/integer`. */
const BUNDLED_FRACTIONS = "@mark1russell7/rational";

/** The start of a doc comment. */
const DOC_COMMENT = "/**";

/** The measure of a file of the build with its imports: the bytes, the files, and if one of the files has a doc comment. */
interface Load {
  readonly bytes: number;
  readonly files: readonly string[];
  readonly docs: boolean;
}

/**
 * This function measures a file of the build: the file and each chunk that the file imports, also through a different chunk.
 * A package of node_modules is not a chunk, so it is not in the measure.
 */
function loadOf(code: ReadonlyMap<string, BuiltCode>, file: string): Load {
  if (!code.has(file)) throw new Error(`The build has no file ${file}, so it has no measure.`);
  const seen = new Set<string>();
  const queue = [file];
  let bytes = 0;
  let docs = false;
  for (let next = queue.pop(); next !== undefined; next = queue.pop()) {
    const chunk = code.get(next);
    if (chunk === undefined || seen.has(next)) continue;
    seen.add(next);
    bytes += Buffer.byteLength(chunk.code);
    docs ||= chunk.code.includes(DOC_COMMENT);
    queue.push(...chunk.imports);
  }
  return { bytes, files: [...seen], docs };
}

/**
 * This function gives the packages that an entry of the build imports, also through its chunks.
 * It reads the static imports and the dynamic imports. A page with no bundler cannot load a package by its name in either.
 * The entry of a view imports no package, so a page with no bundler loads it.
 */
function packagesOf(code: ReadonlyMap<string, BuiltCode>, file: string): string[] {
  const imports = loadOf(code, file).files.flatMap((name) => [...(code.get(name)?.imports ?? []), ...(code.get(name)?.dynamicImports ?? [])]);
  return [...new Set(imports.filter((name) => !code.has(name)))];
}

/**
 * This function gives the faults of the comments of a build.
 * A fault is a `.js` file with a doc comment, or an entry with no doc comment in its declarations.
 */
function commentFaults(code: ReadonlyMap<string, BuiltCode>, entries: readonly string[]): string[] {
  const faults: string[] = [];
  for (const [file, chunk] of code) {
    if (file.endsWith(".js") && chunk.code.includes(DOC_COMMENT)) faults.push(`The file ${file} has a doc comment. The built JavaScript has no doc comments.`);
  }
  for (const entry of entries) {
    if (!loadOf(code, `${entry}.d.ts`).docs) faults.push(`The declarations of the entry ./${entry} have no doc comment. The .d.ts files keep the docs.`);
  }
  return faults;
}

/**
 * This function gives the faults of the entry of one file: a second file, a package, a doc comment or a size above its budget.
 * A package is a fault also when it is `three`, so the file cannot load three.js.
 */
function bundleFaults(code: ReadonlyMap<string, BuiltCode>): string[] {
  const file = `${BUNDLE_ENTRY}.js`;
  const { bytes, files } = loadOf(code, file);
  const faults: string[] = [];
  if (files.length !== 1) faults.push(`The entry ./${BUNDLE_ENTRY} loads ${files.join(", ")}. It has only one file.`);
  if (bytes > BUNDLE_BUDGET) faults.push(`The entry ./${BUNDLE_ENTRY} has ${String(bytes)} bytes of JavaScript. Its budget is ${String(BUNDLE_BUDGET)} bytes.`);
  for (const name of packagesOf(code, file)) faults.push(`The entry ./${BUNDLE_ENTRY} imports the package ${name}. A page with no bundler cannot load it.`);
  return [...faults, ...commentFaults(code, [BUNDLE_ENTRY]), ...ignoreFaults(code)];
}

/** This function gives the chunks of a build by their file names. */
function codeOf(chunks: readonly ((BuiltCode & BuiltModule & { readonly type: "chunk"; readonly fileName: string }) | { readonly type: "asset" })[]): Map<string, BuiltCode & BuiltModule> {
  return new Map<string, BuiltCode & BuiltModule>(chunks.flatMap((chunk) => (chunk.type === "chunk" ? [[chunk.fileName, chunk] as const] : [])));
}

/** The options of each pass of the build. */
const SHARED = {
  outDir: "build",
  format: "esm",
  platform: "neutral",
  fixedExtension: false,
  sourcemap: true,
  dts: true,
  publint: true,
  // The style sheet of the scrubber comes into `SCRUBBER_STYLE` as text, so the file `styles/scrubber.css` is its one source.
  plugins: [rawText()],
  deps: {
    alwaysBundle: [BUNDLED, BUNDLED_TEXT, BUNDLED_DOM, BUNDLED_GRAPH, BUNDLED_STATISTICS, BUNDLED_LAYOUT, BUNDLED_FRACTIONS, "@mark1russell7/integer"],
    onlyBundle: ["@mark1russell7/optional", BUNDLED_TEXT, "@mark1russell7/splay", "@mark1russell7/collections", BUNDLED_STATISTICS, BUNDLED_LAYOUT, BUNDLED_FRACTIONS, "@mark1russell7/integer"],
  },
  outputOptions: { comments: JS_COMMENTS },
  // An entry can also be the shared chunk of its own code. So a scene that reads the code of a chart does not split the files of that chart.
  // `exportFaults` below stops a build that gives an entry a name with no declaration.
  inputOptions: { preserveEntrySignatures: "allow-extension" },
} satisfies UserConfig;

// The build for npm: ES modules in build/, with their declarations. The workspace uses the source (main is src/index.ts).
// The first pass makes each entry with shared chunks. The second pass makes the entry of one file, with no chunk.
export default defineConfig([
  {
    ...SHARED,
    entry: [
      "src/index.ts",
      "src/three.ts",
      "src/globe.ts",
      "src/globe-still.ts",
      "src/marks.ts",
      "src/markers.ts",
      "src/capacity.ts",
      "src/capacity-stage.ts",
      "src/lens.ts",
      "src/lens-stage.ts",
      "src/tour.ts",
      "src/zoom.ts",
      "src/zoom-stage.ts",
      "src/bubble.ts",
      "src/bubble-stage.ts",
      "src/waves-stage.ts",
      "src/scrubber.ts",
      "src/labels.ts",
      "src/floor.ts",
      "src/gltf.ts",
      "src/graph.ts",
      "src/graph/canvas.ts",
      "src/graph/rhythm.ts",
      "src/slabs.ts",
      "src/terrain.ts",
      "src/work-graph.ts",
      "src/edge-tower.ts",
      "src/orbits.ts",
      "src/charts.ts",
      "src/charts/bars.ts",
      "src/charts/catalog.ts",
      "src/charts/chips.ts",
      "src/charts/core.ts",
      "src/charts/dag.ts",
      "src/charts/dots.ts",
      "src/charts/fan.ts",
      "src/charts/flow.ts",
      "src/charts/forms.ts",
      "src/charts/graph.ts",
      "src/charts/graph-routes.ts",
      "src/charts/heat.ts",
      "src/charts/held.ts",
      "src/charts/lanes.ts",
      "src/charts/lenses.ts",
      "src/charts/line.ts",
      "src/charts/line-layers.ts",
      "src/charts/otel.ts",
      "src/charts/queue.ts",
      "src/charts/ranges.ts",
      "src/charts/rhythm.ts",
      "src/charts/rollout.ts",
      "src/charts/stepper.ts",
      "src/charts/table.ts",
      "src/charts/timeline.ts",
      "src/charts/waves.ts",
      "src/catalog.ts",
      "src/colors.ts",
      "src/dom.ts",
      "src/scenes/capacity.ts",
      "src/scenes/floor.ts",
      "src/scenes/globe.ts",
      "src/scenes/globe-still.ts",
      "src/scenes/graph.ts",
      "src/scenes/lens.ts",
      "src/scenes/lens-lanes.ts",
      "src/scenes/orbits.ts",
      "src/scenes/scrubber.ts",
      "src/scenes/slabs.ts",
      "src/scenes/stage.ts",
      "src/scenes/terrain.ts",
      "src/scenes/work-graph.ts",
      "src/scenes/edge-tower.ts",
    ],
    hooks: {
      "build:done": ({ chunks }) => {
        const code = codeOf(chunks);
        const over: string[] = [];
        const sizes: string[] = [];
        for (const [entry, budget] of [...VIEW_BUDGETS, ...SCENE_BUDGETS]) {
          const { bytes, files } = loadOf(code, `${entry}.js`);
          const text = `The entry ./${entry} has ${String(bytes)} bytes of JavaScript in ${files.join(", ")}. Its budget is ${String(budget)} bytes.`;
          (bytes > budget ? over : sizes).push(text);
        }
        sizes.push(`The entry ./${CHARTS_ENTRY} has ${String(loadOf(code, `${CHARTS_ENTRY}.js`).bytes)} bytes of JavaScript. It has no budget: each view has its own.`);
        for (const text of sizes) PRINTER.line(text);
        const packages = [...VIEW_BUDGETS.keys(), ...NO_PACKAGE].flatMap((entry) =>
          packagesOf(code, `${entry}.js`).map((name) => `The entry ./${entry} imports the package ${name}. A page with no bundler cannot load it.`),
        );
        const entries = [...VIEW_BUDGETS.keys(), CHARTS_ENTRY, ...SCENE_BUDGETS.keys()];
        const faults = [
          ...over,
          ...packages,
          ...commentFaults(code, entries),
          ...ignoreFaults(code),
          ...exportFaults(code, entries),
          ...sceneFaults(code, [...VIEW_BUDGETS.keys(), CHARTS_ENTRY], (entry) => loadOf(code, `${entry}.js`).files),
          ...shapeFaults(code, [...SCENE_BUDGETS.keys()].filter((entry) => entry.startsWith("scenes/")), (entry) => loadOf(code, `${entry}.js`).files),
        ];
        if (faults.length > 0) throw new Error(faults.join("\n"));
      },
    },
  },
  {
    ...SHARED,
    // The first pass cleans build/. This pass adds its file, so it does not clean.
    clean: false,
    entry: { [BUNDLE_ENTRY]: `src/${BUNDLE_ENTRY}.ts` },
    hooks: {
      "build:done": ({ chunks }) => {
        const code = codeOf(chunks);
        PRINTER.line(`The entry ./${BUNDLE_ENTRY} has ${String(loadOf(code, `${BUNDLE_ENTRY}.js`).bytes)} bytes of JavaScript in one file. Its budget is ${String(BUNDLE_BUDGET)} bytes.`);
        const faults = bundleFaults(code);
        if (faults.length > 0) throw new Error(faults.join("\n"));
      },
    },
  },
]);
