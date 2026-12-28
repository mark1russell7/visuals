import { checkCatalog, checkRecordTests, rank, validate, type ComponentRecord } from "@mark1russell7/splay/catalog";
import { SHAPES, checkShapeDefinition, shapeById, type Shape } from "@mark1russell7/splay/shapes";
import { describe, expect, it } from "vitest";
import * as catalog from "../catalog.ts";
import * as charts from "../charts/catalog.ts";
import { readScene } from "./rows.ts";
import { GRAPH_SHAPE } from "./shapes/picture.ts";
import { PLACES_SHAPE } from "./shapes/globe.ts";
import { SCENE_SHAPES, checkScene } from "./shapes.ts";

// The assignment is a check of the types: the shapes of the scenes fit the shapes of splay.
const REGISTRY: readonly Shape[] = [...SHAPES, ...SCENE_SHAPES];

/** The records of the entry `./catalog`. The entry also has the shapes and the check of the rows. */
const RECORDS: readonly ComponentRecord[] = Object.values(catalog).filter((one): one is Extract<typeof one, { readonly module: unknown }> => typeof one === "object" && "module" in one);
const SCENES = RECORDS.filter(({ layer }) => layer === "scene");

describe("the entry ./catalog", () => {
  it("has a correct catalog of the fourteen scenes and of each chart", () => {
    expect(SCENES.map(({ id }) => id).sort()).toEqual(["scene.capacity", "scene.edge-tower", "scene.floor", "scene.globe", "scene.globe-still", "scene.graph", "scene.lens", "scene.lens-lanes", "scene.orbits", "scene.scrubber", "scene.slabs", "scene.stage", "scene.terrain", "scene.work-graph"]);
    expect(RECORDS).toEqual(expect.arrayContaining(Object.values(charts)));
    expect(checkCatalog(RECORDS, REGISTRY)).toMatchObject({ tag: "ok" });
  });

  it.each(SCENES.map((record) => [record.id, record] as const))("%s passes the check of splay, each fit passes and each misfit names its field", (_id, record) => {
    expect(checkCatalog([record], REGISTRY)).toMatchObject({ tag: "ok" });
    expect(checkRecordTests(record, REGISTRY)).toEqual([]);
    expect(validate([record], record.id, record.preview.props, record.preview.rows, REGISTRY)).toEqual([]);
  });

  it("finds a scene by the shape of the data and by the words of a person", () => {
    const { GLOBE_SCENE_RECORD, SLABS_SCENE_RECORD } = catalog;
    expect(rank(SCENES, { rows: SLABS_SCENE_RECORD.preview.rows, words: ["nested"] }, REGISTRY)[0]?.id).toBe("scene.slabs");
    expect(rank(SCENES, { rows: GLOBE_SCENE_RECORD.preview.rows, words: ["globe"] }, REGISTRY).map(({ id }) => id)).toEqual(["scene.globe", "scene.globe-still"]);
  });
});

describe("the shapes of the scenes", () => {
  it("are correct definitions for the registry of splay, with ids that splay does not have", () => {
    for (const shape of SCENE_SHAPES) expect(checkShapeDefinition(shape)).toMatchObject({ tag: "ok" });
    expect(SCENE_SHAPES.filter(({ id }) => shapeById(id) !== undefined)).toEqual([]);
  });

  it("have each part after the parts that it names, so the reader refuses a row of a bad row", () => {
    for (const { id, parts } of [...SCENE_SHAPES, GRAPH_SHAPE, PLACES_SHAPE]) {
      const names = parts.map(({ name }) => name);
      const late = parts.flatMap(({ name, fields }, at) => fields.filter(({ refers }) => refers !== undefined && names.indexOf(refers.part) > at).map((field) => `${id}.${name}.${field.name}`));
      expect(late).toEqual([]);
    }
  });

  it("have the fields of splay for the two shapes of its registry", () => {
    for (const own of [GRAPH_SHAPE, PLACES_SHAPE]) {
      const known = shapeById(own.id)!;
      const plain = (shape: Shape) => shape.parts.map(({ name, optional, fields }) => ({ name, optional: optional === true, fields: fields.map((field) => ({ name: field.name, kind: field.kind, role: field.role, optional: field.optional === true, refers: field.refers?.part })) }));
      expect(plain(own)).toEqual(plain(known));
    }
  });

  it("name the bad field of each misfit in the check of this package too", () => {
    for (const { id, accepts, tests } of SCENES) {
      for (const { rows, field } of tests.misfit) {
        // The count of the rows is a rule of the record, not of the shape.
        if (!field.startsWith("/rows/") || field === "/rows/moments") continue;
        // A scene with no shape of this package reads the shape `graph` of splay.
        const shape = accepts.map((one) => one.shape).find((one) => one.startsWith("scene-"));
        const faults = shape === undefined ? readScene(GRAPH_SHAPE, rows).faults : checkScene(shape, rows);
        expect([id, faults[0]?.pointer]).toEqual([id, field.slice("/rows".length)]);
      }
      for (const { rows } of tests.fit) {
        const shape = SCENE_SHAPES.find((one) => accepts.some((accept) => accept.shape === one.id) && one.parts[0]!.name in (rows as object));
        if (shape !== undefined) expect([id, checkScene(shape.id, rows)]).toEqual([id, []]);
      }
    }
  });
});
