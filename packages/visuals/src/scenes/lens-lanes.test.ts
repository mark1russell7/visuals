import { captureTelemetry } from "@mark1russell7/rigor-testkit/otel";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ScenePage } from "../../test/scene-page.ts";
import { chartTelemetry } from "../charts/otel.ts";
import { LENS_LANES_RECORD, LENS_SCENE_RECORD } from "./lens-record.ts";
import { lensSceneModel, lensTime } from "./lens-model.ts";
import { readScene } from "./rows.ts";
import { LENS_SHAPE } from "./shapes/lens.ts";
import { mountLensLanes } from "./lens-lanes.ts";

const { rows, props } = LENS_LANES_RECORD.preview;
const modelOf = (data: unknown, time = 0) => lensSceneModel(readScene(LENS_SHAPE, data).parts, time);

afterEach(() => {
  vi.unstubAllGlobals();
});

function show(more: object = {}) {
  const page = new ScenePage();
  for (const [name, value] of Object.entries(page.globals)) vi.stubGlobal(name, value);
  const events: [string, unknown][] = [];
  const logs: object[] = [];
  const lanes = mountLensLanes(page.host as unknown as HTMLElement, { props, rows, emit: (event, payload) => void events.push([event, payload]), logger: { warn: (_message, attributes) => void logs.push(attributes) }, ...more });
  return { page, events, logs, lanes };
}

describe("the model of a stack of lenses from rows", () => {
  it("has each lane at its place, each wire, the fault, and an item for each record", () => {
    const { model, items, marks, faults } = modelOf(rows, 3);
    expect(faults).toEqual([]);
    expect(marks).toBe(6);
    expect(model.lanes.map(({ verdict, marks: events }) => [verdict, events.length])).toEqual([["detects", 0], ["recovers", 3], ["detects", 0], ["silent", 0]]);
    expect(model.stack.wires).toHaveLength(1);
    expect(model.fault).toMatchObject({ label: "The wire is out" });
    expect(items.map(({ id }) => id)).toEqual(["program", "tcp", "link", "idle", "wire", "Link of Server", "TCP of Server"]);
    expect(items[4]?.text).toBe("The wire: The wire is out");
  });

  it("leaves out a row that its shape permits and the picture cannot draw", () => {
    const lane = rows.lanes[3];
    const cases: readonly (readonly [object, string])[] = [
      [{ lanes: [{ ...lane, verdict: "detects" }] }, "lanes[0]"],
      [{ lanes: [{ ...lane, from: 1 }] }, "lanes[0]"],
      [{ lanes: [{ ...lane, verdict: "detects", from: 2, to: 1 }] }, "lanes[0]"],
      [{ wires: [{ ...rows.wires[0], to: "client" }] }, "wires[0]"],
      [{ faults: [{ label: "a" }, { label: "b" }] }, "faults[1]"],
      [{ faults: [{ label: "a", start: 3, end: 2 }] }, "faults[0]"],
    ];
    for (const [change, part] of cases) expect(modelOf({ ...rows, events: [], ...change }).faults?.map((fault) => fault.part)).toEqual([part]);
  });

  it("reads a wrong time as the start", () => {
    expect([undefined, -1, NaN, Infinity, 2].map(lensTime)).toEqual([0, 0, 0, 0, 2]);
  });
});

describe("the timeline of lanes for a host of components", () => {
  it("tells the time and the chosen lane to the host, with the ids of the rows", () => {
    const { page, events, logs, lanes } = show();
    expect(logs).toEqual([]);
    const range = page.find("visuals-lens-range");
    range.value = "1000";
    range.dispatchEvent(new Event("input"));
    expect(events[0]?.[0]).toBe("time");
    expect((events[0]?.[1] as { readonly at: number }).at).toBeGreaterThanOrEqual(30);
    page.find("visuals-lens-lane").dispatchEvent(new Event("click"));
    page.find("visuals-lens-lane").dispatchEvent(new Event("click"));
    expect(events.slice(1)).toEqual([["pick", { id: "program" }], ["pick", { id: null }]]);
    lanes.destroy();
    lanes.update(rows, props);
    expect(page.host.children).toHaveLength(0);
  });

  it("logs the field of a bad row, and draws the other lanes", async () => {
    const { page, logs } = show({ rows: { ...rows, lanes: [...rows.lanes, {}] } });
    await Promise.resolve();
    expect(logs).toEqual([expect.objectContaining({ "visuals.chart.kind": "lens", "visuals.chart.part": "lanes[4].id" })]);
    expect(page.host.all("visuals-lens-lane")).toHaveLength(4);
  });

  it("keeps the time of the person over new rows, and follows a new prop", () => {
    const { page, lanes } = show();
    const text = (): string => page.find("visuals-lens-readout").textContent ?? "";
    expect(text()).toMatch(/^3 s/);
    lanes.update({ ...rows, lanes: rows.lanes.slice(0, 2) }, props);
    expect(text()).toMatch(/^3 s/);
    lanes.update(rows, { ...props, time: 7 });
    expect(text()).toMatch(/^7 s/);
    lanes.update(null);
    expect(page.find("visuals-lens").getAttribute("data-state")).toBe("empty");
  });

  it("gives a span to each render, with the kind of the lens", async () => {
    const capture = captureTelemetry();
    const unregister = capture.register();
    const { lanes } = show({ telemetry: chartTelemetry() });
    lanes.update(null);
    lanes.destroy();
    const facts = (await capture.spans()).map(({ attributes }) => [attributes["visuals.chart.kind"], attributes["visuals.chart.cause"], attributes["visuals.chart.state"]]);
    unregister();
    await capture.shutdown();
    expect(facts).toEqual([
      ["lens", "create", "ready"],
      ["lens", "data", "empty"],
    ]);
  });
});

it("the two records of a lens have the same preview, so a host can show them side by side", () => {
  expect(LENS_SCENE_RECORD.preview.rows).toBe(LENS_LANES_RECORD.preview.rows);
});
