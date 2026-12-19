---
"@mark1russell7/visuals": patch
---

The new entry `./charts/graph` draws the data of the shapes `graph` and `tree` as boxes and routed edges. The layout comes from `ireko`, and the build copies it into the entry, which has its own size budget. The new entry `./charts/graph-routes` gives the corner router of `@mark1russell7/highways`, an optional peer dependency. The entry `./charts/catalog` has the new records `GRAPH_RECORD` and `TREE_RECORD`. Data with a fault shows its table. Each render of the view gives a span and the metrics of the render, with the option `telemetry`.
