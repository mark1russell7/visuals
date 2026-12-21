---
"@mark1russell7/visuals": patch
---

Eight charts get a component record and a mount function for the catalog of splay: the stepper, the task finish, the queue, the fan, the held bars, the range cards, the table and the fit chips. The records are `STEPPER_RECORD`, `DAG_RECORD`, `QUEUE_RECORD`, `FAN_RECORD`, `HELD_RECORD`, `RANGES_RECORD`, `TABLE_RECORD` and `CHIPS_RECORD` in the entry `./charts/catalog`. Each mount function is in the entry of its chart. `createQueue`, `createFan` and `createRangeCards` get the option `telemetry`: a span and the metrics of each render. A query for the shape `categories` now also gives the queue, after the bar chart. PATCH: new backward compatible features before 1.0.0.
