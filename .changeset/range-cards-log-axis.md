---
"@mark1russell7/visuals": patch
---

A measure of the range cards takes the option `scale`: `linear`, the default, or `log`. A log axis has ticks at 1, 2 and 5 times each power of 10, and a range with the value 0 has a symmetric log. The new function `logAxis` of `/charts/ranges` gives the axis, and `ChartAxis` has the new optional field `log`. `axisPart`, `axisText`, `valueText` and `fixedAxis` read it. The words of the cards have the new function `log`, for the name of a measure with a log axis. `mountRanges` takes the prop `log` with the names of the measures, and `RANGES_RECORD` has the version 1.1.0. PATCH: new options before 1.0.0, and the default keeps the earlier picture.
