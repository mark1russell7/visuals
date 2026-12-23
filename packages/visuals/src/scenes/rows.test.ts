import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { drawGlobeStill } from "../globe/still.ts";
import { capacityModel } from "./capacity-model.ts";
import { globeModel, globeStill } from "./globe-model.ts";
import { marksModel } from "./marks-model.ts";
import { SCENE_PALETTES } from "./palette.ts";
import { pictureModel } from "./picture-model.ts";
import { readScene } from "./rows.ts";
import { CAPACITY_SHAPE } from "./shapes/capacity.ts";
import { GLOBE_SHAPE } from "./shapes/globe.ts";
import { GRAPH_SHAPE, PICTURE_SHAPE } from "./shapes/picture.ts";
import { MARKS_SHAPE } from "./shapes/marks.ts";
import { SCENE_SHAPES, checkScene } from "./shapes.ts";
import type { SceneShape } from "./shapes/fields.ts";
import { sceneTableSpec, SCENE_TABLE_ROWS } from "./shell.ts";

const point = (id: string | number, more: object = {}) => ({ id, label: `Point ${String(id)}`, x: 0, y: 0, z: 0, ...more });
const box = (id: string, more: object = {}) => ({ id, label: id, x: 0, y: 0, w: 10, h: 10, ...more });
const pointers = (shape: SceneShape, rows: unknown): readonly string[] => readScene(shape, rows).faults.map(({ pointer }) => pointer);

