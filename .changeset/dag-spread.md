---
"@mark1russell7/visuals": patch
---

The view of a task graph draws the spread of the finish from the runs of a Monte Carlo. The entry `./charts/dag` has `dagFinishOf`, which gives the result of one count of workers from its runs, and `dagSpread`, which gives the bins and the three bands of the finish times. A result can keep the finish of each run in `ends`, and `checkDag` gives the fault `ends` for a time that is not finite. The size budget of `./charts/dag` is now 37,000 bytes. PATCH: new backward compatible features before 1.0.0.
