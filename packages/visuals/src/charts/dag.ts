// The entry `./charts/dag`: the finish times of a task graph by count of workers, with its critical path.
export { DAG_KNEE_GAIN, checkDag, criticalPath, criticalShare, dagKnee, type Dag, type DagFault, type DagFinish, type DagTask } from "./dag-model.ts";
export { DAG_WORDS, createDag, type DagOptions, type DagView, type DagWords } from "./dag-view.ts";
