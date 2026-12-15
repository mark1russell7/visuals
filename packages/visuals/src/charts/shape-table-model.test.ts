import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { SHAPE_TABLES, shapeCellText, shapeTableGaps, tableOf, type ShapeRecord, type ShapeTable, type ShapeTableKind } from "./shape-table-model.ts";

/**
 * A copy of the registry `SHAPES` of @mark1russell7/splay 0.2.8 (commit b3edf83): the shape, the part, and the fields with their kinds.
 * The sign `?` is for an optional part or field. The copy finds a table that this package loses. It does not find a new shape of splay.
 */
const REGISTRY: readonly (readonly [string, string, string])[] = [
  ["time-series", "points", "time:time value:number series?:text"],
  ["categories", "items", "name:text value:number"],
  ["distribution", "values", "value:number"],
  ["graph", "nodes", "id:key label?:text"],
  ["graph", "edges", "source:key target:key weight?:number"],
  ["tree", "nodes", "id:key parent?:key label?:text value?:number"],
  ["table", "rows", ""],
  ["lanes", "spans", "lane:text start:time end:time label?:text"],
  ["flow", "links", "source:text target:text amount:number"],
  ["matrix", "cells", "row:text column:text value:number"],
  ["places", "places", "point:point value?:number label?:text"],
  ["sequence", "items", "title:text at?:key state?:text"],
  ["figures", "figures", "label:text value:number unit?:text lo?:number hi?:number tone?:text"],
  ["options", "options", "id:key title:text summary?:text"],
  ["options", "measures?", "option:key name:text value:number unit?:text lo?:number hi?:number"],
  ["options", "recommended?", "option:key"],
  ["text", "text", "text:text"],
];

/** The shapes of the copy, in the form of the registry. */
const KNOWN: readonly ShapeRecord[] = [...new Set(REGISTRY.map(([id]) => id))].map((id) => ({
  id,
  parts: REGISTRY.filter(([shape]) => shape === id).map(([, part, fields]) => ({
    ...named(part),
    fields: fields.split(" ").filter(Boolean).map((field) => {
      const [name = "", kind = ""] = field.split(":");
      return { ...named(name), kind };
    }),
  })),
}));

/** This function reads a name with an optional sign `?`. */
function named(text: string): { readonly name: string; readonly optional?: boolean } {
  return text.endsWith("?") ? { name: text.slice(0, -1), optional: true } : { name: text };
}

const rowsOf = (table: ShapeTable): readonly number[] => table.parts.map((part) => part.rows.length);
const headsOf = (table: ShapeTable, part = 0): readonly (string | undefined)[] => table.parts[part]?.columns.map((column) => column.name) ?? [];

const VALUES: Readonly<Record<ShapeTableKind, fc.Arbitrary<unknown>>> = {
  number: fc.double({ noNaN: true, noDefaultInfinity: true }),
  text: fc.string({ minLength: 1 }),
  key: fc.oneof(fc.string({ minLength: 1 }), fc.integer()),
  time: fc.oneof(fc.integer({ min: 0, max: 4e12 }), fc.date({ noInvalidDate: true, min: new Date(0), max: new Date(4e12) }).map((date) => date.toISOString())),
  point: fc.record({ lat: fc.double({ min: -90, max: 90, noNaN: true }), lon: fc.double({ min: -180, max: 180, noNaN: true }) }),
  value: fc.oneof(fc.string(), fc.integer(), fc.boolean(), fc.constant(null)),
};

/** Data of a known shape: the marks of each part, with each optional field in some of them. */
const anyShapeData = fc.constantFrom(...Object.keys(SHAPE_TABLES)).chain((id) => {
  const parts = SHAPE_TABLES[id]?.parts ?? [];
  const marks = parts.map((part) => {
    const required = part.columns.filter((column) => column.optional !== true).map((column) => column.field);
    const fields = Object.fromEntries(part.columns.map((column) => [column.field, VALUES[column.kind]]));
    const row = part.columns.length === 0 ? fc.dictionary(fc.string(), VALUES.value) : fc.record(fields, { requiredKeys: required });
    return fc.array(row as fc.Arbitrary<Record<string, unknown>>, { maxLength: 12 });
  });
  return fc.tuple(...marks).map((lists) => ({ id, lists, data: Object.fromEntries(parts.map((part, at) => [part.name, lists[at] ?? []])) }));
});

