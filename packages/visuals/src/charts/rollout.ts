// The entry `./charts/rollout`: the policies over sampled futures as ridges, and no other chart.
export { ROLLOUT_BINS, checkRollout, rolloutCosts, rolloutRidges, rolloutRows, type Rollout, type RolloutFault, type RolloutPolicy, type RolloutRidge, type RolloutRidges, type RolloutRow } from "./rollout-model.ts";
export { ROLLOUT_MAX_WEIGHT, ROLLOUT_WORDS, createRollout, type RolloutOptions, type RolloutView, type RolloutWords } from "./rollout-view.ts";
export { mountRollout, rolloutOfOptions, type RolloutMeasureRow, type RolloutMount, type RolloutMountInput, type RolloutOfOptions, type RolloutOptionRow, type RolloutPicked, type RolloutProps, type RolloutRows } from "./rollout-mount.ts";
