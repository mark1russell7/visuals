---
"@mark1russell7/visuals": minor
---

The charts have three new parts for a table of options: a held bar, a fit chip and a link cell.

- The new entry `./charts/held` has the held bar: the amount that a person holds against the amount that they need. The bar has the held part, an optional part up to the best case, a tick at the need and a dashed gap to the need. A text above the bar tells each value. `heldPicture` gives the picture with no browser, `heldScale` gives one scale for the bars of a table, and `createHeldBar` makes the view.
- The new entry `./charts/chips` has the fit chip: a word and a tone of the status palette (`good`, `warning`, `serious`, `critical` or `unknown`). Each tone has a sign of a different shape, so a color is never the only source. `createFitChip` makes the view.
- The table of a shape has the new column kind `link`. A cell of such a column is a `ShapeLink` with an address and a text, and the view shows it as a link. A link to an other site opens in a new tab with no access to the page. An address with an other scheme, for example `javascript:`, stays as a text. In the shape `table`, a field with records `{ href, text }` gives a column of the kind `link`.
- The style sheet has the status palette: `--chart-good`, `--chart-warning`, `--chart-serious` and `--chart-critical`.
- The held bar and the fit chip log a warning for values with a fault, as the other charts do. Each new entry has its own size budget.

This change is breaking for some users of the types: `ShapeTableKind` has the new member `link`, and `ShapeCell` has the new member `ShapeLink`. A `Record` of each kind, or a test of each kind of a cell, needs a branch for them.
