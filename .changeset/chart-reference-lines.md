---
"@mark1russell7/visuals": minor
---

The line chart and the bar chart draw reference lines. Each line has a name and a value. It is dashed, it has its name at its end, and it is in the legend, the text and the table view. A reference line does not count toward `LINE_SERIES_LIMIT`.

The line chart has three more options. The option `dashed` names the series with a dashed line. The options `times` and `values` set the `min` and the `max` of each axis.

The bar chart has four more options. The option `marked` names one bar that the chart shows with more weight. The option `notes` gives a note for a bar, in the readout, the text and the table view. The option `values` sets the ends of the axis of the values. The function `onSelect` of the view starts after a click or a tap on a bar, or after Enter or Space on the chosen bar. The mount gives the event `select`.

A limit makes an axis longer, but it does not cut a value. A chart does not use a limit that cuts a value, and it logs the limit as a warning. It also logs a reference line with an empty name or with no finite value. It logs a name of `dashed`, `marked` or `notes` that the data does not have. The functions `lineOmissions` and `barsOmissions` give these parts. The log goes through `@mark1russell7/otel-ts`, which the chart loads only on its first warning.

Some exported interfaces have new members that are necessary, for example `LineSet.references` and `Bar.marked`. A program that makes these objects itself must add the members.
