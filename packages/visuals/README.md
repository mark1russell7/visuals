# @mark1russell7/visuals

3D stages for data. A stage is one canvas of three.js with a camera that a person moves. The content of the stage is your data.

The package has the entries and the five style sheets of this list:

- The entry `.` has the camera maths and the model of a replay. It needs no browser, and it does not need `three`.
- The entry `/marks` has the marks that a viewer draws, as plain data. It needs no browser, and it does not need `three`.
- The entry `/three` has the stage. It needs the package `three`, version 0.187.0 or later.
- The entry `/globe` has a content that shows the Earth as a globe, with areas and points on it. It also needs `three`.
- The entry `/markers` has a content that draws the marks on a stage. It also needs `three`.
- The entry `/capacity` has the marks of a capacity and of its work, as plain data and as flat pictures in SVG. It needs no browser, and it does not need `three`.
- The entry `/capacity-stage` has a content that draws these marks on a stage. It also needs `three`.
- The entry `/lens` has the lenses of a system. They tell when each level finds a fault, and which parts have no lens. It does not need `three`.
- The entry `/lens-stage` has a content that draws the same levels as planes on a stage. It also needs `three`.
- The entry `/zoom` has boxes in boxes that open at a zoom, as plain data and as a flat picture. It does not need `three`.
- The entry `/zoom-stage` has a content that opens the same boxes when the camera comes near. It also needs `three`.
- The entry `/bubble` has the clear balls that hold a scene of their own, and the way into them, as plain data. It does not need `three`.
- The entry `/bubble-stage` has a stage with these bubbles. A person flies into a bubble and back. It also needs `three`.
- The entry `/tour` has a guided tour of a picture: a card with a text for each stop, and its buttons. It does not need `three`.
- The file `/tour.css` is the style sheet of the tour. A page loads it after `/charts.css`.
- The file `/lens.css` is the style sheet of the timeline. A page loads it after `/charts.css`.
- The entry `/scrubber` has a control that sets the time of a picture. It needs a browser, and it does not need `three`.
- The file `/scrubber.css` is the style sheet of the scrubber.
- The entry `/waves-stage` has the live signals of the marks of a stage: small waves next to each mark, and a circle around each group. It needs a browser.
- The entry `/labels` has the labels of a stage: a short text next to a point, as an element of the page. It needs a browser.
- The file `/labels.css` is the style sheet of the labels.
- The entry `/floor` has the panels on the floor of a stage: HTML that lies next to a mark, with a line to the mark. The layer needs a browser. Its pure functions run in Node.
- The file `/floor.css` is the style sheet of the panels.
- The entry `/graph` has the stage of a flat picture, for example a graph of boxes and edges. It does not need `three`.
- The entry `/graph/canvas` has only the camera and the gestures of `/graph`, for a page that draws its own elements.
- The entry `/graph/rhythm` has a layer of `/graph` for the beats of a graph. A route lights only at the beats that its two ends share.
- The entry `/slabs` has a board of slabs as data, its probe, its views and its still picture as SVG. It does not need `three`.
- The entry `/terrain` has a terrain of values as data: its check, its texts, its table and its still picture as SVG. It does not need `three`.
- The entry `/work-graph` has the tasks of a graph as blocks on a floor. It has their places, their texts, their table and their still picture as SVG. It does not need `three`.
- The entry `/edge-tower` has the edges between two places as a tower with one window for each edge. It has the places of the windows, the texts, the table and the still picture as SVG. It does not need `three`.
- The file `/edge-tower.css` is the style sheet of the numbers of the towers.
- The entry `/orbits` has the marks that move around a ball, and a title that rolls. It also needs `three`.
- The entry `/gltf` gives a scene as a file of glTF 2.0, for a different 3D program. It also needs `three`.
- The entry `/colors` gives the colors of a style sheet as plain values, and mixes two colors. It needs no browser, and it does not need `three`.
- The entry `/dom` has the builder of the elements of a page, its theme and the start of its parts. It does not need `three`.
- The entry `/charts` has the flat charts of a page. It does not need `three`. The charts are a fan for a forecast, lanes of work, a queue, range cards, a line chart, a bar chart and a heat map. It also has a dot plot of runs, a rollout of policies and the finish of a task graph. The last chart is a view of a graph or a tree.
- Each chart has an entry of its own: `/charts/bars`, `/charts/dots`, `/charts/fan`, `/charts/graph`, `/charts/heat`, `/charts/lanes`, `/charts/line`, `/charts/queue`, `/charts/ranges`, `/charts/rhythm` and `/charts/waves`. The entry `/charts/core` has their shared parts.
- The entry `/charts/line-layers` has more marks for the line chart: areas, named times and the names of the lines. It also has the choice of the lines of the readout.
- The entry `/charts/timeline` has one window of time for the viewers of a page. A person moves the window, and each viewer shows only the rows in it.
- The entries `/charts/lenses`, `/charts/stepper`, `/charts/rollout` and `/charts/dag` have the views of a scheduler.
- The entry `/charts/catalog` has the records of the charts for a catalog of components, as plain data.
- The entry `/catalog` has the records of the scenes and of the charts, and the shapes of the data of the scenes. It is plain data.
- Each scene has an entry with its mount function, for example `/scenes/globe`. The section "The scenes of a catalog" has the list.
- Each record names a mount function in the entry of its chart: `mount(element, { props, rows, emit, theme, telemetry, logger })`.
- The entry `/charts/table` gives the data of each shape of `@mark1russell7/splay/shapes` as a table. It is the table view of a chart.
- The entry `/charts/forms` puts a chart in a page with a switch to its table. The table sorts and filters the same rows.
- The entry `/charts/bundle` gives the bar chart, the line chart, their shared parts and the table view in one file, with no three.js.
- The file `/charts.css` is the style sheet of the charts.

These records have one shape of rows each:

| Record | Mount | Shape of the rows | Rows |
| --- | --- | --- | --- |
| `chart.stepper` | `mountStepper` | `sequence` | One step each, in order. |
| `chart.dag` | `mountDag` | `graph` | The tasks and what waits for them. The prop `finish` has the results of the runs. |
| `chart.queue` | `mountQueue` | `categories` | One item each, in the order of service. `value` is its wait. |
| `chart.rhythm` | `mountRhythm` | `categories` | One rhythm each. `value` is the count of its beats in one loop. |
| `chart.fan` | `mountFan` | `time-series` | The series `p10`, `p50` and `p90` are quantiles. Each other series is a line. |
| `chart.dots` | `mountDots` | `distribution` | One run each. `row` is the name of its row, `open` makes it a ring, `out` gives it a cross, and `href` makes it a link. |
| `chart.held` | `mountHeld` | `figures` | `value` is the held amount, and `need` is the need. |
| `chart.ranges` | `mountRanges` | `options` | One card for each option. Each measure is a range from `lo` to `hi`. |
| `chart.table` | `mountTable` | `table` | Records with any fields. The props `sortable` and `filterable` let a person sort and filter them. With the prop `narrow`, each row is a card on a phone. |
| `chart.chips` | `mountChips` | `sequence` | `title` is the word of a chip, and `state` is its tone. |
| `chart.waves` | `mountWaves` | `time-series` | Each series is one signal. The prop `signals` has the unit and the limit of each signal. |

## Install

```sh
npm install @mark1russell7/visuals three
```

Install `three` only for the entries that need it. These entries do not need it: `.`, `/marks`, `/bubble`, `/capacity`, `/lens`, `/zoom`, `/tour`, `/scrubber`, `/graph`, `/graph/canvas`, `/graph/rhythm`, `/slabs`, `/terrain`, `/work-graph`, `/edge-tower`, `/colors`, `/dom` and `/charts`.

## A stage

```ts
import { fitView } from "@mark1russell7/visuals";
import { createStage, type StageContent } from "@mark1russell7/visuals/three";
import { BoxGeometry, Mesh, MeshStandardMaterial } from "three";

const material = new MeshStandardMaterial();
const box = new Mesh(new BoxGeometry(2, 1, 3), material);

const content: StageContent<string> = {
  objects: [box],
  extent: {
    center: { x: 0, y: 0, z: 0 },
    corners: [-1, 1].flatMap((x) => [-0.5, 0.5].flatMap((y) => [-1.5, 1.5].map((z) => ({ x, y, z })))),
  },
  has: (record) => record === "box",
  pick: (ray) => (ray.intersectObject(box).length > 0 ? { record: "box", value: "the box" } : undefined),
  paint: (_theme, highlight) => void material.color.set(highlight("box") === 0 ? "#4f7cac" : "#e0a03a"),
  dispose: () => {
    box.geometry.dispose();
    material.dispose();
  },
};

const stage = createStage(document.body, {
  content,
  theme: { sky: "#ffffff", ground: "#8a8f98" },
  label: "A box that turns",
  views: { home: fitView({ polar: 0.9, azimuth: 0.6 }), top: fitView({ polar: 0, azimuth: 0 }) },
  home: "home",
  keys: { t: "top" },
  onSelect: (value) => console.log(value), // => "the box" after a click on the box
});
```

`createStage` gives `undefined` for a browser with no WebGL 2. It does not throw. Then show a different picture of the same data.

`stageSupported` of the entry `.` tells if the browser has WebGL 2. Use it before a dynamic `import()` of the module that makes the stage. Then a browser with no WebGL 2 does not load `three`.

## What a stage does

- A drag turns the content. The wheel changes the distance after a click in the picture, so the page scrolls until then.
- The arrow keys turn the content, and the keys `+` and `-` change the distance. The key `Home` shows the first view.
- A click selects the record under the pointer. The stage tells the page with `onSelect` and `onHover`.
- A view has a name. `setView` moves the camera to a view, with a short move.
- The stage makes a picture only after a change. A page with no motion uses no processor time.
- The stage makes no picture while its container is off the screen, also for a content that continues to move.
- A new size of the container keeps the view, until a person moves the camera.
- The stage makes no move for a person who asks for less motion. It follows a change of this choice while the page is open.

### The budget of a picture

A slow graphics card makes few pictures in a second, and a turn of the camera is then not smooth. With the option `budget`, the stage gives such a card fewer pixels while a part moves.

```ts
const stage = createStage(box, { content, theme, label: "A box that turns", views, home: "home", budget: { frame: 24, lowest: 1 } });
```

- `frame` is the longest time of one picture, in milliseconds. The default is 24.
- `lowest` is the least count of pixels for each CSS pixel. The default is 0.75.
- The median time of 12 pictures decides, so one slow picture changes nothing.
- A picture at rest is sharp: the stage makes a picture with all the pixels a short time after a motion.
- After some good pictures, the stage tries more pixels. It waits longer after each try that is too slow.
- When fewer pixels do not help, the stage goes back to all the pixels. An example is a screen with 30 pictures in a second.
- With no `budget`, each picture has all its pixels. The scenes of the catalog have a budget.
- `frameBudget` is the same rule with no browser. A test gives it the time of each picture.

## The content

A stage knows nothing about the data. The content gives it these parts:

| Part | What it gives |
| --- | --- |
| `objects` | The three.js objects of the content. |
| `extent` | The space that the content fills: the point that the camera looks at, and the corners that a view shows. |
| `pick` | The record that a ray from the camera finds first. |
| `paint` | The colors of each part, from the theme and the highlight of its record. |
| `step` | The parts that change with the camera or with the time, before each picture. It is optional. |
| `dispose` | The release of the memory of the graphics card. |

`stackContents` makes one content from a list of contents. The first content gives the extent, and a pick asks the last content first.

A pick can have a `distance` from the start of the ray. The stack then also asks the earlier contents, and the nearest pick is the record. A pick with no distance is above each record of the earlier contents.

A record has a name. The highlight of a record is 0, 1 or 2: no highlight, a record under the pointer, the selected record. `highlight` and `select` set the highlights from the page.

## Views

A view is a function that gives the place of the camera for a picture. So a view fits each size of the picture.

- `fitView(angles)` shows each corner of the content from one direction.
- `capView(angles, angle)` shows a part of a ball: a cap around the point below the camera.
- Your own function gives a place from the extent, the angle of the picture and its shape.

```ts
import { fitView, type StageView } from "@mark1russell7/visuals";

const front: StageView = fitView({ polar: Math.PI / 2, azimuth: 0 });
const near: StageView = (frame) => ({ ...front(frame), distance: 4 });
```

## A ball

An extent with the field `surface` has a ball around its center, for example a globe. The camera stays out of the ball.

- In a drag, the surface at the middle of the picture follows the pointer, at each height of the camera. So a small region does not go out of the picture with one drag.
- Near the surface, an arrow key moves the surface by one eighth of the height of the picture.
- The zoom becomes slower near the surface.
- A move between two views changes the height above the surface by a constant factor in each step.
- `capView` shows a cap of the ball. A cap of half of the ball shows all of the ball.

```ts
import { capView, type StageExtent } from "@mark1russell7/visuals";

const globe: StageExtent = { center: { x: 0, y: 0, z: 0 }, corners: [], surface: 1 };
const all = capView({ polar: 1, azimuth: 0.4 }, Math.PI / 2);
const region = capView({ polar: 0.8, azimuth: -1.3 }, 0.05);

all({ extent: globe, fieldOfView: 32, aspect: 1.5 }).distance; // => 3.79: the outline of the ball fills the height
region({ extent: globe, fieldOfView: 32, aspect: 1.5 }).distance; // => 1.18: a cap of 0.05 radians fills the height
```

## A globe

The entry `/globe` has a content for a stage that shows the Earth. The picture goes from the whole Earth to one region.

```ts
import { createGlobe, globeView, regionView, type GlobeArea, type GlobeTheme } from "@mark1russell7/visuals/globe";
import { createStage } from "@mark1russell7/visuals/three";

const storm: GlobeArea<string> = {
  record: "storm",
  kind: "warning",
  value: "A storm warning",
  region: {
    type: "Polygon",
    coordinates: [
      [
        [-98, 30],
        [-90, 30],
        [-90, 36],
        [-98, 36],
        [-98, 30],
      ],
    ],
  },
};

const theme: GlobeTheme = {
  sky: "#ffffff",
  ground: "#8a8f98",
  ball: "#0d2236",
  grid: "#24415c",
  shade: "#02060a",
  styles: {
    warning: { fill: "#f0883e", opacity: 0.35, line: "#f0883e" },
    city: { fill: "#ffffff", line: "#0d2236" },
  },
  other: { fill: "#6b7785", opacity: 0.5 },
  hovered: "#ffd866",
  selected: "#ffffff",
};

const globe = createGlobe({
  areas: [storm],
  points: [{ record: "city", kind: "city", value: "A city", place: { lat: 32.8, lon: -96.8 } }],
});

const stage = createStage(document.body, {
  content: globe,
  theme,
  label: "The Earth with one storm warning",
  views: { earth: globeView({ lat: 35, lon: -95 }), storm: regionView([storm.region]) },
  home: "earth",
  onSelect: (value) => console.log(value), // => "A storm warning" after a click on the area
});
```

- An area is a region of `@mark1russell7/geo`: a `Polygon` or a `MultiPolygon` of GeoJSON. A point is a place with a latitude and a longitude.
- The surface of an area follows the curve of the Earth. The option `step` sets the largest step of an edge, in degrees.
- The globe asks the stage for a camera that goes above each pole and does not pan. So give no `polar` and no `pan` to the stage.
- A kind names the style of an area or a point in the theme. A new theme changes each color, and the geometry stays.
- A style with `dash` draws the edge of its areas as a dashed line. `dash` has the length of a dash and of a gap, in CSS pixels. The edge of a highlight keeps the dash.
- The pointer finds a point first, then the last area of the list. The pointer ignores a part with `pick: false`.
- `show` hides each part that a test refuses, for example the records that are not active at a time.
- `placeAt` gives the place on the Earth under the pointer.
- The globe uses no map tiles and no service. Give the land to it as an area.

The views of a globe:

- `globeView(place, degrees)` shows the cap of the Earth around a place. The default shows a half of the Earth.
- `regionView(regions)` shows each region of a list, from above their middle. The regions fill the width or the height of the picture.

The functions of the globe maths have no state. A test in Node.js uses them:

| Function | What it gives |
| --- | --- |
| `globePoint`, `globePlace` | The point of the globe for a place on the Earth, and the place for a point. |
| `regionSurface` | The triangles of the surface of a region. No edge is longer than 1.25 steps. |
| `regionEdges` | The lines of the outline of a region. A cut on the antimeridian or at a pole gives no line. |
| `gridLines` | The meridians and the parallels of a grid. |
| `rayBall`, `inSight` | The first point of a ball on a ray, and if a camera sees a point of the ball. |
| `pointRadius` | The radius of the mark of a point: a half of its dot, and its ring. A label uses it as its `clear`. |

```ts
import { globePoint, regionSurface } from "@mark1russell7/visuals/globe";

globePoint({ lat: 0, lon: 0 }); // => { x: 0, y: 0, z: 1 }: the axis z goes to latitude 0 and longitude 0, and the axis y to the north pole

const surface = regionSurface(storm.region, 2);
surface.corners.length / 2; // => 43: the corners of the outline with a step of 2 degrees, and the corners in the surface
surface.triangles.length / 3; // => 70
```

### A still of a globe

The entry `/globe-still` draws a still of a globe: an SVG picture of the ball, its grid, its areas and the shade at its rim. It imports no three.js, so a build in Node.js writes the still to a file.

```ts
import { drawGlobeStill, globeView, type GlobeStillColors } from "@mark1russell7/visuals/globe-still";

const colors: GlobeStillColors = { ball: theme.ball, grid: theme.grid, shade: theme.shade, styles: theme.styles, other: theme.other };
const still = drawGlobeStill([storm], globeView({ lat: 35, lon: -95 }), colors, { fieldOfView: 32, aspect: 16 / 9 });
still.viewBox; // => [0, 0, 1778, 1000]: the width is a whole number, and the still uses its aspect
```

- The camera of the still is the camera of a stage with the same view, angle and aspect. A box with the shape of the still shows the first picture of the stage.
- The still has the defaults of `createGlobe`. Give the same `grid` and widths to the two.
- The step of the lines comes from the size of the ball in the picture. Each line stays within 1/2000 of the height of the picture from its curve.
- A width stays in CSS pixels at each size of the picture.
- A still has the colors of one theme. Draw one still for each theme, and give each still in one page a different `id`.
- The still has no points, no highlight and no motion.

## Marks around a ball

The entry `/orbits` has three contents for a stage with a ball, and a title that rolls. Each content works alone. Each content also works in `stackContents` after a globe of the same radius.

- `createSatellites` shows small cubes that go around the anchors of a ball. An anchor has a count, and each count is one cube.
- `createComets` shows comets on tilted circles around the ball. Each comet has a tail with a length from 0 to 1.
- `createCups` shows small cups that stand on the ball, in rings around their anchors.

```ts
import { createGlobe, globePoint, globeView, type GlobeTheme } from "@mark1russell7/visuals/globe";
import { createComets, createCups, createSatellites, type OrbitAnchor, type OrbitTheme } from "@mark1russell7/visuals/orbits";
import { createStage, stackContents } from "@mark1russell7/visuals/three";

const north = globePoint({ lat: 48, lon: 11 });
const anchors: OrbitAnchor<string>[] = [
  { record: "north", at: north, count: 5, value: "Five items in the north" },
  { record: "south", at: globePoint({ lat: -34, lon: 18 }), count: 9, value: "Nine items in the south" },
];

const theme: GlobeTheme & OrbitTheme = {
  sky: "#ffffff",
  ground: "#8a8f98",
  ball: "#0d2236",
  grid: "#24415c",
  shade: "#02060a",
  styles: {},
  other: { fill: "#6b7785", opacity: 0.5 },
  satellite: "#8ab4f8",
  landed: "#7bd88f",
  trail: ["#ffd866", "#ff6188", "#78dce8"],
  cup: "#e6b422",
  hovered: "#ffd866",
  selected: "#ffffff",
};

const satellites = createSatellites({ anchors, radius: 1 });
const comets = createComets({ radius: 1, tails: [0.2, 0.6, 1] });
const cups = createCups({ anchors: [{ record: "north", at: north, count: 2, value: "Two cups in the north" }], radius: 1 });

const stage = createStage(document.body, {
  content: stackContents<string, GlobeTheme & OrbitTheme>([createGlobe<string>(), satellites, comets, cups]),
  theme,
  label: "A globe with satellites, comets and cups",
  views: { front: globeView({ lat: 20, lon: 10 }) },
  home: "front",
  onSelect: (value) => console.log(value), // => "Five items in the north" after a click on a satellite of the anchor `north`
});

satellites.land("north"); // => true: one satellite of the anchor goes down to it
stage?.refresh();
```

- An anchor is a point with a record, a count and a value. Only the direction of the point from the center of the ball counts.
- The pick of a satellite or of a cup gives the record and the value of its anchor, with a distance. Thus a stack finds the nearest record.
- The ball hides the marks behind it: they give no pick. A small mark has a pick radius of 12 CSS pixels or more.
- A comet has no record, and it gives no pick.
- `land` brings one satellite of a record down to its anchor, with a flash ring. It gives false when no satellite of the record is in orbit.
- `show(false)` hides the marks of a content with a short shrink. Hidden marks give no pick.
- `show(true)` shows the marks again. The cups drop onto the ball one after the other.
- `setTails` changes the comets, and `setAnchors` changes the cups.
- A content does not start a picture. Start `refresh` of the stage after `land`, `show`, `setTails` and `setAnchors`.
- The satellites and the comets move in each picture. The stage makes no picture while its container is off the screen.
- For a person who asks for less motion, the satellites and the comets show one picture with no motion.
- `cometPath` gives the place of a comet at a time. It has no state, so a test in Node.js uses it.

```ts
import { cometPath } from "@mark1russell7/visuals/orbits";

cometPath(0, 0, 1); // => { x: 1.38, y: 0, z: 0 }: comet 0 at the time 0, around a ball of the radius 1
```

### A title that rolls

`startTitle` shows a tube with one word on it. The tube rolls to show the next word.

```ts
import { startTitle } from "@mark1russell7/visuals/orbits";

const box = document.querySelector<HTMLElement>("#title");
if (box === null) throw new Error("The page has no title box.");

const title = startTitle(box, {
  words: ["build", "test", "ship"],
  theme: { face: "#101820", ink: "#ffffff", rim: "#c9a227", cap: "#1c2b3a" },
  onRoll: (index) => console.log(index), // => 1 after a drag up on the title
});

title?.roll(2); // The tube rolls to the word "ship".
title?.say("copied"); // The tube shows "copied" for a short time. Then the word "ship" comes back.
```

- `startTitle` adds a canvas to the container. The canvas follows the size of the container, and the tube fills its width.
- A drag up or a turn of the wheel down rolls the tube to the next word. The other direction rolls it to the word before.
- A drag shorter than 24 CSS pixels is no roll. `onRoll` gets the new index when a drag or the wheel changes it.
- `surface` is the element that gets the drags and the wheel. The default is the canvas.
- A drag that rolled the tube stops the click at its end. Thus a button can be the surface.
- `roll` rolls the tube to a word of the list, the short way. `roll(index, false)` shows the word with no roll.
- `say` shows a word that is not in the list. After a short time, the word of the list comes back, and `index` does not change.
- The title makes a picture only while the tube rolls. For a person who asks for less motion, the word changes with no roll.
- `startTitle` gives `undefined` for a browser with no WebGL 2, and it adds nothing. Then show the words as text.
- The canvas has the attribute `aria-hidden`. Give the word to assistive technology with an element of the page.
- `dispose` removes the canvas and the listeners.

The maths of a roll has no state. `rollSteps` gives the short way between two words in a ring. `rollAngle` gives the turn of the tube at a part of a roll.

