/** The model of a terrain: one ridge for each row, with a block for each value. It needs no browser and no three.js. */
import type { Point3 } from "@mark1russell7/layout-contract";
import type { Level } from "../marks/levels.ts";

/** The id of a row or of a column of a terrain. The number 1 and the text "1" are two ids. */
export type TerrainKey = string | number;

/** A row of a terrain, for example one job. It is one ridge of the picture. */
export interface TerrainRow {
  readonly id: TerrainKey;
  readonly label: string;
  /** The largest value that the row can have, for example the memory that a job asked for. */
  readonly limit?: number | undefined;
}

/** A column of a terrain, for example one time. The sequence of the columns goes to the right. */
export interface TerrainColumn {
  readonly id: TerrainKey;
  readonly label: string;
}

/** The value of one pair of a row and a column. */
export interface TerrainCell {
  readonly row: TerrainKey;
  readonly column: TerrainKey;
  /** The value: 0 or more. */
  readonly value: number;
}

/** The data of a terrain. A pair with no cell has no block. */
export interface TerrainData {
  /** The rows, from the back of the picture to the front. */
  readonly rows: readonly TerrainRow[];
  readonly columns: readonly TerrainColumn[];
  readonly cells: readonly TerrainCell[];
  /** The unit of the values and of the limits. */
  readonly unit?: string | undefined;
}

/**
 * These are the codes of the faults of a terrain:
 *
 * - `name`: a row or a column has an empty label.
 * - `id`: two rows or two columns have one id.
 * - `ref`: a cell names a row or a column that is not there.
 * - `pair`: two cells have the same row and the same column.
 * - `number`: a value or a limit is not a finite number of 0 or more.
 */
export const TERRAIN_FAULT_CODES = ["name", "id", "ref", "pair", "number"] as const;

/** The code of a fault of a terrain. */
export type TerrainFaultCode = (typeof TERRAIN_FAULT_CODES)[number];

/** One fault of the data of a terrain. */
export interface TerrainFault {
  readonly code: TerrainFaultCode;
  /** The part of the data with the fault, for example `cells[3].value`. */
  readonly part: string;
  /** The fault in plain words, with the values. */
  readonly message: string;
}

/** The number of the steps of the color of a block. The step tells the part of the largest value of the terrain. */
export const TERRAIN_STEPS = 5;

/** The part of a limit at which a value is near the limit. */
export const TERRAIN_NEAR = 0.9;

/** The sizes of a terrain, in the units of the scene. */
export const TERRAIN_SIZE: { readonly width: number; readonly depth: number; readonly pitch: number; readonly height: number; readonly plate: number; readonly rail: number } = {
  /** The length of each ridge. */
  width: 640,
  /** The largest depth of all the ridges together. */
  depth: 480,
  /** The largest distance between two ridges. */
  pitch: 72,
  /** The height of the largest value. */
  height: 180,
  /** The thickness of the plate below each ridge. */
  plate: 5,
  /** The thickness of the rail of a limit. */
  rail: 3,
};

/** The part of the distance between two ridges that a ridge fills. */
const FILL = 0.8;

/** A block of a ridge: one value. The y axis points up, and the z axis points to the front. */
export interface TerrainBlock {
  /** The index of the ridge of the block. */
  readonly ridge: number;
  /** The index of the column of the block. */
  readonly column: number;
  readonly value: number;
  readonly x: number;
  readonly w: number;
  readonly h: number;
  /** The step of the value from 0 to `TERRAIN_STEPS - 1`. A larger value does not have a lower step. */
  readonly step: number;
  /** The level of the value against the limit of its row. A row with no limit has the level `unknown`. */
  readonly level: Level;
}

/** A ridge of a terrain: one row with its place and its facts. */
export interface TerrainRidge {
  readonly id: TerrainKey;
  readonly label: string;
  /** The back edge of the ridge, and its depth. */
  readonly z: number;
  readonly d: number;
  readonly limit: number | undefined;
  /** The height of the limit in the scene. */
  readonly rail: number | undefined;
  /** The largest value and the first column that has it. A ridge with no value has none. */
  readonly peak: { readonly value: number; readonly column: number; readonly label: string; readonly h: number } | undefined;
  /** The count of the values of the ridge, and the count of the values over the limit. */
  readonly values: number;
  readonly over: number;
  /** The worst level of the blocks of the ridge. */
  readonly level: Level;
}

