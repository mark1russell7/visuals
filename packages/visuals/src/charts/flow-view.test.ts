import { captureTelemetry } from "@mark1russell7/rigor-testkit/otel";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fakeHost, type FakeElement } from "../../test/fake-page.ts";
import { estimateWidth } from "../text-fit.ts";
import type { FlowData } from "./flow-model.ts";
import { mountFlow, type FlowPicked } from "./flow-mount.ts";
import { createFlow } from "./flow-view.ts";
import { CHART_FAULT_MESSAGE, CHART_LOG_ATTRIBUTES } from "./log.ts";

const BUDGET: FlowData = {
  links: [
    { source: "Taxes", target: "Budget", amount: 70 },
    { source: "Fees", target: "Budget", amount: 30 },
    { source: "Budget", target: "Schools", amount: 45 },
  ],
};

const LOOP: FlowData = { links: [{ source: "A", target: "B", amount: 1 }, { source: "B", target: "A", amount: 2 }] };

/** This function gives the one element of a class below an element. */
const one = (host: FakeElement, name: string): FakeElement => {
  const found = host.all(name);
  expect(found).toHaveLength(1);
  return found[0]!;
};

let unregister: (() => void) | undefined;
afterEach(() => {
  unregister?.();
  unregister = undefined;
});

describe("createFlow", () => {
  it("draws one band for each link and one node for each name, with the names and the amounts", () => {
    const host = fakeHost();
    const view = createFlow(host as unknown as HTMLElement, { label: "The budget", data: BUDGET });
    expect(host.all("visuals-flow-band")).toHaveLength(3);
    expect(host.all("visuals-flow-node")).toHaveLength(4);
    expect(host.all("visuals-flow-name").map((name) => name.textContent)).toEqual(["Taxes 70", "Budget 100", "Fees 30", "Schools 45"]);
    expect(one(host, "visuals-flow-summary").textContent).toBe("100 goes from 2 sources to 1 target.");
    expect(one(host, "visuals-flow").getAttribute("data-state")).toBe("ready");
    expect(one(host, "visuals-flow-table").hidden).toBe(true);
    expect(view.faults()).toEqual([]);
  });

  it("cuts a long name at the edge of a narrow picture, and keeps its amount whole", () => {
    const width = 320;
    const long: FlowData = {
      links: [
        { source: "Grants of the state for the schools", target: "General fund", amount: 70 },
        { source: "General fund", target: "Public works of the city", amount: 45 },
        { source: "Public works of the city", target: "Roads", amount: 45 },
      ],
    };
    const host = fakeHost(width);
    createFlow(host as unknown as HTMLElement, { label: "The budget", data: long });
    const names = host.all("visuals-flow-name");
    for (const name of names) {
      const x = Number(name.getAttribute("x"));
      const room = name.getAttribute("text-anchor") === "end" ? x : width - x;
      expect(estimateWidth(name.textContent), name.textContent).toBeLessThanOrEqual(room);
      expect(name.textContent).toMatch(/ (70|45)$/);
    }
    // A name with space for it stays whole.
    expect(names.map((name) => name.textContent)).toContain("Roads 45");
    expect(names.some((name) => name.textContent.includes("…"))).toBe(true);
  });

  it("names the source, the target and the amount of the chosen band, in the readout and in the slider", () => {
    const host = fakeHost();
    const chosen: (number | undefined)[] = [];
    const view = createFlow(host as unknown as HTMLElement, { label: "The budget", data: BUDGET, format: (amount) => `$${String(amount)}M`, onLink: (index) => chosen.push(index) });
    view.setLink(2);
    expect(one(host, "visuals-flow-readout").textContent).toBe("Budget to Schools: $45M");
    expect(one(host, "visuals-flow-range").getAttribute("aria-valuetext")).toBe("Budget to Schools: $45M");
    expect(host.all("visuals-flow-band").map((band) => band.getAttribute("data-on") !== null)).toEqual([false, false, true]);
    // The page set the link, so the chart does not tell the page.
    expect(chosen).toEqual([]);
    const range = one(host, "visuals-flow-range");
    range.value = "0";
    range.dispatchEvent(new Event("input"));
    expect(chosen).toEqual([0]);
    expect(view.link()).toBe(0);
  });

  it("shows the fault and the table of the links for data with a loop, and draws no band", () => {
    const host = fakeHost();
    const warnings: string[] = [];
    const view = createFlow(host as unknown as HTMLElement, { label: "The loop", data: LOOP, logger: { warn: (message) => warnings.push(message) } });
    expect(host.all("visuals-flow-band")).toHaveLength(0);
    expect(one(host, "visuals-flow").getAttribute("data-state")).toBe("fault");
    expect(one(host, "visuals-flow-message").textContent).toMatch(/^The chart has no picture: the links make a loop/);
    const table = one(host, "visuals-flow-table");
    expect(table.hidden).toBe(false);
    expect(table.all("visuals-table-row")).toHaveLength(2);
    // Data with no fault removes the table and draws the bands.
    view.setData(BUDGET);
    expect(host.all("visuals-table-row")).toHaveLength(0);
    expect(host.all("visuals-flow-band")).toHaveLength(3);
    expect(warnings).toEqual([CHART_FAULT_MESSAGE]);
  });

  it("logs a warning of otel-ts with the part and the reason for data that it cannot draw", async () => {
    const telemetry = captureTelemetry();
    unregister = telemetry.register();
    const view = createFlow(fakeHost() as unknown as HTMLElement, { label: "The loop", data: LOOP });
    await vi.waitFor(async () => {
      const records = await telemetry.logRecords();
      expect(records.map((record) => [record.body, record.attributes[CHART_LOG_ATTRIBUTES.kind], record.attributes[CHART_LOG_ATTRIBUTES.part]])).toEqual([[CHART_FAULT_MESSAGE, "flow", "links[0]"]]);
    });
    // The same data again gives no second record.
    view.setData(LOOP);
    await new Promise((done) => setTimeout(done, 20));
    expect(await telemetry.logRecords()).toHaveLength(1);
  });
});

describe("mountFlow", () => {
  it("sends the source, the target and the amount of the chosen link as the event pick", () => {
    const host = fakeHost();
    const events: FlowPicked[] = [];
    mountFlow(host as unknown as HTMLElement, { rows: BUDGET, emit: (_, payload) => events.push(payload) });
    const range = one(host, "visuals-flow-range");
    range.value = "1";
    range.dispatchEvent(new Event("input"));
    range.dispatchEvent(new Event("blur"));
    expect(events).toEqual([{ source: "Fees", target: "Budget", amount: 30 }, { source: null, target: null, amount: null }]);
  });
});
