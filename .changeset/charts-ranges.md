---
"@mark1russell7/visuals": patch
---

The entry `./charts` has a fourth flat chart: range cards. A grid of small cards compares the spread of each group, for example each level of a queue. Each card has one bar for each measure, from the low value to the high value, and a tick at the middle value. The cards share one axis for each measure, so the same length is the same spread in each card. A pointer chooses a card, and each other card shows the bars of that card as outlines. The new entry `./charts/ranges` has the cards only, with its own size budget. `checkRanges` gives the faults of the data, `rangeStrip` gives the geometry of a card with no browser, and `rangeTable` gives the table view. `createRangeCards` makes the view, with a legend, a readout and a slider for a keyboard. The style sheet `charts.css` has the rules of the cards, and the new property `--chart-card-width`.

A fix of the axes of all the charts: `niceAxis` and `tickStep` gave an end that is not a number for values near 5e-324, and an end that is not finite for values near 1.8e308. Now each end is finite and each step is more than 0.