describe("the check of the rows of a scene", () => {
  it.each([
    ["a text for a number", "scene-marks", { points: [point(1), point(2, { x: "0" })] }, "/points/1/x", 'expected a finite number, found "0"'],
    ["a number that is not finite", "scene-marks", { points: [point(1, { y: Number.NaN })] }, "/points/0/y", "expected a finite number"],
    ["a word that is not a level", "scene-marks", { points: [point(1, { level: "red" })] }, "/points/0/level", "expected one of unknown, ok, near, over"],
    ["a number below its smallest value", "scene-marks", { points: [point(1, { size: -1 })] }, "/points/0/size", "expected a number of 0 or more, found -1"],
    ["a part of a cell", "scene-marks", { points: [], fields: [{ id: 1, label: "F", x: 0, y: 0, z: 0, cell: 1, columns: 2.5, rows: 2 }] }, "/fields/0/columns", "expected a whole number"],
    ["too many cells", "scene-marks", { points: [], fields: [{ id: 1, label: "F", x: 0, y: 0, z: 0, cell: 1, columns: 1e9, rows: 2 }] }, "/fields/0/columns", "expected a number of 512 or less"],
    ["an id that an earlier row has", "scene-marks", { points: [point("a"), point("a")] }, "/points/1/id", "expected an id that no earlier row has"],
    ["a link to no point", "scene-marks", { points: [point("a")], links: [{ id: 1, label: "L", from: "a", to: "b" }] }, "/links/0/to", "expected the id of a good row of points"],
    ["a row that is no record", "scene-marks", { points: [3] }, "/points/0", "expected a record, found 3"],
    ["a part that is no list", "scene-marks", { points: {} }, "/points", "expected a list of rows"],
    ["a part that is not there", "scene-marks", {}, "/points", "expected a list of rows, found nothing"],
    ["a list for the data", "scene-marks", [], "", "expected a record with the parts points"],
    ["a place that is not on the Earth", "scene-globe", { points: [{ id: 1, label: "P", point: { lat: 91, lon: 0 } }] }, "/points/0/point", "expected a point"],
    ["a day that is no time", "scene-moments", { moments: [{ time: "noon" }] }, "/moments/0/time", "expected an ISO 8601 time"],
  ])("names %s", (_what, shape, rows, pointer, message) => {
    const [first, ...more] = checkScene(shape, rows);
    expect([first?.pointer, more]).toEqual([pointer, []]);
    expect(first?.message).toContain(message);
  });

  it("keeps the ids 1 and \"1\" apart", () => {
    expect(checkScene("scene-marks", { points: [point(1), point("1")] })).toEqual([]);
  });

  it("refuses each row of a loop of parents and each row below it, and keeps the other rows", () => {
    const rows = { boxes: [box("root"), box("child", { parent: "root" }), box("a", { parent: "b" }), box("b", { parent: "a" }), box("below", { parent: "a" }), box("alone", { parent: "nobody" })] };
    const read = readScene(PICTURE_SHAPE, rows);
    expect(read.parts["boxes"]?.map(({ values }) => values["id"])).toEqual(["root", "child"]);
    expect(read.faults.map(({ pointer }) => pointer)).toEqual(["/boxes/2/parent", "/boxes/3/parent", "/boxes/4/parent", "/boxes/5/parent"]);
  });

  it("reads a chain of 20,000 parents with no fault of the stack", () => {
    const boxes = Array.from({ length: 20_000 }, (_, at) => box(String(at), at === 0 ? {} : { parent: String(at - 1) }));
    expect(readScene(PICTURE_SHAPE, { boxes }).parts["boxes"]).toHaveLength(20_000);
  });

  it("refuses the rows of a bad row, so no picture has a part of a row", () => {
    expect(pointers(MARKS_SHAPE, { points: [point("a"), point("b", { x: null })], links: [{ id: 1, label: "L", from: "a", to: "b" }] })).toEqual(["/points/1/x", "/links/0/to"]);
  });

  it("throws for an id of a shape that no scene has", () => {
    expect(() => checkScene("bars", {})).toThrow(RangeError);
  });

  it("never throws, and each row is in the result or has one fault", () => {
    const value = fc.oneof(fc.anything(), fc.constantFrom("a", "b", 1, 0, { lat: 1, lon: 1 }));
    for (const shape of SCENE_SHAPES) {
      const rows = fc.record(Object.fromEntries(shape.parts.map((part) => [part.name, fc.array(fc.oneof(fc.record(Object.fromEntries(part.fields.map((field) => [field.name, value]))), fc.anything()), { maxLength: 4 })])));
      fc.assert(
        fc.property(rows, (data) => {
          const read = readScene(shape, data);
          for (const { name } of shape.parts) {
            const list = data[name] as readonly unknown[];
            const good = read.parts[name]!.map(({ index }) => index);
            const bad = read.faults.filter(({ pointer }) => pointer.startsWith(`/${name}/`)).map(({ pointer }) => Number(pointer.split("/")[2]));
            expect([...good, ...bad].sort((a, b) => a - b)).toEqual(list.map((_, index) => index));
          }
        }),
        { numRuns: 60, seed: 20_261_221 },
      );
    }
  });
});

