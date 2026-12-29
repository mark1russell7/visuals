/**
 * The table of each data shape: the data of a chart as columns and rows.
 *
 * The shapes are the shapes of the registry of `@mark1russell7/splay/shapes`. This module does not import the registry, so a page with no bundler loads it.
 * `shapeTableGaps` compares the tables with a registry, and it tells each shape that has no table.
 */
import { fieldOf, isRecord, type Fields } from "@mark1russell7/optional/read";
import { instantOf } from "./instant.ts";
import { shapeLinkHref } from "./links.ts";

export { shapeLinkHref } from "./links.ts";

/**
 * The kind of the values of a column. The kind `value` is for a column of records with any fields: its values have more than one kind.
 * The kind `link` is for a column of addresses: each cell is a link with its text.
 * The kind `json` is for a column of records, lists or switches: a cell has the JSON text of a record or a list.
 */
export type ShapeTableKind = "number" | "text" | "key" | "time" | "point" | "link" | "json" | "value";

/** A column of the table of a shape, before the function reads the data. */
export interface ShapeTableField {
  /** The name of the field in each row of the data. */
  readonly field: string;
  /** The head of the column, for a person. */
  readonly name: string;
  readonly kind: ShapeTableKind;
  /** A row can leave out an optional field. The table has no column for a field that no row has. */
  readonly optional?: boolean;
  /** The view of the shape reads this field, and the registry of splay does not have it. An extra field is also optional. */
  readonly extra?: boolean;
}

/** The table of one part of a shape, for example the edges of a graph. */
export interface ShapeTablePartSpec {
  /** The key of the array of the rows in the data. */
  readonly name: string;
  /** The title of the table of the part, for a person. */
  readonly title: string;
  /** The data can leave out an optional part. */
  readonly optional?: boolean;
  /** The columns, in their sequence. With no column, the table gets its columns from the fields of the rows. */
  readonly columns: readonly ShapeTableField[];
}

/** The tables of one shape: one table for each part. */
export interface ShapeTableSpec {
  /** The title of the shape, for a person. */
  readonly title: string;
  readonly parts: readonly ShapeTablePartSpec[];
}

/** A point on the Earth, in degrees of WGS84. */
export interface ShapePoint {
  readonly lat: number;
  readonly lon: number;
}

/**
 * A link in a cell: its address and its text. The address is an `http:` or `https:` address, or a path or a fragment of the same site.
 * A cell has no link with an other address, for example a `javascript:` address. Such a value stays in its cell as a text.
 */
export interface ShapeLink {
  readonly href: string;
  readonly text: string;
}

/**
 * The value of a cell. A time is in milliseconds since 1970-01-01T00:00:00Z. A value that the row does not have is `null`.
 * Each cell is a JSON value. A value of a wrong kind stays in its cell, as its text when it is a record or a list.
 */
export type ShapeCell = string | number | boolean | ShapePoint | ShapeLink | null;

/** A column of a table. */
export interface ShapeTableColumn {
  readonly field: string;
  readonly name: string;
  readonly kind: ShapeTableKind;
}

/** The table of one part: its columns, and one row for each mark of the part. Each row has one cell for each column. */
export interface ShapeTablePart {
  readonly name: string;
  readonly title: string;
  readonly columns: readonly ShapeTableColumn[];
  readonly rows: readonly (readonly ShapeCell[])[];
}

/**
 * These are the codes of the faults of a table:
 *
 * - `shape`: no table knows the id of the shape.
 * - `data`: the data is not a record.
 * - `part`: a part of the data is not an array of rows.
 * - `row`: a row is not a record. The table has an empty row for it.
 */
export const SHAPE_TABLE_FAULT_CODES = ["shape", "data", "part", "row"] as const;

/** A code of a fault of a table. */
export type ShapeTableFaultCode = (typeof SHAPE_TABLE_FAULT_CODES)[number];

/** One fault of the data of a table. */
export interface ShapeTableFault {
  readonly code: ShapeTableFaultCode;
  /** The part of the data with the fault, for example `nodes[1]`. */
  readonly part: string;
  /** The fault in plain words. */
  readonly message: string;
}

/** The data of a shape as tables. */
export interface ShapeTable {
  /** The id of the shape, for example `time-series`. */
  readonly shape: string;
  readonly title: string;
  readonly parts: readonly ShapeTablePart[];
  /** The faults of the data. The parts have each row that the function can read. */
  readonly faults: readonly ShapeTableFault[];
}

