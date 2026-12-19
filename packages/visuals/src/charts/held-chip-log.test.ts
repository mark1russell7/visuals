import { captureTelemetry } from "@mark1russell7/rigor-testkit/otel";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fakeHost } from "../../test/fake-page.ts";
import { createFitChip } from "./fit-chip.ts";
import { createHeldBar } from "./held-view.ts";
import { CHART_LOG_ATTRIBUTES, CHART_OMISSION_MESSAGE } from "./log.ts";

let unregister: (() => void) | undefined;
afterEach(() => {
  unregister?.();
  unregister = undefined;
});

describe("the log records of a held bar and of a fit chip", () => {
  it("are warnings of otel-ts with the fault, one time for one set of values", async () => {
    const telemetry = captureTelemetry();
    unregister = telemetry.register();
    const bar = createHeldBar(fakeHost() as unknown as HTMLElement, { label: "The router", bar: { held: 2, upTo: 1, need: 4 } });
    createFitChip(fakeHost() as unknown as HTMLElement, { chip: { word: "fits", tone: "green" as "good" } });
    await vi.waitFor(async () => {
      const records = await telemetry.logRecords();
      expect(records.map((record) => [record.body, record.attributes[CHART_LOG_ATTRIBUTES.kind], record.attributes[CHART_LOG_ATTRIBUTES.part]])).toEqual([
        [CHART_OMISSION_MESSAGE, "held", "upTo"],
        [CHART_OMISSION_MESSAGE, "chip", "tone"],
      ]);
    });
    // The same values again give no second record.
    bar.setData({ held: 2, upTo: 1, need: 4 });
    await new Promise((done) => setTimeout(done, 20));
    expect(await telemetry.logRecords()).toHaveLength(2);
  });

  it("go to the logger of the page when the view has one", () => {
    const warnings: Readonly<Record<string, string>>[] = [];
    createHeldBar(fakeHost() as unknown as HTMLElement, { label: "The phone", bar: { held: Number.NaN, need: 1 }, logger: { warn: (_message, attributes) => void warnings.push(attributes) } });
    return vi.waitFor(() => {
      expect(warnings).toEqual([
        {
          [CHART_LOG_ATTRIBUTES.kind]: "held",
          [CHART_LOG_ATTRIBUTES.label]: "The phone",
          [CHART_LOG_ATTRIBUTES.part]: "held",
          [CHART_LOG_ATTRIBUTES.reason]: "held is NaN, not a finite number of 0 or more",
        },
      ]);
    });
  });
});
