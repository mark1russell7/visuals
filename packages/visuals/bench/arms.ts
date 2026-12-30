/**
 * The runner of a speed gate of this package: the base commit, the head commit and the flip (the head with each sample
 * `FLIP_SLOW` times slower), each arm in a fresh child. `bars-draw.ts` and `capacity-step.ts` start it in CI.
 */
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { gateLine, gateRecord, gateRunPlace, jobModels, readTwice, writeGateLine, writeGateRecord, writeGateVerdict, type JobModel, type PairedTime } from "@mark1russell7/rigor-bench";
import { checkoutArm, freshRun, repoCommit, type BenchEnv } from "@mark1russell7/rigor-bench/fresh";
import { createPrinter } from "@mark1russell7/text/print";
import { BASE_ARM, FLIP_ARM, FLIP_SLOW, HEAD_ARM, recordCases, type DrawRead } from "./bars-draw-gate.ts";

/** 8 rounds: each pair has each order 4 times. */
const DEFAULT_ROUNDS = 8;
/** The longest time of one child. */
const CHILD_TIMEOUT_MS = 2 * 60_000;
/** The folder of the package, relative to the root of the repository. */
const PACKAGE = "packages/visuals";

/** The parts of a gate that differ. */
export interface GateRun {
  /** The id of the gate. The gate record has this name. */
  readonly gate: string;
  /** The name of the script in this folder, for the text of a usage error. */
  readonly script: string;
  /** The name of the child in this folder. It takes `--case`, `--package` and `--slow`. */
  readonly child: string;
  readonly cases: readonly string[];
  /** The title of the gate line. */
  readonly title: string;
  /** This function reads the pairs of the run. */
  readonly read: (pairs: Readonly<Record<string, readonly PairedTime[]>>) => DrawRead;
}

/**
 * This function writes the read of a gate: its line, its verdict and its gate record. A pass gives no line, but it gives a
 * record. The record goes into the folder `GATE_RECORD_DIR`. Without that folder, the function writes no record.
 */
export function writeRead(gate: Pick<GateRun, "gate" | "title">, read: DrawRead, models: readonly JobModel[]): void {
  writeGateLine(gateLine(read.cases, { title: gate.title, enforced: true, reason: read.gate.reason, models }));
  writeGateVerdict(read.gate.outcome);
  writeGateRecord(gateRecord({ gate: gate.gate, title: gate.title, enforced: true, at: new Date(), ...gateRunPlace(process.env), cases: recordCases(read) }));
}

/** One run of the arms: its pairs, and the facts of its computer. */
export interface ArmsRun {
  readonly pairs: Readonly<Record<string, readonly PairedTime[]>>;
  readonly env: BenchEnv;
}

/**
 * This function reads a gate, and gives the run and the read that decide. It gives `line` one JSON text for each pair, and one for each verdict.
 *
 * A no read starts one second read with two times the rounds (`readTwice`). A pass or a block of the first read is final.
 *
 * @param start - This function runs the arms with a count of rounds.
 */
export async function readGate(gate: Pick<GateRun, "read">, rounds: number, start: (rounds: number) => Promise<ArmsRun>, line: (text: string) => void): Promise<{ run: ArmsRun; read: DrawRead }> {
  const readOnce = async (count: number, first?: { readonly read: DrawRead }): Promise<{ run: ArmsRun; read: DrawRead }> => {
    if (first !== undefined) line(`The first read gave no outcome: ${first.read.gate.reason}. The second read has ${String(count)} rounds.`);
    const run = await start(count);
    for (const [pair, records] of Object.entries(run.pairs)) line(JSON.stringify({ record: "pair", rounds: count, pair, records }));
    const read = gate.read(run.pairs);
    line(JSON.stringify({ record: "verdict", rounds: count, outcome: read.gate.outcome, head: read.head.reason, flip: read.flip.reason, cases: read.head.cases }));
    return { run, read };
  };
  return (await readTwice(readOnce, { rounds, outcomeOf: (one) => one.read.gate.outcome })).read;
}

/**
 * This function runs a gate with the arguments of the process: `--base <commit> --dir <new folder> [--rounds 8]`.
 * It makes a git worktree of the base commit in `--dir` and installs it. It prints one JSON line for each pair, and writes
 * the gate line, the verdict and the gate record. The exit code is 1 when the gate does not pass.
 *
 * A no read starts one second read (`readGate`). A second no read is not a pass.
 */
export async function runGate(gate: GateRun): Promise<void> {
  const out = createPrinter({ out: process.stdout, err: process.stderr });
  const { values } = parseArgs({ options: { base: { type: "string" }, dir: { type: "string" }, rounds: { type: "string" } }, strict: true });
  const rounds = Number(values.rounds ?? DEFAULT_ROUNDS);
  if (values.base === undefined || values.dir === undefined || !Number.isInteger(rounds) || rounds < 2) {
    throw new RangeError(`Usage: node packages/visuals/bench/${gate.script} --base <commit> --dir <new folder> [--rounds 8]`);
  }
  const child = fileURLToPath(new URL(gate.child, import.meta.url));
  const repo = resolve(dirname(child), "../../..");
  // Each arm starts the child of this commit, with the code of its own checkout.
  const command = ["node", child, "--package", PACKAGE];
  const base = await checkoutArm({ id: BASE_ARM, commit: values.base, dir: resolve(values.dir), command, repo, setup: [["pnpm", "install", "--frozen-lockfile"]] });
  try {
    const commit = await repoCommit("HEAD", { repo });
    const head = { id: HEAD_ARM, command, cwd: repo, commit };
    const flip = { id: FLIP_ARM, command: [...command, "--slow", String(FLIP_SLOW)], cwd: repo, commit };
    const start = (count: number): Promise<ArmsRun> => freshRun({ base, candidates: [head, flip], cases: [...gate.cases], rounds: count, aa: true, warmUp: 1, timeoutMs: CHILD_TIMEOUT_MS });
    const { run, read } = await readGate(gate, rounds, start, (text) => { out.line(text); });
    writeRead(gate, read, jobModels([run.env]));
    out.line(`${read.gate.outcome}: ${read.gate.reason}`);
    if (read.gate.outcome !== "pass") process.exitCode = 1;
  } finally {
    await base.remove();
  }
}
