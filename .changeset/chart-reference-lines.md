---
"@mark1russell7/visuals": minor
---

The line chart and the bar chart draw reference lines. Each line has a name and a value. It is dashed, it has its name at its end, and it is in the legend, the text and the table view. A reference line does not count toward `LINE_SERIES_LIMIT`.

The line chart has three more options. The option `dashed` names the series with a dashed line. The options `times` and `values` set the `min` and the `max` of each axis.

The bar chart has four more options. The option `marked` names one bar that the chart shows with more weight. The option `notes` gives a note for a bar, in the readout, the text and the table view. The option `values` sets the ends of the axis of the values. The function `onSelect` of the view starts after a click or a tap on a bar, or after Enter or Space on the chosen bar. The mount gives the event `select` with the payload `BarsSelected`. Its names are not `null`. A mount with no `emit` function has no select. It does not tell the keys of a select, and it shows no pointer for a click.

A limit makes an axis longer, but it does not cut a value. A chart does not use a limit that cuts a value, and it logs the limit as a warning. It also does not use a `max` at the floor when each value is at the floor, because that axis has no length. It logs a reference line with an empty name or with no finite value, and a name of `dashed`, `marked` or `notes` that the data does not have. The functions `lineOmissions` and `barsOmissions` give these parts.

The warnings go to the option `logger` of the view or the mount. Give the logger of the page, for example `diagnostics` of `@mark1russell7/otel-ts/log`. With no logger, the warnings go to otel-ts in Node, and nowhere in a browser. The import of the logger of otel-ts has the comments `@vite-ignore` and `webpackIgnore`, so Vite and webpack do not resolve it.

This version has these breaking changes. Before 1.0.0, a breaking change increases the MINOR number.

- `BarsWords` has two more necessary members: `marked` and `note`. A program that gives a full `BarsWords` must add them. A program that gives `Partial<BarsWords>` to a view does not change.
- Some other exported interfaces have new necessary members, for example `LineSet.references`, `BarsSet.marked`, `Bar.marked` and `LineMark.dashed`. A program that makes these objects itself must add the members.
- The `emit` function of `mountBars` gets the event `pick` with `BarsPicked` or the event `select` with `BarsSelected`. Before, it got only `pick`. A function with the type `(event: "pick", payload: BarsPicked) => void` does not compile now.
- A host of `mountBars` gets a `select` event after each click on a bar, and after Enter or Space on the chosen bar. A host that reads only `pick` must ignore the other events.
- The package needs Node.js 22.15.0 or later. Before, it needed Node.js 22. `@mark1russell7/otel-ts` and the OpenTelemetry packages need 22.15.0.
