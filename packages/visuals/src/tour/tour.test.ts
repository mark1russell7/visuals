import { afterEach, describe, expect, it, vi } from "vitest";
import { fakeHost, type FakeElement } from "../../test/fake-page.ts";
import type { ChartAttributes } from "../charts/telemetry.ts";
import { checkTour, type TourStop } from "./model.ts";
import { createTour, type TourOptions } from "./view.ts";

interface Stop extends TourStop {
  readonly view: string;
}
const STOPS: readonly Stop[] = [
  { id: "all", title: "All of it", text: "Two computers.", view: "all" },
  { id: "wire", title: "The wire", text: "It goes out.", view: "near" },
  { id: "end", title: "The end", text: "It comes back.", view: "all" },
];

/** A page with the timers of the test and one tour in it. */
function tourOf(options: Partial<TourOptions<Stop>> = {}) {
  const host = fakeHost();
  Object.assign(host.ownerDocument, { defaultView: { setTimeout: globalThis.setTimeout, clearTimeout: globalThis.clearTimeout } });
  const seen: string[] = [];
  const tour = createTour<Stop>(host as unknown as HTMLElement, { label: "A tour", stops: STOPS, onStop: ({ view }, index) => seen.push(`${String(index)} ${view}`), ...options });
  const text = (name: string): string => host.all(`visuals-${name}`)[0]!.textContent;
  const press = (key: string): void => void host.all("visuals-tour")[0]!.dispatchEvent(Object.assign(new Event("keydown", { cancelable: true }), { key }));
  return { host, tour, seen, text, press };
}
const click = (host: FakeElement, name: string): void => void host.all(`visuals-${name}`)[0]!.dispatchEvent(new Event("click"));

afterEach(() => {
  vi.useRealTimers();
});

describe("the stops of a tour", () => {
  it("have no fault with different ids, a title and a text", () => {
    expect(checkTour(STOPS)).toEqual([]);
  });

  it("give each fault with its part", () => {
    const stop = { id: "a", title: "A", text: "The first." };
    expect(checkTour([]).map(({ code, part }) => [code, part])).toEqual([["empty", "stops"]]);
    expect(checkTour([stop, stop, { id: "", title: " ", text: "" }]).map(({ code, part }) => [code, part])).toEqual([
      ["duplicate", "stops[1]"],
      ["id", "stops[2]"],
      ["title", "stops[2]"],
      ["text", "stops[2]"],
    ]);
  });
});

describe("a tour", () => {
  it("shows the first stop, and moves the picture at each stop", () => {
    const { host, tour, seen, text } = tourOf();
    expect([text("tour-title"), text("tour-text"), text("stepper-status"), seen]).toEqual(["All of it", "Two computers.", "1 of 3", ["0 all"]]);
    click(host, "stepper-step");
    expect([tour.stop()?.id, text("tour-title"), text("stepper-status")]).toEqual(["wire", "The wire", "2 of 3"]);
    tour.next();
    tour.next();
    expect([tour.stop()?.id, host.all("visuals-stepper-step")[0]!.disabled]).toEqual(["end", true]);
    tour.back();
    tour.restart();
    expect(seen.at(-2)).toBe("1 near");
    expect([seen.at(-1), text("stepper-status")]).toEqual(["0 all", "1 of 3"]);
  });

  it("plays from stop to stop, and stops at the end", () => {
    vi.useFakeTimers();
    const { tour, seen } = tourOf({ interval: 100, autoplay: true });
    expect(tour.playing()).toBe(true);
    vi.advanceTimersByTime(1000);
    expect([tour.playing(), seen]).toEqual([false, ["0 all", "1 near", "2 all"]]);
  });

  it("closes with its button and with Escape one time, and does not play after that", () => {
    vi.useFakeTimers();
    for (const close of [({ host }: ReturnType<typeof tourOf>) => click(host, "tour-close"), ({ press }: ReturnType<typeof tourOf>) => press("Escape")]) {
      const onClose = vi.fn();
      const page = tourOf({ onClose, autoplay: true, interval: 100 });
      close(page);
      vi.advanceTimersByTime(1000);
      expect([onClose.mock.calls.length, page.host.children, page.seen]).toEqual([1, [], ["0 all"]]);
    }
  });

  it("has no button to close it with no onClose, and Escape does nothing", () => {
    const { host, press } = tourOf();
    press("Escape");
    expect([host.all("visuals-tour-close"), host.children.length]).toEqual([[], 1]);
  });

  it("shows a fault of its stops in words, and moves no picture", () => {
    const { tour, seen, text } = tourOf({ stops: [STOPS[0]!, { ...STOPS[1]!, title: "" }] });
    expect([text("stepper-status"), text("tour-title"), tour.stop(), seen]).toEqual(["The tour stopped: stops[1] has an empty title", "", undefined, []]);
    expect(tourOf({ stops: [] }).text("stepper-status")).toBe("The tour stopped: the tour has no stop");
  });

  it("stops at an error of the page, and shows it", () => {
    const { host, text } = tourOf({
      onStop: ({ id }) => {
        if (id === "wire") throw new Error("no view near");
      },
    });
    click(host, "stepper-step");
    expect(text("stepper-status")).toBe("The tour stopped: no view near");
  });

  it("records one span for each stop, with the error of a stop that throws", () => {
    const spans: { attributes: ChartAttributes; status: number | undefined }[] = [];
    const { tour } = tourOf({
      onStop: ({ id }) => {
        if (id === "end") throw new Error("no view");
      },
      telemetry: {
        tracer: {
          startSpan: (_, options) => {
            const span = { attributes: { ...options?.attributes }, status: undefined as number | undefined };
            spans.push(span);
            return { setAttributes: (more) => Object.assign(span.attributes, more), setStatus: ({ code }) => (span.status = code), recordException: () => undefined, end: () => undefined };
          },
        },
      },
    });
    tour.next();
    tour.next();
    expect(spans.map(({ attributes, status }) => [attributes["visuals.chart.kind"], attributes["visuals.chart.marks"], status])).toEqual([
      ["stepper", 0, undefined],
      ["stepper", 1, undefined],
      ["stepper", undefined, 2],
    ]);
  });
});
