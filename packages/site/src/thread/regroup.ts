import { kindsOf, timeOf, type ThreadBox, type ThreadDocument } from "./document.ts";

/** The first kinds of the containers that a new grouping replaces. */
const REPLACED: readonly string[] = ["group", "section"];

/** The fields that the demo of the home page groups its boxes by. */
export const DEMO_FIELDS = ["day", "kind"] as const;

/** One field of the demo. */
export type DemoField = (typeof DEMO_FIELDS)[number];

/** This function gives the value of a box for a field of the demo. A box with no time is in the group `No day`. */
export function demoValue(box: ThreadBox, field: DemoField): string {
  if (field === "day") return timeOf(box)?.slice(0, 10) ?? "No day";
  return kindsOf(box)[0] ?? "No kind";
}

/**
 * This function groups the boxes of a document by a value of each box, as a page does after a choice of a field.
 *
 * - Each top box, and each box in a group, goes into the group `group:<field>:<value>` of its value. The old groups go.
 * - A part stays in its message. The id, the data and the order of each box that is not a group stay.
 */
export function regroup(document: ThreadDocument, field: string, valueOf: (box: ThreadBox) => string): ThreadDocument {
  const byId = new Map(document.boxes.map((box) => [box.id, box]));
  const replaced = new Set(document.boxes.filter((box) => REPLACED.includes(kindsOf(box)[0] ?? "")).map((box) => box.id));
  const values = new Set<string>();
  const kept = document.boxes.flatMap((box): ThreadBox[] => {
    if (replaced.has(box.id)) return [];
    if (box.parent !== undefined && !replaced.has(box.parent) && byId.has(box.parent)) return [box];
    const value = valueOf(box);
    values.add(value);
    return [{ ...box, parent: `group:${field}:${value}` }];
  });
  const groups = [...values].sort().map((value): ThreadBox => ({ id: `group:${field}:${value}`, data: { kinds: ["group"], label: value } }));
  return { ...document, boxes: [...groups, ...kept] };
}
