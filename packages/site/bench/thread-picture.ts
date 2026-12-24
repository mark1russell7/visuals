/**
 * The speed gate of the thread picture (refer to `thread-picture-gate.ts`). CI starts it in the job `thread-speed` of
 * `ci.yml`, because a timed run on a shared computer tells nothing.
 *
 * Usage: `node packages/site/bench/thread-picture.ts --base <commit> --dir <new folder> [--rounds 8]`
 * - It makes a git worktree of the base commit in `--dir` and installs it. Then it starts each arm with `freshRun` of
 *   rigor-bench: the base, the head and the flip (the head with each sample 2 times slower).
 * - It prints the prediction about the nested view before the first round, and the read of the prediction after the last.
 * - It prints one JSON line for each pair, writes the gate line, the verdict and the gate record, and exits with 1 when the
 *   gate does not pass. A no read has one second read with two times the rounds. A second no read is not a pass.
 */
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { jobModels } from "@mark1russell7/rigor-bench";
import { checkoutArm, freshRun, repoCommit } from "@mark1russell7/rigor-bench/fresh";
import { createPrinter } from "@mark1russell7/text/print";
import { BASE_ARM, CASES, FLIP_ARM, FLIP_SLOW, HEAD_ARM, nestedLines, nestedReads, pictureRead, PREDICTION, secondRounds, writeRead } from "./thread-picture-gate.ts";

/** 8 rounds: each pair has each order 4 times. */
const DEFAULT_ROUNDS = 8;
/** The longest time of one child. */
const CHILD_TIMEOUT_MS = 2 * 60_000;
/** The folder of the package, relative to the root of the repository. */
const PACKAGE = "packages/site";

const out = createPrinter({ out: process.stdout, err: process.stderr });
const { values } = parseArgs({ options: { base: { type: "string" }, dir: { type: "string" }, rounds: { type: "string" } }, strict: true });
const rounds = Number(values.rounds ?? DEFAULT_ROUNDS);
if (values.base === undefined || values.dir === undefined || !Number.isInteger(rounds) || rounds < 2) {
  throw new RangeError("Usage: node packages/site/bench/thread-picture.ts --base <commit> --dir <new folder> [--rounds 8]");
}

const child = fileURLToPath(new URL("./thread-picture-child.ts", import.meta.url));
const repo = resolve(dirname(child), "../../..");
// Each arm starts the child of this commit, with the picture code of its own checkout.
const command = ["node", child, "--package", PACKAGE];
const base = await checkoutArm({
  id: BASE_ARM,
  commit: values.base,
  dir: resolve(values.dir),
  command,
  repo,
  setup: [["pnpm", "install", "--frozen-lockfile"]],
});
try {
  const commit = await repoCommit("HEAD", { repo });
  const head = { id: HEAD_ARM, command, cwd: repo, commit };
  const flip = { id: FLIP_ARM, command: [...command, "--slow", String(FLIP_SLOW)], cwd: repo, commit };
  out.line(`The prediction: ${PREDICTION}`);
  const readOnce = async (count: number) => {
    const run = await freshRun({ base, candidates: [head, flip], cases: CASES.map((one) => one.id), rounds: count, aa: true, warmUp: 1, timeoutMs: CHILD_TIMEOUT_MS });
    for (const [pair, records] of Object.entries(run.pairs)) out.line(JSON.stringify({ record: "pair", rounds: count, pair, records }));
    const read = pictureRead(run.pairs);
    out.line(JSON.stringify({ record: "verdict", rounds: count, outcome: read.gate.outcome, head: read.head.reason, flip: read.flip.reason, cases: read.head.cases }));
    return { run, read };
  };
  const first = await readOnce(rounds);
  const again = secondRounds(first.read.gate.outcome, rounds);
  if (again !== undefined) out.line(`The first read gave no outcome: ${first.read.gate.reason}. The second read has ${String(again)} rounds.`);
  const { run, read } = again === undefined ? first : await readOnce(again);
  const nested = nestedReads(run.pairs);
  out.line(JSON.stringify({ record: "nested", prediction: PREDICTION, reads: nested }));
  for (const line of nestedLines(nested)) out.line(line);
  writeRead(read, jobModels([run.env]));
  out.line(`${read.gate.outcome}: ${read.gate.reason}`);
  if (read.gate.outcome !== "pass") process.exitCode = 1;
} finally {
  await base.remove();
}
