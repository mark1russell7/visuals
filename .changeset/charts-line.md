---
"@mark1russell7/visuals": patch
---

The entry `./charts` has a fifth flat chart: the line chart. It shows one to three series over time, with a band around a line and the difference of two series in a plot of its own. `lineModel` gives the picture as plain data with no browser, `createLine` is the view, and `lineTable` gives the table view. The pointer and the arrow keys read the same values. The new entry `./charts/line` has only this chart. The new entry `./charts/catalog` has `LINE_RECORD`, the record of the chart for the catalog of components of `@mark1russell7/splay`.

A fix of the axes of all the charts: `niceAxis` keeps each digit of large numbers. Before, values with 13 digits or more could be outside the plot. An axis above 2^53 has only its two ends as ticks, and before it did not stop.