```ts
import { rollAngle, rollSteps } from "@mark1russell7/visuals/orbits";

rollSteps(0, 2, 3); // => -1: from word 0 to word 2 of 3 words, the short way goes back
rollAngle(0, 1, 1, 3); // => -3.14: a roll forward ends after a half turn
```

## Labels

The entry `/labels` has a layer of labels. A label is a short text next to a point of a stage, for example the name of a place.

```ts
import { globePoint, inSight, pointRadius } from "@mark1russell7/visuals/globe";
import { createLabels } from "@mark1russell7/visuals/labels";
import { createStage, stackContents } from "@mark1russell7/visuals/three";
import "@mark1russell7/visuals/labels.css";

const labels = createLabels(box, {
  labels: [{ record: "city", at: globePoint({ lat: 32.8, lon: -96.8 }), text: "Dallas", rank: 1, clear: pointRadius(8) }],
  visible: (point, eye) => inSight(point, eye, 1),
});
const stage = createStage(box, { content: stackContents([globe, labels]), theme, label: "The Earth with the name of one city" });

labels.show((label) => label.record !== "city"); // The name of the city goes out of the picture.
stage?.refresh();
```

- The layer is a content of a stage with no three.js object. `stackContents` shows it with the content that it names.
- Give the container of the stage `position: relative`. The layer then fills the picture, above the canvas.
- Each label is an HTML element. So its text is sharp at each size, and it has the font of the page.
- No text is on a different text, on the mark of a different label, or out of the picture.
- When two texts have one place, the label of a highlighted record stays. Then the label with the higher `rank` stays.
- A label tries its sides in this sequence: right, left, above, below. The field `sides` gives a different sequence.
- Use the side `center` for the name of an area: the middle of the text is then on the point.
- `clear` is the radius of the mark at the point. The text stays off the mark, at the gap from it.
- `taken` gives the rectangles that no text covers, for example the buttons above the canvas.
- `visible` tells if the camera sees a point. For a globe, `inSight` removes each name on the far side of the Earth.
- The places are a function of the picture. While the picture does not move, a highlight moves no text.
- The pointer goes through the layer to the picture. A screen reader ignores the layer, so give the names in the page too.
- The layer writes no inline style attribute, so it works under a strict content security policy.

`placeLabels` is the pure function that gives each text its place. A test in Node.js and a different renderer use the same function.

```ts
import { placeLabels } from "@mark1russell7/visuals/labels";

// Two labels at one point, each with a text of 60 by 16 pixels and a dot with a radius of 5 pixels.
const label = { x: 100, y: 100, width: 60, height: 16, clear: 5 };
placeLabels([label, label], { width: 400, height: 300 });
// => [{ side: "right", box: { x: 109, y: 92, w: 60, h: 16 } }, { side: "left", box: { x: 31, y: 92, w: 60, h: 16 } }]
```

`placeLeader` gives a label a place near its box, with a thin line to the box. Use it when the box has no room for its label.

```ts
import { placeLeader } from "@mark1russell7/visuals/labels";

// A label of 60 by 16 pixels for a box of 20 by 10 pixels. The function `free` refuses each place over a different box.
const place = placeLeader({ x: 100, y: 100, w: 20, h: 10 }, { width: 60, height: 16 }, (one) => free(one.box, one.line));
// => { side: "below", box: { x: 80, y: 116, w: 60, h: 16 }, line: [{ x: 110, y: 110 }, { x: 110, y: 116 }] }
```

- The nearest places come first: `leaderPlaces` gives each place, from the shortest line to the longest line.
- `gap` is the shortest distance from the box. `reach` is the longest line.
- In a picture of boxes, the label look `leader` gives each name with no room a place of this type.
- The label look `onTop` shows a name with no place on top of each other shape. Set it for a highlighted record.

The style sheet is plain CSS. A label takes its font from the page.

| Variable | What it sets | Default |
| --- | --- | --- |
| `--labels-ink` | The color of the text. | `CanvasText` |
| `--labels-halo` | The color around each letter. Give it the color behind the picture. | `Canvas` |
| `--labels-size` | The size of the text. | `0.8125rem` |

`glowTitles` gives the titles of a layer a glow with no blur. `kinds` has the kinds of the titles, and each other label stays plain:

```ts
import { DARK_TUBE_COLORS, TUBE_STRENGTH } from "@mark1russell7/visuals";
import { glowTitles } from "@mark1russell7/visuals/labels";

// A light page gives `undefined`: its titles have no glow.
glowTitles(names, dark ? { color: DARK_TUBE_COLORS.cyan.line, strength: TUBE_STRENGTH, kinds: ["rack"] } : undefined);
```

Each text has the kind of its label in `data-kind` and its side in `data-side`. A style sheet of the page gives each kind a look.

## Panels on the floor

The entry `/floor` shows the details of a mark in the scene. A panel lies on the floor next to its mark, and a thin line goes from the mark to the panel.

```ts
import { createFloorPanels } from "@mark1russell7/visuals/floor";
import { createStage, stackContents } from "@mark1russell7/visuals/three";
import "@mark1russell7/visuals/floor.css";

const floor = createFloorPanels(box, {
  glide: (view) => stage.setView(view),
  onClose: (panel, cause, open) => {
    if (open === 0) stage.setView("home");
  },
});
const stage = createStage(box, {
  content: stackContents([room, floor.content]),
  onSelect: (pick) => {
    if (pick === undefined) floor.closeLoose();
    else floor.open({ anchor: { record: pick.record, corners: cornersOf(pick) }, title: pick.name, body: detailsOf(pick) });
  },
  // The theme, the label and the views of the stage.
});
```

- The floor is the plane with the height `level` on the axis y. The front of the scene is the positive z side.
- A panel is HTML. So a person selects its text, its links and inputs work, and a screen reader reads it as a dialog.
- A panel does not cover its mark or another open panel at any time. It also keeps off the marks of `avoid`, if it has a different place near its mark.
- The camera moves to the mark and its panel. If the text then becomes too small, the camera stays near and shows all of the panel.
- A new panel replaces each panel that is not pinned. Each panel has a button that pins it.
- The key Escape closes the panel with the focus, or the last panel that is not pinned. The focus then goes back to its earlier element.
- The layer keeps four pinned panels. One more pin closes the panel with the oldest pin, and `onPinLimit` tells which panel closed. `maxPinned` changes this limit.
- A panel with less than 120 pixels of height in the picture is too far to read. It then shows its title and one value in large letters. A click on it brings the camera to the panel.
- `farHeight` changes that limit, and 0 removes the far line. A short panel with letters of 0.6 of their size or more keeps its content.
- In a picture of 600 pixels or less, a panel has the width of the picture, and the camera looks down to it. `narrow` changes this limit.
- `insets` gives the parts of the picture that the controls of the page cover. The camera keeps the panel off them.
- `unit` is the length of one CSS pixel of a panel in the unit of the scene. Set it from the size of your marks.
- A stage disposes its content at each `setContent`. The panels stay open, so put `floor.content` in the new stack.
- The layer writes no inline style attribute, so it works under a strict content security policy.

A panel can have a sheet of names and values. Give the rows as data, and the panel makes the HTML. A sheet can be in a list with elements of the page.

```ts
floor.open({
  anchor,
  title: "Host 2",
  body: {
    rows: [
      { label: "Memory", value: 71, unit: "%", tone: "warn" },
      { label: "Virtual machines", value: 6 },
    ],
  },
});
```

- The tone `ok`, `warn` or `bad` gives the value a sign with a color and a shape. A screen reader says the word of the tone. The default tone is `none`.
- The far line has the value of the first row. `far` of `open` gives it a different text.
- For new values, use `fill` of the panel with a new sheet.

`state` gives the open panels as plain JSON, for example for the address of the page. `restore` opens them again. The option `details` gives the content of each panel.

```ts
const floor = createFloorPanels(box, {
  details: (record) => {
    const mark = marks.get(record);
    return mark && { anchor: { record, corners: cornersOf(mark) }, title: mark.name, body: detailsOf(mark) };
  },
});

floor.state();
// => [{ id: "host-2", side: "right", pinned: true, scroll: 0 }]
floor.restore(JSON.parse(text));
```

- `restore` ignores an `id` with no mark, and it closes each panel that is not in the value. A value that is not a list changes nothing.
- `restore` does not move the focus or the camera. Each panel goes to its earlier side of the mark.
- `onOpen`, `onClose` and `onPin` tell when the state changes. A scroll of a panel has no call of the layer.

`placeFloorPanel` is the pure function of the place, `floorMatrix` gives the CSS matrix of a panel, and `floorView` gives the view. A test in Node.js uses the same functions.

```ts
import { placeFloorPanel } from "@mark1russell7/visuals/floor";

// A panel of 10 by 8 units for a mark of 10 by 10 units. On the floor, `y` and `h` are along the axis z.
placeFloorPanel({ x: 0, y: 0, w: 10, h: 10 }, { width: 10, height: 8 }, { gap: 1 });
// => { side: "below", box: { x: 0, y: 11, w: 10, h: 8 }, line: [{ x: 5, y: 10 }, { x: 5, y: 11 }] }
```

| Variable | What it sets | Default |
| --- | --- | --- |
| `--floor-ink` | The color of the text. | `CanvasText` |
| `--floor-surface` | The color behind the text. | `Canvas` |
| `--floor-edge` | The color of the outline. | 30% of the color of the text |
| `--floor-line` | The color of the line to the mark. | 70% of the color of the text |
| `--floor-accent` | The color of the focus and of the outline of a pinned panel. | `Highlight` |
| `--floor-size` | The size of the text. | `0.875rem` |
| `--floor-radius` | The radius of the corners. | `0.5rem` |
| `--floor-far-size` | The size of the text of a far panel. | `2.25rem` |
| `--floor-ok` | The sign of a value that is in order. | Green |
| `--floor-warn` | The sign of a value that is near a limit. | Orange |
| `--floor-bad` | The sign of a value that is over a limit. | Red |

## A scrubber

The entry `/scrubber` has a control with which a person sets the time of a picture, and replays its changes.

```ts
import { changeTimes, isLive, replayOf, type Lifetime } from "@mark1russell7/visuals";
import { createScrubber } from "@mark1russell7/visuals/scrubber";
import "@mark1russell7/visuals/scrubber.css";

// The value of each part of a globe is its lifetime, in hours.
const lives: readonly Lifetime[] = [{ from: 6, to: 18 }, { from: 12 }];

const scrubber = createScrubber(document.body, {
  label: "Time of the picture",
  replay: replayOf({ from: 0, to: 24 }),
  times: changeTimes(lives), // => [6, 12, 18]
  labels: [
    { at: 0, text: "00:00" },
    { at: 12, text: "12:00" },
  ],
  format: (at) => `${String(Math.floor(at)).padStart(2, "0")}:00`,
  onChange: ({ at }) => {
    globe.show((part) => isLive(part.value, at));
    stage.refresh();
  },
});
```

- The control has a button for the replay, the text of the time, a slider on an axis and a button for the speed.
- The axis has a tick at each time of `times`. The ticks of the time that passed have the color of the ink.
- The slider is an `input` of the type `range`. A pointer, a touch screen, a keyboard and a screen reader use it.
- The arrow keys go from one change to the next change. The keys `PageUp` and `PageDown` go a tenth of the range.
- The keys `Home` and `End` go to the ends of the range. The key Space starts and stops the replay.
- A replay at the end of its range starts again from the start. A replay stops at the end.
- `onChange` gets each new state. The control knows nothing about the picture, so it works with each stage and each page.
- `setReplay`, `setTimes` and `setLabels` change the control from the page, for example after new data.
- The control writes no inline style and no inline script, so it works under a strict content security policy.
- For a person who asks for less motion, a replay does not start by itself. A replay then goes in steps of `STILL_STEP`, one second.
  Off the screen, the steps have the same time, so a picture that follows the control does not change more often.

The style sheet is plain CSS. A bundler takes it from the import. A page with no bundler links to the file of the package.
A page that cannot load the file uses `adoptScrubberStyle(document)`. The entry then gives its own style sheet to the document.
The control takes its font and the color of its text from the page.

| Variable | What it sets | Default |
| --- | --- | --- |
| `--scrubber-ink` | The color of the handle, the ticks of the time that passed, and the button of the replay. | The color of the text |
| `--scrubber-quiet` | The color of the labels of the axis. | 68% of the color of the text |
| `--scrubber-line` | The color of the ticks of the time to come, and of the border of the button of the speed. | 45% of the color of the text |
| `--scrubber-surface` | The color in the ring of the handle. Give it the color behind the control. | `Canvas` |
| `--scrubber-focus` | The color of the focus ring. | `Highlight` |
| `--scrubber-time-width` | The width of the text of the time in a control with one row. Thus the axis does not move. | `11rem` |

A narrow control has two rows. A control that is 44 rem wide or more has one row. The width is the width of its container.

## The replay

A replay is a value: a range of time, the time of the picture, the speed, and if the time goes. Each function gives a new value.

```ts
import { changeIndex, changeTimes, isLive, replayAdvance, replayKey, replayOf, replayPlay } from "@mark1russell7/visuals";

const times = changeTimes([{ from: 6, to: 18 }, { from: 12 }]); // => [6, 12, 18]
isLive({ from: 6, to: 18 }, 18); // => false: a part is not in the picture at its end

const replay = replayOf({ from: 0, to: 24 }); // The picture is at the end of the range, and the time does not go.
const start = replayPlay(replay); // The replay starts again from the start of the range.
replayAdvance(start, 5000, 20_000).at; // => 6: a quarter of the duration is a quarter of the range
replayKey("ArrowLeft", replay, times)?.at; // => 18: the last change before the time
changeIndex(times, 13); // => 2: draw the picture again only when this count changes
```

| Function | What it gives |
| --- | --- |
| `isLive` | If a part with a lifetime is in the picture at a time. |
| `changeTimes`, `spanOfTimes` | The sorted times at which a picture changes, and the range from the first time to the last time. |
| `changeAfter`, `changeBefore`, `changeIndex` | The next change, the change before, and the count of the changes that are not after a time. |
| `spanPart`, `spanTime` | The place of a time in a range from 0 to 1, and the time at a place. |
| `replayOf`, `replaySeek`, `replaySpan` | A replay of a range, a replay at a time, and a replay with a new range. |
| `replayPlay`, `replayPause`, `replayToggle` | A replay that goes, and a replay that does not go. |
| `replayAdvance` | The replay after a time of the clock. |
| `replayNextSpeed`, `replayKey` | The replay with the next speed, and the replay after a key. |

A time is a number in a unit that the page chooses. `replaySpan` keeps a picture of the present at the present when the range becomes longer.

## The marks

A mark is a record that a viewer draws. A mark is plain data with no topic, so each viewer draws the marks of each producer.

```ts
import { checkMarks, levelShape, shapeRing, type Mark } from "@mark1russell7/visuals/marks";

const marks: readonly Mark[] = [
  {
    type: "point",
    record: "outlet-1",
    kind: "outlet",
    level: "near",
    label: "Outlet 1",
    frame: { at: { x: 1, y: 0, z: 0.3 }, out: { x: 0, y: 1, z: 0 } },
  },
  { type: "meter", record: "circuit-1", kind: "circuit", level: "over", label: "Circuit 1", value: 1900, limit: 1440, unit: "W" },
];

checkMarks(marks); // => []: the list has no fault
levelShape("near"); // => "triangle"
shapeRing("triangle").length; // => 3: the corners of the sign, counter-clockwise
```

| Mark | Data | Example |
| --- | --- | --- |
| `point` | A frame and a size | An outlet, a tap, a lamp |
| `run` | A list of frames and a width | A cable, a pipe, a duct |
| `link` | Two ends, each with a record name and a point | A power line from an outlet to a computer |
| `field` | A grid of values on a plane, and a scale | Light in lux, sound in decibels, heat |
| `meter` | A value, the text of the unit, and a limit when there is one | The load of a circuit against its limit |

- Each mark has a record name, a kind, a level and a label. The kind is a word of the producer for the legend and the filter.
- A frame is a point of a surface and the unit vector out of the surface.
- The level of a mark is `unknown`, `ok`, `near` or `over`. The producer calculates it, because each topic has its own limits.
- A mark has no shape and no color. `levelShape` gives each level its shape, and the theme of a viewer gives its color.
- Thus a person who does not see a color reads the level from the shape: a ring, a disc, a triangle or a square.
- A viewer draws the marks in the sequence of `levelRank`, so the worst level is always in view.
- A field has its values row by row, with `null` for a cell with no value. `fieldValue` and `fieldCellCenter` read a cell.
- A meter has no place. A page draws it in a panel, and a 3D view ignores it.
- A meter with no limit has no `limit`. A page shows only its value and its unit.
- Each point of a list of marks is in one space. The producer tells the unit and the axes of that space.
- `transformMarks` gives the marks in a different space. It moves each point, and it turns each direction.

```ts
import { transformMarks } from "@mark1russell7/visuals/marks";

// The marks of a room have the z axis up. A stage has the y axis up: a turn of a quarter about the x axis.
const onStage = transformMarks(marks, { position: { x: 0, y: 0, z: 0 }, rotation: { x: -Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 } });
```

A transform is a `Transform3` of `@mark1russell7/layout-contract`. It has no scale, so each length of a mark stays.

`checkMarks` gives the faults of a list, each with a code, the index of its mark and the part with the fault. It examines the values that the types do not hold:

- A number that is not finite, and a direction that is not a unit vector.
- A size, a width or a cell that is not more than 0.
- The grid, the values and the scale of a field, and a run with fewer than 2 points.
- An empty name, an empty label, and a level or a type that is not known.

Use it as a gate in the tests of a producer. A viewer uses it on a list that it did not make. It does not examine the form of a mark, so read a list from JSON through a schema first.

## The marks on a stage

The entry `/markers` has a content that draws a list of marks. Put it after the content of the solids in `stackContents`.

```ts
import { fitView } from "@mark1russell7/visuals";
import { createMarkers, type MarkersTheme } from "@mark1russell7/visuals/markers";
import { createStage, stackContents } from "@mark1russell7/visuals/three";

const theme: MarkersTheme = {
  sky: "#ffffff",
  ground: "#ffffff",
  levels: { unknown: "#55677a", ok: "#1f5fa8", near: "#c9740a", over: "#b81d3a" },
  halo: "#ffffff",
  accent: "#111111",
  field: ["#eef4f1", "#8fcab7", "#1d7f69"],
};

const markers = createMarkers(marks);
const stage = createStage(box, {
  // The content `room` has the solids. The marks are on top of them.
  content: stackContents([room, markers]),
  theme,
  label: "A room with its marks",
  views: { corner: fitView({ polar: 1, azimuth: 0.7 }) },
  home: "corner",
  onHover: (mark) => console.log(mark?.label),
});

// The legend of a page shows only the marks of some kinds.
markers.show((mark) => mark.kind !== "cable");
stage?.refresh();
```

| Mark | Picture |
| --- | --- |
| `point` | A sign with the shape and the color of its level. The sign looks at the camera. |
| `run` | A round line with its width in the space, and a thin line of the color `halo` around it. |
| `link` | A dashed line. It is in the picture while its record, or the record of one of its ends, has a highlight. |
| `field` | A grid of colors on its plane. A cell with no value is clear. |
| `meter` | No picture, because a meter has no place. |

- A point with no `size` has a sign with a radius of `SIGN_RADIUS` pixels at each distance. A size is in the unit of the space.
- A mark behind a solid stays in the picture with less color. A mark with a highlight stays solid.
- A sign gets the pick before each solid, also behind a solid. Thus the pointer finds an outlet behind a desk.
- A run and a field give the distance of their pick, so a solid in front of them gets the pick. A run gets the pick before a field.
- The theme gives the color of each level, the colors of a field from `min` to `max`, and the color `halo` around a mark.
- A record with a highlight gets a larger sign, and a line of the color `accent` around it.
- `signReach` gives the radius of a sign with its line. Give it to the field `clear` of a label.
- The pick of a field gives the mark. `fieldValue` reads the value of a cell.
- `createArcs` draws each link as an arc at all times. An arc is pale at its start and strong at its end. The option `style` gives a `solid`, `dashed` or `dotted` line.
- The content draws the marks in the space of the stage. `transformMarks` moves the marks of a different space into it.

### Nodes and edges as cubes

`createCubes` draws each node as a cube, and each edge as a row of small cubes. The marks are the marks of `createMarkers`, so a page changes the form and keeps its data.

```ts
import { createLabels } from "@mark1russell7/visuals/labels";
import { createCubes } from "@mark1russell7/visuals/markers";
import type { Mark } from "@mark1russell7/visuals/marks";
import { stackContents } from "@mark1russell7/visuals/three";

const box = document.querySelector<HTMLElement>("#graph")!;
const marks: readonly Mark[] = [
  { type: "point", record: "a", kind: "node", level: "ok", label: "Orders", frame: { at: { x: 0, y: 0, z: 0 }, out: { x: 0, y: 1, z: 0 } } },
  { type: "point", record: "b", kind: "node", level: "near", label: "Payment", frame: { at: { x: 4, y: 0, z: 0 }, out: { x: 0, y: 1, z: 0 } } },
  { type: "link", record: "a-b", kind: "edge", level: "ok", label: "Orders to Payment", from: { record: "a", at: { x: 0, y: 0.25, z: 0 } }, to: { record: "b", at: { x: 4, y: 0.25, z: 0 } } },
];
const cubes = createCubes(marks, { size: 0.5 });
const names = createLabels(box, { labels: cubes.forms.map(({ mark, anchor }) => ({ record: mark.record, at: anchor, text: mark.label })) });
const content = stackContents([cubes, names]);
```

- A pick gives the same mark as `createMarkers`. The space between the cubes of an edge belongs to the edge.
- The sides of a node have the sign of its level, so the color is not the only signal.
- `cubeForms` of `/marks` gives the same cubes as plain data, with no three.js.

## The marks of a capacity

The entry `/capacity` has five marks for a computer and its work, or for a different thing with a capacity. Each mark is plain data with a record name, a kind, a level and a label, as each mark of the entry `/marks`.

| Mark | Data | Picture |
| --- | --- | --- |
| `block` | A box, a capacity, and the amounts that are used and held | One stack of three parts: used, held and free, with a gap of 2 pixels |
| `slots` | A grid of cells, each used, held or free | One cell for each place |
| `dial` | A value from 0 to 1, and a limit when there is one | A ring with a fill, a needle and a limit mark |
| `belt` | A path, a speed, and items with the time at which each enters | Items that move from the first point to the last point |
| `beam` | Two ends, a width and a rate | A line with pulses that go from one end to the other end |

```ts
import { beltPlaces, blockFill, capacityText, checkCapacity, drawCapacity, type BeltMark, type BlockMark, type CapacityColors } from "@mark1russell7/visuals/capacity";

const up = { x: 0, y: 1, z: 0 };
const memory: BlockMark = {
  type: "block",
  record: "computer-1:memory",
  kind: "memory",
  level: "ok",
  label: "Memory",
  frame: { at: { x: 0, y: 0, z: 0 }, out: up }, // the center of the base, and the direction in which the stack grows
  across: { x: 1, y: 0, z: 0 },
  width: 1,
  depth: 1,
  height: 2,
  capacity: 32,
  used: 12,
  held: 4,
  unit: "GB",
};
const queue: BeltMark = {
  type: "belt",
  record: "queue",
  kind: "queue",
  level: "near",
  label: "Queue",
  path: [
    { at: { x: 2, y: 0, z: 0 }, out: up },
    { at: { x: 6, y: 0, z: 0 }, out: up },
  ],
  width: 0.5,
  speed: 2,
  items: [
    { id: "job-1", enter: 0 },
    { id: "job-2", enter: 1 },
  ],
};

checkCapacity([memory, queue]); // => []: the list has no fault
blockFill(memory).free; // => 16
beltPlaces(queue, 1.5).map(({ item, distance }) => [item.id, distance]); // => [["job-1", 3], ["job-2", 1]]
capacityText(memory).state; // => "12 GB used, 4 GB held, 16 GB free of 32 GB"

const colors: CapacityColors = {
  levels: { unknown: "#55677a", ok: "#1f5fa8", near: "#c9740a", over: "#b81d3a" },
  held: "#7a5aa8",
  free: "#6b7280",
  track: "#c3c7cd",
  accent: "#16181d",
};
// The flat picture, for a list on a phone or for a page with no WebGL 2.
const { svg } = drawCapacity(memory, colors, { width: 280 });
```

