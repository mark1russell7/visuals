---
"@mark1russell7/visuals": patch
---

The ridges of the rollout and the bins of the spread of a task graph now count their values with `linearHistogram` of `@mark1russell7/rigor-statistics`, not with a local loop. The counts do not change. The range of `@mark1russell7/rigor-statistics` is now `^0.2.45`, the first release with `linearHistogram`. The size budget of `./charts/rollout` is now 33,100 bytes. PATCH: an internal change and a dependency raise, with no change to the public API.
