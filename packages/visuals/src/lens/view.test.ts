import { quantity } from "@mark1russell7/quantity";
import { describe, expect, it } from "vitest";
import { fakeHost, type FakeElement } from "../../test/fake-page.ts";
import type { ChartAttributes, ChartTelemetry } from "../charts/telemetry.ts";
import { LANES, NAMES } from "./sample.ts";
import { createLensLanes, type LensLanesOptions } from "./view.ts";

function made(options: Partial<LensLanesOptions> = {}, width = 640) {
  const host = fakeHost(width);
  const view = createLensLanes(host as unknown as HTMLElement, { label: "A cut wire", lanes: LANES, names: NAMES, ...options });
  const one = (name: string): FakeElement => {
    const found = host.all(name);
    expect(found).toHaveLength(1);
    return found[0]!;
  };
  return { host, view, one };
}

describe("createLensLanes", () => {
  it("draws a row for each lane, a band for each answer and each event with a shape of its kind", () => {
    const { host, one } = made();
    expect(host.all("visuals-lens-lane").map((lane) => lane.getAttribute("data-lane"))).toEqual(LANES.map(({ id }) => id));
    expect(host.all("visuals-lens-band")).toHaveLength(3);
    expect(host.all("visuals-lens-measured")).toHaveLength(1);
    const shapes = new Map(host.all("visuals-lens-event").map((event) => [event.getAttribute("data-kind"), event.getAttribute("d")?.replace(/[\d.\s-]+/gu, "#")]));
    expect(shapes.size).toBe(5);
    expect(host.all("visuals-lens-note").map((note) => note.textContent)).toEqual(["cannot see the fault", "gets no sign of the fault"]);
    expect(one("visuals-lens").getAttribute("data-state")).toBe("ready");
  });

  it("moves the cursor, and tells the count of the answers", () => {
    const times: number[] = [];
    const { host, view, one } = made({ onTime: (time) => times.push(time) });
    expect(one("visuals-lens-readout").textContent).toBe("0 s. 0 of 5 lanes have an answer.");
    const start = Number(one("visuals-lens-cursor").getAttribute("x1"));
    view.setTime(6);
    expect(times).toEqual([]);
    expect(Number(one("visuals-lens-cursor").getAttribute("x1"))).toBeGreaterThan(start);
    expect(one("visuals-lens-readout").textContent).toBe("6 s. 2 of 5 lanes have an answer.");
    expect(host.all("visuals-lens-lane").map((lane) => lane.getAttribute("data-state"))).toEqual(["knows", "waits", "blind", "silent", "recovered"]);
    expect(host.all("visuals-lens-band").map((band) => band.getAttribute("data-seen"))).toEqual(["true", "false", "true"]);
  });

  it("gives the time of the slider to the page", () => {
    const times: number[] = [];
    const { view, one } = made({ onTime: (time) => times.push(time) });
    const range = one("visuals-lens-range");
    range.value = "1000";
    range.dispatchEvent(new Event("input"));
    expect(times[0]).toBeCloseTo(view.axis().end, 6);
    expect(range.getAttribute("aria-valuetext")).toBe(one("visuals-lens-readout").textContent);
  });

  it("chooses a lane with a click, and removes the choice with a second click", () => {
    const chosen: (string | undefined)[] = [];
    const { host, view, one } = made({ time: 12, onLane: (id) => chosen.push(id) });
    const tcp = host.all("visuals-lens-lane")[1]!;
    tcp.dispatchEvent(new Event("click"));
    expect(view.lane()).toBe("tcp");
    expect(tcp.getAttribute("data-chosen")).toBe("true");
    expect(one("visuals-lens-readout").textContent).toBe("12 s. The tcp: possibly knows now, at 10 s to 20 s. The kernel stops its retries.");
    tcp.dispatchEvent(new Event("click"));
    expect(chosen).toEqual(["tcp", undefined]);
    view.setLane("none");
    expect(view.lane()).toBeUndefined();
    expect(chosen).toHaveLength(2);
  });

  it("has each time in the table, in the order of the times", () => {
    const { host } = made();
    const rows = host.all("visuals-lens-record").map((row) => row.children.map((cell) => (typeof cell === "string" ? cell : cell.textContent)).join(" | "));
    expect(rows).toEqual([
      "200 ms | The tcp | retry 1",
      "600 ms | The tcp | retry 2",
      "1 s | The peer | probe",
      "1.5 s | The route | timer",
      "2 s to 4 s | The route | recovers at 2 s to 4 s",
      "4 s | The route | new route",
      "5 s | The app | the limit ends",
      "5 s | The app | knows at 5 s",
      "5.02 s | The app | client limit: 5.02 s (5 s)",
      "10 s to 20 s | The tcp | knows at 10 s to 20 s",
      " | The link | cannot see the fault",
      " | The peer | gets no sign of the fault",
    ]);
  });

  it("draws the fault, and shows an arrow for a time after the end of the axis", () => {
    const { host, view, one } = made({ scale: "linear", fault: { label: "The wire is out", start: quantity(1, "s"), end: null } });
    expect(one("visuals-lens-fault-name").textContent).toBe("The wire is out");
    expect(host.all("visuals-lens-later").map((later) => later.textContent)).toEqual(["5 s →", "10 s →"]);
    view.setLanes(LANES, { fault: null, scale: "log" });
    expect(host.all("visuals-lens-fault")).toEqual([]);
    expect(host.all("visuals-lens-later")).toEqual([]);
  });

  it("uses the short names on a narrow page", () => {
    expect(made({}, 380).host.all("visuals-lens-name")[1]?.textContent).toBe("tcp");
    expect(made({}, 800).host.all("visuals-lens-name")[1]?.textContent).toBe("Lane tcp");
  });

  it("shows a message with no lanes, and gives each render to the telemetry of the page", () => {
    const spans: ChartAttributes[] = [];
    const telemetry: ChartTelemetry = { tracer: { startSpan: () => ({ setAttributes: (attributes) => spans.push(attributes), setStatus: () => undefined, recordException: () => undefined, end: () => undefined }) } };
    const { host, view, one } = made({ telemetry });
    view.setLanes([]);
    expect(one("visuals-lens-message").hidden).toBe(false);
    expect(one("visuals-lens-plot").hidden).toBe(true);
    view.setTime(3);
    expect(spans.map((span) => [span["visuals.chart.kind"], span["visuals.chart.cause"], span["visuals.chart.state"], span["visuals.chart.marks"]])).toEqual([["lens", "create", "ready", 12], ["lens", "data", "empty", 0]]);
    view.dispose();
    view.dispose();
    expect(host.children).toEqual([]);
  });
});
