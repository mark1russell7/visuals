# @mark1russell7/visuals

## 0.8.5

### Patch Changes

- 19c61b6: The entry `/graph` has the new function `fillArea` and its aim `aimFill`. They calculate the view that keeps one card whole and fills the screen with cards from edge to edge, also when the card is next to a gap. The new function `filledPart` measures how full a view is.

## 0.8.4

### Patch Changes

- Release the files that the current dependencies build. The shipped files differed from npm at the same version, and no code of the package changed (a dependency or tool update).

## 0.8.3

### Patch Changes

- df646d6: The element builders and the watch of the theme of the entry `/dom` come from the entry `/dom` of `@mark1russell7/splay`. The build copies their code, so no import changes. `treeNode` makes the children of a `foreignObject` as HTML, as `treeMarkup` does.

## 0.8.2

### Patch Changes

- 8db80ab: The new function `drawPartChip` of `/capacity` draws the small form of a part for a diagram with many nodes: a box with a glyph, the name, the state and the sign of the level. `PART_GLYPHS` has the 14 glyphs.

## 0.8.1

### Patch Changes

- eae3d36: A bubble on a stage holds a live scene of its own:
  
  - The new entry `/bubble-stage` has `createBubbleStage`: balls of clear glass with a flat floor. A tap or the key Enter flies into a bubble, and Escape flies back.
  - The new entry `/bubble` has the content of a bubble as a reference, and the way into the bubbles as data (`openBubble`, `backBubble`, `trailText`, `readTrail`). It needs no `three`.
  - `createCubes` of `/markers` draws each node as a cube and each edge as a row of cubes. `cubeForms` of `/marks` gives the same cubes as data.
  - `createStage` gives a `FlyingStage`: a `Stage` with the new function `flyTo`, which moves the camera on a way of its own.

## 0.8.0

### Minor Changes

- 87b6264: The line chart and the bar chart can take the place of a chart that a page draws by hand:
  
  - A chart has up to eight series with a color (`LINE_SERIES_LIMIT` and `BARS_SERIES_LIMIT`). The style sheet has the new colors `--chart-series-4` to `--chart-series-8`.
  - The option `titles` gives a title for each axis. The table of the chart has the titles as its heads.
  - The option `stepped` of the line chart holds the value of a point until the next point.
  - Two points of a series at one time both show, and each of them is a stop of the slider and a row of the table.
  - The bar chart takes the option `telemetry`, as the line chart does.
  
  These parts change with no new option:
  
  - A bar chart that is narrower than 480 pixels keeps its columns when they fit. It has flat bars when a name does not fit or a column has less than 8 pixels (`BARS_LEAST`). Set `direction: "flat"` for the old picture.
  - The third color of the dark theme is lighter: `#00c49e` in place of `#00a888`. The old color was too near to the first color for a person with tritanopia.
  - `checkLine` gives no fault for two points of a series at one time. `times` of a set has one stop for each of the points, so a time can be in it two times.
  
  MINOR: a change of a behavior that a page can rely on, before 1.0.0.

### Patch Changes

- 666690e: The table view knows the four new shapes of the registry of splay: `board`, `room`, `geo-map` and `page`. The new column kind `json` is for a column of records, lists or switches, and a cell has the JSON text of a record or a list. PATCH: a new feature before 1.0.0.

## 0.7.15

### Patch Changes

- Release the files that the current dependencies build. The shipped files differed from npm at the same version, and no code of the package changed (a dependency or tool update).

## 0.7.14

### Patch Changes

- be94620: `isDarkPage` of the entry `/dom` takes the document of a page, for example of a frame. With no document, it reads the page of the code as before. PATCH: a new optional parameter before 1.0.0.
- be94620: The entry `/edge-tower` shows the edges between two places as one glass tower, with one window for each edge. It has the places of the windows, the texts, the table and the still picture, with no `three`. A press on the number of a tower opens it into its single edges, and a second press joins them again. `/three` has `towerContent` for a stage, and `/edge-tower.css` is the style sheet of the numbers. The catalog has the record `scene.edge-tower`, and the entry `/scenes/edge-tower` draws it. The layer of labels has the new option `taken`: the rectangles that no text covers, for example the numbers of the towers. PATCH: new entries and a new option before 1.0.0.

## 0.7.13

### Patch Changes

- 921a642: The motion of two parts follows the choice of a person for less motion:
  
  - The stage follows a change of the choice while the page is open. With less motion, a move between two views goes to its end, and the turn after a drag stops where it is.
  - A scrubber off the screen goes in steps of `STILL_STEP`, one second, as on the screen.

## 0.7.12

### Patch Changes

- Release the files that the current dependencies build. The shipped files differed from npm at the same version, and no code of the package changed (a dependency or tool update).

## 0.7.11

### Patch Changes