describe("the models of the scenes", () => {
  const modelOf = (rows: object) => marksModel(readScene(MARKS_SHAPE, rows).parts);

  it("put the first row of the cells of a field at the back", () => {
    const { model, faults } = modelOf({ points: [], fields: [{ id: "f", label: "F", x: 1, y: 0, z: 5, cell: 2, columns: 2, rows: 3 }], cells: [{ field: "f", column: 1, row: 0, value: 7 }, { field: "f", column: 0, row: 2, value: 3 }, { field: "f", column: 2, row: 0, value: 9 }] });
    expect(model.marks[0]).toMatchObject({ type: "field", frame: { at: { x: 1, z: 11 } }, values: [3, null, null, null, null, 7], scale: { min: 3, max: 7 } });
    expect(faults).toEqual([expect.objectContaining({ pointer: "/cells/2" })]);
  });

  it("name a run with one step as a fault, and keep the other marks", () => {
    const { marks, faults } = modelOf({ points: [point(1)], runs: [{ id: "r", label: "R", width: 1 }], steps: [{ run: "r", x: 0, y: 0, z: 0 }] });
    expect([marks, faults?.map(({ pointer }) => pointer)]).toEqual([1, ["/runs/0"]]);
  });

  it("name an area with no surface as a fault, and read the corners in both directions", () => {
    const corner = (area: string, lat: number, lon: number) => ({ area, point: { lat, lon } });
    const model = (corners: readonly object[]) => globeModel(readScene(GLOBE_SHAPE, { points: [], areas: [{ id: "a", label: "A" }], corners }).parts, {}, GLOBE_SHAPE);
    const ring = [corner("a", 0, 0), corner("a", 0, 10), corner("a", 10, 10)];
    expect(model(ring.slice(0, 2)).faults?.map(({ pointer }) => pointer)).toEqual(["/areas/0"]);
    const [there, back] = [model(ring).model.areas[0]!.region, model([...ring].reverse()).model.areas[0]!.region];
    expect([there.type, model(ring).marks]).toEqual(["Polygon", 1]);
    // Each ring has the direction of RFC 7946, so the two regions have the same corners.
    const corners = (region: typeof there) => (region.coordinates as readonly (readonly (readonly number[])[])[])[0]!.map((at) => at.join()).sort((a, b) => a.localeCompare(b));
    expect([...new Set(corners(back))]).toEqual([...new Set(corners(there))]);
  });

  it("give a layout to a graph, and do not give one to a graph above the limit", () => {
    const graph = (count: number) => pictureModel(readScene(GRAPH_SHAPE, { nodes: Array.from({ length: count }, (_, id) => ({ id })), edges: [{ source: 0, target: 1 }] }).parts, {}, GRAPH_SHAPE);
    expect(graph(3).model.picture.boxes).toHaveLength(3);
    expect(() => graph(5000)).toThrow(/400/);
  });

  it("name the parts of a capacity stage in words", () => {
    const { items } = capacityModel(readScene(CAPACITY_SHAPE, { blocks: [{ id: "m", label: "Memory", x: 0, y: 0, z: 0, width: 1, depth: 1, height: 1, capacity: 64, used: 48, unit: "GB" }] }).parts);
    expect(items[0]?.text).toMatch(/^Memory.*48.*64 GB/);
  });
});

describe("the still of a globe with points", () => {
  const rows = { points: [{ id: 1, label: "Here", level: "over", point: { lat: 0, lon: 0 }, size: 20 }, { id: 2, label: "Behind", point: { lat: 0, lon: 180 } }] };
  const made = globeModel(readScene(GLOBE_SHAPE, rows).parts, { center: { lat: 0, lon: 0 } }, GLOBE_SHAPE);

  it("draws a dot on the near side, and none for a point on the far side", () => {
    const look = { model: made.model, items: made.items, props: {}, label: "Two places", scheme: "light" } as const;
    // A dot is a line with no length and with round ends.
    const dots = (points: typeof made.model.points): number => globeStill({ ...look, model: { ...made.model, points } }, { width: 640, height: 400 })[0]?.match(/h0"/g)?.length ?? 0;
    const [near, far] = made.model.points;
    expect([dots([near!]) > 0, dots([far!]), dots([])]).toEqual([true, 0, 0]);
  });

  it("is the same picture as before for a globe with no points", () => {
    const size = { id: "one", fieldOfView: 40, aspect: 1.6 };
    const plain = drawGlobeStill([], made.model.home, SCENE_PALETTES.light.globe, size).svg;
    expect(drawGlobeStill([], made.model.home, SCENE_PALETTES.light.globe, { ...size, points: [] }).svg).toBe(plain);
  });
});

describe("the table of a scene", () => {
  it("has a column for each field of each part", () => {
    for (const shape of SCENE_SHAPES) expect(sceneTableSpec(shape).parts.map((part) => part.columns.map(({ field }) => field))).toEqual(shape.parts.map((part) => part.fields.map(({ name }) => name)));
    expect(SCENE_TABLE_ROWS).toBe(1000);
  });
});
