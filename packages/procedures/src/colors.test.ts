/** The tests of the procedures of the colors of a page: the values of the plain functions, the refusals and the telemetry of a call. */
import { seedOf } from "@mark1russell7/rigor-generators";
import { captureTelemetry } from "@mark1russell7/rigor-testkit/otel";
import { mixed, NO_COLOR, pageColors } from "@mark1russell7/visuals/colors";
import { Client, createRegistry, LocalTransport, pathToMethod } from "@procedures/client";
import fc from "fast-check";
import { afterAll, beforeAll, beforeEach, expect, it } from "vitest";
import { chartsModule, CHARTS_METRICS, CHARTS_SCOPE, COLORS_MAX, type ColorsMixOutput, type ColorsSheetOutput } from "./index.ts";

const SECRET = "--private-name-7f3c";
const CSS = `:root { --ink: #111111; ${SECRET}: var(--ink) } @media (prefers-color-scheme: dark) { :root { --ink: #eeeeee; --only: red } }`;

const capture = captureTelemetry();
const client = new Client({ transport: new LocalTransport({ registry: createRegistry(chartsModule) }) });
let unregister: () => void = () => undefined;
const call = <T>(name: string, input: object): Promise<T> => client.call(pathToMethod(["colors", name]), input) as Promise<T>;

beforeAll(() => {
  unregister = capture.register();
});
beforeEach(() => capture.reset());
afterAll(async () => {
  unregister();
  await capture.shutdown();
});

it("gives the light color and the dark color of each value, and tells which value the sheet does not have", async () => {
  const { colors, missing } = await call<ColorsSheetOutput>("sheet", { css: CSS, values: ["var(--ink)", "var(--only)", "var(--mine)"], names: { "--mine": "var(--ink)" } });
  expect(colors).toEqual([
    { value: "var(--ink)", light: "#111111", dark: "#eeeeee" },
    { value: "var(--only)", light: NO_COLOR, dark: "red" },
    { value: "var(--mine)", light: "#111111", dark: "#eeeeee" },
  ]);
  expect(missing).toEqual([{ value: "var(--only)", scheme: "light" }]);
});

it("gives the values of the plain functions", async () => {
  const hex = fc.integer({ min: 0, max: 0xffffff }).map((value) => `#${value.toString(16).padStart(6, "0")}`);
  await fc.assert(
    fc.asyncProperty(hex, hex, fc.double({ min: 0, max: 1, noNaN: true }), fc.constantFrom(undefined, 0, 1.35), async (from, to, part, strength) => {
      const css = `:root{--a:light-dark(${from}, ${to})}`;
      expect(await call<ColorsMixOutput>("mix", { from, to, part, ...(strength === undefined ? {} : { strength }) })).toEqual({ color: mixed(from, to, part, strength) });
      expect((await call<ColorsSheetOutput>("sheet", { css, values: ["var(--a)"] })).colors).toEqual([{ value: "var(--a)", light: pageColors(css, "light")("var(--a)"), dark: pageColors(css, "dark")("var(--a)") }]);
    }),
    { seed: seedOf("procedures/colors"), numRuns: 60 },
  );
});

it.each([
  ["sheet", { css: CSS }],
  ["sheet", { css: 3, values: [] }],
  ["sheet", { css: CSS, values: Array.from({ length: COLORS_MAX + 1 }, () => "red") }],
  ["mix", { from: "red", to: "#ffffff", part: 0 }],
  ["mix", { from: "#000000", to: "#ffffff", part: 2 }],
])("refuses an input of colors.%s of a wrong form", async (name, input) => {
  await expect(call(name, input)).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
});

it("gives one span, the metrics and one log record for each call, with counts and no text of the sheet", async () => {
  await call("sheet", { css: CSS, values: [`var(${SECRET})`, "var(--none)"] });
  await call("mix", { from: "#123456", to: "#654321", part: 0.5 });
  const sheet = { "visuals.charts.procedure": "colors.sheet", "visuals.colors.sheet.length": CSS.length, "visuals.colors.values": 2, "visuals.colors.missing": 2 };
  const mix = { "visuals.charts.procedure": "colors.mix", "visuals.colors.values": 2 };
  const spans = await capture.spans();
  const own = spans.filter((span) => span.instrumentationScope.name === CHARTS_SCOPE);
  expect(own.map((span) => [span.name, span.attributes])).toEqual([["colors.sheet model", sheet], ["colors.mix model", mix]]);
  const records = (await capture.logRecords()).filter((record) => record.instrumentationScope.name === CHARTS_SCOPE);
  expect(records.map((record) => [record.body, record.attributes])).toEqual([["colors.sheet is complete", sheet], ["colors.mix is complete", mix]]);
  const points = await capture.metricPoints();
  for (const metric of Object.values(CHARTS_METRICS)) expect(points.some((each) => each.name === metric)).toBe(true);
  const signals = JSON.stringify([...spans.map(({ name, attributes, events }) => ({ name, attributes, events })), ...records.map(({ body, attributes }) => ({ body, attributes })), ...points]);
  for (const text of [SECRET, "#123456"]) expect(signals).not.toContain(text);
});