- The time is an input in seconds, and the model reads no clock. The same time always gives the same picture.
- An item enters a belt at its time `enter`. It leaves at the time of `beltLeave`: its start, and the length of the path divided by the speed.
- A block with more in it than its capacity has no free part. Its text tells the amount that is too much.
- A picture shows 8 pulses for each second at most. The text of a beam gives its real rate.
- `slotStates` makes the cells of a grid from counts. `transformCapacity` gives the marks in a different space.
- `checkCapacity` gives the faults of a list, as `checkMarks` does. Use it as a gate in the tests of a producer.
- `drawCapacity` gives the SVG as a text, its size and the words in it. The option `words` replaces the English words.

No state is in the color alone:

- The sign of each level has its own shape, and the picture has the word of the level.
- In the flat picture, a used part is solid, a held part has a hatch, and a free part has only its line.
- On a stage, a held part is thinner than a used part, and a free part is clear. A used cell of a grid is tall, and a free cell is flat.

## Things that move along links

A token is a thing that moves along a path of links, for example a packet or a request. Its place is a function of the time only. Thus a flat picture, a picture in space and a line of text show the same instant.

```ts
import { drawTokens, tokenLine } from "@mark1russell7/visuals/capacity";
import { createArcs, createTokens } from "@mark1russell7/visuals/markers";
import { checkTokens, tokenHops, tokenLink, tokenPlace, tokenSpan, tokenTimes, type TokenMark } from "@mark1russell7/visuals/marks";

const way = [tokenLink(toSwitch, { arc: "solid" }), tokenLink(toHost, { arc: "solid" })]; // two marks of the type `link`
const packet: TokenMark = { type: "token", record: "packet-1", kind: "packet", level: "ok", label: "Packet 1", hops: tokenHops(way, { start: 0, speed: 2, wait: 0.5 }) };

checkTokens([packet]); // => []: the token has no fault
tokenPlace(packet, 1.2); // its point, its direction, its link and the complete part of the link
tokenLine(packet, 1.2); // => "Packet 1: 40% of to-switch. OK."

const flat = drawTokens([packet], 1.2, { colors, to: (at) => ({ x: at.x * 40, y: at.z * 40 }) }); // a group for your SVG
const tokens = createTokens([packet]); // for `stackContents`, after `createArcs([toSwitch, toHost])`
createScrubber(box, { replay: replayOf(tokenSpan([packet])), times: tokenTimes([packet]), onChange: ({ at }) => tokens.setTime(at) });
```

- Give a start and a speed, or the two times of each hop. The time and the speed are in the unit of the page.
- Between two hops, a token waits at the end of the first hop. Before its first hop and after its last hop, it is not in the picture.
- The form of a token tells its level. In space it is a ball, a pyramid, a cube or a ring. The flat picture uses the sign of the level.
- A token has a smallest size in pixels, so a person sees it from far. The pointer finds it also near its edge.
- The option `clock` moves the tokens with no scrubber. For a person who asks for less motion, the tokens move only with `setTime`.
- `to` of `drawTokens` also gets the link and the part. A flat picture with its own routes puts the token on them.

## One record for a part in 2D and in 3D

A part mark is a part of a system with a state and ports, for example a switch of a network. The flat form and the form in space use the same record.

```ts
import { drawPart, partBlock } from "@mark1russell7/visuals/capacity";
import { createCapacity } from "@mark1russell7/visuals/capacity-stage";
import { createMarkers } from "@mark1russell7/visuals/markers";
import { checkParts, partPorts, portFrame, type PartMark } from "@mark1russell7/visuals/marks";

const part: PartMark = {
  type: "part",
  record: "switch-1",
  kind: "switch",
  level: "ok",
  label: "Switch 1",
  frame: { at: { x: 0, y: 0, z: 0 }, out: up },
  across: { x: 1, y: 0, z: 0 },
  width: 2,
  depth: 1,
  height: 0.5,
  state: "on", // "on", "waits" or "off"
  ports: [{ id: "uplink", side: "back", at: 0.5, level: "ok", label: "Uplink" }],
};
checkParts([part]); // => []: the part has no fault
const flat = drawPart(part, colors); // the plan as SVG, and the point of each port
const solid = [createCapacity([partBlock(part)]), createMarkers(partPorts(part))]; // for `stackContents`
```

- The plan looks from above, and the front is at the bottom. Each port has the same place in the two forms.
- A part that is on is solid. A part that waits has a hatch in the plan and is thin in space. A part that is off has only its line, or a clear box.
- `portFrame` gives the end of a beam or of a link. A beam between two ports shows the traffic with moving pulses.

A diagram with many nodes has no space for a plan. `drawPartChip` draws the small form of the same record: a box with a glyph, the name and the sign of the level.

```ts
import { drawPartChip } from "@mark1russell7/visuals/capacity";

const { svg, line } = drawPartChip(part, "switch", colors, { x: 40, y: 16, width: 96, height: 48 });
```

- `svg` is a group for the SVG of the page. `line` is its text for a screen reader.
- `PART_GLYPHS` has the 14 glyphs, for example `core`, `ring`, `queue`, `port` and `cable`.
- The line of the box is full for a part that is on. It has long dashes for a part that waits, and dots for a part that is off.
- A long name gets shorter in the box, and the title has the full name.

## The lenses of a system

A lens is one visual of a part of a system. It has named knobs, a pure model and its lanes. A lane tells when one level of the system finds a fault. A level can also recover from it, or get no sign of it.

```ts
import { quantity } from "@mark1russell7/quantity";
import { bandOf, createLensLanes, lanesOf, lensCoverage, type Lens, type LensStack } from "@mark1russell7/visuals/lens";
import { createLensStack } from "@mark1russell7/visuals/lens-stage";
import "@mark1russell7/visuals/charts.css";
import "@mark1russell7/visuals/lens.css";

interface Settings {
  readonly limit: number;
}
const program: Lens<Settings> = {
  id: "program",
  names: { title: "The program", label: "Program", short: "Prog", term: null },
  knobs: ["limit"],
  lanes: ({ limit }) => [
    { id: "program", verdict: "detects", band: bandOf(quantity(limit, "s")), summary: "The limit ends.", facts: [], marks: [], measured: [], warning: null },
  ],
};
const lanes = lanesOf([program], { limit: 5 });

const timeline = createLensLanes(document.querySelector("#lanes")!, {
  label: "A cut wire",
  lanes,
  names: () => program.names,
  fault: { label: "The wire is out", end: null },
  onTime: (time) => {
    content.setTime(time);
    stage?.refresh();
  },
});

const stack: LensStack = {
  hosts: [{ id: "client", label: "Client" }, { id: "server", label: "Server" }],
  levels: [{ id: "link", label: "Link" }, { id: "program", label: "Program" }],
  lanes: { program: { host: "client", level: "program" } },
  wires: [{ id: "wire", label: "the wire", from: { host: "client", level: "link" }, to: { host: "server", level: "link" }, cut: true }],
};
const content = createLensStack(stack, lanes, { place: timeline.axis().place }); // for createStage
```

- Each time is a quantity with a unit. `say` prints a time in a unit that suits its size.
- `createLensLanes` draws one row for each lane: its band, its events and its measured medians. The slider moves the time, and a table has each time as text.
- `createLensStack` draws each level of each host as a plane. A plane fills until its lane has an answer. A sign tells the state, so the color is not the only source.
- The record of a plane is the name of its lane. Thus the timeline and the stage share one selection.
- `lensToken` makes a request that goes through the stack. With `lost`, it ends on the wire. `lensLabels` gives the names for `createLabels`.
- `sequence` puts the stages of one story on one timeline. A stage starts when the stage before it passes.
- `controlsOf` gives each knob one time for a page of many lenses.
- `lensCoverage` counts the parts of a catalog that have a lens, for each level, and names each gap. A lens that goes away opens its gap again.
- `lensSources` counts the three sources of a lens: the computed bands, the measured medians and the facts of a diagnosis. `withDiagnosis` adds these facts.
- The package has no list of levels. The page gives its levels, for example the layers of a network.
- A host of components mounts the same two pictures from rows: `mountLens` of `/scenes/lens` and `mountLensLanes` of `/scenes/lens-lanes`.
- `checkLensStack` finds a lane, a wire or a level with an unknown name. Use it in a test of the page.

## The marks of a capacity on a stage

```ts
import { fitView } from "@mark1russell7/visuals";
import { capacitySigns, capacityView, type CapacityMark } from "@mark1russell7/visuals/capacity";
import { createCapacity, type CapacityTheme } from "@mark1russell7/visuals/capacity-stage";
import { createMarkers, type MarkersTheme } from "@mark1russell7/visuals/markers";
import type { Mark } from "@mark1russell7/visuals/marks";
import { createStage, stackContents } from "@mark1russell7/visuals/three";

const marks = [memory, queue];
const theme: CapacityTheme & MarkersTheme = { ...colors, sky: "#ffffff", ground: "#808080", halo: "#ffffff", field: ["#eef4f1", "#1d7f69"] };
const start = performance.now();
const capacity = createCapacity(marks, { clock: () => (performance.now() - start) / 1000 });

const stage = createStage<CapacityMark | Mark, CapacityTheme & MarkersTheme>(box, {
  // The signs give the shape of each level.
  content: stackContents<CapacityMark | Mark, CapacityTheme & MarkersTheme>([capacity, createMarkers(capacitySigns(marks))]),
  theme,
  label: "A computer and its queue",
  views: { home: fitView({ polar: 1, azimuth: 0.5 }), queue: capacityView([queue], { polar: 0.9, azimuth: 0 }) },
  home: "home",
  onSelect: (mark) => console.log(mark?.record),
});

// New values in the same picture.
capacity.setMarks([{ ...memory, used: 20 }, queue]);
stage?.refresh();
```

- The option `clock` gives the time of each picture. The stage makes the next picture while an item or a pulse moves.
- With no clock, `setTime` sets the time. Use it for a replay, then start `refresh` of the stage.
- For a person who asks for less motion, the stage starts no picture by itself. Each picture then shows the places of its time.
- The stage sets the light and the dark theme with `setTheme`. The flat picture takes the same record of colors.
- A pick gives the mark and its distance. A record with a highlight gets a line around it in the color `accent`.
- `show` hides the marks of a kind, and `capacityView` makes a view of some marks only.
- The gap of a block is 2 pixels at each distance. The content calculates the blocks again only when the camera moves.
- With `glow` of the theme, each beam is a lit tube in the color of its level, and its pulses are pale.
- `tubeHalo(strength)` of the root entry gives the value of `glow`. Give a light page no `glow`.

### Lanes and gates

`lanePaths` gives a path for each lane of a queue. The lanes start side by side, and each lane goes to its target with no crossing. `beltGate` puts a closed gate at the end of a belt.

```ts
import { beltGate, lanePaths } from "@mark1russell7/visuals/capacity";

const lanes = lanePaths([{ record: "team-a", to: 12 }, { record: "team-b", to: 3 }, { record: "team-c" }], { tail: 0, bend: 10, turned: 20, end: 24 });
const belts = lanes.map(({ record, path }) => ({ ...queue, record, path }));
const gate = beltGate(belts[0] ?? queue, { record: "gate", kind: "gate", level: "over", label: "Closed", height: 1, thickness: 0.1 });
```

- The lanes with no target are at the left. The other lanes have the sequence of their targets.
- Lanes with one target end side by side, with a smallest distance.
- Use `slots` for the places at the end of a lane, and `slabContent` for a board of boxes.

### Boxes in boxes

A computer holds virtual machines, and a virtual machine holds jobs. `nestBox` gives the box of each of them in the box of its parent, and `createNest` draws them as clear glass.

```ts
import { flatNest, nestBox, nestMark, nestParents } from "@mark1russell7/visuals/capacity";
import { createNest } from "@mark1russell7/visuals/capacity-stage";

const host = nestBox(
  { record: "computer-1", size: 64, children: [{ record: "vm-1", size: 32, children: [{ record: "job-1", size: 8 }] }, { record: "vm-2", size: 16 }] },
  { x: 0, z: 0, w: 4, d: 2, h: 2 },
);
const boxes = flatNest([host]); // each box before the boxes in it
const nest = createNest(
  boxes.map((box) => nestMark(box, { kind: "box", level: "ok", label: box.record })),
  nestParents([host]),
);
```

- The length of a box is its part of the size of its parent, and `part` is its part of the height.
- A box is always in its parent, with a margin, and two boxes in one parent do not touch. A small box keeps a smallest size.
- The pick gives the deepest box below the pointer, and not the glass around it. `deepestNested` has the rule with no stage.

### Boxes that open at a zoom

A picture with each computer, each machine and each job has too many boxes for one screen. With `/zoom`, a box shows its parts only when it is large on the screen.

```ts
import { nestBox } from "@mark1russell7/visuals/capacity";
import { aimRects, createPictureStage } from "@mark1russell7/visuals/graph";
import { createZoomPicture, zoomRect, type ZoomColors, type ZoomOptions } from "@mark1russell7/visuals/zoom";
import { createZoomNest } from "@mark1russell7/visuals/zoom-stage";

const computer = nestBox({ record: "computer-1", size: 64, children: [{ record: "vm-1", size: 32, children: [{ record: "job-1", size: 8 }] }] }, { x: 0, z: 0, w: 4, d: 2, h: 2 }, { margin: 0.1 });
const options: ZoomOptions = { item: (record) => ({ label: record }), onOpen: (open) => console.log([...open]) };
const colors: ZoomColors = { levels: { unknown: "#6b7280", ok: "#1f5fa8", near: "#d9662f", over: "#c62f2f" }, accent: "#f2b705", ink: "#1c1c1a", surface: "#ffffff" };

const flat = createPictureStage(document.querySelector<HTMLElement>("#computers")!, {
  content: createZoomPicture([computer], options),
  theme: colors,
  label: "The computers",
  limits: { min: 1, max: 5000 },
});
flat?.setView(aimRects([zoomRect(computer.children[0]!)], { least: 1 })); // go in: the machine opens
const nest = createZoomNest([computer], options); // the same boxes for a stage
```

- A box opens at 200 pixels and closes below 170 pixels, so a small move of the camera does not open and close it again and again. `thresholds` changes the two sizes. A picture with a short side below 480 pixels has smaller sizes.
- The parts grow from the middle of the box, and its name goes to the top. A person who asks for less motion gets no move.
- The size on a flat picture is the side of the square with the same area. A box that fills the picture on one axis also opens. On a stage, the size is the side of the cube with the same volume.
- The parts of a closed box cost nothing: the picture does not have them, and the pointer does not find them.
- A pick has the way to the box in `path`. `zoomPath` gives the boxes of the same way, for a line of names that goes back out.
- `openBoxes` has the rule with no picture, and `createZoomLevels` has the rule with its time.
- For names on a stage, put `createLabels` after the nest in `stackContents`. Then `onOpen` tells which names to show.

### A scene in a bubble

A bubble is a ball of clear glass with a flat floor, and it holds a live scene of its own. A person flies into it, and a scene in a bubble can have more bubbles.

```ts
import { fitView } from "@mark1russell7/visuals";
import { bubbleAbove, type BubbleSource } from "@mark1russell7/visuals/bubble";
import { createBubbleStage, type BubbleScene, type BubbleTheme } from "@mark1russell7/visuals/bubble-stage";
import { createCubes, type CubesTheme } from "@mark1russell7/visuals/markers";
import type { Mark, PointMark } from "@mark1russell7/visuals/marks";

type Theme = BubbleTheme & CubesTheme;
const node = (record: string, x: number): PointMark => ({ type: "point", record, kind: "part", level: "ok", label: record, frame: { at: { x, y: 0, z: 0 }, out: { x: 0, y: 1, z: 0 } } });
const documents: Record<string, readonly Mark[]> = { shop: [node("page", 0), node("orders", 4)], orders: [node("take", 0), node("pack", 2), node("send", 4)] };
const watches = new Set<() => void>();
const graph: BubbleSource<BubbleScene<Mark, Theme>> = {
  scene(id) {
    const marks = documents[id];
    if (marks === undefined) return undefined;
    const bubbles = id === "shop" ? [{ record: "in-orders", label: "The orders", center: bubbleAbove({ x: 4, y: 0.5, z: 0 }, 1), radius: 1, content: { kind: "graph", id: "orders" } }] : [];
    return { content: createCubes(marks, { size: 0.5 }), bubbles, home: fitView({ polar: 1.1, azimuth: 0.4 }) };
  },
  watch(_id, changed) {
    watches.add(changed);
    return () => watches.delete(changed);
  },
};

const theme: Theme = { sky: "#ffffff", ground: "#808080", levels: { unknown: "#6b7280", ok: "#1f5fa8", near: "#d9662f", over: "#c62f2f" }, halo: "#ffffff", accent: "#1c1c1a", bubble: { glass: "#1f5fbf", floor: "#e6e3da", accent: "#1c1c1a" } };
const bubbles = createBubbleStage<Mark, Theme>(document.querySelector<HTMLElement>("#shop")!, {
  sources: { graph },
  root: { kind: "graph", id: "shop" },
  rootLabel: "The shop",
  nav: document.querySelector<HTMLElement>("#trail")!,
  theme,
  label: "The parts of a shop",
  onSelect: (mark, trail) => console.log(mark?.record, trail),
});
bubbles?.open("in-orders"); // fly in, as a tap on the glass does
documents["orders"] = [...documents["orders"]!, node("pay", 6)];
for (const changed of watches) changed(); // the bubble shows the new document
```

- The content of a bubble is a reference: a kind and an id. The page gives one source for each kind, for example a graph or a 3D object, so a document can store the reference.
- A source gives a new scene for each call after a change. Each bubble needs a scene with a content of its own, also when two bubbles have the same reference.
- A tap on the glass or `Enter` flies in. `Escape` or a name of the line in `nav` flies back. A tap on a record gives the same value to `onSelect` at each level.
- A person who asks for less motion gets no flight.
- A bubble has its live content when its diameter is 140 pixels or more. Below 120 pixels it has a picture of the content. `thresholds` changes the two sizes, and `most` changes the count of the live bubbles.
- A picture with a short side below 480 pixels has smaller sizes.
- `openBubble`, `backBubble`, `trailText` and `readTrail` of `/bubble` are the way as data, for example for the address of a page. Back after open gives the start again.
- A bubble with no scene shows its glass and its floor, and `onFault` gets the cause.
- The first scene stays in the picture when its source has none after a change. Then `onFault` gets the cause with no bubble.
- The names of `createLabels` lie on the page, so show only the names of the open scene. `onTrail` tells which scene is open.
- With `telemetry`, each flight gives a span and a point of `visuals.bubble.flights`. Each fault gives a point of `visuals.bubble.faults` and a log record.

### A guided tour of a picture

A large picture has too much for a first look. With `/tour`, a card takes the reader from stop to stop, and the page moves the camera, the selection and the time.

```ts
import { createTour, type TourStop } from "@mark1russell7/visuals/tour";
import "@mark1russell7/visuals/charts.css";
import "@mark1russell7/visuals/tour.css";

interface Stop extends TourStop {
  readonly view: string; // the fields of the page
  readonly record?: string;
}
const stops: readonly Stop[] = [
  { id: "all", title: "Two computers", text: "Each plane is one level of a computer.", view: "all" },
  { id: "wire", title: "The wire goes out", text: "The network card finds it first.", view: "wire", record: "link" },
];
createTour<Stop>(document.querySelector<HTMLElement>("#tour")!, {
  label: "A tour of one fault",
  stops,
  onStop: ({ view, record }) => {
    stage.setView(view); // with less motion, the stage moves with no animation
    stage.select(record);
  },
  onClose: () => document.querySelector<HTMLButtonElement>("#start-tour")!.focus(),
});
```

- The reader goes with the buttons, or with the arrow keys and `Home` while a button has the focus. `Escape` closes the tour.
- The button Play goes to the next stop after 8 seconds. `interval` changes the time. A tour out of view waits.
- `checkTour` finds a stop with no title or text, and two stops with one id. Use it in a test of the page.
- An error of `onStop` stops the tour, and the tour shows it in words.

## A board of slabs

A board shows the boxes of a nested layout as slabs. Each box is one level above its parent. A stack of cubes on a box shows a count of items: one cube for each item.

```ts
import { SLAB_ANGLES, drawStill, slabViews, stackOverlaps, type SlabBoard } from "@mark1russell7/visuals/slabs";
import { createStage, slabContent } from "@mark1russell7/visuals/three";

const board: SlabBoard = {
  bounds: { width: 400, height: 300 },
  boxes: [
    { id: "root", depth: 0, x: 0, y: 0, w: 400, h: 300 },
    { id: "a", depth: 1, x: 24, y: 24, w: 180, h: 120 },
  ],
  stacks: { root: ["one", "two"], a: ["three"] },
};

// The probe: an empty list tells that no stack cuts into a child box.
console.log(stackOverlaps(board));

const tall = box.clientWidth < box.clientHeight;
const stage = createStage(box, {
  content: slabContent(board, { height: () => box.clientHeight }),
  theme: { sky: "#ffffff", ground: "#808080", levels: ["#ecece8", "#e0e0db", "#d2d2cc"], stack: "#2346c4", hover: "#c9740a", pick: "#b81d3a" },
  label: "A board with a stack of cubes on each box",
  views: slabViews(tall),
  home: "tilt",
  onSelect: (pick) => console.log(pick?.box.id, pick?.items.length),
});

// A page with no WebGL 2 shows the still. The still needs no browser, so a build can write it to a file.
const still = drawStill(board, tall ? SLAB_ANGLES.tall : SLAB_ANGLES.wide, colors);
```

- The layout holds the children of a box in from its top-left corner. So the band at the north edge of each box stays free.
- Each stack stands at the east end of that band. `stackOverlaps` is the probe: it gives each stack that cuts into a child box.
- All stacks start on the top of the deepest slab, so their tops compare. A plinth in the tone of its box lifts each stack.
- `SLAB_METRICS` gives the heights and the footprint of a stack. Give other `metrics` for a layout with a different band.
- The tone of a slab is its depth. `toneOf` gives a different tone, for example by the kind of the box. Use the same `toneOf` in the still and on the stage.
- A ray within `STACK_PICK_RADIUS` pixels of the axis of a stack picks the stack, because a thin stack is hard to hit. The record of a pick is the id of the box.
- On a tall screen, `slabViews` turns the board upright, so its long side goes down the screen. The stills use the same angles.
- A still has the colors of one theme, because a picture of a page cannot see the theme of the page. Draw one still for each theme.
- In a still, each stack rises from its plinth one time when the picture loads. With reduced motion, the stacks do not move.
- `stackOrder` gives the order of the stacks for the keys of a page: the tallest stack first, then by the label of its box.

## A terrain of values

A terrain shows the values of many rows over the same steps, for example the memory of each job over a morning. Each row is a ridge, and each value is a block with its height.