- d516735: A dot of the dot plot can be a link: `href` gives its address, and Enter on the slider follows it. A run with `out: true` is out of its band, and its dot has a cross. `dotsStill` gives the chart as HTML text with no browser, for a server or a build. `treeMarkup` of `/dom` gives the HTML text of a tree of elements. PATCH: new optional fields and new functions before 1.0.0.
- d516735: The option `budget` of `createStage` holds the time of one picture. On a slow graphics card, the pictures of a motion have fewer pixels, and the picture at rest is sharp. The stage goes back to all the pixels when fewer pixels do not help. The scenes of the catalog have this budget. The metric `visuals.stage.quality_changes` counts each change. PATCH: a new optional option and new functions before 1.0.0.
- d516735: The entry `/terrain` shows the values of many rows over the same steps as ridges, for example the memory of each job against its limit. It has the check, the texts, the table and the still picture, with no `three`. `/three` has `terrainContent` for a stage. The catalog has the record `scene.terrain`, and the entry `/scenes/terrain` draws it. PATCH: new entries before 1.0.0.
- d516735: The entry `/charts/waves` shows live signals. Each signal has a card with its last value, its state against a limit and a wave of its values. A person goes back in time in all the cards at once. The entry `/waves-stage` puts the same waves next to the marks of a stage, and a circle around each group of marks. The catalog has the record `chart.waves`. The root entry has `circleAround`, the smallest circle around points. PATCH: new entries and new functions before 1.0.0.
- d516735: The entry `/work-graph` shows the tasks of a graph as blocks on a floor. A higher block has more tasks that wait for it. It has the places, the texts, the table and the still picture, with no `three`. `/three` has `workGraphContent` for a stage. The catalog has the record `scene.work-graph`, and the entry `/scenes/work-graph` draws it. PATCH: new entries before 1.0.0.

## 0.7.10

### Patch Changes

- 3f173b5: Two new entries that need no `three` and no package. `/colors` reads the light and the dark colors of a style sheet as plain values, and mixes two colors as three.js does. `/dom` has one builder of HTML and SVG elements, the theme of a page with its button, and the start of a part near the screen. PATCH: new entries before 1.0.0.
- 3f173b5: The table view of `/charts/table` takes the option `content`: a page gives its own node for a cell, for example a link with a note, a chip or a button. A control in a row keeps its clicks and its keys, and the sort and the filter still use the values. With the option `narrow: "cards"`, each row is a card in a narrow box, with the name of each column and with the roles of a table. `mountTable` has the prop `narrow`, and `mountForms` gives both options to its table. PATCH: new options before 1.0.0, and their defaults keep the table as it was.

## 0.7.9

### Patch Changes

- d24d132: The dot plot, the lanes, the flow chart, the graph and the heat map take the option `selection`, as the bar chart and the line chart do. The new entry `/charts/forms` has `mountForms`: a chart with a switch to a table of the same rows, with a sort, a filter and the same selection. The entry `/catalog` exports `ENTRY_PARTS` and `ENTRY_SCENES`: what each entry with no record is, and the record that shows an entry of a scene. PATCH: new options, new exports and a new entry before 1.0.0.
- d24d132: The new entry `/graph/rhythm` shows the beats of the boxes of a flat picture. A route lights only at the beats that its two ends share, and a zoom to a box shows the subdivisions of its beats. A stack of picture contents now uses the shortest time that its contents ask for with `wait`, so no content is late. PATCH: a new entry before 1.0.0.
- d24d132: The new entry `/charts/rhythm` shows beats against beats in one loop, for example 3 against 4. Each time is an exact fraction, a zoom shows the next subdivisions, a player goes through the beats, and a table gives the times as text. `mountRhythm` and `RHYTHM_RECORD` put it in a catalog of components. PATCH: a new entry before 1.0.0.

## 0.7.8

### Patch Changes

- Release the files that the current dependencies build. The shipped files differed from npm at the same version, and no code of the package changed (a dependency or tool update).

## 0.7.7

### Patch Changes

- Release the files that the current dependencies build. The shipped files differed from npm at the same version, and no code of the package changed (a dependency or tool update).

## 0.7.6

### Patch Changes

- cc2de58: The entry `/capacity` exports `capacityHull`. It gives the space of a mark as solids, so a viewer with its own stage finds the mark below a pointer in the same way as `createCapacity`. PATCH: a new export before 1.0.0.

## 0.7.5

### Patch Changes

- 091d329: The entry `/graph` has the gestures of a canvas of HTML elements. `navigateCanvas` moves and zooms a canvas that fills a page: the wheel, two fingers, the second button of the mouse and the reset key. `createDrags` and `dragElement` drag an element, and it stays below the pointer after a zoom or a pan during the drag. `viewTransform` gives a view as a CSS transform. `panView` and `pinchView` take the largest pan as an optional parameter. A distance that is not a finite number does not move the picture, and a zoom at a limit gives the same view. The entry `/graph/canvas` has only the camera and the gestures, with no painter: a page that draws its own elements loads approximately 25 kB before compression. PATCH: a new entry, new functions and optional parameters before 1.0.0.

## 0.7.4

### Patch Changes

- Release the files that the current dependencies build. The shipped files differed from npm at the same version, and no code of the package changed (a dependency or tool update).

## 0.7.3

### Patch Changes

- 96faed5: The stills take their check of a color from `@mark1russell7/text/css`. It also refuses a color that opens a comment, leaves a bracket open or loads an address.
- 96faed5: Each scene loads only the shape of its own data, and no longer the shapes of all scenes. The entry of a scene is 10 to 16 KB smaller.

## 0.7.2

### Patch Changes

