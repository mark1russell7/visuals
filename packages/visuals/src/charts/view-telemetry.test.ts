/**
 * The tests of the telemetry of the views of the fan, the queue and the lanes, with no mount: the span and the metrics of each draw,
 * and the record of a fault. A page that makes a view itself gets the same signals as a page that uses a mount.
 */
import { captureTelemetry } from "@mark1russell7/rigor-testkit/otel";
import { context, trace } from "@opentelemetry/api";
import { AsyncLocalStorageContextManager } from "@opentelemetry/context-async-hooks";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeHost } from "../../test/fake-page.ts";
import type { Fan } from "./fan-model.ts";
import { mountFan } from "./fan-mount.ts";
import { createFan } from "./fan-view.ts";
import type { Lanes } from "./lanes-model.ts";
import { mountLanes } from "./lanes-mount.ts";
import { createLanes } from "./lanes-view.ts";
import { CHART_FALLBACK_MESSAGE, CHART_FAULT_MESSAGE, CHART_LOG_ATTRIBUTES, CHART_LOGGER, type ChartLogger } from "./log.ts";
import { chartTelemetry } from "./otel.ts";
import type { Queue } from "./queue-model.ts";
import { mountQueue } from "./queue-mount.ts";
import { createQueue } from "./queue-view.ts";
import type { Rhythms } from "./rhythm-model.ts";
import { mountRhythm } from "./rhythm-mount.ts";
import { createRhythm } from "./rhythm-view.ts";
import { CHART_METRICS, CHART_RENDER_SPAN, CHART_SCOPE, type ChartTelemetry } from "./telemetry.ts";

/** A name that no span and no metric has. */
const PRIVATE = "Private name 5d20";

interface Signals {
  readonly telemetry?: ChartTelemetry | undefined;
  readonly logger?: ChartLogger | undefined;
}
interface ViewCase {
  readonly kind: string;
  /** The count of the marks of the good data. */
  readonly marks: number;
  /** The count of the marks of the data with a fault. The fan and the queue count the marks of that data also. */
  readonly wrongMarks: number;
  /** The part of the fault of the data that the chart cannot draw. */
  readonly part: string;
  /** This function makes the view with good data, and gives the functions that show data with a fault, empty data and the good data. */
  readonly make: (host: HTMLElement, signals: Signals) => { fault(): void; empty(): void; good(): void };
  /** This function mounts the chart with rows that have one fault. */
  readonly mountWrong: (host: HTMLElement, logger: ChartLogger) => void;
  /** The body of the record of the mount. */
  readonly mountMessage: string;
}

const fan: Fan = { levels: [0.1, 0.5, 0.9], steps: [{ x: 0, values: [1, 2, 3] }, { x: 1, values: [2, 3, 5] }], lines: [{ name: PRIVATE, points: [{ x: 0, y: 1 }] }] };
const queue: Queue = { items: [{ name: PRIVATE, wait: 4 }, { name: "Second", wait: 2 }, { name: "Third", wait: 1 }] };
const lanes: Lanes = { lanes: [{ name: PRIVATE, bars: [{ name: PRIVATE, start: 0, end: 4 }] }] };

const VIEWS: readonly ViewCase[] = [
  {
    kind: "fan",
    marks: 2,
    wrongMarks: 1,
    part: "steps[0].values[2]",
    make: (host, signals) => {
      const view = createFan(host, { label: PRIVATE, fan, ...signals });
      return {
        fault: () => view.setFan({ levels: [0.1, 0.5, 0.9], steps: [{ x: 0, values: [1, 3, 2] }] }),
        empty: () => view.setFan({ levels: [0.5], steps: [] }),
        good: () => view.setFan(fan),
      };
    },
    mountWrong: (host, logger) => void mountFan(host, { rows: { points: [{ series: "p10", time: 0, value: 3 }, { series: "p50", time: 0, value: 2 }, { series: "p90", time: 0, value: 4 }] }, logger }),
    mountMessage: CHART_FAULT_MESSAGE,
  },
  {
    kind: "queue",
    marks: 3,
    wrongMarks: 1,
    part: "items[0].wait",
    make: (host, signals) => {
      const view = createQueue(host, { label: PRIVATE, queue, ...signals });
      return { fault: () => view.setQueue({ items: [{ name: "First", wait: -1 }] }), empty: () => view.setQueue({ items: [] }), good: () => view.setQueue(queue) };
    },
    mountWrong: (host, logger) => void mountQueue(host, { rows: { items: [{ name: "First", value: -1 }] }, logger }),
    mountMessage: CHART_FAULT_MESSAGE,
  },
  {
    kind: "rhythm",
    marks: 7,
    wrongMarks: 0,
    part: "parts[0].beats",
    make: (host, signals) => {
      const rhythms: Rhythms = { parts: [{ name: PRIVATE, beats: 3 }, { name: "Second", beats: 4 }] };
      const view = createRhythm(host, { label: PRIVATE, data: rhythms, ...signals });
      return { fault: () => view.setData({ parts: [{ name: "First", beats: 0 }] }), empty: () => view.setData({ parts: [] }), good: () => view.setData(rhythms) };
    },
    mountWrong: (host, logger) => void mountRhythm(host, { rows: { items: [{ name: "First", value: 0 }] }, logger }),
    mountMessage: CHART_FAULT_MESSAGE,
  },
  {
    kind: "lanes",
    marks: 1,
    wrongMarks: 0,
    part: "lanes[0].bars[0].end",
    make: (host, signals) => {
      const view = createLanes(host, { label: PRIVATE, lanes, ...signals });
      return { fault: () => view.setLanes({ lanes: [{ name: "A", bars: [{ name: "Late", start: 2, end: 1 }] }] }), empty: () => view.setLanes({ lanes: [] }), good: () => view.setLanes(lanes) };
    },
    mountWrong: (host, logger) => void mountLanes(host, { rows: { spans: [{ lane: "A", start: 2, end: 1 }] }, logger }),
    mountMessage: CHART_FALLBACK_MESSAGE,
  },
];