const column = (field: string, name: string, kind: ShapeTableKind): ShapeTableField => ({ field, name, kind });
const maybe = (field: string, name: string, kind: ShapeTableKind): ShapeTableField => ({ field, name, kind, optional: true });
/** The state of a node: a word and its tone. The graph view and the tree view show it. */
const STATE: readonly ShapeTableField[] = [{ ...maybe("state", "State", "text"), extra: true }, { ...maybe("tone", "Tone", "text"), extra: true }];
const spec = (title: string, ...parts: readonly ShapeTablePartSpec[]): ShapeTableSpec => ({ title, parts });
const part = (name: string, title: string, ...columns: readonly ShapeTableField[]): ShapeTablePartSpec => ({ name, title, columns });

/** The columns of a value with its unit and its interval. */
const MEASURE = [column("value", "Value", "number"), maybe("unit", "Unit", "text"), maybe("lo", "Low", "number"), maybe("hi", "High", "number")];

/** The tables of each shape of the registry of splay, by the id of the shape. */
export const SHAPE_TABLES: Readonly<Record<string, ShapeTableSpec>> = {
  "time-series": spec("Time series", part("points", "Values", column("time", "Time", "time"), column("value", "Value", "number"), maybe("series", "Series", "text"))),
  categories: spec("Categories", part("items", "Categories", column("name", "Name", "text"), column("value", "Value", "number"))),
  distribution: spec("Distribution", part("values", "Values", column("value", "Value", "number"))),
  graph: spec(
    "Graph",
    part("nodes", "Nodes", column("id", "Id", "key"), maybe("label", "Label", "text"), ...STATE),
    part("edges", "Edges", column("source", "From", "key"), column("target", "To", "key"), maybe("weight", "Weight", "number")),
  ),
  tree: spec("Tree", part("nodes", "Nodes", column("id", "Id", "key"), maybe("parent", "Parent", "key"), maybe("label", "Label", "text"), maybe("value", "Value", "number"), ...STATE)),
  table: spec("Table", part("rows", "Rows")),
  lanes: spec("Lanes", part("spans", "Spans", column("lane", "Lane", "text"), column("start", "Start", "time"), column("end", "End", "time"), maybe("label", "Label", "text"))),
  flow: spec("Flow", part("links", "Amounts", column("source", "From", "text"), column("target", "To", "text"), column("amount", "Amount", "number"))),
  matrix: spec("Matrix", part("cells", "Cells", column("row", "Row", "text"), column("column", "Column", "text"), column("value", "Value", "number"))),
  places: spec("Places", part("places", "Places", column("point", "Latitude, longitude", "point"), maybe("value", "Value", "number"), maybe("label", "Label", "text"))),
  sequence: spec("Sequence", part("items", "Steps", column("title", "Title", "text"), maybe("at", "At", "key"), maybe("state", "State", "text"))),
  figures: spec("Figures", part("figures", "Figures", column("label", "Label", "text"), ...MEASURE, maybe("tone", "Tone", "text"))),
  options: spec(
    "Options",
    part("options", "Choices", column("id", "Id", "key"), column("title", "Title", "text"), maybe("summary", "Summary", "text")),
    { ...part("measures", "Measures", column("option", "Choice", "key"), column("name", "Measure", "text"), ...MEASURE), optional: true },
    { ...part("recommended", "Recommended choice", column("option", "Choice", "key")), optional: true },
  ),
  text: spec("Text", part("text", "Text", column("text", "Text", "text"))),
  board: spec(
    "Board",
    part("layers", "Layers", column("id", "Id", "key"), column("name", "Name", "text"), maybe("hidden", "Hidden", "json"), maybe("locked", "Locked", "json")),
    part(
      "shapes",
      "Shapes",
      column("id", "Id", "key"),
      column("layer", "Layer", "key"),
      column("kind", "Kind", "text"),
      maybe("rect", "Rectangle", "json"),
      maybe("at", "Corner", "json"),
      maybe("from", "From", "json"),
      maybe("to", "To", "json"),
      maybe("text", "Text", "json"),
      maybe("outline", "Outline", "text"),
      maybe("color", "Color", "text"),
      maybe("size", "Size", "text"),
      maybe("head", "Head", "text"),
      maybe("file", "File", "json"),
      maybe("block", "Block", "text"),
      maybe("link", "Link", "text"),
    ),
  ),
  room: spec(
    "Room",
    part(
      "scenes",
      "Rooms",
      column("schema", "Format", "text"),
      maybe("name", "Name", "text"),
      maybe("room", "Room", "json"),
      maybe("objects", "Objects", "json"),
      maybe("layers", "Layers", "json"),
      maybe("unit", "Unit", "text"),
      maybe("height", "Height", "number"),
      maybe("wallThickness", "Wall thickness", "number"),
      maybe("walls", "Walls", "json"),
      maybe("openings", "Openings", "json"),
      maybe("floors", "Floors", "json"),
    ),
  ),
  "geo-map": spec(
    "Map",
    part(
      "layers",
      "Layers",
      column("id", "Id", "key"),
      column("features", "Features", "json"),
      column("style", "Style", "json"),
      column("source", "Source", "json"),
      maybe("legend", "Legend", "text"),
      maybe("filter", "Filter", "json"),
      maybe("label", "Label", "json"),
      maybe("simplifyMm", "Largest error (mm)", "number"),
    ),
  ),
  page: spec("Page", part("pages", "Page", column("title", "Title", "text"), maybe("address", "Address", "text"), maybe("text", "Text", "text"))),
};

