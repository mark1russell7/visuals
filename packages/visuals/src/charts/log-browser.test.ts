import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const OTEL_LOG = "@mark1russell7/otel-ts/log";
const OMISSION = [{ part: "dashed[0]", message: "dashed[0] names a series that the data does not have: Plan" }] as const;

/** The warnings that the mock of the logger of otel-ts gets, and the count of its imports. */
let warnings: string[] = [];
let imports = 0;

beforeEach(() => {
  warnings = [];
  imports = 0;
  // Each test loads `log.ts` again, so its first record loads the logger again.
  vi.resetModules();
  vi.doMock(OTEL_LOG, () => {
    imports += 1;
    return { diagnostics: () => ({ warn: (message: string) => warnings.push(message) }) };
  });
});

afterEach(() => {
  vi.doUnmock(OTEL_LOG);
  vi.unstubAllGlobals();
});

/** This function logs one omission with no logger of the page, in a runtime with the given `process`. */
async function logWith(process: unknown): Promise<void> {
  const { logOmissions } = await import("./log.ts");
  vi.stubGlobal("process", process);
  // The function reads `process` before its first `await`. So the stub stops before the test runner needs `process` again.
  const done = logOmissions("line", "Open items", OMISSION);
  vi.unstubAllGlobals();
  await done;
}

describe("the logger of a chart with no logger of the page", () => {
  it("does not import the logger of otel-ts in a browser, and does not throw", async () => {
    // A browser has no `process`. Some bundlers give a `process` with no version of Node.
    for (const process of [undefined, { env: {} }, { versions: {} }]) {
      vi.resetModules();
      await expect(logWith(process)).resolves.toBeUndefined();
    }
    expect(imports).toBe(0);
    expect(warnings).toEqual([]);
  });

  it("imports the logger of otel-ts in Node, one time", async () => {
    const { logOmissions } = await import("./log.ts");
    await logOmissions("line", "Open items", OMISSION);
    await logOmissions("line", "Open items", OMISSION);
    expect(imports).toBe(1);
    expect(warnings).toHaveLength(2);
  });
});
