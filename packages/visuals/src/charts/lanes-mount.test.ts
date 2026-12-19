import { seedOf } from "@mark1russell7/rigor-generators";
import fc from "fast-check";
import { describe, expect, it, vi } from "vitest";
import { fakeHost, type FakeElement } from "../../test/fake-page.ts";
import { LANES_MOUNT_LIMIT, mountLanes, type LanesMountInput } from "./lanes-mount.ts";
import type { SpanRows } from "./lanes-shape.ts";

const ROOMS: SpanRows = {
  spans: [
    { lane: "Main hall", start: 0, end: 3_600_000, label: "Yoga" },
    { lane: "Small room", start: 1_800_000, end: 7_200_000, label: "Chess" },
    { lane: "Main hall", start: 7_200_000, end: 10_800_000 },
  ],
};

/** This function mounts a chart in a new page, and gives its parts, the events of the host and the warnings of its logger. */
function mounted(rows: SpanRows | null = ROOMS, props?: LanesMountInput["props"]) {
  const host = fakeHost(640);
  const events: unknown[] = [];
  const warnings: string[] = [];
  const mount = mountLanes(host as unknown as HTMLElement, {
    props,
    rows,
    emit: (event, payload) => events.push([event, payload]),
    logger: { warn: (_, attributes) => warnings.push(attributes["visuals.chart.reason"] ?? "") },
  });
  const one = (name: string): FakeElement => host.all(name)[0]!;
  /** This function moves the slider as an arrow key does. */
  const slide = (stop: number): void => {
    one("visuals-lanes-range").value = String(stop);
    one("visuals-lanes-range").dispatchEvent(new Event("input"));
  };
  return { host, events, warnings, mount, one, slide };
}

/** This function waits for the table of a chart that cannot draw, and gives the texts of its cells. */
async function tableCells(host: FakeElement): Promise<string> {
  await vi.waitFor(() => expect(host.all("visuals-table")).toHaveLength(1));
  return host.all("visuals-table")[0]!.textContent;
}

describe("mountLanes", () => {
  it("draws one mark for each row, with the name of the chart", () => {
    const { host, one, warnings } = mounted(ROOMS, { label: "The rooms" });
    expect(one("visuals-lanes").getAttribute("aria-label")).toBe("The rooms");
    expect(one("visuals-lanes").getAttribute("data-state")).toBe("ready");
    expect(one("visuals-lanes").getAttribute("data-lanes")).toBe("2");
    expect(host.all("visuals-lanes-mark")).toHaveLength(3);
    expect(warnings).toEqual([]);
    expect(host.all("visuals-table")).toHaveLength(0);
  });

  it("draws one mark for each row of each list of spans", () => {
    const row = fc.record({ lane: fc.constantFrom("A", "B", "C"), start: fc.integer({ min: 0, max: 1000 }), length: fc.integer({ min: 0, max: 100 }) }).map(({ lane, start, length }) => ({ lane, start, end: start + length }));
    fc.assert(
      fc.property(fc.array(row, { minLength: 1, maxLength: 20 }), (spans) => {
        expect(mounted({ spans }).host.all("visuals-lanes-mark")).toHaveLength(spans.length);
      }),
      { seed: seedOf("charts/lanes-mount"), numRuns: 50 },
    );
  });

  it("gives the row and the lane of the chosen span, and only its name", () => {
    const { events, slide, one } = mounted();
    // The bars are in the sequence of the lanes: the two spans of the main hall come first.
    slide(1);
    slide(2);
    expect(events).toEqual([
      ["pick", { row: 2, lane: "Main hall" }],
      ["pick", { row: 1, lane: "Small room" }],
    ]);
    expect(one("visuals-lanes-name").textContent).toBe("Chess");
    expect(one("visuals-lanes-range").getAttribute("aria-valuetext")).toMatch(/^Small room\. Chess\. Jan 1, 1970, 00:30 UTC to /);
  });

  it("shows new rows and new props", () => {
    const { host, mount, one } = mounted(ROOMS, { label: "The rooms" });
    mount.update({ spans: ROOMS.spans.slice(0, 1) });
    expect(host.all("visuals-lanes-mark")).toHaveLength(1);
    expect(one("visuals-lanes").getAttribute("aria-label")).toBe("Spans of time");
    mount.update(null);
    expect(one("visuals-lanes").getAttribute("data-state")).toBe("empty");
  });

  it("shows the table of the spans for a row that it cannot draw, and removes it for good rows", async () => {
    const { host, mount, one, warnings } = mounted({ spans: [{ lane: "Hall", start: 5, end: 1 }] });
    expect(one("visuals-lanes").getAttribute("data-state")).toBe("fault");
    expect(await tableCells(host)).toContain("Hall");
    expect(warnings).toEqual(["lanes[0].bars[0].end is before its start: 1 after 5"]);
    mount.update(ROOMS);
    expect(host.all("visuals-table")).toHaveLength(0);
    expect(host.all("visuals-lanes-mark")).toHaveLength(3);
  });

  it("shows only the table for more lanes than it can draw", async () => {
    const spans = Array.from({ length: LANES_MOUNT_LIMIT + 1 }, (_, at) => ({ lane: `Room ${String(at)}`, start: 0, end: 1 }));
    const { host, mount, one, warnings } = mounted({ spans });
    expect(one("visuals-lanes").hidden).toBe(true);
    expect(await tableCells(host)).toContain(`Room ${String(LANES_MOUNT_LIMIT)}`);
    expect(warnings).toEqual([`the data has ${String(LANES_MOUNT_LIMIT + 1)} lanes, and the chart draws ${String(LANES_MOUNT_LIMIT)} or fewer`]);
    mount.update({ spans: spans.slice(1) });
    expect(one("visuals-lanes").hidden).toBe(false);
    expect(host.all("visuals-lanes-mark")).toHaveLength(LANES_MOUNT_LIMIT);
    expect(host.all("visuals-table")).toHaveLength(0);
  });

  it("shows only the table for data with no list of spans", async () => {
    const { host, one, warnings } = mounted({ spans: "none" } as unknown as SpanRows);
    expect(one("visuals-lanes").hidden).toBe(true);
    await tableCells(host);
    expect(warnings).toEqual(["spans is not an array of rows"]);
  });

  it("removes the chart and its table, also before the table loads", async () => {
    const early = mounted({ spans: [{ lane: "Hall", start: 5, end: 1 }] });
    early.mount.destroy();
    const late = mounted({ spans: [{ lane: "Hall", start: 5, end: 1 }] });
    await tableCells(late.host);
    late.mount.destroy();
    late.mount.destroy();
    expect(late.host.children).toEqual([]);
    expect(early.host.children).toEqual([]);
  });
});