```ts
import { checkTerrain, drawTerrain, terrainOf, terrainText, type TerrainData } from "@mark1russell7/visuals/terrain";
import { slabViews } from "@mark1russell7/visuals/slabs";
import { createStage, terrainContent } from "@mark1russell7/visuals/three";

const data: TerrainData = {
  unit: "GB",
  rows: [{ id: "build", label: "Build", limit: 8 }, { id: "index", label: "Index", limit: 4 }],
  columns: [{ id: 9, label: "09:00" }, { id: 10, label: "10:00" }],
  cells: [{ row: "build", column: 9, value: 5 }, { row: "build", column: 10, value: 7.6 }, { row: "index", column: 10, value: 4.8 }],
};
const colors = { steps: ["#dbe4ff", "#8da2f0", "#2346c4"], near: "#c9740a", over: "#b81d3a", plate: "#d2d2cc", limit: "#1d1d1b" } as const;

// An empty list tells that the terrain shows each value.
console.log(checkTerrain(data));

const terrain = terrainOf(data);
createStage(box, {
  content: terrainContent(terrain),
  theme: { sky: "#ffffff", ground: "#808080", ...colors, hover: "#c9740a", pick: "#b81d3a" },
  label: terrainText(terrain),
  views: slabViews(false),
  home: "tilt",
  onSelect: (pick) => console.log(pick?.ridge.label, pick?.column),
});

// A page with no WebGL 2 shows the still. The view "flat" is a heat map from above.
const still = drawTerrain(terrain, colors);
const heat = drawTerrain(terrain, colors, "flat");
```

- All ridges have one scale of the height, so a person compares two rows by their heights.
- A row with a limit has a rail at the height of the limit. A value over the limit goes above the rail, so the color is not the only sign.
- A value of `TERRAIN_NEAR` (0.9) of the limit or more is near the limit. The colors `near` and `over` are for these two levels.
- A pair with no value has no block, and the table has an empty text for it. The value 0 has a thin block on the stage.
- The rows go from the back to the front. A high ridge at the front hides the ridges behind it, so put the low rows at the front, or show the terrain from above.
- `terrainText` gives one line for each ridge, and `terrainTable` gives each value. They have all the facts of the picture.
- The scene `scene.terrain` has the names, the keys, the table and the fallback. The key `t` shows the terrain from above, and `s` shows it from the side.
- The procedure `charts.terrain` of `@procedures/visuals` gives the texts, the table and the still.

## A work graph

A work graph shows which task to end first. Each task is a block on a floor, and a higher block has more tasks that wait for it, directly or through a different task.

```ts
import { drawWorkGraph, workGraphOf, workText } from "@mark1russell7/visuals/work-graph";
import { slabViews } from "@mark1russell7/visuals/slabs";
import { createStage, workGraphContent } from "@mark1russell7/visuals/three";

// The target of an edge waits for its source.
const { graph, faults } = workGraphOf({
  nodes: [{ id: "schema", label: "Schema", state: "active" }, { id: "store", label: "Store" }, { id: "release", label: "Release" }],
  edges: [{ source: "schema", target: "store" }, { source: "store", target: "release" }],
});
const colors = { block: "#dbe4ff", route: "#6b7280", text: "#1d1d1b" };

if (graph === undefined) console.log(faults);
else {
  createStage(box, {
    content: workGraphContent(graph),
    theme: { sky: "#ffffff", ground: "#808080", ...colors, waiting: "#c9740a", hover: "#8da2f0", pick: "#2346c4" },
    label: workText(graph),
    views: slabViews(false),
    home: "tilt",
    onSelect: (task) => console.log(task?.label, task?.waiting),
  });

  // A page with no WebGL 2 shows the still. The view "flat" is the graph from above.
  const still = drawWorkGraph(graph, colors);
}
```

- The places and the routes come from the graph chart of `/charts/graph`. From above, a person sees the same picture.
- A selected task shows each task that waits for it, and each link on the way, in the color `waiting`.
- In a still, a block has its name and its count, so the height is not the only sign.
- The count has each task of the data. Leave out a task that is done, because it waits for nothing.
- A cycle is not a fault: each task of a cycle waits for each other task of it.
- A graph has 400 tasks or fewer, as `GRAPH_NODE_LIMIT` tells. A larger graph gives a fault, and the scene shows its table.
- `workText` gives one line for each task, and `workTable` gives one row. The task that the most tasks wait for is first.
- The scene `scene.work-graph` takes the shape `graph` of splay. The key `t` shows the graph from above, and `s` shows it from the side.
- The procedure `charts.workGraph` of `@procedures/visuals` gives the texts, the table and the still.

## A tower of edges

Many edges between the same two places are hard to see as single lines. This mark draws them as one glass tower with one window for each edge. A number above the tower shows the count.

```ts
import { mountEdgeTower } from "@mark1russell7/visuals/scenes/edge-tower";

const rows = {
  // The nodes with one group are at one place. A node with no group has a place of its own.
  nodes: [{ id: "web", group: "Site" }, { id: "api", group: "Site" }, { id: "db", label: "Database" }],
  edges: [
    { id: "read", label: "Read", source: "web", target: "db", color: "#1f5fa8" },
    { id: "write", label: "Write", source: "api", target: "db" },
  ],
};
const mounted = mountEdgeTower(box, {
  rows,
  props: { label: "The calls between the parts" },
  emit: (name: string, value: unknown) => console.log(name, value),
});
```

- A press on the number opens the tower into its single edges. A second press joins them again.
- A press on a window selects its edge. The scene shows its name and its two ends, and the event `pick` has the id of the edge.
- The slider of the scene goes over each window with the arrow keys. A screen reader says the edge and its two ends.
- The number is a button with the state open or closed, so the keyboard also opens a tower.
- The direction of an edge does not change its run. The windows have the sequence of the ids, so the sequence of the input does not change the picture.
- A tower has `TOWER_LIMIT` edges (200) or fewer. A larger run gives a fault, and the other runs keep their towers.
- A graph has `TOWER_PLACE_LIMIT` places and runs together (400) or fewer. For a larger graph, the scene shows its faults.
- An edge between two nodes of one place has no tower, and it gives a fault.
- All the towers of a scene have three draw calls, for each count of edges. A test holds this number.
- `drawTowers` gives the still for a page with no WebGL 2. `towerText` gives one line for each edge, and `towerTable` gives one row.
- The scene loads its own style sheet. For your own stage, `/three` has `towerContent`. The entry `/edge-tower` has `towerSceneOf`, the function that gives its input.
- Each open and each close has the span `visuals.tower.toggle` and the count `visuals.tower.toggles`.
- The procedure `charts.edgeTower` of `@procedures/visuals` gives the runs, the texts, the table and the still.

## Two scenes in one stage

`compareScenes` compares two scenes as data, record by record. It needs no browser and no `three`. `compareContents` shows the two scenes in one stage.

```ts
import { compareScenes, fitView } from "@mark1russell7/visuals";
import { compareContents, createStage } from "@mark1russell7/visuals/three";

const differences = compareScenes(oldBoxes, newBoxes, {
  record: (box) => box.id,
  points: (box) => [box.low, box.high],
  look: (box) => box.color,
});
for (const { record, change, distance } of differences) console.log(record, change, distance);

const content = compareContents(roomContent(oldBoxes), roomContent(newBoxes));
const stage = createStage(box, { content, theme, label: "The room before and after", views: { corner: fitView({ polar: 1, azimuth: 0.7 }) }, home: "corner" });

content.show("after"); // Or "before", or "both".
stage?.refresh();
```

- A change is `added`, `removed`, `moved`, `changed` or `same`. A record is `moved` when each of its points has the same step, and `distance` is the length of the step.
- A turn, a new size, a new count of parts or a new look makes a record `changed`.
- A step of `SAME_POINT` or less is no change. Give `tolerance` for a scene with a different unit.
- In the side `both`, the first scene is a ghost: it has `GHOST` of its opacity. The camera does not move at a change of the side.
- A pick finds only a record of a scene that the picture shows.

## A scene as a glTF file

`sceneGltf` gives the objects of a content as a binary file of glTF 2.0, with the end `.glb`. Many 3D programs read it.

```ts
const { sceneGltf } = await import("@mark1russell7/visuals/gltf");

const { bytes, left } = await sceneGltf(content.objects, { name: "Room" });
const file = new Blob([bytes], { type: "model/gltf-binary" });
if (left > 0) console.log(`${left} objects are not in the file.`);
```

- The file has the visible objects with the colors of the last paint. It has no lights, no camera and no HTML layer.
- One unit of the scene is 1 m in the file.
- Each instance of an instanced mesh is a mesh of its own in the file, because many programs do not read the extension for instances.
- An object with its own shader has no form in glTF, for example a sign of `/markers`. The count `left` tells how many objects the file does not have.
- Each export gives the span `visuals.gltf.export` and the metric `visuals.gltf.export.duration`. `GLTF_TELEMETRY` has the names.

## A flat picture

The entry `/graph` is for a flat picture that a person moves and zooms, for example a graph of boxes and edges.
It has a stage on a canvas, and the content for a picture of a layout.
It has the maths of its camera, its pointers and its keys too. It imports no `three`.

```ts
import { aimRects, createPictureStage, type PictureContent } from "@mark1russell7/visuals/graph";

interface Box {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

const first: Box = { id: "a", x: 0, y: 0, w: 160, h: 60 };
const boxes: readonly Box[] = [first, { id: "b", x: 240, y: 120, w: 160, h: 60 }];

// A content draws in CSS pixels. The view of the frame has the zoom and the position of the picture.
const content: PictureContent<Box, { readonly box: string; readonly selected: string }> = {
  bounds: { x: 0, y: 0, w: 400, h: 180 },
  has: (record) => boxes.some((box) => box.id === record),
  pick: ({ point }) => {
    const box = boxes.find((b) => point.x >= b.x && point.x <= b.x + b.w && point.y >= b.y && point.y <= b.y + b.h);
    return box === undefined ? undefined : { record: box.id, value: box };
  },
  draw(context, { view }, theme, highlight) {
    context.translate(view.x, view.y);
    context.scale(view.k, view.k);
    for (const box of boxes) {
      context.fillStyle = highlight(box.id) === 0 ? theme.box : theme.selected;
      context.fillRect(box.x, box.y, box.w, box.h);
    }
    return false;
  },
};

const stage = createPictureStage(document.body, {
  content,
  theme: { box: "#c8d0d8", selected: "#2f6fd0" },
  label: "Two boxes",
  views: { first: aimRects([first], { least: 0.6 }) },
  keys: { f: "first" },
  onSelect: (box) => console.log(box?.id),
});
stage?.setView("first");
```

The stage fills its container, so give the container a size. `createPictureStage` gives `undefined` when the browser gives no 2D context.

- A drag moves the picture. The wheel, two fingers and a double click change the zoom at the pointer.
- A click selects the record below the pointer, and `onSelect` gets its value. `onHover` gets the record below a mouse or a pen.
- The wheel moves the page until a person uses the picture. Set `wheel` to `always` for a picture that fills the page.
- A view is an aim: a function that gives the view for a picture and a screen.
- `aimFill` is the aim of a first view. It keeps one card whole, and it fills the free area with cards. The cards go to each edge of the area, also when the card is next to a gap.
- `aimAll` shows all of the picture, and `aimRects` shows a group of boxes. `aimReveal` moves the camera only for a selection that is out of view.
- The stage asks the aim again after a change of the size, until a person moves the picture.
- A part of the picture stays in view: `keepRect` keeps 64 pixels of it in the free area.
- A very large picture gets a smaller least zoom from `zoomLimitsFor`, so a person can show all of it.
- `setInsets` tells the stage which parts of the picture the page covers. Each view uses the free area.
- `setCovered` gives the covered parts as a list of rectangles. A name of a far view then shows between two controls.
- `stackPictureContents` makes one content from layers, for example boxes below routes below labels.
- The stage makes a picture only after a change. A content that continues to change gives true from `draw`.
- A person who asks for less motion gets each view immediately.

| Function of the stage | What it does |
| --- | --- |
| `setContent` | It shows a different content, and disposes the old content. |
| `setTheme` | It changes the colors. |
| `setView` | It moves the camera to a view: a name of the options, or an aim. |
| `setInsets` | It sets the parts of the picture that the page covers, from each edge. |
| `setCovered` | It sets the covered parts as a list of rectangles, for the names of a far view. |
| `zoomBy` | It changes the zoom by a factor at the middle of the free area, for the buttons of a page. |
| `view`, `area` | They give the view of the camera, and the free area. |
| `highlight`, `select` | They highlight records by their names, and select one record. |
| `refresh` | It makes a new picture after a change of the content. |
| `dispose` | It removes the canvas, and disposes the content. |

The maths of the camera are pure functions, so a test in Node.js uses them:

```ts
import { fitRect, freeArea, toPicture, viewBetween, zoomView } from "@mark1russell7/visuals/graph";

// A panel of the page covers 300 pixels at the right of a picture of 1000 by 600 pixels.
const area = freeArea({ width: 1000, height: 600 }, { right: 300 }); // => { x: 0, y: 0, w: 700, h: 600 }
const all = fitRect({ x: 0, y: 0, w: 1304, h: 400 }, area); // => { x: 24, y: 200, k: 0.5 }

// A zoom at the middle of the free area: the point of the picture there stays there.
const near = zoomView(all, { x: 350, y: 300 }, 2); // => { x: -302, y: 100, k: 1 }
toPicture(near, { x: 350, y: 300 }); // => { x: 652, y: 200 }
viewBetween(all, near, 0.5).k; // => 0.707: a half of the way is a half of the factor of the zoom
```

A view has the zoom `k` and the screen position of the origin of the picture. A point `p` shows at `p * k + (x, y)`.

| Function | What it gives |
| --- | --- |
| `toPicture`, `toScreen`, `rectToScreen` | The point of the picture at a screen point, and the screen position of a point or a rectangle. |
| `viewAt`, `panView`, `zoomView` | The view that shows a point at a screen point, the view after a move, and the view after a zoom at a screen point. |
| `viewTransform` | The view as the value of the CSS property `transform`, for a picture of HTML elements. |
| `wheelFactor` | The factor of the zoom for one event of a wheel, also for a pinch on a touch pad. |
| `pinchView` | The view after the two pointers of a pinch move. Each pointer keeps its point of the picture. |
| `freeArea` | The part of a picture that the page does not cover. A camera shows a selection there. |
| `fitRect` | The view that shows a rectangle in an area, as large as the area permits. |
| `zoomLimitsFor` | The limits of the zoom for a picture, with a least zoom that shows all of it. |
| `keepRect` | The view that keeps a part of a rectangle in an area, so a person cannot lose the picture. |
| `fillArea`, `aimFill` | The calculated view that keeps one rectangle whole and fills an area with cards, and its aim. |
| `filledPart` | The part of an area that the cards of a view fill, for a test of a first view. |
| `aimAll`, `aimRects`, `aimReveal` | The aims of a stage: all of the picture, a group of boxes, and a selection. |
| `stackPictureContents` | One content from a list of contents. The last content is on top. |
| `frameRects` | The view for the first rectangle of a list that the area shows at a least zoom or more. |
| `showsRect` | True when a view shows all of a rectangle in an area. |
| `revealRects` | The view that shows a selection. It is the view of the camera when the selection is in view, so the camera stays. |
| `viewBetween`, `pictureMoveAt` | A view on the way between two views, and the view at a time of a move. |
| `pointerDown`, `pointerMove`, `pointerUp`, `pointerCancel` | The pointers that are down on a picture, the view after a pointer moved, and the answer if a pointer made a click. |
| `pictureKeyAction` | The action of a key: a move of the camera, or a view by its name. |
| `createDrags`, `dragElement` | The drag of a page, and the gesture that drags one HTML element with it. |
| `navigateCanvas` | The gestures of a canvas that fills a page. |

The pointers of a picture are a value. Each event of a pointer gives the next value:

```ts
import { NO_POINTERS, UNIT_VIEW, pointerDown, pointerMove, pointerUp, toPicture } from "@mark1russell7/visuals/graph";

let pointers = NO_POINTERS;
let view = UNIT_VIEW;
const at = (event: PointerEvent) => ({ x: event.offsetX, y: event.offsetY });

canvas.addEventListener("pointerdown", (event) => {
  pointers = pointerDown(pointers, event.pointerId, at(event));
});
canvas.addEventListener("pointermove", (event) => {
  // One pointer moves the picture. Two pointers make a pinch.
  ({ pointers, view } = pointerMove(pointers, event.pointerId, at(event), view));
});
canvas.addEventListener("pointerup", (event) => {
  const up = pointerUp(pointers, event.pointerId, at(event));
  pointers = up.pointers;
  if (up.click) select(toPicture(view, at(event)));
});
```

- One pointer moves the picture, and the point of the picture below the pointer stays there. Two pointers make a pinch.
- A click is one pointer that goes up near its start. A drag and a pinch make no click.
- A finger moves more than a mouse. Give `TOUCH_CLICK_DISTANCE` to `pointerUp` for an event with the pointer type `touch`.
- An arrow key moves the camera. The keys `+` and `-` zoom at the middle of the free area, and `Home` shows the home view.
- A move between two views is a zoom at one screen point. Each point of the picture moves along a straight line, in one direction.
- The zoom of a move changes by an equal factor for each equal step, so it has one speed in the picture.
- `frameRects` gets the bounds of groups of boxes, the largest group first. It takes the first group that a person can read.
- The zoom stays in `ZOOM_LIMITS`. Each function with a zoom takes different limits as a parameter.

## The beats of a graph

The entry `/graph/rhythm` shows the beats of the boxes of a graph, for example the parts of a piece of music, or timers.
`createRhythmLayer` makes a layer, and `stackPictureContents` puts it on top of the content of the same picture.

```ts
import { createPictureContent, createPictureStage, LIGHT_PICTURE_THEME, plainLooks, stackPictureContents } from "@mark1russell7/visuals/graph";
import { createRhythmLayer, pictureRhythms } from "@mark1russell7/visuals/graph/rhythm";

// Two connected boxes with 3 and 4 beats, in a loop of 4 seconds.
const beats = { light: 3, pump: 4 };
const layer = createRhythmLayer(picture, { beats, loop: 4 });
const stage = createPictureStage(box, {
  content: stackPictureContents([createPictureContent(picture, { looks: plainLooks() }), layer]),
  theme: LIGHT_PICTURE_THEME,
  label: layer.text(),
});

// A switch of the page turns the beats off.
layer.setOn(false);
stage?.refresh();

const graph = { boxes: ["light", "pump"], routes: [{ id: "wire", source: "light", target: "pump" }], beats };
pictureRhythms(graph).routes[0]?.shared.map((time) => time.exact); // => ["0"]
```

- Each box with beats has a lane at its bottom with one dot for each beat. A dot has the second color when a route shares the beat.
- At each beat, the outline of the box has a pulse of `RHYTHM_PULSE`. A route has a light only at the beats that its two ends share.
- Each time is a fraction with no rounding, so 3 beats and 4 beats share only the start of the loop.
- A zoom to a box shows the subdivisions of its beats, and then the exact times. A box that is small on the screen has no lane.
- Between two beats, the layer asks the stage for no picture. A box out of the view asks for none.
- A person who asks for less motion sees the lanes with no pulse and no light.
- The layer has no record of its own, so a person points at the boxes and the routes below it.
- `text` gives the beats as one text. Put it in the page, because a person who does not see the canvas needs it.
- A box has 64 beats or fewer. `faults` gives the beats that the layer cannot draw, and it draws the other beats.
- The option `colors` gives the two colors for a theme. The options `logger` and `telemetry` do the same as for a chart. A pulse makes no span.
- The procedure `graph.rhythm` of `@procedures/visuals` gives the times, the shared times, the text and the faults as one JSON call.

## A canvas of HTML elements

`navigateCanvas` moves and zooms a canvas that fills a page. `dragElement` lets a person drag an element of the canvas.
The page keeps the view, for example in a signal. Thus the functions fit each framework.

```ts
import { UNIT_VIEW, createDrags, dragElement, navigateCanvas, viewTransform } from "@mark1russell7/visuals/graph/canvas";

let view = UNIT_VIEW;
let start = { x: 0, y: 0 };
const drags = createDrags(() => view);
canvas.style.transformOrigin = "0 0";

const stopCamera = navigateCanvas({
  view: () => view,
  setView: (next) => {
    view = next;
    canvas.style.transform = viewTransform(next);
  },
  limits: { min: 0.2, max: 4 },
  most: 64_000,
  dragging: () => drags.running(),
});
const stopCard = dragElement(card, {
  drags,
  onStart: () => { start = { x: place.x, y: place.y }; },
  onMove: (dx, dy) => { moveCard(start.x + dx, start.y + dy); },
  onEnd: () => { saveCard(); },
});
```

- A wheel moves the picture. With the key Control it zooms at the pointer, and with the key Shift it moves the picture from side to side.
- Two fingers move and zoom the picture. One finger does not move it, because one finger drags an element.
- A drag with the second button of the mouse moves the picture. Control and 0 give the first view.
- `limits` has the limits of the zoom, and `most` has the largest pan. A distance that is not a finite number does not move the picture.
- The move of a drag is in the units of the picture. The element stays below the pointer after a zoom or a pan during the drag.
- A page has one drag. A second finger does not start a drag, and its release does not end the drag.
- `skip` keeps the gestures of a menu. `takeWheel` and `takePinch` give the zoom to a picture with a zoom of its own.
- Set `touch-action: none` on the canvas. Without it, the browser takes the gestures of two fingers.
- Give a meter as `telemetry` to count the gestures. `visuals.camera.steps` has the steps by gesture, and `visuals.camera.drags` has the drags by end.
- The procedure `camera.move` of `@procedures/visuals` gives the view after a list of steps as one JSON call.

## The picture of a layout

`createPictureContent` makes the content of a flat stage from a picture of `@mark1russell7/layout-contract`: its boxes, its routes and its labels.
A layout engine gives the picture. The content draws the picture, and it does not change it.

```ts
import { PICTURE_SCHEMA, pathOf, type LayoutPicture } from "@mark1russell7/layout-contract";
import { LIGHT_PICTURE_THEME, createPictureContent, createPictureStage, plainLooks } from "@mark1russell7/visuals/graph";

const picture: LayoutPicture = {
  schema: PICTURE_SCHEMA,
  boxes: [
    { id: "card", x: 0, y: 0, w: 200, h: 100 },
    { id: "row", parent: "card", x: 10, y: 30, w: 180, h: 25 },
    { id: "topic", x: 300, y: 20, w: 60, h: 60, shape: { kind: "circle", cx: 30, cy: 30, r: 30 } },
  ],
  routes: [
    {
      id: "link",
      source: "row",
      target: "topic",
      path: pathOf([
        { x: 190, y: 42 },
        { x: 300, y: 50 },
      ]),
    },
  ],
  labels: [{ id: "name", box: "card", x: 10, y: 6, w: 100, h: 18, lines: ["Card"], lineHeight: 18, font: "13px sans-serif" }],
};

const content = createPictureContent(picture, { looks: plainLooks({ end: { shape: "arrow", size: 8 } }) });
const stage = createPictureStage(document.body, {
  content,
  theme: LIGHT_PICTURE_THEME,
  label: "A card and a topic",
  onSelect: (record) => console.log(record?.id),
});

// A new layout gives a new picture. The stage shows it after a refresh.
content.setPicture({ ...picture, routes: [] });
stage?.refresh();
```

