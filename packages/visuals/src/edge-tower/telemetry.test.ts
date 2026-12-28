import { captureTelemetry } from "@mark1russell7/rigor-testkit/otel";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { chartTelemetry } from "../charts/otel.ts";
import { TOWER_ATTRIBUTES, TOWER_SPAN, TOWER_TOGGLE_MESSAGE, TOWER_TOGGLES, towerTelemetry } from "./telemetry.ts";

const KIND = "scene.edge-tower";

describe("the telemetry of a tower", () => {
  const capture = captureTelemetry();
  let unregister: () => void = () => undefined;
  beforeAll(() => {
    unregister = capture.register();
  });
  beforeEach(async () => {
    await capture.reset();
  });
  afterAll(async () => {
    unregister();
    await capture.shutdown();
  });
  const counts = async (): Promise<readonly object[]> => (await capture.metricPoints()).filter(({ name }) => name === TOWER_TOGGLES).map(({ attributes }) => attributes);

  it("gives one span and one count for each change, and only the span has the count of the edges", async () => {
    const change = towerTelemetry(KIND, chartTelemetry(), undefined);
    const run = vi.fn();
    change(true, 68, run);
    change(false, 68, run);
    const states = ["open", "closed"].map((state) => ({ [TOWER_ATTRIBUTES.kind]: KIND, [TOWER_ATTRIBUTES.state]: state }));
    expect(run).toHaveBeenCalledTimes(2);
    expect((await capture.spans()).map(({ name, attributes }) => [name, attributes])).toEqual(states.map((state) => [TOWER_SPAN, { ...state, [TOWER_ATTRIBUTES.edges]: 68 }]));
    expect(await counts()).toEqual(states);
  });

  it("gives the type of an error to the span, to the count and to one error record, and throws the error again", async () => {
    const error = vi.fn();
    const change = towerTelemetry(KIND, chartTelemetry(), { warn: vi.fn(), error });
    expect(() => change(true, 2, () => { throw new TypeError("The picture is away."); })).toThrow("The picture is away.");
    const [span] = await capture.spans();
    expect(span?.attributes).toMatchObject({ [TOWER_ATTRIBUTES.error]: "TypeError" });
    expect(await counts()).toEqual([{ [TOWER_ATTRIBUTES.kind]: KIND, [TOWER_ATTRIBUTES.state]: "open", [TOWER_ATTRIBUTES.error]: "TypeError" }]);
    expect(error.mock.calls).toEqual([[TOWER_TOGGLE_MESSAGE, { [TOWER_ATTRIBUTES.kind]: KIND, [TOWER_ATTRIBUTES.error]: "TypeError", "exception.message": "The picture is away." }]]);
  });

  it("gives the record as a warning to a logger with no error function", () => {
    const warn = vi.fn();
    expect(() => towerTelemetry(KIND, undefined, { warn })(true, 2, () => { throw new Error("no"); })).toThrow("no");
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it("makes the change also with no telemetry, and with a telemetry that throws", () => {
    const run = vi.fn();
    const broken = new Proxy({}, { get: () => { throw new Error("no telemetry"); } });
    for (const telemetry of [undefined, broken]) towerTelemetry(KIND, telemetry, undefined)(true, 2, run);
    expect(run).toHaveBeenCalledTimes(2);
  });
});