- 325cf2f: The line chart has areas, named times and names of the lines, from the new entry `./charts/line-layers`. The option `shown` gives the lines of the readout: the nearest line, a sequence of the values, or no line. The option `muted` gives series with no color, which do not count toward the limit. A reference line of the line chart and of the bar chart can have a tone: good, warning, serious or critical.
- 325cf2f: A line can look like a lit glass tube, and a title can glow. The tube is a stack of strokes with no blur: a wide faint halo, the color and a pale core. `tubeStrokes`, `titleStrokes` and the colors of the look are plain functions and data in the root entry. In the entry `/graph`, a route look has `tube` and `current`, and a label look has `glow`. A text that is small on the screen stays plain. A current moves only on a route that has one, a small number of times each second, and it stops for a person who asks for less motion. `wait` of a picture frame asks for the next picture after a time. In the entry `/capacity-stage`, `glow` of a theme makes the beams lit tubes. In the entry `/labels`, `glowTitles` gives the titles of a layer a glow. PATCH: new optional fields and functions before 1.0.0, and each default keeps the old picture.

## 0.7.1

### Patch Changes

- 824dd73: The lens bar and the rollout get component records for the catalog of splay: `LENSES_RECORD` and `ROLLOUT_RECORD` in the entry `./charts/catalog`. Each reads the shape `options`. Their live components are `mountLensBar` in `./charts/lenses` and `mountRollout` in `./charts/rollout`. `SCRUBBER_STYLE` now comes from the file `styles/scrubber.css` at build time, with the same text. PATCH: new backward compatible features before 1.0.0.
- cd6b390: The new entry `/charts/bundle` gives the bar chart, the line chart, their shared parts and the table view in one file. A page with no bundler loads this one file, not one file for each entry and shared chunk. The build makes it in a pass of its own: the file imports no other file and no package, so it has no three.js. Its budget is 104,700 bytes. A test fails when a module of the entry imports three.js.
- 4e5dd5b: The comment of `--chart-quiet` in `styles/charts.css` names the notes of bars. The README tells that a `mountBars` with no `emit` has no select keys and no pointer.
- 3497c66: A flat stage takes the parts that a page covers as a list of rectangles: the option `covered`, the function `setCovered` and the field `covered` of a paint state. A name of a far view then takes each place that no rectangle covers, also a place between two controls or next to a legend in a corner. The camera continues to use the insets. PATCH: new optional fields and one new function before 1.0.0.
- 3687121: The view of a task graph draws the spread of the finish from the runs of a Monte Carlo. The entry `./charts/dag` has `dagFinishOf`, which gives the result of one count of workers from its runs, and `dagSpread`, which gives the bins and the three bands of the finish times. A result can keep the finish of each run in `ends`, and `checkDag` gives the fault `ends` for a time that is not finite. The size budget of `./charts/dag` is now 37,000 bytes. PATCH: new backward compatible features before 1.0.0.
- 572e332: The new entry `/charts/dots` has the dot plot: each run of a measurement as one dot, in rows on one axis. A row can have a median, a band and a mark. A ring is a run that does not count. `createDots` makes the view, and `mountDots` with `DOTS_RECORD` draws the shape `distribution` for a catalog of components. The budget of the entry is 46,900 bytes. PATCH: a new entry before 1.0.0.
- 3497c66: A fan can have `utc: true`: each `x` is then a time in milliseconds. The ticks of the steps are at full units of the clock (10:00, 10:15), as in the lanes. The default texts of the steps are dates in UTC. The live component `mountFan` uses it, so its ticks are not at steps after the first time. PATCH: a new optional field before 1.0.0.
- 2cfc218: The flow chart records each render with the span `visuals.chart.render` and the metrics of a render, as the line chart does. `createFlow` and `mountFlow` take the new optional input `telemetry`. The count of the marks is the count of the links. PATCH: a new optional option before 1.0.0.
- 52f7278: The graph view and the tree view show the state of a node. A node of the data can have a `state`, for example `done`, and a `tone` of the status palette. The box then has the sign of the tone, and the legend, the readout, the summary and the table give the word. Data with no state has the same picture as before. PATCH: a new backward compatible feature before 1.0.0.
- 8944eab: The new entry `./charts/graph` draws the data of the shapes `graph` and `tree` as boxes and routed edges. The layout comes from `ireko`, and the build copies it into the entry, which has its own size budget. The new entry `./charts/graph-routes` gives the corner router of `@mark1russell7/highways`, an optional peer dependency. The entry `./charts/catalog` has the new records `GRAPH_RECORD` and `TREE_RECORD`. Data with a fault shows its table. Each render of the view gives a span and the metrics of the render, with the option `telemetry`.
- 52f7278: A guided tour of a picture. The entry `./tour` has `createTour`: a card with the title and the text of each stop, and the buttons Play, Back, Next and Start again. The page moves its camera, its selection and its time in `onStop`. `checkTour` gives the faults of the stops. The style sheet is `./tour.css`. PATCH: a new backward compatible feature before 1.0.0.
- 2cfc218: The heat map records each render with a span and the metrics of the render, with the new option `telemetry` of `createHeat` and the new input `telemetry` of `mountHeat`. The count of the marks is the count of the items. With no telemetry, a render records nothing. PATCH: a new backward compatible option before 1.0.0.
- 3497c66: Lanes, gates and link arcs. In `./capacity`, `lanePaths` gives the belts of many lanes that do not cross, `beltGate` puts a gate at the end of a belt, and `spreadValues` keeps values apart. In `./marks`, `arcPoints` and `arcBeams` give an arc in one of three line styles. In `./markers`, `createArcs` draws each link as an arc that shows its direction. PATCH: new exports before 1.0.0.
- 572e332: The lanes show live data.
  
  - A chart has nine groups in place of three: three colors, each full, with stripes or with dots.
  - A bar with an `id` keeps its element, its place in the lane and the choice of a person after `setLanes`. `setBar` also takes an `id`, and `onBar` also gives it.
  - `used` shows the part of a bar that the work uses.
  - `markers` are lines with a name.
  - `capacitySteps` changes the capacity of a lane at a time.
  - `setLanes` changes only the parts of the picture that are different.
  
  New functions: `laneCapacity` and `lanesBases`. `LanesWords` has the new words `used` and `usedPart`. A page that writes each word itself adds them, or starts from `LANES_WORDS`. PATCH: new features before 1.0.0, and data with no new field keeps its picture.
