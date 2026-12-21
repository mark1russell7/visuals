---
"@mark1russell7/visuals": patch
---

The new entry `./charts/timeline` has one window of time for the viewers of a page: `createTimeWindow`, `bindWindow`, `createTimeline`, `mountTimeline` and `rowsInWindow`. The entry `./charts/catalog` has the new record `TIMELINE_RECORD`. A row of `lanesOfSpans` and `mountLanes` can have a `series`, which gives the color of its bar. The lanes and the line chart take the option `series`, so a filter does not change a color. The table of a shape takes the options `sortable` and `filterable`, also as props of `mountTable`, and `shapeTableRows` gives the same rows with no browser. PATCH: new backward compatible features before 1.0.0.
