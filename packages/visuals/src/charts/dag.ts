// The entry `./charts/dag`: the finish times of a task graph by count of workers, with its critical path and the spread of its runs.
export { DAG_KNEE_GAIN, checkDag, criticalPath, criticalShare, dagKnee, type Dag, type DagFault, type DagFinish, type DagTask } from "./dag-model.ts";
export { DAG_BANDS, DAG_SPREAD_BINS, dagFinishOf, dagSpread, type DagBand, type DagBandRange, type DagBin, type DagRun, type DagSpread } from "./dag-runs.ts";
export { DAG_WORDS, createDag, type DagOptions, type DagView, type DagWords } from "./dag-view.ts";
export { mountDag, type DagEvent, type DagMount, type DagMountInput, type DagProps, type DagRows } from "./dag-mount.ts";