- The looks give the colors, the lines and the signs of each record. `plainLooks` gives the looks of a plain picture.
- `LIGHT_PICTURE_THEME` and `DARK_PICTURE_THEME` are the themes of the plain looks.
- A look gets the state of its record: its highlight, its focus level, the zoom, and if the box has children.
- A look of `undefined` hides a record. A hidden box takes its labels with it, and a person cannot point at it.
- A box is a rectangle with round corners, a circle, an ellipse or a polygon. Its look can add a ring off its border, and small signs.
- A route is a path of lines, curves and arcs. Its look can add an arrow or a dot at each end.
- A label has the lines and the place that the layout gives. The content breaks no line.
- In `plainLooks`, a text that is too small to read becomes bars. A text below `SMALLEST_BAR_LINE` pixels goes.
- A label look with `least` keeps the height of a line on the screen in a far view. Such a text is larger about its place, on top of each other shape.
- Two such texts do not overlap. The text of a record with a highlight comes first, then the text of the larger box.
- Such a text that an edge of the free area of the view cuts moves into the area. A text that is wider than the area keeps its place.
- Such a text stays out from below the controls of a page. The stage gives the free area from its insets.
- The name of a box in view moves into the part of its box in the free area. Thus a large box keeps its name in view.
- A label look with `boxed` makes the box of the label larger around such a text. Thus the name stays in its box at each zoom.
- A person points at a box through its larger box. The larger box has the look of its box, on top of each other shape.
- In the order of such texts, a box that is larger around its name has its larger size.
- A name that moves into the free area stays in its box: the larger box is around the box at its place and the name.
- A box with no room for its larger size stays as it is, with its name at its place.
- In `plainLooks`, the name of a box with children keeps a height that a person can read, until the box is small on the screen.
- In `plainLooks`, a box with children that has a highlight keeps its name at each size.
- With the option `keepNames`, each box with no child keeps a readable name too, and the box becomes larger around it.
- At the zoom 1 or less, the lines and the signs keep their size on the screen. Above it, they grow with the boxes.
- The selected record and the records at it stay clear. Each other record has less color, and the colors change in a short time.
- `setFocus` sets the records of the focus from the page. The option `focus: "none"` stops the focus of the selection.
- A route that the looks do not show brings no box into the focus. The option `routes` of `focusOf` does the same in a test.
- A person points at the top box below the pointer. A box with no child comes before the box around it.
- The option `picks` tells which records a person can point at, for example the routes too.
- The content makes shapes only for the records in view.
- `setPicture` shows a different picture. Start `refresh` of the stage after it.
- With the option `fade` of `setPicture`, the colors change in a short time, and a new record comes into the picture. Use it for more routes between the same boxes.

A box can show an image, for example a small picture of a page. Its look gives the address of the image and its area in the box:

```ts
import { LIGHT_PICTURE_THEME, createImageStore, createPictureContent, createPictureStage, plainLooks, type PictureLooks, type PictureTheme } from "@mark1russell7/visuals/graph";

const plain = plainLooks();
// The box `card` shows an image in its top half.
const looks: PictureLooks<PictureTheme> = {
  ...plain,
  box: (box, state, theme) => {
    const look = plain.box(box, state, theme);
    if (look === undefined || box.id !== "card") return look;
    return { ...look, image: { src: "/pictures/card.png", x: 0, y: 0, w: box.w, h: box.h / 2, fit: "cover", fill: "#d3d8e3" } };
  },
};

const images = createImageStore({ onReady: () => pictured?.refresh() });
const pictured = createPictureStage(document.body, {
  content: createPictureContent(picture, { looks, images: images.get }),
  theme: LIGHT_PICTURE_THEME,
  label: "A card with an image",
});

// The page removes the stage, then the images.
pictured?.dispose();
images.dispose();
```

- The image is above the inside of its box, and below the signs of the box. Its area can have round corners.
- The fit `contain` shows all of the image in its area. The fit `cover` fills the area, and cuts the image at the edges of the area.
- `alignX` and `alignY` give the place of the image in its area, from 0 to 1. The default is the middle.
- `createImageStore` loads each image one time. Give its function `get` to the option `images` of the content.
- An image that becomes ready starts `onReady`. Start `refresh` of the stage in it.
- `loadImage` is the default loader. Its request has no credentials, so it sends no cookie of the person.
- A box whose image is not ready shows the area of the image in the color `fill`. An image whose load fails stays in that state.
- The store keeps `MOST_IMAGES` addresses. A full store removes the address that it used the longest time ago.
- The content asks only for the images of the boxes in view.
- A box that is larger around its name shows no image (`boxed` of a label look).
- `imageRect` gives the rectangle of an image in its area, for a fit and a place.

### Lines that glow

A route can look like a lit glass tube, and a title can glow. The look has no blur, so a picture of many lines stays fast.

```ts
import { DARK_TUBE_COLORS, TUBE_STRENGTH } from "@mark1russell7/visuals";
import { plainLooks, type PictureLooks, type PictureTheme } from "@mark1russell7/visuals/graph";

const plain = plainLooks();
const { line, title } = DARK_TUBE_COLORS.cyan;
const glowing: PictureLooks<PictureTheme> = {
  ...plain,
  route: (route, state, theme) => {
    const look = plain.route(route, state, theme);
    // The dashes of a current move only on a route with live work.
    const current = route.data?.["live"] === true ? { color: "#ffffff", width: 2 } : undefined;
    return look && { ...look, stroke: line, tube: { strength: TUBE_STRENGTH }, current };
  },
  label: (label, state, theme, of) => {
    const look = plain.label(label, state, theme, of);
    return look && { ...look, color: title, glow: { color: line, strength: TUBE_STRENGTH } };
  },
};
```

- A tube is a stack of strokes: a halo of three layers or fewer, the color, then a pale core. `tubeStrokes` gives the stack as data.
- The strength goes from 0 to 1. A strength of 0 gives a plain line, so a light page has the colors and no halo.
- A far view with many lines uses `halos: 1`. It then draws three strokes for each line, not five.
- A text with a line lower than `SMALLEST_GLOW_LINE` pixels on the screen stays plain.
- A current asks for a new picture after `CURRENT_STEP` milliseconds, or later for a picture that takes long. A picture with no current asks for none.
- For a person who asks for less motion, the dashes of a current stay at their first places.
- `DARK_TUBE_COLORS` and `LIGHT_TUBE_COLORS` have a contrast of 4.5 to 1 or more for a text. A color is not the only sign, so keep the dashes and the arrows of your lines.
- A content of your own can use `wait` of the frame for a slow change.

The parts of the content are pure functions. A test in Node.js examines a picture with no canvas:

```ts
import { LIGHT_PICTURE_THEME, focusOf, indexPicture, paintPicture, pickRecord, plainLooks } from "@mark1russell7/visuals/graph";

const index = indexPicture(picture);
pickRecord(index, { x: 50, y: 40 })?.id; // => "row"

// The focus of the row has the row, its card, the link and the topic.
const focus = focusOf(index, ["row"]);
const shapes = paintPicture(index, plainLooks(), LIGHT_PICTURE_THEME, { zoom: 1, highlight: () => 0, focus });
shapes.length; // => 5: the card, its name, the link, the row and the topic
```

| Function | What it gives |
| --- | --- |
| `indexPicture` | The tables of a picture: each record by its id, the children of each box, and the routes and the labels of each record. |
| `focusOf`, `boxFocus`, `routeFocus` | The focus of a list of records, and the focus level of a box or a route. `FOCUS_OPACITY` has the color share of each level. |
| `pickRecord`, `boxDistance` | The record at a point of the picture, and the distance from a point to the shape of a box. |
| `routeLine` | The path of a route as a line of points, with its bounds. |
| `plainLooks`, `lookUnit` | The looks of a plain picture, and the size of one unit of a look at a zoom. |
| `paintPicture` | The paint list of a picture: its shapes as plain data, in the order of the paint. |
| `drawShapes`, `imageRect` | The drawing of a paint list on a 2D context, in the view of a camera, and the rectangle of an image in its area. |
| `createImageStore`, `loadImage` | The images of a picture by their addresses, and the load of one image with no credentials. |
| `recordKey`, `boxState`, `routeState` | The key of a record for the function `fade` of a paint, and the state of a record for its look. |

## A fan

The entry `/charts` has the flat charts of a page. A page with no 3D picture loads it, and it imports no three.js.
Its first chart is the fan: a forecast of one quantity, with the ranges of its possible paths.

```ts
import { checkFan, createFan, fanTable, type Fan } from "@mark1russell7/visuals/charts";
import "@mark1russell7/visuals/charts.css";

// The jobs in a queue in the next 3 minutes: the percentiles 10, 50 and 90 of many runs, and the real path until now.
const fan: Fan = {
  levels: [0.1, 0.5, 0.9],
  steps: [
    { x: 0, values: [14, 14, 14] },
    { x: 1, values: [13, 15, 17] },
    { x: 2, values: [12, 16, 19] },
    { x: 3, values: [11, 16, 21] },
  ],
  lines: [
    {
      name: "Real path",
      points: [
        { x: 0, y: 14 },
        { x: 1, y: 16 },
      ],
    },
  ],
};

checkFan(fan); // => []

const format = { x: (minute: number) => `+${String(minute)} min` };
const chart = createFan(document.body, {
  label: "The jobs in the queue in the next 3 minutes",
  fan,
  format,
  zero: true,
  // A count: the axis does not start below 0, and each tick is a whole number.
  floor: 0,
  whole: true,
  // The name of the band in the legend and in the readout: "8 of 10 runs".
  words: { band: (low, high) => `${String(Math.round((high - low) * 10))} of 10 runs` },
});

fanTable(fan, format).rows[1]; // => ["+1 min", "13", "15", "17", "16"]

// The real path grows. The chart draws only the lines again, and each other part stays.
chart.setLine(0, [...fan.lines![0]!.points, { x: 2, y: 17 }]);

// After new data, the chart draws the new fan and keeps its look.
chart.setFan({ ...fan, lines: [] });
```

- A fan has an odd count of levels. The level in the middle is the middle line, and each pair around it is one band.
- The fan counts no quantile. A producer counts the quantiles of its paths, for example with `@mark1russell7/rigor-statistics`.
- A fan has two lines or fewer on top. Thus the chart has three colors or fewer, and each person tells them apart.
- `checkFan` gives the faults of a fan as data. The chart shows the first fault as a text, and it draws no picture.
- The option `logger` gets one warning for each fault of new data, and `telemetry` gives a span and the metrics of each draw. With no `logger`, the warnings go to otel-ts in Node, and nowhere in a browser.
- The procedure `charts.fan` of `@procedures/visuals` gives the texts, the table, the picture and the faults as one JSON call.
- The chart has a legend, the picture, and a readout of the values at the chosen step.
- A pointer chooses the step that is nearest to it. A thin line shows the step, with a dot on each line of the chart.
- The chart has an `input` of the type `range`. A keyboard and a screen reader go through the steps with it.
- The key `Escape` removes the chosen step. Each step has one text for a screen reader, which `fanText` gives.
- `onStep` gets each step that a person chooses, and `setStep` sets the step from the page. Two charts thus show one step.
- A click or a tap in the picture keeps its step in the readout. The arrow keys then continue from that step.
- The step stays until the key `Escape`, or until the focus goes to a different part of the page.
- `floor` is the lowest value that the quantity can have. The axis of the values does not start below it.
- With `whole`, each tick of that axis is a whole number. Use `floor: 0` and `whole` for a count.
- `setFan` sets new data. Its second parameter changes the name, the texts of the numbers and the options of the axes.
- `setLine` sets the points of one line, for a line that grows while a person looks at the chart.
- The chart then draws only the lines again when the two axes stay. `fanLinePicture` is the pure function of that step.
- `fanTable` gives the values as rows of texts. A page shows them as the table view of the chart.
- `fanPicture` gives the geometry of the picture as plain data, with no browser. A test in Node.js examines it.
- The words of the chart are English. The option `words` gives the words of a different language.
- A band has the names of its two levels, for example "p10 to p90". The word `band` gives it a different name.
- The chart writes no inline style and no inline script, so it works under a strict content security policy.

## Lanes

The second chart of the entry `/charts` is the lanes: the work that holds a resource through time.
Each lane is one resource, and each bar is one piece of work on it.

```ts
import { checkLanes, createLanes, laneOver, lanesTable, type Lanes } from "@mark1russell7/visuals/charts/lanes";
import "@mark1russell7/visuals/charts.css";

// The memory that each job holds on one host, in minutes. The present is the minute 60.
const lanes: Lanes = {
  groups: ["Build", "Test"],
  now: 60,
  lanes: [
    {
      name: "Memory",
      capacity: 16,
      bars: [
        { name: "Build web", start: 30, end: 70, size: 8 },
        { name: "Test web", start: 50, end: 95, size: 4, group: 1 },
        // The two planned bars did not start. The chart shows each of them as a ghost.
        { name: "Build docs", start: 70, end: 105, size: 6, planned: true },
        { name: "Build api", start: 80, end: 90, size: 8, planned: true },
      ],
    },
  ],
};

checkLanes(lanes); // => []

// From the minute 80 to the minute 90, the plan holds 18 GB of the 16 GB of the host.
laneOver(lanes.lanes[0]!); // => [{ from: 80, to: 90 }]

const format = { y: (size: number) => `${String(size)} GB` };
const chart = createLanes(document.body, {
  label: "The memory of a build host, in GB",
  lanes,
  format,
});

lanesTable(lanes, format).rows[2]; // => ["Memory", "Build docs", "Build", "70", "105", "6 GB", "Planned"]

// After new data, the chart draws the new lanes and keeps its look.
chart.setLanes({ ...lanes, now: 75 });

// A pool of workers with live data. Each bar has an id, a used part and a kind. The pool grows at the minute 40.
chart.setLanes(
  {
    now: 60,
    from: 0,
    to: 120,
    markers: [{ name: "Release", time: 95 }],
    lanes: [
      {
        name: "Workers",
        capacity: 6,
        capacitySteps: [{ time: 40, capacity: 10 }],
        bars: [{ id: "job-7", name: "Browser tests", start: 40, end: 85, size: 4, used: 2.5 }],
      },
    ],
  },
  { format: { y: String } },
);
chart.setBar("job-7");
```

- The chart plans nothing. A producer gives the bars that started, and the bars of its plan with `planned: true`.
- Each lane has its own axis of the sizes, in its own unit. All lanes have one axis of the time.
- A bar has the height of its size. Bars of the same time are one above the other, and `laneStack` gives their bases.
- A bar keeps one base for all its time. A bar that runs does not move when a plan changes.
- With `now`, the picture has a line at the present. A bar is solid before the line and a ghost after it.
- A bar that ended is solid at each width. A bar with almost no width gets a width of one pixel.
- A lane with a `capacity` has a dashed line there. A hatch shows each span in which the bars hold more.
- `laneOver` gives those spans as data. It counts the planned bars, so a span after the present tells that the plan does not fit.
- The head of a lane tells its load at the present: the sum of the bars that run.
- A chart has nine groups or fewer. Each group has one of three colors and one of three patterns: full, stripes or dots.
  The legend names each group. A fourth color is not different enough for each person, so the fourth group has the first color with stripes.
- A bar with `used` shows the part that the work uses in the full color. The part that it holds and does not use has less color.
- `capacitySteps` changes the capacity of a lane at a time. The dashed line has a step there, and `laneCapacity` gives the value at a time.
- Each item of `markers` is a line with dots and a name at one time. A marker out of the picture has no line.
- Give each bar an `id` for live data. After `setLanes`, that bar keeps its element, its place in the lane and the choice of a person.
  With no `id`, the choice stays at the same index, and a bar falls when the bar below it goes.
- `setLanes` changes only the parts that are different, so a page calls it for each step of the time.
- `lanesBases` gives the places of the bars with an `id` as data, for a page that draws `lanesPicture` itself.
- `checkLanes` gives the faults of the data. The chart shows the first fault as a text, and it draws no picture.
- A pointer chooses the bar below it. The readout shows the name, the size, the time, the state and the group of that bar.
- The chart has an `input` of the type `range`. A keyboard and a screen reader go through the bars with it.
- The key `Escape` removes the chosen bar. `laneBarText` gives the text of one bar, and `lanesText` gives the chart as one text.
- `onBar` gets the index and the `id` of each bar that a person chooses, and `setBar` takes an index or an `id`.
- `lanesTable` gives the bars as rows of texts. A page shows them as the table view of the chart.
- `lanesPicture` gives the geometry of the picture as plain data, with no browser. A test in Node.js examines it.
- The option `logger` gets one warning for each fault of new data, and `telemetry` gives a span and the metrics of each draw. With no `logger`, the warnings go to otel-ts in Node, and nowhere in a browser.
- The procedure `charts.lanes` of `@procedures/visuals` gives the text, the table, the picture and the faults of spans as one JSON call.
- The other bars fade when a person chooses a bar. A system that asks for reduced motion gets no fade.
- The words of the chart are English. The option `words` gives the words of a different language.
- The chart writes no inline style and no inline script, so it works under a strict content security policy.

## A queue

The third chart of the entry `/charts` is the queue: the items that wait, in the order of service.
Each item is a chip. The area of a chip grows with the size of its item, and a bar below it fills as the item waits.

```ts
import { checkQueue, createQueue, queueAges, queueTable, queueText, type Queue } from "@mark1russell7/visuals/charts/queue";
import "@mark1russell7/visuals/charts.css";

// The jobs that wait for memory on one host, in the order of service. Each wait is in minutes, and each size in GB.
const queue: Queue = {
  groups: ["Build", "Test"],
  // An item that waits 10 minutes is aged.
  aging: 10,
  // A job that asks for 16 GB has the widest chip.
  scale: 16,
  items: [
    { name: "Build api", wait: 12, size: 8 },
    { name: "Test api", wait: 4, size: 2, group: 1 },
    { name: "Build web", wait: 1, size: 12 },
  ],
};

checkQueue(queue); // => []
queueAges(queue).map((age) => age.aged); // => [true, false, false]

const format = { wait: (wait: number) => `${String(wait)} min`, size: (size: number) => `${String(size)} GB` };
queueText(queue, format); // => "3 waiting. Longest wait 12 min. 1 aged."
queueTable(queue, format).rows[0]; // => ["1", "Build api", "Build", "8 GB", "12 min", "Aged"]

const chart = createQueue(document.body, {
  label: "The jobs that wait for memory",
  queue,
  format,
});

// After new data, the chart draws the new queue and keeps its look.
chart.setQueue({ ...queue, items: queue.items.map((item) => ({ ...item, wait: item.wait + 1 })) });
```

- The chart orders nothing. A producer gives the items in the order of service, and the first item is at the left of the first row.
- The width of a chip grows with the square root of the size of its item, so its area grows with the size.
- The option `scale` gives the size of the widest chip. With it, a chip keeps its width when the largest item goes. With no sizes, each chip has one width.
- The bar below a chip fills from 0 to the aging time. An item with `aging` uses its own time.
- An item that waits its aging time or more is aged. Its bar is full and has the color of an alert, and the readout tells it.
- With no aging time, each bar is a part of the longest wait. Then no item is aged.
- With `levels`, each item has a level. A head names each run of the items of one level, with the count of the run.
- The plot has a fixed height. The items that have no space are one text at the end of the last row, for example `+12 more`. A queue of a million items thus has few elements.
- A chip shows the size of its item when the text fits in the chip.
- A chart has three groups or fewer. Each group has one color, and the legend names each group.
- `checkQueue` gives the faults of the data. The chart shows the first fault as a text, and it draws no picture.
- A pointer chooses the chip below it. The readout shows the name, the size, the place, the wait, the state, the level and the group of that item.
- The chart has an `input` of the type `range`. A keyboard and a screen reader go through the items with it.
- The key `Escape` removes the chosen item. `queueItemText` gives the text of one item, and `queueText` gives the chart as one text.
- `onItem` gets each item that a person chooses, and `setItem` sets the item from the page.
- `queueTable` gives the items as rows of texts. A page shows them as the table view of the chart.
- `queuePicture` gives the geometry of the picture as plain data, with no browser. A test in Node.js examines it.
- The option `logger` gets one warning for each fault of new data, and `telemetry` gives a span and the metrics of each draw. With no `logger`, the warnings go to otel-ts in Node, and nowhere in a browser.
- The procedure `charts.queue` of `@procedures/visuals` gives the text, the table, the picture and the faults as one JSON call.
- The words of the chart are English. The option `words` gives the words of a different language.
- The chart writes no inline style and no inline script, so it works under a strict content security policy.

## Beats against beats

The entry `/charts/rhythm` shows rhythms that go through one loop, for example 3 beats against 4.
Each rhythm is a lane with one dot for each beat. A line through the lanes joins the beats that come at the same time.

```ts
import { checkRhythms, createRhythm, rhythmBeats, rhythmMarks, rhythmText, type Rhythms } from "@mark1russell7/visuals/charts/rhythm";
import "@mark1russell7/visuals/charts.css";

// Three beats against four, in a loop of 2 seconds.
const data: Rhythms = {
  loop: 2,
  parts: [
    { name: "Right hand", beats: 3 },
    { name: "Left hand", beats: 4 },
  ],
};

checkRhythms(data); // => []
rhythmMarks(data, 0).map((mark) => mark.exact); // => ["0", "1/3", "2/3"]
rhythmMarks(data, 0).map((mark) => mark.seconds); // => ["0", "2/3", "4/3"]
rhythmBeats(data).filter((beat) => beat.parts.length === 2).map((beat) => beat.exact); // => ["0"]
rhythmText(data); // => "Right hand: 3 beats. Left hand: 4 beats. All beat together one time, at the start of the loop."

const heard: string[] = [];
const chart = createRhythm(document.body, {
  label: "Three beats against four",
  data,
  // The chart has no sound. A page plays its sound here.
  onBeat: (beat) => heard.push(beat.exact),
});

// The first quarter of the loop shows the next subdivisions of each beat.
chart.setWindow({ from: 0, to: 0.25 });
```

- Each time is a fraction with no rounding. Two beats are at the same time only when their fractions are equal.
- The full loop shows only the beats. Each zoom to half of the window shows one more level of subdivisions: the halves, then the quarters.
- A lane shows a level only when its marks have sufficient space, so a dense lane shows fewer levels.
- The buttons `Closer` and `Wider` and the keys `+` and `-` change the zoom. The key `0` shows the full loop. The chosen mark stays in the middle.
- A pointer or an arrow key chooses a mark. The readout gives its time and its distance to the nearest beat of each other rhythm.
- The button `Play` moves a line through the loop, and each beat becomes large for a moment. With no `loop`, the player uses `RHYTHM_PLAY_TIME`.
- A person who asks for less motion sees the line go from beat to beat, with no pulse.
- The table below the chart gives the same times as text, for the marks that the picture shows.
- A chart has 8 rhythms or fewer, and a rhythm has 64 beats or fewer. `checkRhythms` gives the faults of the data.
- The option `onMark` tells the page the chosen mark. The options `logger` and `telemetry` do the same as for a queue.
- `mountRhythm` and `RHYTHM_RECORD` put the chart in a page from a catalog of components. The event `beat` comes at each beat.
- The procedure `charts.rhythm` of `@procedures/visuals` gives the texts, the table, the picture and the faults as one JSON call.

## Dot plot

A dot plot shows each run of a measurement as one dot, in rows on one axis. A person sees the count and the spread of the runs, and not only their mean.