/** The part of a shape of a registry that the tables use. A `Shape` of `@mark1russell7/splay/shapes` has this form. */
export interface ShapeRecord {
  readonly id: string;
  readonly parts: readonly {
    readonly name: string;
    readonly optional?: boolean;
    readonly fields: readonly { readonly name: string; readonly kind: string; readonly optional?: boolean }[];
  }[];
}

/** This function gives the tables of the id of a shape. The id `constructor` has no tables, because it is a name of the prototype. */
const specOf = (id: string): ShapeTableSpec | undefined => (Object.hasOwn(SHAPE_TABLES, id) ? SHAPE_TABLES[id] : undefined);

/**
 * This function compares the tables with the shapes of a registry, for example `SHAPES` of `@mark1russell7/splay/shapes`.
 * It gives one sentence for each shape, part or field that has no table or a different one. An empty list tells that each shape has its table.
 */
export function shapeTableGaps(shapes: readonly ShapeRecord[]): readonly string[] {
  const gaps: string[] = [];
  const kindText = (item: { readonly kind: string; readonly optional?: boolean }): string => (item.optional === true ? `optional ${item.kind}` : item.kind);
  for (const shape of shapes) {
    const known = specOf(shape.id);
    if (known === undefined) {
      gaps.push(`The shape ${shape.id} has no table.`);
      continue;
    }
    for (const one of shape.parts) {
      const table = known.parts.find((item) => item.name === one.name);
      if (table === undefined) {
        gaps.push(`The table of ${shape.id} has no part ${one.name}.`);
        continue;
      }
      if ((table.optional === true) !== (one.optional === true)) gaps.push(`The part ${one.name} of ${shape.id} is optional in only one of the two.`);
      for (const field of one.fields) {
        const head = table.columns.find((item) => item.field === field.name);
        const at = `${one.name}.${field.name}`;
        if (head === undefined) gaps.push(`The table of ${shape.id} has no column ${at}.`);
        else if (kindText(head) !== kindText(field)) gaps.push(`The column ${at} of ${shape.id} is not the field of the shape: ${kindText(head)} and ${kindText(field)}.`);
      }
      for (const head of table.columns) if (head.extra !== true && !one.fields.some((field) => field.name === head.field)) gaps.push(`The shape ${shape.id} has no field ${one.name}.${head.field}.`);
    }
    for (const table of known.parts) if (!shape.parts.some((one) => one.name === table.name)) gaps.push(`The shape ${shape.id} has no part ${table.name}.`);
  }
  return gaps;
}

const isPoint = (value: unknown): value is ShapePoint => isRecord(value) && Number.isFinite(value["lat"]) && Number.isFinite(value["lon"]);

/**
 * This function reads a link: a text with an address, or a record with the field `href` and an optional field `text`. A record with no text gets its address as its text.
 * A value that is not a safe link gives `undefined`.
 */
export function shapeLinkOf(value: unknown): ShapeLink | undefined {
  const record = isRecord(value);
  const href = shapeLinkHref(record ? value["href"] : value);
  if (href === undefined) return undefined;
  const text = record && typeof value["text"] === "string" && value["text"].trim() !== "" ? value["text"] : href;
  return { href, text };
}

/** This function tells if a value is a link record of a table with any fields: a record with a text in the field `href`. */
const isLinkRecord = (value: unknown): boolean => isRecord(value) && typeof value["href"] === "string";

/** This function gives the text of a value that is not a text. A value that JSON does not have gives the name of its type. */
function valueText(value: unknown): string {
  if (typeof value === "bigint" || typeof value === "number") return String(value);
  try {
    return (JSON.stringify(value) as string | undefined) ?? typeof value;
  } catch {
    return typeof value;
  }
}