- 2cfc218: The lanes chart takes the option `telemetry`, as the line chart does. `createLanes` and `mountLanes` give the span `visuals.chart.render` and the points of `visuals.chart.renders` and `visuals.chart.render.duration` for each render, with the kind `lanes` and the count of the bars. The table of a lanes chart that cannot draw gets the same telemetry. PATCH: a new optional option before 1.0.0.
- bd1e854: The line from a name to its box (`leader` of a label look) can have a look of its own: `dash` gives its dashes, and `dot` gives the radius of a dot on the border of the box. With them, a person does not read the line as an edge. PATCH: new optional fields before 1.0.0, and the default stays a full line with no dot.
- 52f7278: The lenses of a system. The entry `./lens` has the contract of a lens, the lanes at a time, the stages of one story, a stack as data and the coverage of a catalog. It also has the timeline `createLensLanes`, with the style sheet `./lens.css`. The entry `./lens-stage` has `createLensStack`: the levels of each host as planes on a stage, with the requests, the wires and the fault. The catalog has the records `LENS_SCENE_RECORD` and `LENS_LANES_RECORD`, for the mounts `mountLens` of `./scenes/lens` and `mountLensLanes` of `./scenes/lens-lanes`. The package now has the dependency `@mark1russell7/quantity`. PATCH: new backward compatible features before 1.0.0.
- 3497c66: Boxes in boxes for the capacity marks. In `./capacity`, `nestBox` puts the boxes of a tree in their parents with a margin and a smallest size. `nestMark` gives the block mark of a box, and `deepestNested` chooses the deepest box below the pointer. In `./capacity-stage`, `createNest` makes the content of a stage whose pick goes into the glass. PATCH: new exports before 1.0.0.
- 3497c66: The part mark: one record of a part, its state and its ports gives a flat form and a form in space. `./marks` has `PartMark`, `checkParts`, `portFrame` and `partPorts`. `./capacity` has `drawPart` for the plan as SVG and `partBlock` for the body on a stage. PATCH: new exports before 1.0.0.
- 572e332: A press of a pointer in a flat chart shows no focus ring. A browser shows the ring of a slider after each focus, and a press gives the focus to the slider of the chart. The view now gives the slider the attribute `data-pressed` until the first key or the loss of the focus, and the style sheet shows no ring with it. The key Tab and the first key after a press show the ring as before. A page with its own copy of the ring rules can add `:not([data-pressed])` to them. PATCH: a correction before 1.0.0.
- 572e332: A measure of the range cards takes the option `scale`: `linear`, the default, or `log`. A log axis has ticks at 1, 2 and 5 times each power of 10, and a range with the value 0 has a symmetric log. The new function `logAxis` of `/charts/ranges` gives the axis, and `ChartAxis` has the new optional field `log`. `axisPart`, `axisText`, `valueText` and `fixedAxis` read it. The words of the cards have the new function `log`, for the name of a measure with a log axis. `mountRanges` takes the prop `log` with the names of the measures, and `RANGES_RECORD` has the version 1.1.0. PATCH: new options before 1.0.0, and the default keeps the earlier picture.
- ea90493: Eight charts get a component record and a mount function for the catalog of splay: the stepper, the task finish, the queue, the fan, the held bars, the range cards, the table and the fit chips. The records are `STEPPER_RECORD`, `DAG_RECORD`, `QUEUE_RECORD`, `FAN_RECORD`, `HELD_RECORD`, `RANGES_RECORD`, `TABLE_RECORD` and `CHIPS_RECORD` in the entry `./charts/catalog`. Each mount function is in the entry of its chart. `createQueue`, `createFan` and `createRangeCards` get the option `telemetry`: a span and the metrics of each render. A query for the shape `categories` now also gives the queue, after the bar chart. PATCH: new backward compatible features before 1.0.0.
- d9dde6d: The new entry `./catalog` has component records for nine scenes: the stage, the globe, the still globe, the orbits, the floor, the slabs, the capacity, the flat picture and the time control. It gives the records of the charts again, and it does not import `three`. Each scene has an entry with its mount function, for example `./scenes/globe`. `SCENE_SHAPES` has the shapes of the rows, and `checkScene` names each bad field. A scene with no WebGL shows a still or the table of its data, and it gives an error record. Each render gives a span and the metrics of the render, with the option `telemetry`. A stage that is destroyed gives back its WebGL context. `createShapeTable` takes the option `read`, and `tableOf` takes the tables of a shape that it does not know. A page loads less code for each chart. PATCH: new backward compatible features before 1.0.0.
- 6ac4951: Four views of a scheduler, a picture option and two fixes of the scrubber.
  
  - The entry `./charts/lenses` has a lens bar: a row of named strategies with keyboard switching. Bars that share one choice from `createSelection` have the same lens.
  - The entry `./charts/stepper` has a player of a pure tick function, with Play, Pause, Step and Reset.
  - The entry `./charts/rollout` has policies over sampled futures as ridges, with the cost weight as a control and a table with the opportunity cost.
  - The entry `./charts/dag` has the finish of a task graph by count of workers, and its critical path.
  - `plainLooks` of `./graph` has the option `keepNames`, so each name stays readable in a far view.
  - The scrubber does not move by itself for a person who asks for less motion, and a replay then goes in large steps.
  - The entry `./scrubber` has `adoptScrubberStyle`, for a page that cannot load the style sheet.
