/**
 * The read of the rows of a scene. It reads each row alone, so one bad row does not take the picture from the other rows.
 * The module needs no browser and no three.js.
 */
import { fieldOf, isRecord, kindOf, numberOf, readTime, textOf } from "@mark1russell7/optional/read";
import { SCENE_SHAPES, type SceneField, type ScenePart, type SceneShape } from "./shapes.ts";

/** One fault of the rows of a scene. */
export interface SceneFault {
  /** The JSON Pointer of the bad field in the rows, for example `/points/3/x`. An empty text is the data itself. */
  readonly pointer: string;
  /** The bad field in the form of a path, for example `points[3].x`. */
  readonly part: string;
  /** The fault in plain words. */
  readonly message: string;
}

/** The values of one good row, by the names of the fields. A time is in milliseconds. */
export type SceneValues = Readonly<Record<string, unknown>>;

/** One good row of a part, with its place in the data. */
export interface SceneRow {
  readonly index: number;
  readonly values: SceneValues;
}

/** The good rows of each part of a scene, and the faults of the other rows. */
export interface SceneRead {
  /** The rows of each part, by the name of the part. A part that the data does not have gives an empty list. */
  readonly parts: Readonly<Record<string, readonly SceneRow[]>>;
  readonly faults: readonly SceneFault[];
}

const KINDS: Readonly<Record<SceneField["kind"], string>> = {
  number: "a finite number",
  text: "a text",
  key: "a text or a number",
  time: "an ISO 8601 time or a number of milliseconds",
  point: "a point { lat, lon } in degrees",
};

/** This function reads the value of a field of a row. It gives `undefined` for a value of a different kind. */
function valueOf({ kind, name }: SceneField, row: unknown): unknown {
  switch (kind) {
    case "number":
      return numberOf(row, name);
    case "text":
      return textOf(row, name);
    case "key":
      return numberOf(row, name) ?? textOf(row, name);
    case "time":
      return numberOf(row, name) ?? readTime(fieldOf(row, name));
    case "point": {
      const lat = numberOf(fieldOf(row, name), "lat");
      const lon = numberOf(fieldOf(row, name), "lon");
      return lat === undefined || lon === undefined || Math.abs(lat) > 90 || Math.abs(lon) > 180 ? undefined : { lat, lon };
    }
  }
}

/** This function gives the rule that a value of the correct kind breaks, in words, or `undefined`. */
function brokenRule({ min, max, whole, oneOf }: SceneField, value: unknown): string | undefined {
  if (typeof value === "number") {
    if (min !== undefined && value < min) return `a number of ${String(min)} or more`;
    if (max !== undefined && value > max) return `a number of ${String(max)} or less`;
    if (whole === true && !Number.isInteger(value)) return "a whole number";
  }
  return oneOf === undefined || oneOf.includes(String(value)) ? undefined : `one of ${oneOf.join(", ")}`;
}

/** The key of an id: a number and a text with the same digits are two different ids, as in the check of splay. */
const keyOf = (value: unknown): string => `${typeof value}:${String(value)}`;

/**
 * This function reads the data of a scene against its shape. A row with a fault is not in the result, and its first bad field gives one fault.
 * A row that names a row that is not in the result also has a fault. Data with no value gives no row and no fault.
 */
