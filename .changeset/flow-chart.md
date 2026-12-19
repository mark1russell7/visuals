---
"@mark1russell7/visuals": patch
---

The new entry `./charts/flow` draws data of the shape `flow`: each amount is a band from its source to its target, between columns of nodes. `flowModel` gives the columns, the heights and the bands, with few crossings. Data with a loop gives the fault `cycle`. `createFlow` names the source, the target and the amount of the chosen band. It shows the table of the links when it has no picture.

`FLOW_RECORD` is the record of the chart in the catalog. `logOmissions` and `omissionLog` get an optional body of the record, and `CHART_FAULT_MESSAGE` is the body for data that a chart cannot draw.