- 3497c66: A scrubber with no color of its own takes the colors of the charts around it: `--chart-ink`, `--chart-quiet`, `--chart-surface` and `--chart-focus`. So a page sets one group of colors for its charts and its scrubbers. PATCH: a page that sets no color of a chart around a scrubber has no change.
- 2cfc218: The ridges of the rollout and the bins of the spread of a task graph now count their values with `linearHistogram` of `@mark1russell7/rigor-statistics`, not with a local loop. The counts do not change. The range of `@mark1russell7/rigor-statistics` is now `^0.2.45`, the first release with `linearHistogram`. The size budget of `./charts/rollout` is now 33,100 bytes. PATCH: an internal change and a dependency raise, with no change to the public API.
- 3497c66: A stage records the time of each picture, the long pictures, its faults and its start. `createStage` takes the new optional option `telemetry`, and `stageTelemetry` of the entry `/charts/otel` gives it from the providers of the page. The mounts of the scenes give their `telemetry` and `logger` to their stage. PATCH: a new optional option and new exports before 1.0.0.
- 3497c66: The tick stepper goes one tick back: the button Back, `back()` of the view and `tickBack` of the model. The left arrow, the right arrow and `Home` operate the player with the focus on a button. PATCH: new optional features before 1.0.0.
- 7231381: The new entry `./charts/timeline` has one window of time for the viewers of a page: `createTimeWindow`, `bindWindow`, `createTimeline`, `mountTimeline` and `rowsInWindow`. The entry `./charts/catalog` has the new record `TIMELINE_RECORD`. A row of `lanesOfSpans` and `mountLanes` can have a `series`, which gives the color of its bar. The lanes and the line chart take the option `series`, so a filter does not change a color. The table of a shape takes the options `sortable` and `filterable`, also as props of `mountTable`, and `shapeTableRows` gives the same rows with no browser. PATCH: new backward compatible features before 1.0.0.
- 52f7278: Tokens: things that move along links, for example packets. The entry `./marks` gets the record `TokenMark` with `tokenLink`, `tokenHops`, `tokenPlace`, `tokenTimes`, `tokenSpan` and `checkTokens`. The place of a token is a pure function of the time. The entry `./capacity` gets the flat form `drawTokens` and the line of text `tokenLine`. The entry `./markers` gets the form on a stage, `createTokens`. PATCH: new backward compatible features before 1.0.0.
- bd1e854: `compareScenes` compares two scenes as data, and `compareContents` of the entry `/three` shows them in one stage, with the first scene as a ghost. The new entry `/gltf` gives a scene as a binary glTF file. PATCH: new exports and a new entry before 1.0.0.
- cd6b390: The views of the fan, the lanes and the queue have the new option `logger`. Data that a chart cannot draw gives one warning for each fault, with its part and its reason. With no `logger`, the warnings go to otel-ts in Node, and nowhere in a browser. A mount function gives one record of a fault, as before. PATCH: a new optional option before 1.0.0.
- 52f7278: Boxes in boxes that open at a zoom. The entry `./zoom` has `createZoomLevels`, `openBoxes`, `zoomParts` and `zoomPath`: a box shows its parts when it is large on the screen, and hides them when it is small. It also has `createZoomPicture`, the content of a flat stage. The entry `./zoom-stage` has `createZoomNest`, which opens the same boxes when the camera comes near. PATCH: new backward compatible features before 1.0.0.

## 0.7.0

### Minor Changes

- 6ab10ed: The charts have three new parts for a table of options: a held bar, a fit chip and a link cell.
  
  - The new entry `./charts/held` has the held bar: the amount that a person holds against the amount that they need. The bar has the held part, an optional part up to the best case, a tick at the need and a dashed gap to the need. A text above the bar tells each value. `heldPicture` gives the picture with no browser, `heldScale` gives one scale for the bars of a table, and `createHeldBar` makes the view.
  - The new entry `./charts/chips` has the fit chip: a word and a tone of the status palette (`good`, `warning`, `serious`, `critical` or `unknown`). Each tone has a sign of a different shape, so a color is never the only source. `createFitChip` makes the view.
  - The table of a shape has the new column kind `link`. A cell of such a column is a `ShapeLink` with an address and a text, and the view shows it as a link. A link to an other site opens in a new tab with no access to the page. An address with an other scheme, for example `javascript:`, stays as a text. In the shape `table`, a field with records `{ href, text }` gives a column of the kind `link`.
  - The style sheet has the status palette: `--chart-good`, `--chart-warning`, `--chart-serious` and `--chart-critical`.
  - The held bar and the fit chip log a warning for values with a fault, as the other charts do. Each new entry has its own size budget.
  
  This change is breaking for some users of the types: `ShapeTableKind` has the new member `link`, and `ShapeCell` has the new member `ShapeLink`. A `Record` of each kind, or a test of each kind of a cell, needs a branch for them.

### Patch Changes

