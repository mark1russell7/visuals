import { captureTelemetry } from "@mark1russell7/rigor-testkit/otel";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fakeHost } from "../../test/fake-page.ts";
import { mountBars } from "./bars-mount.ts";
import { mountLine } from "./line-mount.ts";
import { CHART_LOGGER, CHART_LOG_ATTRIBUTES, CHART_OMISSION_MESSAGE, logOmissions, type ChartLogger } from "./log.ts";

const DAY = 86_400_000;
const ROWS = { points: [{ series: "Open", time: 0, value: 3 }, { series: "Open", time: DAY, value: 5 }] };

let unregister: (() => void) | undefined;
afterEach(() => {
  unregister?.();
  unregister = undefined;
});

/** This function starts a capture of the telemetry of one test. */
function capture() {
  const telemetry = captureTelemetry();
  unregister = telemetry.register();
  return telemetry;
}

describe("the log record of a part that a chart does not draw", () => {
  it("is a warning of otel-ts with the kind of the chart, the part and the reason", async () => {
    const telemetry = capture();
    await logOmissions("line", "Open items", [{ part: "references[0]", message: "references[0] has an empty name" }]);
    const records = await telemetry.logRecords();
    expect(records).toHaveLength(1);
    const [record] = records;
    expect(record?.body).toBe(CHART_OMISSION_MESSAGE);
    expect(record?.severityText).toBe("WARN");
    expect(record?.instrumentationScope.name).toBe(CHART_LOGGER);
    expect(record?.attributes).toMatchObject({
      [CHART_LOG_ATTRIBUTES.kind]: "line",
      [CHART_LOG_ATTRIBUTES.label]: "Open items",
      [CHART_LOG_ATTRIBUTES.part]: "references[0]",
      [CHART_LOG_ATTRIBUTES.reason]: "references[0] has an empty name",
    });
  });

  it("comes from a line chart with a dashed name that its data does not have, one time for one set of options", async () => {
    const telemetry = capture();
    const mount = mountLine(fakeHost() as unknown as HTMLElement, { props: { label: "Open items", dashed: ["Plan"], values: { max: 4 } }, rows: ROWS });
    await vi.waitFor(async () => {
      expect((await telemetry.logRecords()).map((record) => record.attributes[CHART_LOG_ATTRIBUTES.part])).toEqual(["dashed[0]", "values.max"]);
    });
    // The same options again give no second record.
    mount.update(ROWS, { label: "Open items", dashed: ["Plan"], values: { max: 4 } });
    await new Promise((done) => setTimeout(done, 20));
    expect(await telemetry.logRecords()).toHaveLength(2);
  });

  it("comes from a bar chart with a marked name that its data does not have", async () => {
    const telemetry = capture();
    mountBars(fakeHost() as unknown as HTMLElement, { props: { label: "Jobs", marked: "Pack" }, rows: { items: [{ name: "Build", value: 3 }] } });
    await vi.waitFor(async () => {
      const records = await telemetry.logRecords();
      expect(records.map((record) => [record.attributes[CHART_LOG_ATTRIBUTES.kind], record.attributes[CHART_LOG_ATTRIBUTES.part]])).toEqual([["bars", "marked"]]);
    });
  });

  it("goes to the logger of the page when the chart has one, and not to otel-ts", async () => {
    const telemetry = capture();
    const warnings: [string, Readonly<Record<string, string>>][] = [];
    const logger: ChartLogger = { warn: (message, attributes) => warnings.push([message, attributes]) };
    mountBars(fakeHost() as unknown as HTMLElement, { props: { label: "Jobs", values: { max: 0 } }, rows: { items: [{ name: "Build", value: 0 }] }, logger });
    mountLine(fakeHost() as unknown as HTMLElement, { props: { label: "Open items", dashed: ["Plan"] }, rows: ROWS, logger });
    await vi.waitFor(() => {
      expect(warnings.map(([message, attributes]) => [message, attributes[CHART_LOG_ATTRIBUTES.kind], attributes[CHART_LOG_ATTRIBUTES.part], attributes[CHART_LOG_ATTRIBUTES.reason]])).toEqual([
        [CHART_OMISSION_MESSAGE, "bars", "values.max", "values.max is not above the start of the axis: 0 is not above 0"],
        [CHART_OMISSION_MESSAGE, "line", "dashed[0]", "dashed[0] names a series that the data does not have: Plan"],
      ]);
    });
    expect(await telemetry.logRecords()).toEqual([]);
  });

  it("does not stop a chart when the logger of the page throws", async () => {
    const logger: ChartLogger = {
      warn: () => {
        throw new Error("The logger is closed.");
      },
    };
    await expect(logOmissions("line", "Open items", [{ part: "dashed[0]", message: "dashed[0] names a series that the data does not have: Plan" }], logger)).resolves.toBeUndefined();
  });

  it("does not come from a chart that draws each part of its options", async () => {
    const telemetry = capture();
    mountLine(fakeHost() as unknown as HTMLElement, { props: { references: [{ name: "Target", value: 4 }], dashed: ["Open"], values: { max: 10 } }, rows: ROWS });
    mountBars(fakeHost() as unknown as HTMLElement, { props: { marked: "Build", notes: { Build: "New" } }, rows: { items: [{ name: "Build", value: 3 }] } });
    await new Promise((done) => setTimeout(done, 20));
    expect(await telemetry.logRecords()).toEqual([]);
  });
});