```ts
import { checkDots, createDots, dotsText, type Dots } from "@mark1russell7/visuals/charts/dots";
import "@mark1russell7/visuals/charts.css";

// The time to answer again after a fault, in seconds. The first run of each row is a warm-up, so it is a ring.
const runs: Dots = {
  rows: [
    { name: "Short timeout", note: "2 runs count", median: 3, band: { low: 2, high: 4 } },
    { name: "Long timeout", note: "1 run counts", median: 8, mark: 9 },
  ],
  dots: [
    { row: 0, value: 6, label: "Run 1", open: true },
    { row: 0, value: 2.5, label: "Run 2" },
    { row: 0, value: 3.5, label: "Run 3" },
    { row: 1, value: 8, label: "Run 1" },
  ],
};

checkDots(runs); // => []
const format = (value: number) => `${String(value)} s`;
dotsText({ dots: [{ value: 2 }, { value: 4 }] }, format); // => "Runs: 2. Range: 2 s to 4 s."

const chart = createDots(document.body, {
  label: "The time to answer again after a fault",
  data: runs,
  format,
  floor: 0,
  words: { open: "Warm-up", mark: "Formula" },
});

// After new data, the chart draws the new runs and keeps its look.
chart.setData({ ...runs, dots: [...runs.dots, { row: 1, value: 8.5, label: "Run 2" }] });
```

- The chart calculates no statistic. The page gives the median, the band and the mark of each row.
- The band is a range behind the dots, for example the range that a model predicts. The mark is one value, for example the value of a formula.
- A dot with `open: true` is a ring. Use it for a run that does not count.
- A dot with `out: true` is a run out of its band. It is a larger disc with a cross, so its kind is not only a color.
- A dot with `href` is a link. A click follows it. The first tap of a finger shows the run, and the second tap follows the link.
- On the slider, Enter follows the link of the chosen run. The readout has the link too.
- With a `selection`, a click and Space select, and Enter follows the link. A run with no link keeps Enter for the selection.
- An address that is not `http:`, `https:` or of the same site gives no link and a log record. The record does not have the address.
- Dots that touch each other go to three lanes, so a person sees each run. The lane has no meaning.
- With `tracks`, a row has a line for each kind of event, and each dot names its `track`.
- The option `floor` gives the lowest value that the quantity can have. The axis does not start below it.
- The height of the picture comes from the rows.
- `checkDots` gives the faults of the data. The chart shows the first fault as a text, and it draws no picture.
- A pointer chooses the nearest dot. The readout shows the row, the value and the name of that run.
- The chart has an `input` of the type `range`. A keyboard and a screen reader go through the runs by row and by value.
- `dotsTable` gives the runs as rows of texts, and `dotsPicture` gives the geometry with no browser.
- The options `logger` and `telemetry` do the same as for a queue.
- The procedure `charts.dots` of `@procedures/visuals` gives the text, the table, the picture, the HTML text and the faults as one JSON call.

A server or a build makes the chart with no browser. `dotsStill` gives it as HTML text, and the same style sheet draws it:

```ts
import { dotsStill } from "@mark1russell7/visuals/charts/dots";

const html = dotsStill({ dots: [{ value: 2, href: "/runs/1" }, { value: 9, out: true }] }, { label: "The runs", width: 480 });
html.startsWith('<div class="visuals-chart visuals-dots" role="group" aria-label="The runs"'); // => true
```

- A person sees the chart before a script starts, and also with no script. Each dot has its text, and each link operates.
- `createDots` in the same container removes the still and puts the live chart in its place.
- Each text of the data is escaped, so a name with a tag stays a text.

## Range cards

The fourth chart of the entry `/charts` is a grid of range cards. It has one small card for each group, for example each level of a queue.
Each card has one bar for each measure. A bar goes from the low value to the high value of the measure, for example from the p10 to the p90. A tick shows the middle value.

```ts
import { checkRanges, createRangeCards, rangeTable, rangeText, type RangeCards } from "@mark1russell7/visuals/charts/ranges";
import "@mark1russell7/visuals/charts.css";

// The p10, the p50 and the p90 of the wait and of the run time of two levels of a queue, in seconds.
const data: RangeCards = {
  measures: [
    { name: "Wait", floor: 0 },
    { name: "Run", floor: 0 },
  ],
  cards: [
    {
      name: "Quick",
      tag: { name: "Share", value: "61%" },
      note: "Under 30 s.",
      ranges: [
        { low: 0, mid: 1, high: 4 },
        { low: 0.2, mid: 0.5, high: 0.9 },
      ],
    },
    // A card with no data of a measure has no bar for it.
    { name: "Batch", facts: [{ name: "Jobs", value: "52" }], ranges: [{ low: 30, mid: 90, high: 300 }, undefined] },
  ],
};

checkRanges(data); // => []

const format = { value: (value: number) => `${String(value)} s` };
rangeText(data, format); // => "2 cards. Wait p50 from 1 s (Quick) to 90 s (Batch). Run p50 0.5 s (Quick)."
rangeTable(data, format).rows[1]; // => ["Batch", "30 s", "90 s", "300 s", "", "", "", "", "52"]

const chart = createRangeCards(document.body, {
  label: "The wait and the run time of each level",
  data,
  format,
  onCard: (index) => {
    console.log(index);
  },
});

// After new data, the chart draws the new cards and keeps its look.
chart.setData({ ...data, cards: data.cards.slice(0, 1) });
```

- Each measure has one axis for all the cards. Thus the same length is the same spread in each card, and a person compares the cards by eye.
- The axis of a measure has each value of each card. The option `span` of a measure adds a range that the axis always has. With the option `floor`, the axis does not start below a value, for example 0 for a time.
- A range has `low` and `high`, and optionally `mid`. A range with no `mid` has no tick. A measure with no data in a card has no bar, and its text is `No data`.
- A short bar has a width of 3 pixels or more, so a range of one value is visible.
- The grid puts as many cards in a row as the page has space for. A card has the width `--chart-card-width` or more, and a card on a phone has the width of the page.
- A card has its name, an optional `tag` next to the name, an optional `note`, and its `facts` as a list of names and values.
- A pointer chooses the card below it. Each other card then shows the bars of the chosen card as outlines, so a person compares two cards.
- The readout shows the name and the values of the chosen card.
- The chart has an `input` of the type `range`. A keyboard and a screen reader go through the cards with it. The key `Escape` removes the chosen card.
- `rangeCardText` gives the text of one card. `rangeText` gives the chart as one text: for each measure, the card with the least middle value and the card with the largest.
- `onCard` gets each card that a person chooses, and `setCard` sets the card from the page.
- `rangeTable` gives the cards as rows of texts. A page shows them as the table view of the chart.
- `rangeStrip` and `rangeBar` give the geometry of the picture of a card as plain data, with no browser. A test in Node.js examines it.
- `checkRanges` gives the faults of the data. The chart shows the first fault as a text, and it draws no card.
- The words of the chart are English. The option `words` gives the words of a different language, for example `low`, `mid` and `high` for quartiles.
- The chart writes no inline style and no inline script, so it works under a strict content security policy.
- The axis of a measure is linear. With `scale: "log"`, a measure has a log axis: 1 s to 10 s has the same length as 10 s to 100 s. Use it for values across many powers of 10.
- A log axis has ticks at 1, 2 and 5 times each power of 10. A narrow card has only powers of 10. The name of the measure then has the text `(log)`.
- A log axis with the value 0, or with a value below it, is a symmetric log. It is almost linear from 0 to the smallest value of the cards.
- `logAxis` of the entry `/charts/ranges` gives the same axis for a chart of a page. `axisPart`, `axisText` and `valueText` work with it.
- The prop `log` of `mountRanges` has the names of the measures with a log axis.

## Waves of live signals

The waves show the state of a machine or of a service at this time, and how it came there. Each signal has one small card: its name, its last value, its state and a wave of its values.
A signal can have a limit with two values. From `near`, the signal is near its limit. From `over`, it is over its limit.

```ts
import { checkWaves, createWaves, wavesText, type Waves } from "@mark1russell7/visuals/charts/waves";
import "@mark1russell7/visuals/charts.css";

const start = Date.UTC(2026, 11, 5, 9);
const each = (values: readonly number[]) => values.map((value, minute) => ({ time: start + minute * 60_000, value }));

const data: Waves = {
  signals: [
    { name: "Processor", unit: "%", points: each([22, 41, 93, 74]), limit: { near: 70, over: 90 }, zero: true, top: 100 },
    { name: "Temperature", unit: "°C", points: each([48, 51, 63, 66]), limit: { near: 75, over: 85 } },
    { name: "Power", unit: "W", points: each([210, 260, 410, 380]) },
  ],
};

checkWaves(data); // => []
wavesText(data); // "Near the limit: 1 of 3. Processor: 74%. Near the limit. ..."

const chart = createWaves(document.body, {
  label: "The state of the machine",
  data,
  onTime: (time) => {
    console.log(time);
  },
});

// After new values, each card keeps its place, and the chosen time stays.
chart.setData({ signals: data.signals.slice(0, 2) });
```

- All the cards have one span of time. A pointer on one card shows the values of each signal at that time, so a person sees what changed together.
- The chart has an `input` of the type `range`. A keyboard and a screen reader go back through the times with it. The key `Escape` goes back to the last values.
- A chosen time also sets the state of each card: the card shows the level that the signal had then.
- The level of a signal has a color, a sign and a word. A person who does not see the color reads the word.
- The wave goes through each value, and it shows no peak that the values do not have.
- A gap in the time, longer than three usual steps, is a gap in the wave. At a time in a gap, the card has no value.
- With `zero`, the wave starts at the value 0. `top` gives the least value of its top, for example 100 for a percent.
- `worstFirst` puts the worst signal first. With no `worstFirst`, a card does not move when its level changes.
- `setTime` sets the chosen time from the page, for example from a scrubber or from a different chart.
- `waveLevel`, `worstLevel` and `wavesOrder` give the levels as plain data. A legend, a badge and a list then agree with the chart.
- `wavesTable` gives the signals as rows of texts. `wavesText` gives them as one text, and it starts with the count of the bad signals.
- `waveTree` gives one wave as a tree of elements with no browser. `treeMarkup` of the entry `/dom` makes HTML text from it, for a table that a server writes.
- `checkWaves` gives the faults of the data. The chart shows the first fault as a text, and it draws no wave.
- The words of the chart are English. The option `words` gives the words of a different language, or of an alarm.

### Waves next to the marks of a stage

The entry `/waves-stage` puts the same waves in a 3D scene, next to the marks that they are of. A circle goes around each group of marks, for example the machines of one cluster.

```ts
import { createStage, stackContents } from "@mark1russell7/visuals/three";
import { createStageWaves } from "@mark1russell7/visuals/waves-stage";
import "@mark1russell7/visuals/charts.css";

const at = [{ x: -2, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, { x: 2, y: 0, z: 0 }];
const load = (value: number) => ({ name: "Processor", unit: "%", points: [{ time: 0, value: 20 }, { time: 60_000, value }], limit: { near: 70, over: 90 } });

const waves = createStageWaves(box, {
  marks: at.map((place, index) => ({ record: `machine-${String(index)}`, at: place, signals: [load(30 + 32 * index)] })),
  groups: [{ name: "Cluster", records: ["machine-0", "machine-1", "machine-2"] }],
});

// The theme is the theme of the marks on a stage. The content `machines` has the solids.
createStage(box, { label: "The machines of the cluster", content: stackContents([machines, waves]), theme });

// The next values of one machine. The other machines keep their waves.
waves.setSignals(new Map([["machine-2", [load(97)]]]));
```

- Use the container of the stage, and give it `position: relative`.
- Each mark shows its two worst signals. `most` gives a different count.
- A stack of waves does not go on another stack or on a mark. The worst mark gets its place first, so an alarm stays in the picture.
- A group has the color of its worst mark, so a person finds the bad cluster from far away.
- All the waves have one span of time.
- `visible` removes the waves of a mark that is behind a solid. `inSight` of the entry `/globe` gives the answer for a ball.
- The layer is for the eyes only. Put the same signals in the page with `createWaves`, for a keyboard and a screen reader.
- `circleAround` of the root entry gives the smallest circle around points of a picture.

## Line chart

The fifth chart of the entry `/charts` is the line chart: values over time. It has one to eight series with a color (`LINE_SERIES_LIMIT`).
A series can have a band around its line, for example the range of a forecast. Two series can have a difference curve in a plot of its own below the lines.

```ts
import { diagnostics } from "@mark1russell7/otel-ts/log";
import { checkLine, createLine, lineAt, lineSet, lineTable, type LineData } from "@mark1russell7/visuals/charts/line";
import "@mark1russell7/visuals/charts.css";

const day = 86_400_000;
const start = Date.UTC(2026, 2, 2);
const data: LineData = {
  points: [
    { time: start, value: 40, series: "Plan", lo: 30, hi: 50 },
    { time: start + day, value: 44, series: "Plan", lo: 32, hi: 58 },
    { time: start, value: 40, series: "Actual" },
    { time: start + day, value: 51, series: "Actual" },
  ],
};
// The first series minus the second series.
const difference = ["Actual", "Plan"] as const;

checkLine(data, { difference }); // => []

const set = lineSet(data, { difference });
set.difference?.points.map((point) => point.value); // => [0, 7]
lineTable(set).rows[1]; // => ["Mar 3, 2026", "44", "32 to 58", "51", "+7"]
// Between two points, the value is on the line of the picture.
const [plan] = set.series;
plan && lineAt(plan, start + day / 2)?.value; // => 42

const chart = createLine(document.body, {
  label: "The plan and the real progress",
  data,
  difference,
  // Two dashed reference lines. They are not series.
  references: [
    { name: "Target", value: 45 },
    { name: "Limit", value: 60, alert: true },
  ],
  dashed: ["Plan"],
  values: { min: 0, max: 70 },
  logger: diagnostics("my-page"),
  onTime: (time) => {
    console.log(time);
  },
});

// After new data, the chart draws the new lines and keeps its look.
chart.setData({ points: data.points.slice(0, 2) }, { difference: undefined });
```

- The points are rows of the shape `time-series` of `@mark1russell7/splay`, with two more fields: `lo` and `hi`. They are the ends of the band.
- The points can be in any sequence. The points of a series at one time stay in the sequence of the data.
- Two points of a series at one time are, for example, the level of a tank before and after it gets water. The line goes up or down at that time, and each point has a dot.
- Each such point is a stop of the slider and a row of the table. A pointer chooses the point that is nearest to its height.
- The option `stepped` gives the names of the series with steps, or `true` for each series. The value of a point then holds until the next point, for example a price or a limit.
- The option `titles` gives a title for each axis, with its unit: `{ x: "Hour (UTC)", y: "Latency (ms)" }`. The table has the titles as its heads.
- The eight default colors are the properties `--chart-series-1` to `--chart-series-8`. A test measures each pair in light and in dark, for normal vision and for the three common color vision deficiencies.
- The option `series` gives the sequence of the names. A line keeps its color when a filter hides a different line.
- `lineModel` gives the picture as plain data, with no browser: the axes, the ticks, the paths, the bands and the difference curve.
- `checkLine` gives the faults of the data, for example a band that does not hold its value. The chart shows the first fault as a text, and it draws no line.
- The chart has one axis for the values. The difference has a plot of its own with the same axis of the time, and not a second axis on the lines.
- The difference curve has a point at each time that the two series have together. It is on the line of zero where the two series are equal.
- A pointer chooses the nearest time of the data. The readout shows each series, its band and the difference at that time.
- Between two points of a series, the readout gives the value on the line. The table has only the points of the data.
- The chart has an `input` of the type `range`. The arrow keys and a screen reader go through the same times as the pointer. The key `Escape` removes the chosen time.
- The ticks of the time are at full units: hours, days, weeks from a Monday, months or years. The texts of the time are in UTC.
- `onTime` gets each time that a person chooses, and `setTime` sets the time from the page. Two charts thus show one time.
- `lineTable` gives the values as rows of texts. A page shows them as the table view of the chart.
- The axis of the values has the range of the data. The option `zero` adds the value 0. With `floor`, the axis does not start below a value.
- The option `references` gives reference lines, for example a target and a limit. Each line has a `name`, a `value`, an optional `alert` and an optional `tone`.
- A reference line is dashed, and its name is at its right end. The legend, the table and the text for a screen reader have it.
- A reference line is not a series, so it does not count toward `LINE_SERIES_LIMIT`. A line with `alert: true` has the color `--chart-alert`.
- The `tone` of a level is `good`, `warning`, `serious` or `critical`. The line then has the color of that status.
- The option `muted` gives the names of the series with no color of their own. A muted line is thin, gray and behind the other lines.
- A muted series does not count toward `LINE_SERIES_LIMIT`. Thus a chart can show many hosts, and give a color to the hosts that are important.
- The option `layers` adds marks, and the option `shown` gives the lines of the readout. The next section tells about them.
- The option `dashed` gives the names of the series with a dashed line, for example a plan or a scope. Its dashes are longer than the dashes of a reference line.
- The options `times` and `values` give the `min` and the `max` of each axis. A limit makes an axis longer. It does not cut a point or a reference line.
- `lineOmissions` gives each part of the options that the chart does not draw, with the reason. Examples are a limit that cuts a value and an unknown dashed name.
- The view logs each such part one time as a warning to the option `logger`. Give the logger of the page, for example `diagnostics` of otel-ts.
- With no `logger`, the warnings go to `diagnostics` of `@mark1russell7/otel-ts/log` in Node, and nowhere in a browser.
- The words of the chart are English. The option `words` gives the words of a different language.
- The chart writes no inline style and no inline script, so it works under a strict content security policy.

The entry `/charts/catalog` has `LINE_RECORD`, the record of this chart for the catalog of components of `@mark1russell7/splay`. The record is plain data.
It names the shape `time-series`, the JSON Schema of the props, and `mountLine` as the live component.
`mountLine` puts the chart in an element, and it gives `update` and `destroy`.

### More marks for a line chart

The entry `/charts/line-layers` has the marks that only some charts need. A page that does not use them does not load them.

```ts
import { createLine } from "@mark1russell7/visuals/charts/line";
import { areaUnder, nearestLine, seriesNames, timeMarks } from "@mark1russell7/visuals/charts/line-layers";

const minute = 60_000;
const load = ["web-1", "web-2", "web-3", "web-4"].flatMap((series, host) => [0, 1, 2].map((at) => ({ series, time: at * minute, value: 20 + host * 9 + at })));

createLine(document.body, {
  label: "The load of each host",
  data: { points: load },
  zero: true,
  // Three gray lines, and one line with a color.
  muted: ["web-1", "web-2", "web-3"],
  references: [
    { name: "Busy", value: 40, tone: "warning" },
    { name: "Full", value: 60, tone: "critical" },
  ],
  layers: [areaUnder(["web-4"]), timeMarks([{ name: "1.4.0", time: minute }], { label: "Release" }), seriesNames()],
  shown: nearestLine,
});
```

- `areaUnder` fills the space between a line and the value 0. Set `zero` too, so the height of an area is its value.
- `timeMarks` draws a dotted vertical line at each time, with its name at the top. The readout and a screen reader have the mark at the nearest time of the data.
- A name that touches the name before it is not in the picture. A mark outside the axis of the time has no line.
- `seriesNames` writes the name of each line at its end. Muted lines have one color, so a person tells them by their names.
- `nearestLine` shows only the line that is nearest to the pointer. `highestFirst` and `lowestFirst` give the sequence of the values, and `noLine` hides the readout.
- The text for a screen reader always has each line.
- A layer is an object with the functions `below`, `above`, `notes` and `omissions`. A page can thus add a layer of its own.
- The view logs each part of a layer that it does not draw, as it does for its own options.

## Bar chart

The sixth chart of the entry `/charts` is the bar chart: one value for each name. It has one to eight series (`BARS_SERIES_LIMIT`).
The bars of one name are side by side, or one on top of the other with the option `stacked`.

```ts
import { barsModel, barsSet, barsTable, checkBars, createBars, type BarsData } from "@mark1russell7/visuals/charts/bars";
import "@mark1russell7/visuals/charts.css";

const data: BarsData = {
  items: [
    { name: "Build", value: 42, series: "Linux" },
    { name: "Test", value: 64, series: "Linux" },
    { name: "Docs", value: 12, series: "Linux" },
    { name: "Build", value: 21, series: "Windows" },
    { name: "Test", value: 33, series: "Windows" },
  ],
};

checkBars(data); // => []
barsTable(data).rows[0]; // => ["Build", "42", "21"]

// Above the limit, one last bar has the sum of the other names.
barsSet(data, { limit: 2 }).categories.map((category) => category.names); // => [["Test"], ["Build", "Docs"]]

// The picture as plain data, with no browser.
const model = barsModel(data, { size: { width: 640, height: 300 }, whole: true });
model.bars.length; // => 5
model.direction; // => "up"
barsModel(data, { size: { width: 360, height: 300 } }).direction; // => "up"
// The names do not fit below the columns of this picture.
barsModel(data, { size: { width: 120, height: 300 } }).direction; // => "flat"

const chart = createBars(document.body, {
  label: "Jobs of each step",
  data,
  stacked: true,
  whole: true,
  references: [{ name: "Target", value: 50 }],
  marked: "Test",
  notes: { Docs: "Cached" },
  values: { max: 100 },
  onBar: (bar) => {
    console.log(bar?.names, bar?.series);
  },
  // A click, a tap, or Enter or Space on the chosen bar.
  onSelect: (bar) => {
    console.log("selected", bar.names);
  },
});

// After new data, the chart draws the new bars and keeps its look.
chart.setData({ items: data.items.slice(0, 3) });
```

- The items are rows of the shape `categories` of `@mark1russell7/splay`, with one more field: `series`. Data with one series does not need it.
- The axis always has the value 0, so the length of a bar is in proportion to its value. A value below 0 has its bar on the other side of the zero.
- The chart shows 12 names or fewer. More names give one last bar, `Other`, with the sum of the names that have the smallest values. The option `limit` changes the count.
- The bars are in the sequence of the data. With the option `sort: "value"`, the largest value is first.
- The option `titles` gives a title for each axis: `x` for the names and `y` for the values. The titles stay at their quantity when the bars are flat. The table has them as its heads.
- The bars go up when they fit. They are flat when a name does not fit below its bar.
- A chart that is narrower than 480 pixels also has flat bars when a column has less than 8 pixels (`BARS_LEAST`). The option `direction` sets one direction.
- Flat bars have one row for each bar, so the picture has the height of its rows. Bars that go up have the height `--chart-height`.
- No two texts overlap. A name that is too long for its space ends with `…`, and the readout shows the full name. The values show only when each of them has space.
- `checkBars` gives the faults of the data, for example one name two times in a series. The chart shows the first fault as a text, and it draws no bar.
- A pointer chooses the bar at its place, also above a short bar. The readout shows the name and the value, and the sum of a stack.
- The chart has an `input` of the type `range` with one stop for each bar. The arrow keys and a screen reader go through the bars. The key `Escape` removes the chosen bar.
- `barText` gives the text of one bar, and `barsText` gives the chart as one text.
- `onBar` gets each bar that a person chooses, and `setBar` sets the bar from the page.
- `onSelect` gets the bar of a click or a tap, and the chosen bar after Enter or Space. A pointer that only moves over a bar does not select it.
- With `onSelect`, the plot shows a pointer for a click, and the slider has `aria-keyshortcuts="Enter Space"` for a screen reader.
- The option `references` gives reference lines across the bars, as in the line chart. They work for bars that go up and for flat bars.
- The option `values` gives the `min` and the `max` of the axis of the values. A limit makes the axis longer. It does not cut a bar or a reference line.
- With each value at 0, a `max` of 0 gives an axis with no length. The chart does not use it, and `barsOmissions` tells it.
- The option `marked` gives the name of one bar. The other bars have less color, and the name of the marked bar is bold. The text and the table say "Marked".
- The option `notes` gives a note for a bar, by its name. The readout, the text and a "Note" column of the table show it.
- `barsOmissions` gives each part of the options that the chart does not draw. The view logs each part to the option `logger`, as the line chart does.
- `barsTable` gives the values as rows of texts, with each name of the data. A page shows them as the table view of the chart.
- The words of the chart are English. The option `words` gives the words of a different language.
- The chart writes no inline style and no inline script, so it works under a strict content security policy.

