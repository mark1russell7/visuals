---
"@mark1russell7/visuals": patch
---

Four views of a scheduler, a picture option and two fixes of the scrubber.

- The entry `./charts/lenses` has a lens bar: a row of named strategies with keyboard switching. Bars that share one choice from `createSelection` have the same lens.
- The entry `./charts/stepper` has a player of a pure tick function, with Play, Pause, Step and Reset.
- The entry `./charts/rollout` has policies over sampled futures as ridges, with the cost weight as a control and a table with the opportunity cost.
- The entry `./charts/dag` has the finish of a task graph by count of workers, and its critical path.
- `plainLooks` of `./graph` has the option `keepNames`, so each name stays readable in a far view.
- The scrubber does not move by itself for a person who asks for less motion, and a replay then goes in large steps.
- The entry `./scrubber` has `adoptScrubberStyle`, for a page that cannot load the style sheet.
