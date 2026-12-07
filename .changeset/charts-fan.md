---
"@mark1russell7/visuals": patch
---

The entry `./charts` has the flat charts of a page, with the style sheet `./charts.css`. The entry imports no three.js. The build stops when the JavaScript of the entry is larger than a budget. Its first chart is the fan: a forecast of one quantity. A fan has a middle line, bands of quantiles around it, and two lines or fewer on top. `createFan` makes the view: a legend, a picture, a line at the chosen step and a readout. The picture follows the width of its container. An `input` of the type `range` gives the steps to a keyboard and a screen reader. `checkFan` gives the faults of a fan as data. `fanPicture` gives the geometry of the picture with no browser, and `fanTable` gives the values as a table. `niceAxis`, `tightAxis` and `tickStep` give the round ticks of an axis.