The entry `/charts/catalog` has `BARS_RECORD`, the record of this chart. It names the shape `categories`, the JSON Schema of the props, and `mountBars` as the live component.
`mountBars` gives the event `pick` with `BarsPicked`, and the event `select` with `BarsSelected`. A select always has the names of its bar, not `null`.
A `mountBars` with no `emit` has no select: its slider tells no select keys, and its plot shows no pointer for a click.
`mountLine` and `mountBars` also take the input `logger`.

### The cut of a long name

The home of truncation is `@mark1russell7/text`. This chart cuts a long name with its own function, in `src/text-fit.ts`.

- `truncate` of `@mark1russell7/text/length` adds 2,156 bytes to `/charts/bars`: from 46,742 to 48,898 bytes on 2026-12-19.
- The budget of the entry is 47,600 bytes, and only a new part of the view can raise it.
- `truncate` cuts to a count of units, not to a width. Thus the search for the width stays in this package in each case.
- The local cut keeps each code point whole, not each grapheme. It can cut a flag in two, or remove a combining accent.
- Measure again when `@mark1russell7/text` has a smaller cut, or when the view gets a larger budget.

The flow chart cuts the name of a node with the same function, so that the name and its amount stay in the picture.

## Lanes from rows of spans

The lanes also draw the data of the shape `lanes` of `@mark1russell7/splay/shapes`, with no code for the data.
The data has one list, `spans`. Each row has a `lane`, a `start`, an `end` and an optional `label`.

```ts
import { lanesOfSpans, mountLanes } from "@mark1russell7/visuals/charts/lanes";
import "@mark1russell7/visuals/charts.css";

const rows = {
  spans: [
    { lane: "Main hall", start: 0, end: 3_600_000, label: "Yoga" },
    { lane: "Small room", start: 1_800_000, end: 7_200_000 },
  ],
};

lanesOfSpans(rows).lanes.lanes.map((lane) => lane.name); // => ["Main hall", "Small room"]

const mount = mountLanes(document.body, {
  rows,
  props: { label: "The bookings of the rooms" },
  emit: (event, { row, lane }) => console.log(event, row, lane),
});
mount.update({ spans: rows.spans.slice(1) }, { label: "The bookings of the small room" });
mount.destroy();
```

- The times are in milliseconds since 1970, as the check of the shape gives them. The chart shows them in UTC.
- Each row has one bar in its lane. The lanes are in the sequence of their first rows.
- A bar has the label of its row, or "Span" and the number of its row. Each bar has the size 1.
- The props `now`, `from` and `to` are optional times.
- A row can have a `series`, for example the state of a job. The bars of one series have one color and one pattern, and the legend names each series.
- The prop `series` gives the sequence of the names. A name keeps its look when a filter hides the rows of a different name.
- A chart has nine series or fewer. With a tenth series, `checkLanes` gives a fault, and the chart shows the table.
- The event `pick` gives the index of the row and its lane.
- A chart that cannot draw shows the table of the shape, and the logger gets one warning.
  That occurs for a row with a fault and for more lanes than `LANES_MOUNT_LIMIT`.

The entry `/charts/catalog` has `LANES_RECORD`, the record of this chart. It names the shape `lanes`, the JSON Schema of the props, and `mountLanes` as the live component.

With `utc: true`, the data of `createLanes` also has times in milliseconds, with dates and ticks at full units in UTC.
With `whole: true`, each tick of the sizes is a whole number.

## Heat map

The entry `/charts` also has the heat map: one value for each pair of a row and a column. It draws the shape `matrix` of `@mark1russell7/splay/shapes`.
A group by two columns of a table gives this data.

```ts
import { checkHeat, createHeat, heatModel, type HeatData } from "@mark1russell7/visuals/charts/heat";
import "@mark1russell7/visuals/charts.css";

const data: HeatData = {
  cells: [
    { row: "Build", column: "Linux", value: 42 },
    { row: "Build", column: "Windows", value: 21 },
    { row: "Test", column: "Linux", value: 64 },
    { row: "Test", column: "Windows", value: 33 },
    { row: "Docs", column: "Linux", value: 12 },
  ],
};

checkHeat(data); // => []
const model = heatModel(data, { size: { width: 640, height: 0 }, whole: true });
model.cells.length; // => 6: the pair Docs and Windows has a cell with no value
model.legend.map((entry) => entry.text); // => ["0 to 20", "20 to 40", "40 to 60", "60 to 80"]

const view = createHeat(document.body, {
  label: "Jobs of each step on each system",
  data,
  whole: true,
  onCell: (cell) => console.log(cell?.row, cell?.column),
  onSelect: (cell) => console.log("selected", cell.row, cell.column),
});
view.setCell({ row: "Test", column: "Linux" });
```

- Each pair of a row and a column has one cell. A pair with no item has a cell with no color, and its text is "No value".
- The color of a cell comes from the step of its value. The ends of the steps are round numbers, and the option `steps` gives their count, from 2 to 6.
- The style sheet has seven colors from `--chart-heat-low` to `--chart-heat-high`. Each color has a different lightness, so a person who does not see each color reads the scale.
- A larger value does not have a lighter color. A property test holds this rule.
- A cell shows its number when the number fits. The number on a strong color has the color of the surface.
- The cells are a grid with a head for each row and each column. Each cell is a stop of the keyboard. The arrow keys, Home, End, Page Up and Page Down move between the cells.
- A screen reader reads the row, the column and the value of each cell. A name that does not fit is shorter, and a screen reader reads the full name.
- Enter, Space or a click selects a cell, and Escape removes the choice.
- `heatOmissions` gives a count of steps that the chart does not use. The view logs it to the option `logger`, as the line chart does.
- Each render gets a span and the metrics of the render, with the option `telemetry`. The count of the marks is the count of the items.
- The procedure `charts.heat` of `@procedures/visuals` gives the scale, the legend and the cells as one JSON call.
- The table view of the chart is `tableOf("matrix", data)` of the entry `/charts/table`.
- The chart writes no inline style and no inline script, so it works under a strict content security policy.

The entry `/charts/catalog` has `HEAT_RECORD`, the record of this chart. It names the shape `matrix`, the JSON Schema of the props, and `mountHeat` as the live component.
`mountHeat` gives the event `pick` with `HeatPicked`, and the event `select` with the row and the column of the cell.

## Graph and tree