describe("tableOf", () => {
  it("gives the columns with their types, and the rows", () => {
    const table = tableOf("time-series", { points: [{ time: "2026-12-01T09:00:00Z", value: 12, series: "requests" }, { time: 0, value: 8 }] });
    expect(table).toEqual({
      shape: "time-series",
      title: "Time series",
      parts: [
        {
          name: "points",
          title: "Values",
          columns: [
            { field: "time", name: "Time", kind: "time" },
            { field: "value", name: "Value", kind: "number" },
            { field: "series", name: "Series", kind: "text" },
          ],
          rows: [
            [Date.UTC(2026, 11, 1, 9), 12, "requests"],
            [0, 8, null],
          ],
        },
      ],
      faults: [],
    });
  });

  it("gives one table for each part of a shape: the nodes and the edges of a graph", () => {
    const table = tableOf("graph", { nodes: [{ id: "web", label: "Web app" }, { id: 2 }], edges: [{ source: "web", target: 2 }] });
    expect(table.parts.map((part) => part.title)).toEqual(["Nodes", "Edges"]);
    expect(table.parts.map((part) => part.rows)).toEqual([[["web", "Web app"], [2, null]], [["web", 2]]]);
  });

  it("has no column for an optional field that no row has, and keeps each required column of an empty part", () => {
    expect(headsOf(tableOf("time-series", { points: [{ time: 0, value: 1 }] }))).toEqual(["Time", "Value"]);
    expect(headsOf(tableOf("lanes", { spans: [] }))).toEqual(["Lane", "Start", "End"]);
  });

  it("leaves out an optional part that the data does not have, with no fault", () => {
    const table = tableOf("options", { options: [{ id: 1, title: "Small" }] });
    expect(table.parts.map((part) => part.name)).toEqual(["options"]);
    expect(table.faults).toEqual([]);
  });

  it("takes the columns of the shape table from the records, in the sequence of their first use", () => {
    const table = tableOf("table", { rows: [{ name: "a", count: 1 }, { count: 2, more: { deep: [true] } }] });
    expect(table.parts[0]).toEqual({
      name: "rows",
      title: "Rows",
      columns: [
        { field: "name", name: "name", kind: "text" },
        { field: "count", name: "count", kind: "number" },
        { field: "more", name: "more", kind: "value" },
      ],
      rows: [["a", 1, null], [null, 2, '{"deep":[true]}']],
    });
  });

  it("reads only the own fields of a row, also for a field with a name of the prototype", () => {
    const rows = [JSON.parse('{"__proto__": 1, "constructor": "x"}') as unknown, {}];
    expect(tableOf("table", { rows }).parts[0]?.rows).toEqual([[1, "x"], [null, null]]);
  });

  it("gives the text of a value that JSON does not have", () => {
    const loop: Record<string, unknown> = {};
    loop["self"] = loop;
    const rows = [{ a: 1n, b: Number.NaN, c: loop, d: undefined, e: () => 1 }];
    const table = tableOf("table", { rows });
    expect(table.parts[0]?.rows).toEqual([["1", "NaN", "object", null, "function"]]);
    expect(() => JSON.stringify(table)).not.toThrow();
  });

  it("tells each fault of the data, and gives the rows that it can read", () => {
    expect(tableOf("no-shape", {}).faults).toEqual([{ code: "shape", part: "no-shape", message: "no table knows the shape no-shape" }]);
    expect(tableOf("constructor", {}).faults.map((fault) => fault.code)).toEqual(["shape"]);
    expect(tableOf("categories", null).faults).toEqual([{ code: "data", part: "data", message: "data is not a record" }]);
    const graph = tableOf("graph", { nodes: [{ id: 1 }, 7] });
    expect(graph.faults).toEqual([
      { code: "row", part: "nodes[1]", message: "nodes[1] is not a record" },
      { code: "part", part: "edges", message: "edges is not an array of rows" },
    ]);
    expect(graph.parts.map((part) => part.rows)).toEqual([[[1], [null]]]);
  });

  it("keeps a value of a wrong kind as its text, so a chart that cannot draw still shows it", () => {
    expect(tableOf("categories", { items: [{ name: "figs", value: "eight" }] }).parts[0]?.rows).toEqual([["figs", "eight"]]);
    expect(tableOf("time-series", { points: [{ time: "2026-12-01T09:00", value: 1 }] }).parts[0]?.rows).toEqual([["2026-12-01T09:00", 1]]);
  });

  it("gives one row for each mark of the shape, and one cell for each column", () => {
    fc.assert(
      fc.property(anyShapeData, ({ id, lists, data }) => {
        const table = tableOf(id, data);
        expect(table.faults).toEqual([]);
        expect(rowsOf(table)).toEqual(lists.map((marks) => marks.length));
        for (const part of table.parts) for (const row of part.rows) expect(row).toHaveLength(part.columns.length);
      }),
    );
  });

  it("loses no number: each number of a mark is in the row of the mark", () => {
    fc.assert(
      fc.property(anyShapeData, ({ id, lists, data }) => {
        tableOf(id, data).parts.forEach((part, at) => {
          part.columns.forEach((column, cell) => {
            if (column.kind === "number") expect(part.rows.map((row) => row[cell])).toEqual(lists[at]?.map((mark) => (Object.hasOwn(mark, column.field) ? mark[column.field] : null)));
          });
        });
      }),
    );
  });

  it("gives the same table after JSON, so a procedure can send it", () => {
    fc.assert(
      fc.property(anyShapeData, ({ id, data }) => {
        const table = tableOf(id, data);
        expect(shapeTexts(JSON.parse(JSON.stringify(table)) as ShapeTable)).toEqual(shapeTexts(table));
      }),
    );
  });
});