const capture = captureTelemetry();
let unregister: () => void = () => undefined;

beforeAll(() => {
  context.setGlobalContextManager(new AsyncLocalStorageContextManager().enable());
  unregister = capture.register();
});
beforeEach(() => capture.reset());
afterAll(async () => {
  unregister();
  await capture.shutdown();
  context.disable();
});

const newHost = (): HTMLElement => fakeHost(640) as unknown as HTMLElement;
const renderSpans = async () => (await capture.spans()).filter((span) => span.instrumentationScope.name === CHART_SCOPE);
const renderPoints = async () => {
  const names: readonly string[] = Object.values(CHART_METRICS);
  return (await capture.metricPoints()).filter((point) => names.includes(point.name));
};
const faultRecords = async () => (await capture.logRecords()).filter((record) => record.instrumentationScope.name === CHART_LOGGER);

describe.each(VIEWS)("the telemetry of the view of the $kind chart", ({ kind, marks, wrongMarks, part, make, mountWrong, mountMessage }) => {
  it("gives one span and one point of each metric for each draw, with the state and the count of the marks", async () => {
    const view = make(newHost(), { telemetry: chartTelemetry(), logger: { warn: () => undefined } });
    view.fault();
    view.empty();
    const spans = await renderSpans();
    expect(spans.map((span) => span.name)).toEqual([CHART_RENDER_SPAN, CHART_RENDER_SPAN, CHART_RENDER_SPAN]);
    expect(spans.map(({ attributes: at }) => [at["visuals.chart.kind"], at["visuals.chart.cause"], at["visuals.chart.state"], at["visuals.chart.marks"]])).toEqual([
      [kind, "create", "ready", marks],
      [kind, "data", "fault", wrongMarks],
      [kind, "data", "empty", 0],
    ]);
    const states = [["create", "ready"], ["data", "fault"], ["data", "empty"]].map(([cause, state]) => ({ "visuals.chart.kind": kind, "visuals.chart.cause": cause, "visuals.chart.state": state }));
    const points = await renderPoints();
    for (const name of Object.values(CHART_METRICS)) expect(points.filter((point) => point.name === name).map((point) => point.attributes)).toEqual(expect.arrayContaining(states));
    expect(points).toHaveLength(states.length * Object.values(CHART_METRICS).length);
  });

  it("gives one record of a fault with its part and its reason, in the trace of the page and of the draw", async () => {
    const view = make(newHost(), { telemetry: chartTelemetry() });
    expect(await faultRecords()).toEqual([]);
    trace.getTracer("page").startActiveSpan("page", (page) => {
      view.fault();
      page.end();
    });
    // The logger of otel-ts loads on the first record.
    await vi.waitFor(async () => expect((await faultRecords()).length).toBeGreaterThan(0));
    const [record, ...more] = await faultRecords();
    expect(more).toEqual([]);
    expect(record?.body).toBe(CHART_FAULT_MESSAGE);
    expect(record?.attributes).toMatchObject({ [CHART_LOG_ATTRIBUTES.kind]: kind, [CHART_LOG_ATTRIBUTES.label]: PRIVATE });
    expect(record?.attributes[CHART_LOG_ATTRIBUTES.part]).toBe(part);
    expect(record?.attributes[CHART_LOG_ATTRIBUTES.reason]).not.toBe("");
    const page = (await capture.spans()).find((span) => span.name === "page")?.spanContext();
    const drawn = (await renderSpans()).find((span) => span.attributes["visuals.chart.state"] === "fault");
    expect(page).toBeDefined();
    expect([record?.spanContext?.traceId, record?.spanContext?.spanId]).toEqual([page?.traceId, page?.spanId]);
    expect([drawn?.spanContext().traceId, drawn?.parentSpanContext?.spanId]).toEqual([page?.traceId, page?.spanId]);
  });

  it("gives the record to the logger of the page, one time for the same data and again after good data", () => {
    const parts: (string | undefined)[] = [];
    const view = make(newHost(), { logger: { warn: (message, attributes) => parts.push(message === CHART_FAULT_MESSAGE ? attributes[CHART_LOG_ATTRIBUTES.part] : message) } });
    expect(parts).toEqual([]);
    view.fault();
    view.fault();
    expect(parts).toEqual([part]);
    view.good();
    view.fault();
    expect(parts).toEqual([part, part]);
  });

  it("has one record of a fault in a mount, not one of the mount and one of the view", async () => {
    const messages: string[] = [];
    mountWrong(newHost(), { warn: (message) => messages.push(message) });
    expect(messages).toEqual([mountMessage]);
    // A record of the view with no logger comes after the load of the logger of otel-ts.
    await import("@mark1russell7/otel-ts/log");
    await new Promise((done) => setImmediate(done));
    expect(await faultRecords()).toEqual([]);
  });

  it("has no text of the data in a span or a metric, and no signal with no telemetry", async () => {
    make(newHost(), { telemetry: chartTelemetry(), logger: { warn: () => undefined } }).fault();
    for (const { name, attributes, events, status } of await renderSpans()) expect(JSON.stringify({ name, attributes, events, status })).not.toContain(PRIVATE);
    expect(JSON.stringify(await capture.metricPoints())).not.toContain(PRIVATE);
    await capture.reset();
    make(newHost(), {}).empty();
    expect([await renderSpans(), await renderPoints()]).toEqual([[], []]);
  });
});
