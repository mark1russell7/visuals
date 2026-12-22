---
"@mark1russell7/visuals": patch
---

The views of the fan, the lanes and the queue have the new option `logger`. Data that a chart cannot draw gives one warning for each fault, with its part and its reason. With no `logger`, the warnings go to otel-ts in Node, and nowhere in a browser. A mount function gives one record of a fault, as before. PATCH: a new optional option before 1.0.0.
