import { checkShape, SHAPES, type Shape } from "@mark1russell7/splay/shapes";
import * as catalog from "@mark1russell7/visuals/catalog";

/** A component record of the package. Its preview is the live example. */
export interface CatalogRecord {
  readonly id: string;
  readonly title: string;
  readonly hint: string;
  readonly accepts: readonly { readonly shape: string }[];
  readonly module: { readonly href: string; readonly export: string };
  readonly preview: { readonly props: unknown; readonly rows: unknown };
}

/** One entry of the package in the catalog. An entry has examples or a note. An entry with neither is a gap. */
export interface CatalogEntry {
  /** The entry as the `exports` of the package have it, for example `./charts/bars`. */
  readonly entry: string;
  /** The name that a page imports. */
  readonly name: string;
  /** The records that show the entry. */
  readonly records: readonly CatalogRecord[];
  /** The text that tells what an entry with no picture of its own is. */
  readonly note: string | undefined;
}

/** What the gauge of the catalog shows. */
export interface CatalogShare {
  /** The count of the entries with a live example. */
  readonly live: number;
  /** The count of all entries. */
  readonly all: number;
  /** The entries that have no example and no note. */
  readonly gaps: readonly string[];
}

const PACKAGE = "@mark1russell7/visuals";
/** The address of the files of the build in a record. */
const SERVED = "/shared/visuals";

const isComponent = (one: unknown): one is CatalogRecord => typeof one === "object" && one !== null && "module" in one && "preview" in one;

/** Each record of the package, in the order of the entry `/catalog`. */
export const CATALOG_RECORDS: readonly CatalogRecord[] = Object.values<unknown>(catalog).filter(isComponent);

/** This function gives the entry of the module of a record. */
export const entryOf = ({ module: { href } }: CatalogRecord): string => `.${href.slice(SERVED.length).replace(/\.js$/, "")}`;

/** This function gives the name that a page imports for an entry. */
export const nameOf = (entry: string): string => `${PACKAGE}${entry.slice(1)}`;

const REGISTRY: readonly Shape[] = [...SHAPES, ...catalog.SCENE_SHAPES];

/**
 * This function gives the rows of the example of a record as a host gives them.
 * A host checks them with the first shape that accepts them.
 * The check turns the text of a time into milliseconds, and a chart reads only the milliseconds.
 */
export function rowsOf({ id, accepts, preview }: CatalogRecord): unknown {
  for (const { shape } of accepts) {
    const known = REGISTRY.find((one) => one.id === shape);
    const checked = known === undefined ? undefined : checkShape(known, preview.rows);
    if (checked?.tag === "ok") return checked.value;
  }
  throw new Error(`No shape accepts the rows of the example of ${id}.`);
}

/**
 * This function gives each entry of the package with its records or its note.
 * The names come from the `exports` of the package. A style sheet and a JSON file are no entries of code, so the list does not have them.
 */
export function catalogEntries(names: readonly string[], records: readonly CatalogRecord[] = CATALOG_RECORDS): readonly CatalogEntry[] {
  return names
    .filter((entry) => !/\.(css|json)$/.test(entry))
    .map((entry) => {
      const scene = catalog.ENTRY_SCENES[entry];
      return { entry, name: nameOf(entry), records: records.filter((record) => record.id === scene || entryOf(record) === entry), note: catalog.ENTRY_PARTS[entry] };
    });
}

/** This function gives the share of the entries that have a live example. An example that did not start does not count. */
export function catalogShare(entries: readonly CatalogEntry[], stopped: ReadonlySet<string> = new Set()): CatalogShare {
  const live = entries.filter(({ records }) => records.length > 0 && records.every(({ id }) => !stopped.has(id)));
  return { live: live.length, all: entries.length, gaps: entries.filter(({ records, note }) => records.length === 0 && note === undefined).map(({ entry }) => entry) };
}

/** The most characters of a line of the source text. A longer list or record has one line for each part. */
const LINE = 96;

/** This function gives a value of JSON as the text of a literal. A value that fits in a line has one line. */
function literal(value: unknown, indent: string): string {
  if (typeof value !== "object" || value === null) return JSON.stringify(value);
  const list = Array.isArray(value);
  const key = (name: string): string => (/^[A-Za-z_$][\w$]*$/.test(name) ? name : JSON.stringify(name));
  const entries = list ? value.map((one): readonly [string, unknown] => ["", one]) : Object.entries(value).filter(([, one]) => one !== undefined).map(([name, one]): readonly [string, unknown] => [`${key(name)}: `, one]);
  const [open, close] = list ? ["[", "]"] : ["{", "}"];
  if (entries.length === 0) return open + close;
  const pad = list ? "" : " ";
  const flat = `${open}${pad}${entries.map(([name, one]) => name + literal(one, "")).join(", ")}${pad}${close}`;
  if (indent.length + flat.length <= LINE && !flat.includes("\n")) return flat;
  const deep = `${indent}  `;
  return `${open}\n${entries.map(([name, one]) => `${deep}${name}${literal(one, deep)},\n`).join("")}${indent}${close}`;
}

/** This function gives the source text of the example of a record: the code that puts the same picture in a page. */
export function sourceOf(record: CatalogRecord): string {
  const { module, preview } = record;
  return `import { ${module.export} } from "${nameOf(entryOf(record))}";
import "${PACKAGE}/charts.css";

${module.export}(document.querySelector("#example"), ${literal({ props: preview.props, rows: rowsOf(record) }, "")});
`;
}
