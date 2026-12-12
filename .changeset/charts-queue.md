---
"@mark1russell7/visuals": patch
---

The entry `./charts` has a third flat chart: the queue. It shows the items that wait, in the order of service. Each item is a chip, and the area of a chip grows with the size of its item. A bar below each chip fills as the item waits. An item that waits its aging time is aged, and its bar has the color of an alert. A queue with levels has a head at the start of each run of a level. The plot has a fixed height, and the items that have no space are one text at the end. So a long queue has few elements. The new entry `./charts/queue` has the queue only, with its own size budget. `checkQueue` gives the faults of the data, `queuePicture` gives the geometry with no browser, and `queueTable` gives the table view. `createQueue` makes the view, with a legend, a readout and a slider for a keyboard. The style sheet `charts.css` has the rules of the queue, and the new property `--chart-queue-rows`.
