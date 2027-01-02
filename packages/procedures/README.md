# @procedures/visuals

The data of the charts of `@mark1russell7/visuals` as procedures of `@procedures/client`. A page, a CLI or an MCP client gets the data of a chart with one JSON call.

| Procedure | Input | Output | Plain function |
| --- | --- | --- | --- |
| `charts.table` | `{ shape, data, sort?, filter? }` | The tables of the shape: the columns with their kinds, the rows and the faults. A cell of a `link` column is a record `{ href, text }`. | `tableOf` and `shapeTableRows` of `/charts/table` |
| `charts.line` | `{ data, difference?, references?, series?, muted?, stepped?, titles? }` | The head and the rows of the table of a line chart, and the faults of its data. | `lineTable` and `checkLine` of `/charts/line` |
| `charts.lanes` | `{ data, now?, from?, to?, series?, size? }` | One bar for each span in the lane of its row, the names of the series, the text and the table of the bars in UTC, the picture and the faults. | `lanesOfSpans`, `lanesText`, `lanesTable`, `lanesPicture` and `checkLanes` of `/charts/lanes` |
| `charts.workLanes` | `{ lanes, size? }` | The load at the present, the capacity, the spans above the capacity and the place of each bar for each lane, the text, the table, the picture and the faults. | `lanesHeads`, `laneOver`, `laneStack`, `lanesText`, `lanesTable`, `lanesPicture` and `checkLanes` of `/charts/lanes` |
| `charts.fan` | `{ fan, size?, zero?, floor?, whole? }` | One text and one row of the table for each step, the picture and the faults. | `fanText`, `fanTable`, `fanPicture` and `checkFan` of `/charts/fan` |
| `charts.dots` | `{ dots, width?, label?, values?, floor? }` | The text of the rows, one row of the table for each run, the picture, the HTML text and the faults. | `dotsText`, `dotsTable`, `dotsPicture`, `dotsStill` and `checkDots` of `/charts/dots` |
| `charts.queue` | `{ queue, size? }` | The text of the queue, one row of the table for each item, the picture and the faults. | `queueText`, `queueTable`, `queuePicture` and `checkQueue` of `/charts/queue` |
| `charts.rhythm` | `{ rhythms, width?, window? }` | The text of the rhythms, each beat with its exact time and the rhythms that share it, the picture and the faults. | `rhythmText`, `rhythmBeats`, `rhythmPicture` and `checkRhythms` of `/charts/rhythm` |
| `charts.heat` | `{ data, steps?, whole? }` | The names of the rows and the columns, the steps of the color scale, the legend, one cell for each pair, the omissions and the faults. | `heatPicture`, `heatOmissions` and `checkHeat` of `/charts/heat` |
| `charts.rollout` | `{ rollout, weight }` | The mean cost, the quantiles and the opportunity cost of each policy, and the faults. | `rolloutRows` and `checkRollout` of `/charts/rollout` |
| `charts.dag` | `{ dag }` | The critical path for each count of workers, the knee and the faults. | `criticalPath`, `dagKnee` and `checkDag` of `/charts/dag` |
| `charts.dagSpread` | `{ workers, runs, bins? }` | The quantiles and critical shares of the runs, and the spread of the finish in bins and bands. | `dagFinishOf` and `dagSpread` of `/charts/dag` |
| `charts.flow` | `{ data, size?, nodeWidth?, gap?, sweeps? }` | The columns of the nodes, their heights, the bands and the crossings, or `null` and the faults. | `flowModel` and `checkFlow` of `/charts/flow` |
| `charts.held` | `{ bars, scale? }` | The track end of the bars, the picture and the text of each held bar, and the count of the bars with a fault. | `heldScale` and `heldPicture` of `/charts/held` |
| `charts.fit` | `{ chips }` | The word and the tone of each fit chip, and the faults with the index of each chip. | `fitChipOf` of `/charts/chips` |
| `charts.terrain` | `{ terrain, colors?, view? }` | The text and the level of each ridge of a terrain, a table with one row for each ridge, the picture as SVG and the faults. | `terrainText`, `terrainTable`, `terrainOf`, `drawTerrain` and `checkTerrain` of `/terrain` |
| `charts.waves` | `{ waves, size? }` | The text of live signals against their limits, one row of the table for each signal, the sequence with the worst signal first, the picture of each signal and the faults. | `wavesText`, `wavesTable`, `wavesOrder`, `wavePicture` and `checkWaves` of `/charts/waves` |
| `charts.window` | `{ shape, data, window, times? }` | The data with only the rows in the window of time, the count of these rows, the count of all rows, and the faults. | `rowsInWindow` of `/charts/timeline` |
| `charts.workGraph` | `{ data, direction?, colors?, view? }` | The tasks that wait for each task of a graph, a text, a table with the most wanted task first, the picture as SVG and the faults. | `workGraphOf`, `workText`, `workTable` and `drawWorkGraph` of `/work-graph` |
| `charts.edgeTower` | `{ data, open?, colors? }` | The edges between two places as one run, with the floor and the place of the window of each edge, a text, a table with the two ends of each edge, the picture as SVG and the faults. | `towerSceneOf`, `towerText`, `towerTable` and `drawTowers` of `/edge-tower` |
| `bubble.trail` | `{ root, scenes, path?, back?, open? }` | The path after a step into a bubble or back, the open scene, the open bubbles, the bubbles that can open next, and the fault or `null`. | `readTrail`, `openBubble`, `backBubble`, `resolveTrail` and `trailText` of `/bubble` |
| `camera.fill` | `{ keep, cards, area, least, most?, padding?, full?, limits? }` | The view that keeps one rectangle whole and fills an area with cards, its CSS transform, the part of the area that is full, and the count of the whole cards. | `fillArea` and `filledPart` of `/graph` |
| `camera.move` | `{ view?, steps, limits?, most? }` | The view of a camera after a list of moves, zooms and pinches, its CSS transform, and the count of the steps that changed it. | `panView`, `zoomView`, `pinchView` and `viewTransform` of `/graph` |
| `capacity.check` | `{ marks }` | The faults of a list of capacity marks, each with its mark and its part. | `checkCapacity` of `/capacity` |
| `capacity.text` | `{ marks, time? }` | The level, the values and one line of text of each mark, and the faults. | `capacityText` of `/capacity` |
| `capacity.partChip` | `{ parts, colors, width?, height? }` | The small form of each part as an SVG group: a box, a glyph, the name and the sign of the level. | `drawPartChip` of `/capacity` |
| `capacity.picture` | `{ marks, colors, time?, width?, widest? }` | The flat picture of each mark as SVG with its text, and the faults. | `drawCapacity` of `/capacity` |
| `colors.sheet` | `{ css, values, names? }` | The light color and the dark color of each value of a style sheet, and each value that the sheet does not have. | `sheetReader` of `/colors` |
| `colors.mix` | `{ from, to, part, strength? }` | The mix of two hexadecimal colors in linear light. | `mixed` of `/colors` |
| `graph.rhythm` | `{ boxes, routes, beats, loop? }` | The exact times of the beats of each box, the times that the two ends of each route share, one text and the faults. | `pictureRhythms`, `pictureRhythmText` and `checkPictureRhythms` of `/graph/rhythm` |
| `lens.coverage` | `{ catalog, lenses }` | The count of the parts with a lens for each level, each part with no lens, and the faults of the catalog. | `lensCoverage` of `/lens` |
| `lens.states` | `{ lanes, time }` | The state, the level and the text of each lane of a story at a time. | `laneAt` and `laneText` of `/lens` |
| `marks.cubes` | `{ marks, size?, edge?, gap?, most? }` | The cube of each node, the row of cubes of each edge, and the place of each label. | `cubeForms` of `/marks` |
| `scene.compare` | `{ before, after, tolerance? }` | One difference for each record of two scenes: its change, the distance of a move and the count of its parts. Also the count of the records for each change. | `compareScenes` of `@mark1russell7/visuals` |
| `tokens.check` | `{ tokens }` | The faults of a list of tokens that move along links. | `checkTokens` of `/marks` |
| `tokens.place` | `{ tokens, time }` | The place and one line of text of each token at a time, and the faults. | `tokenPlace` of `/marks` and `tokenLine` of `/capacity` |
| `tour.check` | `{ stops }` | The faults of the stops of a guided tour, each with its part. | `checkTour` of `/tour` |
| `zoom.boxes` | `{ root, place, zoom, open, thresholds }` | The boxes of a nest that a flat picture shows at a zoom, and which of them are open. | `nestBox` of `/capacity`, `openBoxes` and `zoomParts` of `/zoom` |

