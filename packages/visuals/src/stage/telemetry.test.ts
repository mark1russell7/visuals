import { captureTelemetry } from "@mark1russell7/rigor-testkit/otel";
import { SpanStatusCode } from "@opentelemetry/api";
import { PerspectiveCamera } from "three";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { stageTelemetry } from "../charts/otel.ts";
import { fitView } from "../extent.ts";
import { signalsOf } from "../scenes/live.ts";
import { createStage, type StageContent } from "./stage.ts";
import { LONG_FRAME, STAGE_CONTEXT_MESSAGE, STAGE_FAULT_LOGS, STAGE_METRICS, STAGE_SCOPE, STAGE_START_SPAN, watchStage, type StageTelemetry } from "./telemetry.ts";

// Node has no WebGL and no page, so the renderer and the controls are stand-ins. The stage and its loop are the true code.
vi.mock("three", async (load) => ({
  ...(await load<typeof import("three")>()),
  WebGLRenderer: class {
    setClearColor(): void {}
    setPixelRatio(): void {}
    setSize(): void {}
    render(): void {}
    dispose(): void {}
    forceContextLoss(): void {}
  },
}));
vi.mock("three/addons/controls/OrbitControls.js", async () => {
  const { Vector3 } = await vi.importActual<typeof import("three")>("three");
  return {
    OrbitControls: class {
      readonly target = new Vector3();
      update = (): boolean => false;
      addEventListener(): void {}
      dispose(): void {}
    },
  };
});

const capture = captureTelemetry();
let unregister: () => void = () => undefined;
beforeAll(() => {
  unregister = capture.register();
});
beforeEach(() => capture.reset());
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
afterAll(async () => {
  unregister();
  await capture.shutdown();
});

const KIND = { "visuals.stage.kind": "capacity" };
const pointsOf = async (): Promise<readonly (readonly [string, Readonly<Record<string, unknown>>])[]> => (await capture.metricPoints()).map(({ name, attributes }) => [name, attributes] as const).sort(([a], [b]) => a.localeCompare(b));
/** This function sets the clock of the page: each read of it goes `step` milliseconds on. */
const clock = (step: number): void => {
  let now = 0;
  vi.spyOn(performance, "now").mockImplementation(() => (now += step));
};

describe("watchStage", () => {
  it("records the time of each picture, and one span from the start to the end of the first picture", async () => {
    clock(4);
    const watch = watchStage(stageTelemetry("capacity"));
    expect([watch.frame(() => true), watch.frame(() => false)]).toEqual([true, false]);
    expect(await pointsOf()).toEqual([[STAGE_METRICS.frame, KIND]]);
    const spans = await capture.spans();
    expect(spans.map((span) => [span.name, span.instrumentationScope.name, span.attributes])).toEqual([[STAGE_START_SPAN, STAGE_SCOPE, KIND]]);
    expect(await capture.logRecords()).toEqual([]);
  });

  it("counts a picture that is a long task", async () => {
    clock(LONG_FRAME * 1000);
    watchStage(stageTelemetry("capacity")).frame(() => false);
    expect(await pointsOf()).toEqual([[STAGE_METRICS.frame, KIND], [STAGE_METRICS.long, KIND]]);
  });

  it("records a picture that throws as an error record and a fault, and the error goes to the caller", async () => {
    clock(1);
    const watch = watchStage(stageTelemetry("capacity"));
    const fail = (): boolean => {
      throw new RangeError("no geometry");
    };
    for (let at = 0; at < STAGE_FAULT_LOGS + 3; at += 1) expect(() => watch.frame(fail)).toThrow("no geometry");
    const attributes = { ...KIND, "error.type": "RangeError" };
    expect(await pointsOf()).toEqual([[STAGE_METRICS.faults, attributes], [STAGE_METRICS.frame, attributes]]);
    const [span] = await capture.spans();
    expect([span?.status, span?.attributes]).toEqual([{ code: SpanStatusCode.ERROR, message: "no geometry" }, attributes]);
    const records = await capture.logRecords();
    // A content that throws in each picture does not fill the log.
    expect(records).toHaveLength(STAGE_FAULT_LOGS);
    expect([records[0]?.severityText, records[0]?.body]).toEqual(["ERROR", "The stage cannot make a picture."]);
    expect(records[0]?.attributes).toMatchObject({ ...attributes, "exception.type": "RangeError", "exception.message": "no geometry" });
  });

  it("counts each change of the count of pixels, by its kind", async () => {
    const watch = watchStage(stageTelemetry("capacity"));
    for (const change of ["lower", "higher", "lower", "held"] as const) watch.quality(change);
    expect(await pointsOf()).toEqual(["lower", "higher", "held"].map((change) => [STAGE_METRICS.quality, { ...KIND, "visuals.stage.quality.change": change }]));
  });

  it("does not stop the stage for an error of the telemetry of the page", () => {
    const bad = (): never => {
      throw new Error("no exporter");
    };
    const telemetry: StageTelemetry = { tracer: { startSpan: bad }, meter: { createCounter: () => ({ add: bad }), createHistogram: () => ({ record: bad }) }, logger: { error: bad } };
    expect(watchStage(telemetry).frame(() => true)).toBe(true);
    expect(() => watchStage(telemetry).contextLost()).not.toThrow();
    expect(() => watchStage(telemetry).quality("lower")).not.toThrow();
  });

  it("records nothing with no telemetry", async () => {
    const watch = watchStage(undefined);
    expect(watch.frame(() => true)).toBe(true);
    watch.contextLost();
    expect([await pointsOf(), await capture.spans(), await capture.logRecords()]).toEqual([[], [], []]);
  });
});