/** A terrain with its places. */
export interface Terrain {
  readonly width: number;
  readonly depth: number;
  /** The value at the full height: the largest of the values and the limits. */
  readonly top: number;
  readonly unit: string;
  /** The names of the columns, from the left to the right. */
  readonly columns: readonly string[];
  /** The ridges, from the back to the front. */
  readonly ridges: readonly TerrainRidge[];
  /** The blocks, by ridge and then by column. */
  readonly blocks: readonly TerrainBlock[];
}

/** This function gives the indexes of the cells that have the row and the column of an earlier cell. */
export function repeatedCells(cells: readonly Pick<TerrainCell, "row" | "column">[]): ReadonlySet<number> {
  const seen = new Map<TerrainKey, Set<TerrainKey>>();
  const repeated = new Set<number>();
  cells.forEach(({ row, column }, at) => {
    const columns = seen.get(row) ?? new Set();
    seen.set(row, columns);
    if (columns.has(column)) repeated.add(at);
    columns.add(column);
  });
  return repeated;
}

/** This function gives the faults of the data of a terrain. An empty list tells that `terrainOf` shows each cell. */
export function checkTerrain(data: TerrainData): readonly TerrainFault[] {
  const faults: TerrainFault[] = [];
  const fault = (code: TerrainFaultCode, part: string, message: string): void => void faults.push({ code, part, message: `${part} ${message}` });
  const amount = (part: string, value: number | undefined): void => {
    if (value !== undefined && !(Number.isFinite(value) && value >= 0)) fault("number", part, `is not a finite number of 0 or more: ${String(value)}`);
  };
  const idsOf = (name: "rows" | "columns"): ReadonlySet<TerrainKey> => {
    const ids = new Set<TerrainKey>();
    data[name].forEach(({ id, label }, at) => {
      if (label.trim() === "") fault("name", `${name}[${String(at)}].label`, "is empty");
      if (ids.has(id)) fault("id", `${name}[${String(at)}].id`, `is the id of an earlier one: ${String(id)}`);
      ids.add(id);
    });
    return ids;
  };
  const rows = idsOf("rows");
  const columns = idsOf("columns");
  data.rows.forEach(({ limit }, at) => amount(`rows[${String(at)}].limit`, limit));
  const repeated = repeatedCells(data.cells);
  data.cells.forEach(({ row, column, value }, at) => {
    const part = `cells[${String(at)}]`;
    if (!rows.has(row)) fault("ref", `${part}.row`, `names a row that is not there: ${String(row)}`);
    if (!columns.has(column)) fault("ref", `${part}.column`, `names a column that is not there: ${String(column)}`);
    if (repeated.has(at)) fault("pair", part, `has the row and the column of an earlier cell: ${String(row)}, ${String(column)}`);
    amount(`${part}.value`, value);
  });
  return faults;
}

/** This function gives the level of a value against a limit. A value at the limit is near it, and a larger value is over it. */
const levelOf = (value: number, limit: number | undefined): Level => (limit === undefined ? "unknown" : value > limit ? "over" : value >= limit * TERRAIN_NEAR ? "near" : "ok");

/**
 * This function gives a terrain from its data. Give it data with no fault: `checkTerrain` tells the faults.
 * Each ridge has the same length and the same scale of the height, so a person compares two ridges by their heights.
 */
