---
"@mark1russell7/visuals": minor
---

The line chart and the bar chart can take the place of a chart that a page draws by hand:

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