/** Each text of a table. */
const shapeTexts = (table: ShapeTable): readonly string[] =>
  table.parts.flatMap((part) => part.rows.flatMap((row) => part.columns.map((column, at) => shapeCellText(row[at] ?? null, column))));

describe("shapeCellText", () => {
  const text = (kind: ShapeTableKind, value: Parameters<typeof shapeCellText>[0]): string => shapeCellText(value, { field: "f", name: "F", kind });

  it("gives a time in UTC, with no time of day for the start of a day", () => {
    expect(text("time", Date.UTC(2026, 11, 1))).toBe("2026-12-01");
    expect(text("time", Date.UTC(2026, 11, 1, 9, 20))).toBe("2026-12-01 09:20 UTC");
    expect(text("time", Date.UTC(2026, 11, 1, 9, 20, 5))).toBe("2026-12-01 09:20:05 UTC");
    expect(text("time", Date.UTC(2026, 11, 1, 9, 20, 5, 7))).toBe("2026-12-01 09:20:05.007 UTC");
  });

  it("gives the number of a time that no calendar has", () => {
    expect(text("time", 1e300)).toBe("1e+300");
  });

  it("gives each other value with no change of its number", () => {
    expect(text("number", 0.1)).toBe("0.1");
    expect(text("number", null)).toBe("");
    expect(text("value", true)).toBe("true");
    expect(text("point", { lat: 40.7, lon: -74 })).toBe("40.7, -74");
  });
});

describe("shapeTableGaps", () => {
  it("gives no gap for the registry of splay 0.2.8, and the tables have no other shape", () => {
    expect(shapeTableGaps(KNOWN)).toEqual([]);
    expect(Object.keys(SHAPE_TABLES).sort()).toEqual(KNOWN.map((shape) => shape.id).sort());
  });

  it("tells a shape that has no table", () => {
    expect(shapeTableGaps([...KNOWN, { id: "ring", parts: [{ name: "arcs", fields: [] }] }])).toEqual(["The shape ring has no table."]);
  });

  it("tells a part, a field and a kind that the table does not have", () => {
    const shape = (parts: ShapeRecord["parts"]): readonly string[] => shapeTableGaps([{ id: "categories", parts }]);
    const name = { name: "name", kind: "text" };
    const value = { name: "value", kind: "number" };
    expect(shape([{ name: "items", fields: [name, value] }, { name: "notes", fields: [] }])).toEqual(["The table of categories has no part notes."]);
    expect(shape([{ name: "items", fields: [name, value, { name: "unit", kind: "text" }] }])).toEqual(["The table of categories has no column items.unit."]);
    expect(shape([{ name: "items", fields: [name, { name: "value", kind: "time" }] }])).toEqual(["The column items.value of categories is not the field of the shape: number and time."]);
    expect(shape([{ name: "items", fields: [name, { ...value, optional: true }] }])).toEqual(["The column items.value of categories is not the field of the shape: number and optional number."]);
    expect(shape([{ name: "items", fields: [name] }])).toEqual(["The shape categories has no field items.value."]);
  });
});