export function terrainOf(data: TerrainData): Terrain {
  const { width, height } = TERRAIN_SIZE;
  const pitch = Math.min(TERRAIN_SIZE.pitch, TERRAIN_SIZE.depth / Math.max(1, data.rows.length));
  const w = width / Math.max(1, data.columns.length);
  const columnAt = new Map(data.columns.map(({ id }, at) => [id, at]));
  let top = 0;
  for (const { value } of data.cells) top = Math.max(top, value);
  for (const { limit = 0 } of data.rows) top = Math.max(top, limit);
  const heightOf = (value: number): number => (top > 0 ? (value / top) * height : 0);
  const cellsOf = new Map<TerrainKey, TerrainCell[]>();
  for (const cell of data.cells) {
    const list = cellsOf.get(cell.row);
    if (list === undefined) cellsOf.set(cell.row, [cell]);
    else list.push(cell);
  }
  const blocks: TerrainBlock[] = [];
  const ridges = data.rows.map(({ id, label, limit }, ridge): TerrainRidge => {
    const own = (cellsOf.get(id) ?? [])
      .map(({ column, value }): TerrainBlock => {
        const at = columnAt.get(column) ?? 0;
        return { ridge, column: at, value, x: at * w, w, h: heightOf(value), step: top > 0 ? Math.min(TERRAIN_STEPS - 1, Math.floor((value / top) * TERRAIN_STEPS)) : 0, level: levelOf(value, limit) };
      })
      .sort((a, b) => a.column - b.column);
    for (const block of own) blocks.push(block);
    const peak = own.reduce<TerrainBlock | undefined>((best, block) => (best === undefined || block.value > best.value ? block : best), undefined);
    return {
      id,
      label,
      z: ridge * pitch,
      d: pitch * FILL,
      limit,
      rail: limit === undefined ? undefined : heightOf(limit),
      peak: peak === undefined ? undefined : { value: peak.value, column: peak.column, label: data.columns[peak.column]?.label ?? "", h: peak.h },
      values: own.length,
      over: own.filter(({ level }) => level === "over").length,
      level: peak === undefined ? "unknown" : levelOf(peak.value, limit),
    };
  });
  return { width, depth: ridges.length === 0 ? 0 : (ridges.length - 1) * pitch + pitch * FILL, top, unit: data.unit ?? "", columns: data.columns.map(({ label }) => label), ridges, blocks };
}

/** This function gives the text of a value with its unit. */
const amountOf = (value: number, unit: string): string => `${value.toLocaleString("en-US")}${unit === "" ? "" : ` ${unit}`}`;

/** This function gives the facts of a ridge as text: its largest value with the column, and its state against its limit. */
export function ridgeText({ peak, limit, values, over, level }: TerrainRidge, unit = ""): string {
  if (peak === undefined) return limit === undefined ? "no value" : `no value, with a limit of ${amountOf(limit, unit)}`;
  const highest = `at most ${amountOf(peak.value, unit)} at ${peak.label}`;
  if (limit === undefined) return highest;
  const bound = amountOf(limit, unit);
  return level === "over" ? `${highest}, over its limit of ${bound} in ${String(over)} of ${String(values)}` : `${highest}, ${level === "near" ? "near" : "in"} its limit of ${bound}`;
}

/** This function gives a terrain as text: one line for each ridge, from the back to the front. */
export const terrainText = (terrain: Terrain): string => terrain.ridges.map((ridge) => `${ridge.label}: ${ridgeText(ridge, terrain.unit)}.`).join("\n");

/** The table of a terrain: the names of its columns, and one row of texts for each ridge. */
export interface TerrainTable {
  readonly head: readonly string[];
  readonly rows: readonly (readonly string[])[];
}

/** This function gives the table of a terrain: one row for each ridge, with its value at each column. A pair with no value has an empty text. */
export function terrainTable(terrain: Terrain): TerrainTable {
  const rows = terrain.ridges.map(({ label, limit }) => [label, limit === undefined ? "" : amountOf(limit, terrain.unit), ...terrain.columns.map(() => "")]);
  for (const { ridge, column, value } of terrain.blocks) rows[ridge]![column + 2] = amountOf(value, terrain.unit);
  return { head: ["Row", "Limit", ...terrain.columns], rows };
}

/** This function gives the corners of the space of each ridge: its plate, its highest block and its limit. A view that fits them shows the whole terrain. */
export function terrainCorners(terrain: Terrain): readonly Point3[] {
  return terrain.ridges.flatMap(({ z, d, peak, rail }) => {
    const y1 = Math.max(0, peak?.h ?? 0, rail ?? 0);
    return [0, terrain.width].flatMap((x) => [-TERRAIN_SIZE.plate, y1].flatMap((y) => [z, z + d].map((at): Point3 => ({ x, y, z: at }))));
  });
}