- cd97b40: The README now tells why the bar chart cuts a long name with a function of this package. The truncation of `@mark1russell7/text` adds 2,156 bytes to the entry `/charts/bars`, which then breaks its budget.
- 88a8c17: The line chart and the table of a shape record each render when the page gives the option `telemetry`. Each render gets the span `visuals.chart.render` with the kind, the cause, the state and the count of the marks. It also gets a point of the count `visuals.chart.renders` and of the time `visuals.chart.render.duration`. The new entry `/charts/otel` has `chartTelemetry`, which gives the tracer and the meter from the providers that otel-ts registers. `mountLine` takes the same input `telemetry`. With no telemetry, a render records nothing. `@opentelemetry/api` is now a dependency, for the entry `/charts/otel` only.
- 88a8c17: The new entry `/charts/heat` has a heat map of the shape `matrix`: one value for each pair of a row and a column. `heatModel` gives the cells, the color scale with its steps, the legend and the names, with no browser. Each pair has one cell, and a larger value does not have a lighter step. The style sheet has seven colors of different lightness from `--chart-heat-low` to `--chart-heat-high`, so a person who does not see each color reads the scale. `createHeat` draws the cells as a grid with a stop of the keyboard on each cell. `mountHeat` and `HEAT_RECORD` of `/charts/catalog` put it in a page document.
- 88a8c17: The new entry `./charts/flow` draws data of the shape `flow`: each amount is a band from its source to its target, between columns of nodes. `flowModel` gives the columns, the heights and the bands, with few crossings. Data with a loop gives the fault `cycle`. `createFlow` names the source, the target and the amount of the chosen band. It shows the table of the links when it has no picture.
  
  `FLOW_RECORD` is the record of the chart in the catalog. `logOmissions` and `omissionLog` get an optional body of the record, and `CHART_FAULT_MESSAGE` is the body for data that a chart cannot draw.
- 88a8c17: The lanes chart draws the data of the shape `lanes` of splay: rows with a lane, a start, an end and an optional label. `mountLanes` puts the chart in an element, and `LANES_RECORD` in `/charts/catalog` is its record for a catalog of components. `lanesOfSpans` is the map from the rows to the lanes. A chart that cannot draw its data shows the table of the shape.
  
  The data of the lanes has two new optional fields. With `utc: true`, the times are in milliseconds since 1970, with dates and ticks at full units in UTC. With `whole: true`, each tick of the sizes is a whole number.

## 0.6.3

### Patch Changes

- 0ee28f7: The panels of the entry `/floor` have four new parts. A panel that is too far to read shows its title and one value in place of its content: `farHeight` sets the limit, with a default of 120 pixels, and `far` of `open` gives the value. The layer keeps `maxPinned` pinned panels, with a default of 4: one more pin closes the panel with the oldest pin, and `onPinLimit` tells which one. `state` gives the open panels as plain JSON, and `restore` opens them again with the content from the option `details`. The body of a panel can be a sheet: rows of data with a label, a value, a unit and a tone. `onPin` tells about a new or a removed pin. `placeFloorPanel` also gives the side of the place, and with no free place it stays on a side of `sides`.

## 0.6.2

### Patch Changes

- 26f7e3d: The new entry `/floor` has panels that lie on the floor of a stage, each next to its mark. `createFloorPanels` makes the layer, and `open` shows a panel with a title, HTML content and a leader line to its mark. A panel never covers its mark or another open panel, and the camera moves to the two. Several panels can stay pinned, and the key Escape closes a panel. In a narrow picture, the camera looks down to the panel, and the panel has the width of the picture. `placeFloorPanel`, `floorMatrix` and `floorView` are the pure functions of the place, the CSS matrix and the view. The style sheet is `/floor.css`.

## 0.6.1

### Patch Changes

- 43b0f14: The bar chart, the line chart and the table share a selection. `createSelection` makes a set of record keys with `set`, `add`, `clear` and `listen`. With the new option `selection`, a selection in one viewer highlights the same records in the others, with a pointer and with the keyboard.
- c7799af: The lanes draw a thin bar that ended as a solid bar. Before, a bar that ended and had a width of less than about 2 pixels looked like a planned bar: a ghost with a border of dashes. A thin bar in a chart with no `now` is solid too.

## 0.6.0

### Minor Changes

- 1a3b6e8: The line chart and the bar chart draw reference lines. Each line has a name and a value. It is dashed, it has its name at its end, and it is in the legend, the text and the table view. A reference line does not count toward `LINE_SERIES_LIMIT`.
  
  The line chart has three more options. The option `dashed` names the series with a dashed line. The options `times` and `values` set the `min` and the `max` of each axis.
  
  The bar chart has four more options. The option `marked` names one bar that the chart shows with more weight. The option `notes` gives a note for a bar, in the readout, the text and the table view. The option `values` sets the ends of the axis of the values. The function `onSelect` of the view starts after a click or a tap on a bar, or after Enter or Space on the chosen bar. The mount gives the event `select` with the payload `BarsSelected`. Its names are not `null`. A mount with no `emit` function has no select. It does not tell the keys of a select, and it shows no pointer for a click.
  
  A limit makes an axis longer, but it does not cut a value. A chart does not use a limit that cuts a value, and it logs the limit as a warning. It also does not use a `max` at the floor when each value is at the floor, because that axis has no length. It logs a reference line with an empty name or with no finite value, and a name of `dashed`, `marked` or `notes` that the data does not have. The functions `lineOmissions` and `barsOmissions` give these parts.
  
  The warnings go to the option `logger` of the view or the mount. Give the logger of the page, for example `diagnostics` of `@mark1russell7/otel-ts/log`. With no logger, the warnings go to otel-ts in Node, and nowhere in a browser. The import of the logger of otel-ts has the comments `@vite-ignore` and `webpackIgnore`, so Vite and webpack do not resolve it.
  
  This version has these breaking changes. Before 1.0.0, a breaking change increases the MINOR number.
  
  - `BarsWords` has two more necessary members: `marked` and `note`. A program that gives a full `BarsWords` must add them. A program that gives `Partial<BarsWords>` to a view does not change.
  - Some other exported interfaces have new necessary members, for example `LineSet.references`, `BarsSet.marked`, `Bar.marked` and `LineMark.dashed`. A program that makes these objects itself must add the members.
  - The `emit` function of `mountBars` gets the event `pick` with `BarsPicked` or the event `select` with `BarsSelected`. Before, it got only `pick`. A function with the type `(event: "pick", payload: BarsPicked) => void` does not compile now.
  - A host of `mountBars` gets a `select` event after each click on a bar, and after Enter or Space on the chosen bar. A host that reads only `pick` must ignore the other events.
  - The package needs Node.js 22.15.0 or later. Before, it needed Node.js 22. `@mark1russell7/otel-ts` and the OpenTelemetry packages need 22.15.0.

