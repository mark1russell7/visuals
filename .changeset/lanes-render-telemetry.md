---
"@mark1russell7/visuals": patch
---

The lanes chart takes the option `telemetry`, as the line chart does. `createLanes` and `mountLanes` give the span `visuals.chart.render` and the points of `visuals.chart.renders` and `visuals.chart.render.duration` for each render, with the kind `lanes` and the count of the bars. The table of a lanes chart that cannot draw gets the same telemetry. PATCH: a new optional option before 1.0.0.