```ts
import { createRegistry, invokePath, outputValue } from "@procedures/client";
import { chartsModule } from "@procedures/visuals";

const registry = createRegistry(chartsModule);
const path = ["charts", "table"];
const data = { nodes: [{ id: "web" }, { id: "db" }], edges: [{ source: "web", target: "db" }] };
const table = outputValue(await invokePath(path, { shape: "graph", data }, { registry }), path);
```

- Each procedure gives the same value as its plain function. A test compares them on random data.
- A procedure has no effect. Data with a fault gives the faults in the output, not a refusal.
- An input of a wrong form, for example a time that is a text, gets the code `VALIDATION_ERROR`.
- `charts.lanes` takes the rows of the shape `lanes`. For lanes with a capacity, sizes or planned bars, use `charts.workLanes`. It also takes used parts, changes of a capacity and markers.
- `charts.lanes`, `charts.workLanes`, `charts.fan` and `charts.queue` give a picture only for an input with a `size`, in CSS pixels. With no `size`, the picture is `null`.
- `charts.dots` gives a picture only for an input with a `width`. The height of the picture comes from the rows.
- `charts.dots` gives the chart as HTML text only for an input with a `label`, the name of the chart. A server puts the text in its page.
- `charts.waves` gives the pictures only for an input with a `size`. Each picture has the same span of time.
- `charts.terrain` gives the picture only for an input with `colors`. The view `flat` is a heat map from above. One call has 10,000 cells or fewer, as `TERRAIN_MAX_CELLS` tells.
- `charts.workGraph` gives the picture only for an input with `colors`. One call has `WORK_GRAPH_MAX_EDGES` edges (2000) or fewer.
- `charts.edgeTower` gives the picture only for an input with `colors`. One call has `EDGE_TOWER_MAX_EDGES` edges (2000) or fewer.
- For `charts.edgeTower`, an edge with a fault gives its fault, and the other edges keep their towers.
- For `charts.dots`, `charts.fan`, `charts.queue`, `charts.terrain`, `charts.waves` and `charts.workGraph`, data with a fault gives only the faults: the texts and the table are empty.
- `charts.flow` refuses more than `FLOW_MAX_LINKS` links (2000). Data with a loop gives the fault `cycle` and no model, so each call ends.
- A held bar with no scale in the input uses `heldScale` of all the bars, so the rows of a table share one track length.
- A fit chip with an empty word gets the word of its tone, so a chip does not show only a color.
- `charts.window` knows the fields of the time of the shapes `time-series` and `lanes`. For a different shape, give the fields in `times`.
- `capacity.text` and `capacity.picture` leave out a mark with a fault. The index of each value is the index of its mark in the input.
- `capacity.picture` refuses a color with a character that ends a rule of CSS, and more than `CAPACITY_MAX_PICTURES` marks (500).
- `scene.compare` takes at most `SCENE_MAX_PARTS` parts (10,000) for each scene, and `SCENE_MAX_POINTS` points (1000) for each part. A coordinate is at most `SCENE_MAX_COORDINATE` (1e12).
- For `scene.compare`, a part has `{ record, points, look? }`, and its points have the unit of the scene.
- `colors.sheet` takes at most `COLORS_MAX` values (1000), and a sheet of at most `COLORS_MAX_SHEET` characters (1,000,000).
- The import of the package registers nothing. A host gives `chartsModule` to its registry. The import of `./register` registers the procedures in the global registry.

## Telemetry

- Each call gets the span `charts.<name> model`, `bubble.<name> model`, `camera.<name> model`, `capacity.<name> model`, `colors.<name> model`, `graph.<name> model`, `lens.<name> model`, `marks.<name> model`, `scene.<name> model`, `tokens.<name> model`, `tour.<name> model` or `zoom.<name> model`, inside the span of the call. It has the counts of the input and of the output.
- Each call gets a point of `visuals.charts.calls` and of `visuals.charts.call.duration`, in seconds. A failed call has the attribute `error.type`.
- Each call gets a log record of otel-ts in the trace of the span.
- No signal has a text of the data of a chart.
- A test sends the calls of ten procedures over HTTP, WebSocket, a port, a local call and MCP. One of them is `charts.edgeTower`. The trace and the context ids of the caller go to each signal.
- The host registers the providers. With no provider, each signal is a no-op.