## 0.5.18

### Patch Changes

- d202570: Two new entries have five marks for a computer and its work: a block with a fill, a grid of slots, a dial, a belt and a beam. The entry `/capacity` has the marks as plain data, with their model, their check, their text and a flat picture in SVG. The entry `/capacity-stage` draws the same marks on a stage, with picks, highlights and a clock that the page gives.

## 0.5.17

### Patch Changes

- 7c6a35a: The entry `./charts` has a sixth flat chart: the bar chart. It shows one value for each name, with one to three series in groups or in stacks. `barsModel` gives the picture as plain data with no browser: the scale, the ticks, the bars and the labels. The length of a bar is in proportion to its value, and no two labels overlap. One last bar has the sum of the names above a limit, and the bars are flat on a narrow chart. `createBars` is the view, and `barsTable` gives the table view. The new entry `./charts/bars` has only this chart. The entry `./charts/catalog` has `BARS_RECORD`, the record of the chart for the shape `categories`.
  
  A fix of the axes of all the charts: `niceAxis` with whole ticks gives an axis with a length for a value that is much smaller than 1. Before, the two ends of such an axis were equal.

## 0.5.16

### Patch Changes

- 14c599e: The entry `./charts` has a fifth flat chart: the line chart. It shows one to three series over time, with a band around a line and the difference of two series in a plot of its own. `lineModel` gives the picture as plain data with no browser, `createLine` is the view, and `lineTable` gives the table view. The pointer and the arrow keys read the same values. The new entry `./charts/line` has only this chart. The new entry `./charts/catalog` has `LINE_RECORD`, the record of the chart for the catalog of components of `@mark1russell7/splay`.
  
  A fix of the axes of all the charts: `niceAxis` keeps each digit of large numbers. Before, values with 13 digits or more could be outside the plot. An axis above 2^53 has only its two ends as ticks, and before it did not stop.
- 9908b30: Add the entry `/charts/table`: the data of each shape of `@mark1russell7/splay/shapes` as columns and rows. `tableOf` gives the tables of a shape as plain JSON, with one row for each mark, and `createShapeTable` shows them in a page. It is the table view of a chart, the fallback of a chart that cannot draw, and the view for a screen reader. `shapeTableGaps` names each shape of a registry that has no table.

## 0.5.15

### Patch Changes

- c735885: The published files change, and the API does not change. The built `.js` files have no doc comments, so a page with no bundler loads less code. The `.d.ts` files keep each doc comment for the editor. The legal comments and the annotations, for example `@__PURE__`, stay in the `.js` files. The size budget of each view of `./charts` is lower, and the build stops when a `.js` file has a doc comment.

## 0.5.14

### Patch Changes

- d7a0d5d: The entry `./charts` has a fourth flat chart: range cards. A grid of small cards compares the spread of each group, for example each level of a queue. Each card has one bar for each measure, from the low value to the high value, and a tick at the middle value. The cards share one axis for each measure, so the same length is the same spread in each card. A pointer chooses a card, and each other card shows the bars of that card as outlines. The new entry `./charts/ranges` has the cards only, with its own size budget. `checkRanges` gives the faults of the data, `rangeStrip` gives the geometry of a card with no browser, and `rangeTable` gives the table view. `createRangeCards` makes the view, with a legend, a readout and a slider for a keyboard. The style sheet `charts.css` has the rules of the cards, and the new property `--chart-card-width`.
  
  A fix of the axes of all the charts: `niceAxis` and `tickStep` gave an end that is not a number for values near 5e-324, and an end that is not finite for values near 1.8e308. Now each end is finite and each step is more than 0.

## 0.5.13

### Patch Changes

- d1b1dde: The entry `./charts` has a third flat chart: the queue. It shows the items that wait, in the order of service. Each item is a chip, and the area of a chip grows with the size of its item. A bar below each chip fills as the item waits. An item that waits its aging time is aged, and its bar has the color of an alert. A queue with levels has a head at the start of each run of a level. The plot has a fixed height, and the items that have no space are one text at the end. So a long queue has few elements. The new entry `./charts/queue` has the queue only, with its own size budget. `checkQueue` gives the faults of the data, `queuePicture` gives the geometry with no browser, and `queueTable` gives the table view. `createQueue` makes the view, with a legend, a readout and a slider for a keyboard. The style sheet `charts.css` has the rules of the queue, and the new property `--chart-queue-rows`.