describe("signalsOf", () => {
  it("gives the faults of the stage to the logger of a scene, as an error or as a warning", () => {
    const lines: unknown[] = [];
    const warn = (...line: unknown[]): void => void lines.push(["warn", ...line]);
    const attributes = { "visuals.stage.kind": "scene.globe" };
    signalsOf("scene.globe", { logger: { warn, error: (...line) => void lines.push(["error", ...line]) } })?.logger?.error("A", new Error("b"), attributes);
    signalsOf("scene.globe", { logger: { warn } })?.logger?.error("C", undefined, attributes);
    expect(lines).toEqual([["error", "A", { ...attributes, "exception.message": "b" }], ["warn", "C", attributes]]);
    // The scene has its own record of a lost graphics context.
    signalsOf("scene.globe", { logger: { warn } })?.logger?.error(STAGE_CONTEXT_MESSAGE, undefined, attributes);
    expect(lines).toHaveLength(2);
    expect(signalsOf("scene.globe", {})).toBeUndefined();
    expect(signalsOf("scene.globe", { telemetry: {} })).toMatchObject({ kind: "scene.globe", logger: undefined });
  });
});

describe("the telemetry of createStage", () => {
  /** This function makes a stage on a stand-in page, and gives its pictures one by one. */
  function openStage(step: () => boolean) {
    const frames: ((now: number) => void)[] = [];
    vi.stubGlobal("requestAnimationFrame", (next: (now: number) => void) => frames.push(next));
    vi.stubGlobal("cancelAnimationFrame", () => frames.splice(0));
    vi.stubGlobal("ResizeObserver", class { observe(): void {} disconnect(): void {} });
    const canvas = Object.assign(new EventTarget(), { style: {}, tabIndex: 0, setAttribute: () => undefined, getContext: () => ({}), remove: () => undefined });
    const container = { ownerDocument: { createElement: () => canvas }, append: () => undefined, clientWidth: 400, clientHeight: 300 } as unknown as HTMLElement;
    const content: StageContent<string> = { objects: [], extent: { center: { x: 0, y: 0, z: 0 }, corners: [{ x: 1, y: 1, z: 1 }] }, has: () => false, pick: () => undefined, paint: () => undefined, step: ({ camera }) => camera instanceof PerspectiveCamera && step(), dispose: () => undefined };
    const stage = createStage(container, { content, theme: { sky: "#ffffff", ground: "#808080" }, label: "A test stage", views: { home: fitView({ polar: 0.9, azimuth: 0.6 }) }, home: "home", telemetry: stageTelemetry("capacity") });
    if (stage === undefined) throw new Error("the stand-in page has no stage");
    return { canvas, stage, frame: () => frames.shift()?.(performance.now()) };
  }

  it("records each picture of a stage, and a lost graphics context", async () => {
    const { canvas, stage, frame } = openStage(() => false);
    frame();
    expect((await capture.spans()).map((span) => span.name)).toEqual([STAGE_START_SPAN]);
    expect(await pointsOf()).toContainEqual([STAGE_METRICS.frame, KIND]);
    canvas.dispatchEvent(new Event("webglcontextlost", { cancelable: true }));
    expect((await capture.logRecords()).map((record) => [record.body, record.attributes["error.type"]])).toEqual([["The browser took the graphics context of the stage.", "WebGLContextLost"]]);
    expect(await pointsOf()).toContainEqual([STAGE_METRICS.faults, { ...KIND, "error.type": "WebGLContextLost" }]);
    stage.dispose();
  });

  it("records the error of a content, and ends the span of a stage with no picture", async () => {
    const { frame } = openStage(() => {
      throw new TypeError("no camera");
    });
    expect(() => frame()).toThrow("no camera");
    expect((await capture.logRecords()).map((record) => record.attributes["exception.message"])).toEqual(["no camera"]);
    await capture.reset();
    openStage(() => false).stage.dispose();
    expect((await capture.spans()).map((span) => span.name)).toEqual([STAGE_START_SPAN]);
  });
});
