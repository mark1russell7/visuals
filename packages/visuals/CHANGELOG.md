# @mark1russell7/visuals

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
