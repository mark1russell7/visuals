---
"@mark1russell7/visuals": patch
---

A fan can have `utc: true`: each `x` is then a time in milliseconds. The ticks of the steps are at full units of the clock (10:00, 10:15), as in the lanes. The default texts of the steps are dates in UTC. The live component `mountFan` uses it, so its ticks are not at steps after the first time. PATCH: a new optional field before 1.0.0.
