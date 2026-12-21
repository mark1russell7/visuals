/** The typed reads of the good rows of a scene. The reader has checked each value, so a read does not fail. */
import type { Point3 } from "@mark1russell7/layout-contract";
import type { LatLon } from "@mark1russell7/geo";
import type { Level } from "../marks/levels.ts";
import type { SceneRow } from "./rows.ts";
import { recordName, type SceneItem } from "./shell.ts";

/** The words of the levels in the text of a record. */
export const LEVEL_WORDS: Readonly<Record<Level, string>> = { unknown: "level unknown", ok: "ok", near: "near its limit", over: "over its limit" };

/** This function gives the number of a field, or `other` for a field that the row does not have. */
export const numberIn = (row: SceneRow, name: string, other = 0): number => (typeof row.values[name] === "number" ? row.values[name] : other);
/** This function gives the text of a field. */
export const textIn = (row: SceneRow, name: string): string => (typeof row.values[name] === "string" ? row.values[name] : "");
/** This function gives the id or the ref of a field. */
export const keyIn = (row: SceneRow, name = "id"): string | number => (typeof row.values[name] === "number" ? row.values[name] : String(row.values[name]));
/** This function gives the level of a row. A row with no level has the level `unknown`. */
export const levelIn = (row: SceneRow): Level => (row.values["level"] as Level | undefined) ?? "unknown";
/** This function gives the point of a row in the space of the scene. */
export const pointIn = (row: SceneRow): Point3 => ({ x: numberIn(row, "x"), y: numberIn(row, "y"), z: numberIn(row, "z") });
/** This function gives the place of a row on the Earth. */
export const placeIn = (row: SceneRow): LatLon => row.values["point"] as LatLon;

/** This function gives the rows of a part by the record that they belong to. The sequence of the rows stays. */
export function rowsBy(rows: readonly SceneRow[], field: string): ReadonlyMap<string | number, readonly SceneRow[]> {
  const groups = new Map<string | number, SceneRow[]>();
  for (const row of rows) {
    const key = keyIn(row, field);
    const group = groups.get(key);
    if (group === undefined) groups.set(key, [row]);
    else group.push(row);
  }
  return groups;
}

/** This function gives the item of a row, with its facts after its name. */
export function itemOf(part: string, row: SceneRow, ...facts: readonly string[]): SceneItem {
  const id = keyIn(row);
  const name = textIn(row, "label") || String(id);
  const said = facts.filter((fact) => fact !== "");
  return { record: recordName(part, id), id, text: said.length === 0 ? name : `${name}: ${said.join(", ")}` };
}

/** This function gives a value with its unit, or an empty text for a row with no value. */
export const amountIn = (row: SceneRow, name = "value"): string => {
  const value = row.values[name];
  if (value === undefined) return "";
  return [typeof value === "number" ? value.toLocaleString("en-US") : String(value), textIn(row, "unit")].filter((part) => part !== "").join(" ");
};

/** This function gives the first records of a list for the names of a picture: the worst levels first. The sequence of the list breaks a tie. */
export function mostWanted<T>(list: readonly T[], rank: (one: T) => number, most: number): readonly T[] {
  if (list.length <= most) return list;
  return list
    .map((one, index) => ({ one, index, rank: rank(one) }))
    .sort((a, b) => b.rank - a.rank || a.index - b.index)
    .slice(0, most)
    .map(({ one }) => one);
}