## 0.5.12

### Patch Changes

- 723b489: The fan keeps its readout after a click or a tap. Before, a press in the plot took the focus from the slider of the chart. The loss of the focus removed the chosen step, so the readout became empty. The arrow keys now continue from the step of the press. The lanes have the same correction, because the two views share this code. A chart in a shadow tree now reads the focus in the root of that tree. `FanLook` has two rules for the axis of the values, `floor` and `whole`. The axis does not start below `floor`, and with `whole` each of its ticks is a whole number. Use `floor: 0` and `whole` for a count. `niceAxis` gets the same rules as its fourth parameter, with the type `AxisRule`. The view of a fan has `setLine`, which sets the points of one line. The view then draws only the lines again when the two axes stay, and each other part stays. `fanLinePicture` is the pure function of that step. `FanWords` has the word `band`, a function that gives a band its name from its two levels. The legend and the readout show that name, for example "8 of 10 runs". With no such function, a band has the names of its two levels.

## 0.5.11

### Patch Changes

- 07d0975: The entry `./charts` has a second chart, the lanes: the work that holds a resource through time. Each lane is one resource, with its own axis of the sizes. All lanes have one axis of the time. A bar is solid before the present and a ghost after it. A planned bar is a ghost. A dashed line shows the capacity of a lane. A hatch shows each span in which the bars hold more than that capacity. `createLanes` makes the view: a legend, a picture and a readout of the chosen bar. An `input` of the type `range` gives the bars to a keyboard and a screen reader. `checkLanes` gives the faults of the data. `lanesPicture` gives the geometry of the picture with no browser, and `lanesTable` gives the bars as a table. `laneStack` gives the base of each bar, and `laneOver` gives the spans above the capacity. Each chart now has an entry of its own: `./charts/fan` and `./charts/lanes`. The entry `./charts/core` has the parts that the charts share. The entry `./charts` has each name of the three entries. A page with no bundler thus loads only the chart that it shows. The build measures each chart, and each chart has its own budget. `CHART_WORDS` has the words that the charts share. The style sheet has two new variables: `--chart-alert` and `--chart-lane-height`.

## 0.5.10

### Patch Changes

- be50143: The entry `./charts` has the flat charts of a page, with the style sheet `./charts.css`. The entry imports no three.js. The build stops when the JavaScript of the entry is larger than a budget. Its first chart is the fan: a forecast of one quantity. A fan has a middle line, bands of quantiles around it, and two lines or fewer on top. `createFan` makes the view: a legend, a picture, a line at the chosen step and a readout. The picture follows the width of its container. An `input` of the type `range` gives the steps to a keyboard and a screen reader. `checkFan` gives the faults of a fan as data. `fanPicture` gives the geometry of the picture with no browser, and `fanTable` gives the values as a table. `niceAxis`, `tightAxis` and `tickStep` give the round ticks of an axis.

## 0.5.9

### Patch Changes

- ab41e82: The default step of the lines of `drawGlobeStill` comes from the size of the ball in the picture. It is the largest step that keeps each line within 1/2000 of the height of the picture from its curve. The still of the globe of canon goes from 59 kB to 15 kB with gzip. An explicit `step` keeps its value.

## 0.5.8

### Patch Changes

- 57d52e0: The entry `./globe-still` draws a still of a globe with `drawGlobeStill`. The still is an SVG picture of the ball, its grid, its areas and the shade at its rim. The still uses the camera of a stage, so it agrees with the first picture of the globe of a stage with the same view. The entry imports no three.js, so a build in Node.js writes the still to a file. The plain types of a globe (`GlobeStyle`, `GlobeTheme`, `GlobeArea`, `GlobePoint` and `GlobeOptions`) are in a module with no three.js. The entries `./globe` and `./globe-still` give `globeExtent`, the extent of a globe for a view.

## 0.5.7

### Patch Changes

- a66cd77: A content of a stage can ask for its camera: its polar limits and the pan (`StageContent.camera`). The globe asks for `GLOBE_POLAR` and no pan. When the options `polar` and `pan` of the stage have no value, the stage uses the camera of each content. A stage that shows a globe and a flat map then gives each one its own limits. The options of the stage come first, so a stage that sets them does not change.

## 0.5.6

### Patch Changes

- 712030c: The new entry `./orbits` has the marks that move around a ball: satellites that go around their anchors and land on them, comets with tails, cups that stand on the ball, and a title that rolls. A stage now makes no picture while its container is off the screen, also for a content that continues to move.

## 0.5.5

### Patch Changes

- f8f1b29: The new entry `/slabs` has a board of slabs as data. Each box of a nested layout is a slab one level above its parent, with a stack of cubes on it. The entry has the probe `stackOverlaps`, the views of a wide and a tall screen, and the still picture as SVG with no browser. The entry `/three` has `slabContent`, the content of a board on a stage, with a pick radius for a thin stack.

## 0.5.4

### Patch Changes

- cdd8486: The new function `aimLive` makes an aim again at each use. The thread view uses it for a frame and for a selected box. A new picture with other places then keeps the boxes in view, not empty space.

## 0.5.3

### Patch Changes

- 6ca88b6: The camera has the function `coverArea`, and `aimRects` has the option `cover`. A frame of a group at the end of a column then shows the cards next to it, not empty screen.
