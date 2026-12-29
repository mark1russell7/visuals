// What each entry of the package is, for a page that lists the entries. The names are the keys of `exports` in `package.json`.
// A test compares the two lists with the package and with the records, so a new entry fails there until a list or a record has it.

/** The entries of the scenes for a program, each with the id of the record of its component. */
export const ENTRY_SCENES: Readonly<Record<string, string>> = {
  "./three": "scene.stage",
  "./globe": "scene.globe",
  "./globe-still": "scene.globe-still",
  "./orbits": "scene.orbits",
  "./floor": "scene.floor",
  "./slabs": "scene.slabs",
  "./terrain": "scene.terrain",
  "./work-graph": "scene.work-graph",
  "./edge-tower": "scene.edge-tower",
  "./capacity-stage": "scene.capacity",
  "./lens": "scene.lens-lanes",
  "./lens-stage": "scene.lens",
  "./graph": "scene.graph",
  "./scrubber": "scene.scrubber",
};

/** The entries with no component, each with the text that tells what the entry is. */
export const ENTRY_PARTS: Readonly<Record<string, string>> = {
  ".": "the maths of the camera and of the views",
  "./marks": "the types and the check of the marks, which are rows of scene.stage",
  "./markers": "the marks of a stage, which are rows of scene.stage",
  "./capacity": "the data and the maths of scene.capacity",
  "./zoom": "the levels of a nest and their flat picture: a page gives it the boxes as functions and objects, which no row has",
  "./zoom-stage": "the same levels on a stage of the page",
  "./bubble": "the way into a bubble and back as data: a page gives it the sources of its scenes, which no row has",
  "./bubble-stage": "clear balls on a stage, each with a live scene: a page gives it the sources of its scenes, which no row has",
  "./waves-stage": "the live signals of the marks of a stage: a layer that a page puts on top of its own stage. The same signals in a page are chart.waves",
  "./tour": "the stops of a tour: a page gives it a function that moves the picture of the page, which no row has",
  "./graph/canvas": "the camera and the gestures of a canvas: a page gives it its own elements, which no row has",
  "./graph/rhythm": "the beats of a graph: a layer that a page puts on top of the picture of scene.graph, which no row has",
  "./labels": "the names of a stage, which each scene has as a prop",
  "./gltf": "the export of a scene as a file, which draws nothing",
  "./colors": "the colors of a style sheet as plain values, which draws nothing",
  "./dom": "the builder of the elements of a page, which each view of a page can use",
  "./catalog": "the records",
  "./charts": "each chart in one entry, for a page with a bundler",
  "./charts/bundle": "the bar chart, the line chart and the table view in one file: each has its record under its own entry",
  "./charts/catalog": "the records of the charts",
  "./charts/core": "the shared parts of the charts",
  "./charts/forms": "the switch between a chart and its table: a page gives it the mount function of the chart, which no row has",
  "./charts/graph-routes": "the router of the graph chart, which is an option of it",
  "./charts/line-layers": "more marks of the line chart, which are an option of it",
  "./charts/otel": "the tracer and the meter of the charts",
};