The entry `/charts/graph` draws the data of the shapes `graph` and `tree` of `@mark1russell7/splay` as boxes and routed edges.
The view has no layout of its own. The boxes come from [`ireko`](https://www.npmjs.com/package/ireko), and the routes come from a router that the page gives.

```ts
import { checkGraph, createGraph, graphPicture, graphPictureFaults, type GraphInput } from "@mark1russell7/visuals/charts/graph";
import { graphRoutes } from "@mark1russell7/visuals/charts/graph-routes";
import "@mark1russell7/visuals/charts.css";

const input: GraphInput = {
  shape: "graph",
  data: {
    nodes: [{ id: "web", label: "Web shop" }, { id: "api" }, { id: "db", label: "Database" }],
    edges: [{ source: "web", target: "api" }, { source: "api", target: "db" }],
  },
};

checkGraph(input); // => []

// The picture as plain data, with no browser: a box for each node and a route for each edge.
const { picture } = graphPicture(input, { router: graphRoutes() });
picture?.nodes.length; // => 3
graphPictureFaults(picture!, 3); // => []

const chart = createGraph(document.body, {
  label: "The services of the shop",
  input,
  router: graphRoutes(),
  onNode: (index) => {
    console.log(index);
  },
});

// A tree: a node with no parent is a root, and each root has its own tree.
chart.setInput({ shape: "tree", data: { nodes: [{ id: "lead" }, { id: "web", parent: "lead" }] } }, { direction: "right" });
```

- A graph gets the strategy `layers` of `ireko`, and each tree gets the strategy `tree`. The option `direction` puts the edges down or to the right.
- `graphRoutes` of the entry `/charts/graph-routes` gives the corner router of `@mark1russell7/highways`. Each edge then goes around the boxes. With no router, the edges get the router `avoid` of `ireko`.
- `@mark1russell7/highways` is an optional peer dependency. Install it only for the entry `/charts/graph-routes`.
- The entry `/charts/graph` holds the code of `ireko`, so a page with no bundler loads it. It has its own size budget. The router has approximately 1 MB of code, so it is not in this entry.
- `graphPictureFaults` gives the faults of a picture: a node with no box, two boxes that overlap, or an edge off its two boxes. The tests and the view use it.
- `checkGraph` gives the faults of the data: an id two times, an edge to a missing node, a cycle of parents, or over 400 nodes. The view then shows the fault and the table of the data.
- A node can have a `state`, for example `done`, and a `tone` of the status palette. Its box then has the sign of the tone. The legend, the readout, the summary and the table give the word.
- A label that is longer than 32 characters ends with `…` in its box. The readout and the table show the full label.
- The view does not draw an edge from a node to itself. It logs each part that it does not draw, the findings of `ireko` and the faults of the data to the option `logger`.
- A click on a box or the slider chooses a node. The readout shows its edges, and the edges of the chosen node have more color.
- The view writes no inline style and no inline script.

The entry `/charts/catalog` has `GRAPH_RECORD` and `TREE_RECORD`. They name the shapes `graph` and `tree`, and `mountGraph` and `mountTree` as the live components.
`mountGraph` and `mountTree` give the event `pick` with `GraphPicked`, and they also take the inputs `logger` and `router`.

## The table of a shape

The entry `/charts/table` gives the data of a chart as columns and rows. The data has one of the shapes of `@mark1russell7/splay/shapes`, for example `time-series`, `graph` or `matrix`.
A page shows the table next to a chart, or in the place of a chart that cannot draw. A person who uses a screen reader gets the same numbers.

```ts
import { createShapeTable, tableOf } from "@mark1russell7/visuals/charts/table";
import "@mark1russell7/visuals/charts.css";

const data = {
  nodes: [{ id: "web", label: "Web app" }, { id: "db" }],
  edges: [{ source: "web", target: "db", weight: 3 }],
};

const table = tableOf("graph", data);
table.parts.map((part) => part.title); // => ["Nodes", "Edges"]
table.parts[1]?.columns[2]; // => { field: "weight", name: "Weight", kind: "number" }
table.parts[1]?.rows; // => [["web", "db", 3]]

const view = createShapeTable(document.body, { label: "The parts of the app", shape: "graph", data });

// After new data, the view shows the new rows.
view.setData({ ...data, edges: [] });
```

- A shape has one table for each of its parts. Each row of the data is one mark of a chart, and it has one row in the table.
- A column has the name of its field, a head for a person, and the kind of its values. A field that no row has gives no column.
- The shape `table` has records with any fields. Its columns come from the fields of the records.
- A time in a table is in milliseconds since 1970, and `null` is a value that a row does not have. Thus the table is plain JSON.
- `tableOf` does not throw for data with a fault. It tells each fault in `faults`, and it gives each row that it can read.
- `shapeCellText` gives the text of a cell: a time in UTC, and a number with each of its digits. The option `cell` gives different texts, for example with a unit.
- The view has a caption, a head for each column and a head for each row. A keyboard scrolls a wide table.
- The view has no limit on its rows. For many thousands of rows, give it a part of the data.
- With `sortable: true`, the head of each column is a button. The first use puts the smallest value first, the second use the largest value. The third use gives the sequence of the data.
- With `filterable: true`, a field above the tables keeps the rows that have each word of the field. A live text tells the count of the rows.
- New data keeps the sort, the words of the filter and the place of the keyboard.
- `shapeTableRows` gives the rows of one part in a sort and a filter, with no browser.
- `mountTable` takes the same two options as the props `sortable` and `filterable`.
- The option `content` gives the content of a cell. It is a node of the page, for example a link with a note, a chip or a button. The sort and the filter use the value and the text of the cell.
- A click or a key in a link, a button or a field of a cell stays with that control. It does not select the row.
- With `narrow: "cards"`, each row is a card in a box of 40rem or less. Each cell has the name of its column, and a screen reader still reads a table. `mountTable` has the prop `narrow` too.
- `mountForms` takes `cell`, `content` and `narrow` for its table.
- `SHAPE_TABLES` has the table of each shape. `shapeTableGaps` compares it with a registry of shapes, and it names each shape that has no table.
- A column of the kind `link` shows a link in each cell. In the shape `table`, a field with records `{ href, text }` gives such a column.
- A column of the kind `json` shows a switch as its value, and a record or a list as its JSON text.
- A link has an `http:` or `https:` address, or a path or a fragment of the same site. Each other address stays as a text, with no link.
- A link to an other site opens in a new tab, with no access to the page. `shapeLinkOf` and `shapeLinkHref` read a link with the same rules.

```ts
const sellers = { rows: [{ item: "Power bank", seller: { href: "https://shop.example/pack", text: "Shop" } }] };
createShapeTable(document.body, { label: "The sellers", shape: "table", data: sellers });
```

## The held bar

The entry `/charts/held` gives a thin bar of an amount that a person holds against the amount that they need.
The bar has the held part and a tick at the need. It can also have a part up to the best case, and a dashed gap to the need.

```ts
import { createHeldBar, heldScale } from "@mark1russell7/visuals/charts/held";
import "@mark1russell7/visuals/charts.css";

const bars = [
  { held: 2.1, upTo: 4, need: 6 },
  { held: 8, need: 6 },
];
const scale = heldScale(bars);
const hours = (value: number) => `${value.toFixed(1)} h`;

for (const [at, bar] of bars.entries()) {
  createHeldBar(document.body, { label: `Option ${String(at + 1)}`, bar, scale, format: hours });
}
// The texts are "2.1 h of 6.0 h, up to 4.0 h, 3.9 h short" and "8.0 h of 6.0 h, 2.0 h spare".
```

- The text above the bar tells each value, so the bar is not the only source. A screen reader reads the text and skips the picture.
- Give the same `scale` to each bar of a table. Then the same length is the same amount in each row. `heldScale` gives the largest value of the bars.
- `heldPicture` gives the fractions of the parts and the text with no browser. `checkHeld` gives the faults of the values.
- Values with a fault show the fault and no picture. The view logs a warning with the fault, as the other charts do.

## The fit chip

The entry `/charts/chips` gives a chip with the word of a fit and a tone of the status palette: `good`, `warning`, `serious`, `critical` or `unknown`.

```ts
import { createFitChip } from "@mark1russell7/visuals/charts/chips";
import "@mark1russell7/visuals/charts.css";

const chip = createFitChip(document.body, { chip: { word: "fits at idle", tone: "warning" } });
chip.setChip({ word: "does not fit", tone: "critical" });
```

- The word has the color of the text. Only the sign has the color of the tone.
- Each tone has a sign of a different shape: a check, a triangle, a diamond, a cross and a ring. Thus the color is not the only source.
- A chip with no word gets the word of its tone. A tone that the palette does not have gives the tone `unknown`, and the view logs a warning.
- A tone is a state. A chart does not use the color of a tone for a series.

## One selection in many viewers

The viewers of a page can share one selection. These are the bar chart, the line chart, the dot plot, the lanes, the flow chart, the graph, the heat map and the table. A selection in one viewer then highlights the same records in the others.
The selection is a set of record keys with no framework. Each viewer tells the keys of the records behind its marks.

```ts
import { createBars } from "@mark1russell7/visuals/charts/bars";
import { createSelection } from "@mark1russell7/visuals/charts/core";
import { createLine } from "@mark1russell7/visuals/charts/line";
import { createShapeTable } from "@mark1russell7/visuals/charts/table";
import "@mark1russell7/visuals/charts.css";

const jobs = [
  { id: "build-0", step: "Build", time: 0, minutes: 6 },
  { id: "test-0", step: "Test", time: 0, minutes: 14 },
  { id: "build-1", step: "Build", time: 3_600_000, minutes: 9 },
];
const idsOf = (keep: (job: (typeof jobs)[number]) => boolean) => jobs.filter(keep).map((job) => job.id);

const model = createSelection();

createBars(document.body, {
  label: "Minutes of each step",
  data: { items: [{ name: "Build", value: 15 }, { name: "Test", value: 14 }] },
  selection: { model, keys: (item) => idsOf((job) => job.step === item.name) },
});
createLine(document.body, {
  label: "Minutes of each hour",
  data: { points: [{ time: 0, value: 20 }, { time: 3_600_000, value: 9 }] },
  selection: { model, keys: (point) => idsOf((job) => job.time === point.time) },
});
createShapeTable(document.body, {
  label: "Jobs",
  shape: "table",
  data: { rows: jobs },
  selection: { model, keys: ({ cells }) => [String(cells[0])] },
});

// The page reads and changes the same selection.
const stop = model.listen((keys) => {
  console.log([...keys]);
});
model.set(["build-0"]);
model.add(["test-0"]);
model.clear();
stop();
```

- `set` replaces the keys, `add` adds keys, and `clear` removes each key. A listener starts only after a change.
- A click on a bar, a time or a row selects its records. A second click on the same mark clears the selection, and so does a click on an empty place of the bar chart.
- With Shift, Ctrl or Cmd, a click adds the records of the mark. It removes them when each of them is selected.
- With the keyboard, the arrow keys choose a bar, a time or a row. Enter or Space selects it, Shift and Enter add it, and Escape clears the selection.
- A mark with only some selected records has a weaker highlight: a bar with less color, an empty dot or a paler row.
- A time of the line chart selects the records of each series at that time.
- With a selection, the table has the role `grid`, and each row tells a screen reader if it is selected. The text of the slider of a chart ends with "Selected" or "Partly selected".
- The option `words` of a selection gives these two words in a different language. `SELECTION_WORDS` has the English words.
- New data keeps the selection. A key that no viewer has stays in the set until the page removes it.
- The mount functions of these charts take the same input `selection`. It gets the row of the page, for example the span of a bar in lanes.
- A click on a dot, a bar of lanes, a node, a link or a cell selects its records. The keys of the keyboard are the same in each chart.

## A chart with a switch to its table

The entry `/charts/forms` puts a chart in a page with a switch of two buttons, "Chart" and "Table". It works with the mount function of each chart.
A person who does not see the picture gets the same rows in a table that sorts and filters.

```ts
import { mountForms } from "@mark1russell7/visuals/charts/forms";
import { mountHeat } from "@mark1russell7/visuals/charts/heat";
import "@mark1russell7/visuals/charts.css";

const rows = { cells: [{ row: "Build", column: "08:00", value: 6 }, { row: "Test", column: "08:00", value: 14 }] };
const view = mountForms(document.body, {
  mount: mountHeat,
  shape: "matrix",
  input: { rows, props: { label: "Minutes of each step in each hour" } },
});

view.setForm("table");
view.form(); // => "table"
view.update({ cells: [...rows.cells, { row: "Build", column: "09:00", value: 9 }] }, { label: "Minutes of each step in each hour" });
view.destroy();
```

- `input` is the full input of the mount function: the props, the rows, the events, the theme, the logger, the telemetry and the selection.
- `shape` is the name of the shape of the rows. The table comes from `SHAPE_TABLES` of the entry `/charts/table`.
- The view makes the table when a person first asks for it. The table keeps its sort and its filter after a change of the form.
- The chart and the table share the selection of the input. A row that is selected in the table is also selected in the picture.
- `form: "table"` starts with the table, and `onForm` tells each choice of a person. A page can keep the choice.
- The option `words` gives the texts of the switch in a different language. `FORMS_WORDS` has the English texts.
- The logger gets a warning for each row that the table cannot read, with the kind `forms`.

## One window of time for many viewers

A timeline is a low picture of all the data, with a window of time on it. Each viewer that the page binds to the window shows only the rows in it.
The data has the shape `time-series` or `lanes`. For spans, the picture shows how many of them are in progress at each time.

```ts
import { mountLanes } from "@mark1russell7/visuals/charts/lanes";
import { createShapeTable } from "@mark1russell7/visuals/charts/table";
import { bindWindow, createTimeWindow, mountTimeline, rowsInWindow, shapeTimes } from "@mark1russell7/visuals/charts/timeline";
import "@mark1russell7/visuals/charts.css";

const rows = {
  spans: [
    { lane: "Main hall", start: 0, end: 3_600_000, label: "Yoga" },
    { lane: "Small room", start: 5_400_000, end: 7_200_000, label: "Choir" },
  ],
};

// With no browser: the rows of the first hour.
rowsInWindow(rows, { from: 0, to: 3_600_000 }, shapeTimes("lanes")).spans.map((span) => span.label); // => ["Yoga"]

const window = createTimeWindow();
mountTimeline(document.body, { rows, props: { label: "The bookings of the day" }, window });

const props = { label: "The bookings of the rooms" };
const lanes = mountLanes(document.body, { rows, props });
bindWindow({ window, shape: "lanes", data: rows, show: (data, range) => lanes.update(data, { ...props, from: range?.from, to: range?.to }) });

// A table has no time of its own, so the page names the fields.
const table = createShapeTable(document.body, { label: "The bookings", shape: "table", data: { rows: rows.spans } });
bindWindow({ window, times: { part: "rows", start: "start", end: "end" }, data: { rows: rows.spans }, show: (data) => table.setData(data) });

// The page reads and changes the same window.
window.set({ from: 0, to: 3_600_000 });
window.clear();
```

- A pull over the picture makes a window. A pull at an end moves that end, and a pull in the window moves all of it.
- A press outside the window, the key Escape and the button "Show all the time" remove the window.
- The timeline has two sliders for a keyboard and a screen reader: the start and the end of the window.
- A span stays when a part of it is in the window. A row with a time that the filter cannot read stays too, so a filter hides no fault.
- `bindWindow` starts `show` at once, and after each change of the window. Its `setData` gives new data, and its `stop` ends the bond.
- For a viewer of totals, for example a bar chart, the page adds the rows up in `show`.
- `mountTimeline` gives the event `window` with the two ends in milliseconds. The prop `window` sets the window from a page document.
- The timeline takes the same input `telemetry` as the other charts. Data with a fault has a message in the place of the picture.

The entry `/charts/catalog` has `TIMELINE_RECORD`. It names the shapes `time-series` and `lanes`, the event `window`, and `mountTimeline` as the live component.

## A lens bar

A lens bar is a row of named strategies, for example the rules for the order of a queue. A person chooses one.

```ts
import { createLensBar } from "@mark1russell7/visuals/charts/lenses";
import { createSelection } from "@mark1russell7/visuals/charts/core";
import "@mark1russell7/visuals/charts.css";

const choice = createSelection(["fifo"]);
const lenses = [{ id: "fifo", name: "FIFO", say: "The oldest job starts first." }, { id: "sjf", name: "Shortest first" }];
createLensBar(document.querySelector("#order")!, { label: "The order of the queue", lenses, choice });
choice.listen((keys) => console.log([...keys][0]));
```

- Give one choice to each bar of a page. Each bar then shows the same lens, and each view that listens changes with it.
- The bar has one tab stop. The arrow keys, `Home` and `End` choose a lens.

`mountLensBar` puts a lens bar in a page for a host of components. It reads the shape `options` of `@mark1russell7/splay/shapes`.

- Each option is one lens. Its `title` is the text of the button, and its `summary` is the sentence of the lens.
- The prop `lens` gives the first chosen lens. The event `lens` gives the id of a lens that a person chooses.

The entry `/charts/catalog` has `LENSES_RECORD`, the record of this bar. It names the shape `options`, the JSON Schema of the props, and `mountLensBar` as the live component.

## A tick stepper

The stepper plays a pure function that gives the next state from a state. The page draws each state.

```ts
import { createStepper } from "@mark1russell7/visuals/charts/stepper";

createStepper(document.querySelector("#player")!, {
  label: "The ticks of the queue",
  start: 6,
  tick: (waiting) => (waiting > 0 ? waiting - 1 : undefined),
  draw: (waiting) => console.log(waiting),
});
```

- The player has the buttons Play or Pause, Back, Step and Reset. A tick function that gives `undefined` ends the process.
- With the focus on a button, the left arrow goes one tick back and the right arrow goes one tick forward. `Home` goes to the start.
- A step back plays the ticks from the start again, so give the player a pure tick function.
- With `autoplay`, the player starts by itself. It waits for a person who asks for less motion.
- A player out of view or on a hidden page does not tick.

## A rollout of policies

The rollout compares policies over the same sampled futures. Each future gives a delay and a wait for each policy.
The cost is the weight times the delay, plus the wait.

```ts
import { createRollout } from "@mark1russell7/visuals/charts/rollout";

const policies = [
  { id: "hold", name: "Hold now", delay: [1, 1], wait: [10, 30] },
  { id: "fill", name: "Fill freely", delay: [5, 9], wait: [2, 2] },
];
createRollout(document.querySelector("#rollout")!, { label: "The cost of each rule", rollout: { policies }, weight: 1 });
```

- Each policy is a ridge of its cost, with a line at the median. A control changes the weight.
- The table gives the mean cost, the cost at p90 and the opportunity cost of each policy. It marks the lowest mean cost.
- The opportunity cost is the mean cost above the best policy of the same future.
- The page gives the results of its simulation. This entry has no simulator.

`mountRollout` puts a rollout in a page for a host of components. It reads the shape `options`.

- Each option is a policy. Its measures `delay` and `wait` give one value for each future, in the sequence of the rows.
- The chart does not read other measures. The logger gets one warning with their names.
- The props `weight` and `maxWeight` set the control. The event `weight` gives the weight that a person sets.

The entry `/charts/catalog` has `ROLLOUT_RECORD`, the record of this chart. It names the shape `options`, the JSON Schema of the props, and `mountRollout` as the live component.

## The finish of a task graph

This view shows the finish time for each count of workers, and the critical path.

```ts
import { createDag } from "@mark1russell7/visuals/charts/dag";

createDag(document.querySelector("#finish")!, {
  label: "The finish of the release",
  dag: {
    tasks: [{ id: "core", name: "Core" }, { id: "ship", name: "Ship", deps: ["core"] }],
    finish: [{ workers: 1, p10: 8, p50: 10, p90: 14, critical: { core: 1, ship: 1 } }],
  },
});
```

- Each row has a bar from p10 to p90 with a tick at the median. A person chooses a count of workers.
- The chosen count gives the share of each task on the critical path, and the path itself.
- The page gets the results from a Monte Carlo, for example `simulate` of `@mark1russell7/scheduler`. The view draws no picture of the graph.

### The spread of the finish, from the runs

A page with the runs of the Monte Carlo gives them to `dagFinishOf`. Each run has its finish time and the tasks of its critical path.

```ts
import { createDag, dagFinishOf, type DagRun } from "@mark1russell7/visuals/charts/dag";

const runs: DagRun[] = [
  { end: 9, critical: ["core", "ship"] },
  { end: 11, critical: ["core", "ship"] },
  { end: 15, critical: ["core", "ship"] },
];
createDag(document.querySelector("#finish")!, {
  label: "The finish of the release",
  dag: { tasks: [{ id: "core", name: "Core" }, { id: "ship", name: "Ship", deps: ["core"] }], finish: [dagFinishOf(1, runs)] },
});
```

- `dagFinishOf` gives the quantiles 0.1, 0.5 and 0.9, the share of each task on the critical path, and the finish of each run in `ends`.
- A run with the finish `null` has no finish in its horizon. It counts in the shares, but not in the spread.
- When the chosen count has `ends`, the view draws the spread: 30 bins of equal width, and a table of the three bands.
- The band `half` goes to the median, the band `most` goes to the quantile 0.9, and the band `tail` is above it. Each band has a lighter color.
- `dagSpread` gives the bins and the bands with no page. The procedure `charts.dagSpread` of `@procedures/visuals` gives the same data.

## The scenes of a catalog

A page that builds itself from data picks its parts from a catalog of components. The entry `/catalog` has a record for each scene and for the charts.
A record tells which data the component takes, which props it has, which events it gives and which module draws it.

| Record | Module | Data | What it shows |
| --- | --- | --- | --- |
| `scene.stage` | `/scenes/stage`, `mountStageScene` | `scene-marks` | Points, links, runs and fields of values in one space. |
| `scene.globe` | `/scenes/globe`, `mountGlobe` | `scene-globe` or `places` | Places and areas on the Earth. |
| `scene.globe-still` | `/scenes/globe-still`, `mountGlobeStill` | `scene-globe` or `places` | The same data as a picture with no WebGL. |
| `scene.orbits` | `/scenes/orbits`, `mountOrbits` | `scene-orbits` | Marks that move around a ball. |
| `scene.floor` | `/scenes/floor`, `mountFloor` | `scene-floor` | Marks with panels of details on the floor. |
| `scene.slabs` | `/scenes/slabs`, `mountSlabs` | `scene-slabs` | A board of slabs. |
| `scene.terrain` | `/scenes/terrain`, `mountTerrain` | `scene-terrain` | A ridge of values for each row, against the limit of the row. |
| `scene.work-graph` | `/scenes/work-graph`, `mountWorkGraph` | `graph` | The tasks of a graph. A higher block has more tasks that wait for it. |
| `scene.edge-tower` | `/scenes/edge-tower`, `mountEdgeTower` | `scene-towers` | The edges between two places as one tower that opens. |
| `scene.capacity` | `/scenes/capacity`, `mountCapacity` | `scene-capacity` | A capacity and its work. |
| `scene.lens` | `/scenes/lens`, `mountLens` | `scene-lens` | The levels of each host as planes, at one time of a fault. |
| `scene.lens-lanes` | `/scenes/lens-lanes`, `mountLensLanes` | `scene-lens` | The lanes of the same fault, with a cursor. Its event `time` gives the time to `scene.lens`. |
| `scene.graph` | `/scenes/graph`, `mountGraph` | `scene-picture` or `graph` | Boxes and edges on a flat canvas that a person moves. |
| `scene.scrubber` | `/scenes/scrubber`, `mountScrubber` | `scene-moments` | The time control. Its event `time` gives the time to other blocks. |

The entry `/catalog` does not import `three`. Only the module of a scene does, so a page loads it when it shows that scene.
The still globe, the flat picture, the lanes and the time control need no `three`.

```ts
import { checkCatalog } from "@mark1russell7/splay/catalog";
import { SHAPES } from "@mark1russell7/splay/shapes";
import { GLOBE_SCENE_RECORD, SCENE_SHAPES, STAGE_SCENE_RECORD } from "@mark1russell7/visuals/catalog";

const catalog = checkCatalog([GLOBE_SCENE_RECORD, STAGE_SCENE_RECORD], [...SHAPES, ...SCENE_SHAPES]);
```

```ts
import { mountGlobe } from "@mark1russell7/visuals/scenes/globe";

const globe = mountGlobe(document.body, {
  props: { label: "The height of two cities" },
  rows: {
    points: [
      { id: "quito", label: "Quito", level: "near", point: { lat: -0.2, lon: -78.5 }, value: 2850, unit: "m" },
      { id: "lima", label: "Lima", level: "ok", point: { lat: -12, lon: -77 }, value: 160, unit: "m" },
    ],
  },
  emit: (event, payload) => console.log(event, payload.id),
});
globe.update({ points: [] });
globe.destroy();
```

- `ENTRY_PARTS` tells for each entry with no picture of its own what it is. `ENTRY_SCENES` names the record that shows an entry of a scene.
- The [page of the options](https://mark1russell7.github.io/visuals/charts/) has an example for each option of the line chart and of the bar chart.
- The [catalog page](https://mark1russell7.github.io/visuals/catalog/) shows each record live, with the code that makes it. It counts the entries with an example.
- Give `SCENE_SHAPES` to the catalog together with the shapes of splay. Splay does not know the shapes of the scenes.
- `module.href` starts with `/shared/visuals/`. A host that serves the files of `build/` at a different address changes it.
- The modules import their packages by name, so a page needs a bundler or an import map. The time control imports no package.
- Labels, markers and levels have no record of their own. They are fields of the rows.
- `checkScene` gives each fault of the rows: the part, the row, the field and the reason. It also reads the limits that splay does not read.
- A scene does not draw a row with a fault. It draws the other rows, shows a note, and gives the logger one record for each fault, 20 or fewer.
- The scene follows `color-scheme` of its page. The input `theme` sets `light` or `dark`.
- A slider goes through the records, and the event `pick` gives the chosen id. A readout has the text of the record.
- On the floor, a chosen mark opens its panel, and the camera moves to them. After the last panel closes, the camera goes back.
- Below the picture, a closed table has the data of each part. It shows 1,000 rows or fewer of each part.
- `update` shows new rows and new props. `destroy` removes the elements and the listeners, and it releases the memory of the graphics card.
- A scene that is not in view stops its frames. It draws again when it comes into view.

A browser with no WebGL 2 shows the fallback of the scene. The globe, the orbits, the slabs, the terrain, the work graph and the capacity show a still picture. The stage and the floor show the table of the data.
The logger gets one record at the level `error`, and the span of the render has the status `ERROR`. The same occurs when the browser stops the WebGL context. The scene comes back when the browser gives the context again.

## The telemetry of a render

Some views record each render with a span and two metrics. They are, for example, the line chart, the bar chart, the lanes, the heat map, the flow chart and the table of a shape. The page gives them its tracer and its meter.

```ts
import { init } from "@mark1russell7/otel-ts";
import { createLine } from "@mark1russell7/visuals/charts/line";
import { chartTelemetry } from "@mark1russell7/visuals/charts/otel";

init({ serviceName: "my-page" });
const telemetry = chartTelemetry();

createLine(document.body, { label: "Open items", data: { points: [{ time: 0, value: 3 }] }, telemetry });
```

- A view imports no package, so the page gives the option `telemetry`. `chartTelemetry` of the entry `/charts/otel` gives it from the providers that otel-ts registers.
- Each render gets the span `visuals.chart.render`. Its attributes are the kind, the cause, the state and the count of the marks.
- The cause is `create`, `data` or `size`. The state is `ready`, `empty` or `fault`.
- Each render gets a point of `visuals.chart.renders` and of `visuals.chart.render.duration`, in seconds. Their attributes are the kind, the cause and the state.
- A render that throws has the status `ERROR`, the event `exception` and the attribute `error.type` on its span and its points.
- No signal has the name of the chart or a text of its data.
- An error of the tracer or the meter of the page does not stop the chart. With no telemetry, a render records nothing.
- `mountLine`, `mountBars`, `mountLanes`, `mountHeat` and `mountFlow` take the same input `telemetry`. The table of a lanes chart that cannot draw gets it too.
- The marks of the lanes and of the bar chart are the bars that the chart draws. Data with a fault has no bar.
- `CHART_METRICS`, `CHART_RENDER_SPAN` and `CHART_RENDER_ATTRIBUTES` give the names.
- The mounts of the scenes use the same span and the same metrics. The kind is the id of the record, for example `scene.globe`.
- A scene has two more causes: `theme` and `context`. The cause `context` is the loss or the return of the WebGL context.
- A scene has one more state: `fallback`. Its span has the status `ERROR`.

### The telemetry of a stage

A stage records the time of each picture on the main thread. `createStage` takes the option `telemetry`, and `stageTelemetry` gives it.

```ts
import { stageTelemetry } from "@mark1russell7/visuals/charts/otel";
import { createStage } from "@mark1russell7/visuals/three";

const stage = createStage(box, { content: capacity, theme, label: "A computer and its queue", telemetry: stageTelemetry("capacity") });
```

- The word of `stageTelemetry` is the attribute `visuals.stage.kind` of each signal. Use one of a small set of words.
- Each picture gets a point of `visuals.stage.frame.duration`, in seconds.
- A picture of 50 ms or longer is a long task of the page. It also gets a point of `visuals.stage.long_frames`.
- A change of the count of pixels by the budget gets a point of `visuals.stage.quality_changes`. Its attribute `visuals.stage.quality.change` is `lower`, `higher` or `held`.
- The span `visuals.stage.start` goes from the start of the stage to the end of its first picture.
- A content that throws gets a point of `visuals.stage.faults` and an error record. The error then goes to the browser as before.
- A lost WebGL context gets the same two signals, with the type `WebGLContextLost`.
- One stage writes at most 20 error records, so a content that throws in each picture does not fill the log.
- No signal has a record name or a label of the page.
- The mounts of the scenes give their `telemetry` and their `logger` to the stage. The kind is the id of the record.
- `STAGE_METRICS`, `STAGE_START_SPAN` and `STAGE_ATTRIBUTES` give the names.

## The entries and the colors of the charts

Each chart has an entry of its own. A page with no bundler loads only the chart that it shows.

| Entry | What it has |
| --- | --- |
| `/charts/bars` | The bar chart: its data, its check, its picture, its view and its mount function. |
| `/charts/chips` | The fit chip: its tones, the signs of the tones and its view. |
| `/charts/dots` | The dot plot: its data, its check, its picture, its view and its mount function. |
| `/charts/fan` | The fan: its data, its check, its picture and its view. |
| `/charts/flow` | The flow chart: its data, its check, its picture, its view and its mount function. |
| `/charts/forms` | A chart with a switch to its table: the words of the switch and its view. |
| `/charts/graph` | The view of a graph or a tree: its data, its check, its picture, its view and its mount function. |
| `/charts/heat` | The heat map: its data, its check, its scale, its picture, its view and its mount function. |
| `/charts/held` | The held bar: its values, its check, its picture and its view. |
| `/charts/lanes` | The lanes: their data, their check, their picture, their view and their mount function. |
| `/charts/line` | The line chart: its data, its check, its picture, its view and its mount function. |
| `/charts/line-layers` | More marks for the line chart: areas, named times and the names of the lines. It also has the choice of the lines of the readout. |
| `/charts/queue` | The queue: its data, its check, its picture and its view. |
| `/charts/rhythm` | Beats against beats in one loop: the exact times, the check, the picture and the view with its player. |
| `/charts/ranges` | The range cards: their data, their check, their picture and their view. |
| `/charts/table` | The table of each data shape: its columns, its rows and its view. |
| `/charts/timeline` | The timeline: the window of time of a page, its picture, its view, its mount function and the rows of a shape in a window. |
| `/charts/waves` | The waves of live signals: their data, their check, their levels, their picture, their view and their mount function. |
| `/charts/core` | The parts that the charts share: the axes, the frame of a plot, the shared words and the selection of many viewers. |
| `/charts` | Each name of the entries above. A page with a bundler imports from it. |
| `/charts/bundle` | The names of `/charts/bars`, `/charts/line`, `/charts/core` and `/charts/table` in one file. A page with no bundler loads one file for these charts. |
| `/charts/otel` | `chartTelemetry` and `stageTelemetry`: the telemetry of the charts and of a stage from the providers of the page. It imports `@opentelemetry/api`. |
| `/charts/catalog` | The records of the charts for a catalog of components. The line chart, the bar chart, the flow chart, the heat map, the lanes, the timeline, the lens bar and the rollout have a record. |

- The build measures the JavaScript of each chart: its entry and the shared files that the entry loads.
- Each chart has its own budget in `tsdown.config.ts`, and the build stops above a budget.
- A new chart comes with its own entry and its own budget.
- The build makes `/charts/bundle` in a pass of its own. The file imports no other file and no package, and it has its own budget.
- A test fails when a module of `/charts/bundle` imports three.js.

The style sheet is plain CSS. A chart takes its font and the color of its text from the page.
The default colors of the series follow the property `color-scheme` of the page.

| Variable | What it sets | Default |
| --- | --- | --- |
| `--chart-ink` | The color of the texts of the legend and of the readout, and of the names of the reference lines. | The color of the text |
| `--chart-quiet` | The color of the texts of the axes, of the names in the readout, of the line at the chosen step, of the reference lines and of the notes of bars. | 68% of the color of the text |
| `--chart-line` | The color of the lines of the grid. | 16% of the color of the text |
| `--chart-surface` | The color in the ring of a dot, of a line and of the name of a reference line, and between two bars of a stack. Give it the color behind the chart. | `Canvas` |
| `--chart-focus` | The color of the outline of the picture that has the keyboard. | `Highlight` |
| `--chart-series-1` | The color of the bands and of the middle line of a fan, of the first group of lanes and of a queue, of the bars of range cards, of the beats of the rhythms, and of the first series of a line chart and of a bar chart. | A blue |
| `--chart-series-2` | The color of the first line on top of a fan, of the second group of lanes and of a queue, of the beats that rhythms share, and of the second series of a line chart and of a bar chart. | An orange |
| `--chart-series-3` | The color of the second line on top of a fan, of the third group of lanes and of a queue, and of the third series of a line chart and of a bar chart. | A green |
| `--chart-series-4` to `--chart-series-8` | The colors of the fourth to the eighth series of a line chart and of a bar chart. | Five more colors that each person tells apart |
| `--chart-heat-low` | The lightest color of the scale of a heat map. | A pale blue |
| `--chart-heat-high` | The strongest color of the scale of a heat map. The other colors mix the two colors. | A dark blue, and a pale blue on a dark surface |
| `--chart-alert` | The color of the hatch of lanes, where the bars hold more than the capacity, of the bar of an aged item of a queue, and of a reference line with `alert: true`. | A red |
| `--chart-good` | The status palette: the color of the sign of a fit chip of the tone `good`. | A green |
| `--chart-warning` | The color of the sign of a fit chip of the tone `warning`, and of a wave near its limit. | A yellow |
| `--chart-serious` | The color of the sign of a fit chip of the tone `serious`. | An orange |
| `--chart-critical` | The color of the sign of a fit chip of the tone `critical`, of the gap of a held bar, and of a wave over its limit. | `--chart-alert` |
| `--chart-height` | The height of the picture. | `15rem` for a fan |
| `--chart-lane-height` | The height of one lane, for lanes with no `--chart-height`. | `10rem` |
| `--chart-queue-rows` | The count of the rows of chips of a queue with no `--chart-height`. One row is 29 pixels high. | `4` |
| `--chart-card-width` | The least width of a range card and of a card of a wave. The grid puts as many cards in a row as the page has space for. | `15rem` |

## The colors of a style sheet

A page has its colors in the custom properties of its style sheet. A 3D scene and a picture for a file need each color as a value.
The entry `/colors` reads the same properties from the text of the sheet. It has no browser and no package.

```ts
import { mixed, pageColors, sheetReader } from "@mark1russell7/visuals/colors";

const css = ':root { --ink: #16181d; --tone: var(--ink) } @media (prefers-color-scheme: dark) { :root { --ink: #f4f5f7 } }';
const dark = pageColors(css, "dark");
console.log(dark("var(--tone)")); // #f4f5f7
console.log(mixed(dark("var(--tone)"), "#000000", 0.5));
console.log(sheetReader(css, "dark")("var(--none)")); // undefined
```

| Function | What it gives |
| --- | --- |
| `pageColors(css, scheme, names?)` | A reader of the colors in the scheme `light` or `dark`. A value that the sheet does not have gives the grey `NO_COLOR`. |
| `sheetReader(css, scheme, names?)` | The same reader, but a value that the sheet does not have gives `undefined`. A check of a sheet uses it. |
| `sheetTokens(css, selector)` | The custom properties of the blocks of one selector. |
| `mixed(a, b, part, strength?)` | The mix of two hexadecimal colors in linear light, as `Color.lerp` of three.js gives it. |
| `lightOf`, `colorOfLight` | The three parts of the light of a color, and the color of three parts. |

- The readers follow `var()` with its fallback, and `light-dark()`. A name that uses itself has no color.
- The dark values are in a block with `prefers-color-scheme: dark`, or in `:root[data-theme="dark"]`. The reader does not use a block for the printer.
- `names` gives more properties, for example the names that a chart uses. They win over the sheet.
- The procedures `colors.sheet` and `colors.mix` of `@procedures/visuals` give the same values as typed calls.

## The elements of a page

The entry `/dom` has one builder for HTML and SVG, with no framework and no package. Its import uses no API of a browser, so a test in Node.js can import it.

```ts
import { h, s, themeButton, whenNear } from "@mark1russell7/visuals/dom";

const dot = s("svg", { viewBox: "0 0 8 8", "aria-hidden": true }, s("circle", { cx: 4, cy: 4, r: 3 }));
const card = h("section", { class: "card", on: { click: () => console.log("open") } }, h("h2", null, dot, "Jobs"));
document.body.append(themeButton({ class: "quiet" }), card);
whenNear(card, () => card.append("The chart starts here."));
```

| Function | What it does |
| --- | --- |
| `h`, `s`, `el` | They make an element of HTML, an element of SVG, or the one that the tag needs. |
| `setAttrs`, `append`, `attrText` | They set the attributes and add the children by the rules below. |
| `treeNode` | It makes the elements of a tree of plain data. |
| `treeMarkup` | It gives the HTML text of such a tree, for a server. It escapes each text, and it refuses a tag with raw text, for example `script`. |
| `mounted` | It marks the root of a component with the id of its record. |
| `whenNear` | It starts a part one time, when the part comes near the screen. |
| `pressReady` | It operates a click that came before the page was ready, and measures the wait as `page.press.wait` in User Timing. |
| `isDarkPage`, `watchTheme`, `themeButton` | They give the theme, tell each change of the theme, and make the button that changes it. |

- The builder leaves out an attribute or a child that is `null`, `undefined` or `false`. A list of children becomes flat.
- The value `true` gives an empty attribute. An `aria-` attribute gets the text `true`, because ARIA reads only that text.
- `text` sets a plain text. `html` sets HTML with no check, so give it only a text that is safe.
- A key `on<event>` with a function adds a listener. The key `on` takes a record of listeners.
- The theme button keeps the choice under the key `theme` of the local storage. The option `key` changes it.

## The camera maths

The entry `.` has pure functions. A page with no WebGL 2 and a test in Node.js use the same functions as the stage.

| Function | What it gives |
| --- | --- |
| `viewAxes` | The three axes of the camera of a view. |
| `fitDistance`, `capDistance` | The distance at which the camera shows points, or a cap of a ball. |
| `cameraPosition`, `viewOf` | The position of a camera from its place, and the place from its position. |
| `placeBetween`, `moveAt`, `easeInOut` | A place on the way between two places, and the place at a time of a move. |
| `ballView` | A view that shows points on a ball, from above their middle. The points fill the width or the height of the picture. |
| `clampPlace`, `stageLimits` | A place in the limits of a stage, and the limits from the content. |
| `reachOf`, `nearDepth` | The radius of the ball that holds the content, and the nearest depth that the camera draws. |
| `keyAction` | The action of a key. |
| `turnAcross`, `speedAt` | The turn that moves the surface of a ball by the height of the picture, and the zoom speed at a height. |
| `screenPoint` | The point of a picture that shows a point of the world, in CSS pixels. |
| `highlightOf`, `isClick` | The highlight of a record, and the difference between a click and a drag. |
| `approach` | One step of a value to its goal, for a part that changes with time. |
| `stageSupported` | True when the browser can show a stage. It gives false in Node.js. |

The space of a stage has the y axis up. A place has a target, a polar angle from the y axis, an azimuth around it and a distance.

The license is MIT.
