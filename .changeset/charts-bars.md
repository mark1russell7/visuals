---
"@mark1russell7/visuals": patch
---

The entry `./charts` has a sixth flat chart: the bar chart. It shows one value for each name, with one to three series in groups or in stacks. `barsModel` gives the picture as plain data with no browser: the scale, the ticks, the bars and the labels. The length of a bar is in proportion to its value, and no two labels overlap. One last bar has the sum of the names above a limit, and the bars are flat on a narrow chart. `createBars` is the view, and `barsTable` gives the table view. The new entry `./charts/bars` has only this chart. The entry `./charts/catalog` has `BARS_RECORD`, the record of the chart for the shape `categories`.

A fix of the axes of all the charts: `niceAxis` with whole ticks gives an axis with a length for a value that is much smaller than 1. Before, the two ends of such an axis were equal.
