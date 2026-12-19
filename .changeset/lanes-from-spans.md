---
"@mark1russell7/visuals": patch
---

The lanes chart draws the data of the shape `lanes` of splay: rows with a lane, a start, an end and an optional label. `mountLanes` puts the chart in an element, and `LANES_RECORD` in `/charts/catalog` is its record for a catalog of components. `lanesOfSpans` is the map from the rows to the lanes. A chart that cannot draw its data shows the table of the shape.

The data of the lanes has two new optional fields. With `utc: true`, the times are in milliseconds since 1970, with dates and ticks at full units in UTC. With `whole: true`, each tick of the sizes is a whole number.