export function readScene(shape: SceneShape, data: unknown): SceneRead {
  const faults: SceneFault[] = [];
  const names = shape.parts.map((part) => part.name);
  const empty = (): SceneRead => ({ parts: Object.fromEntries(names.map((name) => [name, []])), faults });
  if (data === undefined || data === null) return empty();
  if (!isRecord(data)) {
    faults.push({ pointer: "", part: "rows", message: `expected a record with the parts ${names.join(", ")}, found ${kindOf(data)}` });
    return empty();
  }
  const fault = (part: ScenePart, index: number, field: string, expected: string, value: unknown): void => {
    const found = typeof value === "string" || typeof value === "number" ? JSON.stringify(value) : kindOf(value);
    faults.push({ pointer: `/${part.name}/${String(index)}${field === "" ? "" : `/${field}`}`, part: `${part.name}[${String(index)}]${field === "" ? "" : `.${field}`}`, message: `expected ${expected}, found ${found}` });
  };

  const readRow = (part: ScenePart, row: unknown, index: number): SceneRow | undefined => {
    if (!isRecord(row)) {
      fault(part, index, "", "a record", row);
      return undefined;
    }
    const values = new Map<string, unknown>();
    for (const field of part.fields) {
      const raw = fieldOf(row, field.name);
      if ((raw === undefined || raw === null) && field.optional === true) continue;
      const value = valueOf(field, row);
      const rule = value === undefined ? KINDS[field.kind] : brokenRule(field, value);
      if (rule !== undefined) {
        fault(part, index, field.name, rule, raw);
        return undefined;
      }
      values.set(field.name, value);
    }
    return { index, values: Object.fromEntries(values) };
  };

  const good = new Map<string, readonly SceneRow[]>();
  /** The ids of the good rows of each part. */
  const ids = new Map<string, ReadonlySet<string>>();
  // Each part comes after the parts that it names, so a row of a bad row is also bad. A shape is in that sequence, and a test holds it.
  for (const part of shape.parts) {
    const list = fieldOf(data, part.name);
    if (list === undefined || list === null) {
      if (part.optional !== true) faults.push({ pointer: `/${part.name}`, part: part.name, message: "expected a list of rows, found nothing" });
      continue;
    }
    if (!Array.isArray(list)) {
      faults.push({ pointer: `/${part.name}`, part: part.name, message: `expected a list of rows, found ${kindOf(list)}` });
      continue;
    }
    const known = new Set<string>();
    const hasId = part.fields.some((field) => field.role === "id");
    let rows = Array.from(list as readonly unknown[], (row, index) => readRow(part, row, index)).filter((row) => row !== undefined);
    if (hasId) {
      rows = rows.filter((row) => {
        const key = keyOf(row.values["id"]);
        if (known.has(key)) {
          fault(part, row.index, "id", "an id that no earlier row has", row.values["id"]);
          return false;
        }
        known.add(key);
        return true;
      });
    }
    for (const field of part.fields) {
      const target = field.refers?.part;
      if (target === undefined) continue;
      if (target === part.name) rows = rootedRows(part, field, rows, known, fault);
      else {
        rows = rows.filter((row) => {
          const value = row.values[field.name];
          if (value === undefined || ids.get(target)?.has(keyOf(value)) === true) return true;
          fault(part, row.index, field.name, `the id of a good row of ${target}`, value);
          return false;
        });
      }
    }
    good.set(part.name, rows);
    if (hasId) ids.set(part.name, new Set(rows.map((row) => keyOf(row.values["id"]))));
  }
  return { parts: Object.fromEntries(names.map((name) => [name, good.get(name) ?? []])), faults };
}

/** This function gives the rows whose chain of parents ends at a root. Each other row has a fault: its parent is not there, or the chain comes back. */
function rootedRows(part: ScenePart, field: SceneField, rows: readonly SceneRow[], known: ReadonlySet<string>, fault: (part: ScenePart, index: number, field: string, expected: string, value: unknown) => void): SceneRow[] {
  const children = new Map<string, SceneRow[]>();
  const walk: SceneRow[] = [];
  for (const row of rows) {
    const parent = row.values[field.name];
    if (parent === undefined) walk.push(row);
    else children.set(keyOf(parent), [...(children.get(keyOf(parent)) ?? []), row]);
  }
  const rooted = new Set<SceneRow>();
  for (let row = walk.pop(); row !== undefined; row = walk.pop()) {
    rooted.add(row);
    walk.push(...(children.get(keyOf(row.values["id"])) ?? []));
  }
  return rows.filter((row) => {
    if (rooted.has(row)) return true;
    const parent = row.values[field.name];
    fault(part, row.index, field.name, known.has(keyOf(parent)) ? `a chain of ${field.name} that ends at a row with no ${field.name}` : `the id of a good row of ${part.name}`, parent);
    return false;
  });
}

/**
 * This function gives the faults of the rows of a scene. A good list of rows gives an empty list.
 * `shape` is the id of a shape of `SCENE_SHAPES`. The function throws a `RangeError` for a different id.
 */
export function checkScene(shape: string, rows: unknown): readonly SceneFault[] {
  const found = SCENE_SHAPES.find((one) => one.id === shape);
  if (found === undefined) throw new RangeError(`No scene has the shape ${shape}. The shapes are ${SCENE_SHAPES.map((one) => one.id).join(", ")}.`);
  return readScene(found, rows).faults;
}