/** This function reads the cell of a column. */
function cellOf(value: unknown, kind: ShapeTableKind): ShapeCell {
  if (value === undefined || value === null) return null;
  if (kind === "time" && typeof value === "string") return instantOf(value) ?? value;
  if (kind === "point" && isPoint(value)) return { lat: value.lat, lon: value.lon };
  if (kind === "link") {
    const link = shapeLinkOf(value);
    if (link !== undefined) return link;
    // A link with an address that a page cannot open safely stays as its text, with no link.
    if (isRecord(value) && typeof value["href"] === "string") return typeof value["text"] === "string" ? value["text"] : value["href"];
  }
  if (typeof value === "string" || typeof value === "boolean" || Number.isFinite(value)) return value as string | number | boolean;
  return valueText(value);
}

/** This function gives the columns of records with any fields: one column for each field, in the sequence of their first use. */
function columnsOf(rows: readonly Fields[]): readonly ShapeTableColumn[] {
  const kinds = new Map<string, ShapeTableKind | undefined>();
  for (const row of rows) {
    for (const [field, value] of Object.entries(row)) {
      const last = kinds.get(field);
      const kind = value === undefined || value === null ? last : typeof value === "string" ? "text" : Number.isFinite(value) ? "number" : isLinkRecord(value) ? "link" : "value";
      kinds.set(field, last === undefined || last === kind ? kind : "value");
    }
  }
  return [...kinds].map(([field, kind]) => ({ field, name: field, kind: kind ?? "value" }));
}

/**
 * This function gives the data of a shape as tables: one table for each part. A table has its columns with their kinds, and one row for each mark.
 * It is the table view of each chart, so a person who does not see a chart gets the same numbers.
 *
 * The function does not throw for data with a fault, because a page shows the table when a chart cannot draw.
 * It tells each fault in `faults`, and it gives each row that it can read. It does not check the rules of the shape, for example a unique id.
 * An optional field that no row has gives no column, and an optional part that the data does not have gives no table.
 *
 * `known` has the tables of the shape. The default is the entry of the shape in `SHAPE_TABLES`. Give it for a shape that is not in the registry of splay.
 */
export function tableOf(shape: string, data: unknown, known: ShapeTableSpec | undefined = specOf(shape)): ShapeTable {
  const faults: ShapeTableFault[] = [];
  if (known === undefined) return { shape, title: shape, parts: [], faults: [{ code: "shape", part: shape, message: `no table knows the shape ${shape}` }] };
  if (!isRecord(data)) return { shape, title: known.title, parts: [], faults: [{ code: "data", part: "data", message: "data is not a record" }] };
  const parts: ShapeTablePart[] = [];
  for (const { name, title, optional, columns } of known.parts) {
    const list = fieldOf(data, name);
    if (optional === true && (list === undefined || list === null)) continue;
    if (!Array.isArray(list)) {
      faults.push({ code: "part", part: name, message: `${name} is not an array of rows` });
      continue;
    }
    const rows = Array.from(list as readonly unknown[], (row, at): Fields => {
      if (isRecord(row)) return row;
      const here = `${name}[${String(at)}]`;
      faults.push({ code: "row", part: here, message: `${here} is not a record` });
      return {};
    });
    const shown =
      columns.length === 0
        ? columnsOf(rows)
        : columns.filter((item) => item.optional !== true || rows.some((row) => (fieldOf(row, item.field) ?? null) !== null)).map(({ field, name: head, kind }) => ({ field, name: head, kind }));
    parts.push({ name, title, columns: shown, rows: rows.map((row) => shown.map((item) => cellOf(fieldOf(row, item.field), item.kind))) });
  }
  return { shape, title: known.title, parts, faults };
}

/** This function gives the text of an instant in UTC. The start of a day gives only its date. */
function timeText(time: number): string {
  const date = new Date(time);
  // A number of milliseconds that is too large has no date.
  if (Number.isNaN(date.getTime())) return String(time);
  const iso = date.toISOString();
  const [day = iso, clock = ""] = iso.split("T");
  if (clock === "00:00:00.000Z") return day;
  return `${day} ${clock.replace(/(:00)?\.000Z$|Z$/, "")} UTC`;
}

/** This function tells if a cell is a link. */
export const isShapeLink = (cell: ShapeCell): cell is ShapeLink => typeof cell === "object" && cell !== null && "href" in cell;

/** This function gives the text of a cell. A value that the row does not have gives an empty text. A number keeps each of its digits. A link gives its text. */
export function shapeCellText(cell: ShapeCell, column: ShapeTableColumn): string {
  if (cell === null) return "";
  if (isShapeLink(cell)) return cell.text;
  if (typeof cell === "object") return `${String(cell.lat)}, ${String(cell.lon)}`;
  return column.kind === "time" && typeof cell === "number" ? timeText(cell) : String(cell);
}
