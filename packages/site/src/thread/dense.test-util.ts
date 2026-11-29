import type { LayoutEdge } from "@mark1russell7/layout-contract";
import type { ThreadBox, ThreadDocument } from "./document.ts";

/** The first words of the names of the topics of the dense sample. */
const PLACES = ["North", "South", "East", "West", "Upper", "Lower", "Old", "New"] as const;

/** The last words of the names of the topics of the dense sample. */
const THINGS = ["beds", "path", "hedge", "pond", "orchard", "glasshouse", "gate", "lawn", "border", "well"] as const;

/** The texts of the entries of the dense sample. */
const TEXTS = [
  "The soil is wet after the rain.",
  "We need two more bags of mulch.",
  "Who has the key to the gate?",
  "The hose has a leak at the tap.",
  "Plant the bulbs before the frost.",
  "The bench needs a new coat of paint.",
] as const;

/**
 * This function gives a dense sample document: many topics in groups side by side, with many entries between them.
 * It has `groups` groups. Each group has `topics` topics and two entries for each topic. Each name is made up.
 */
export function denseSample(groups = 6, topics = 10): ThreadDocument {
  const boxes: ThreadBox[] = [];
  const edges: LayoutEdge[] = [];
  for (let g = 0; g < groups; g++) {
    const group = `s${String(g)}`;
    boxes.push({ id: group, data: { kinds: ["section"], label: `Section ${String(g + 1)}` } });
    for (let t = 0; t < topics; t++) {
      const label = `${PLACES[(g + t) % PLACES.length]!} ${THINGS[t % THINGS.length]!} ${String(g + 1)}`;
      boxes.push({ id: `t${String(g)}-${String(t)}`, parent: group, data: { kinds: ["topic", "area"], label } });
    }
    for (let e = 0; e < topics * 2; e++) {
      const id = `e${String(g)}-${String(e)}`;
      const text = TEXTS[(g + e) % TEXTS.length]!;
      const day = String(1 + ((g * 7 + e) % 28)).padStart(2, "0");
      boxes.push({ id, parent: group, data: { kinds: ["entry", "comment"], label: text, text, at: `2026-03-${day}T09:00:00Z` } });
      const topic = `t${String(g)}-${String(e % topics)}`;
      edges.push({ id: `touches:${id}:${topic}`, source: id, target: topic, data: { kind: "touches", choice: id, state: "chosen", by: "sorter" } });
      // Some entries touch a topic of the next group too, so lines cross the middle of the picture.
      if (e % 5 === 0 && g + 1 < groups) {
        const other = `t${String(g + 1)}-${String(e % topics)}`;
        edges.push({ id: `touches:${id}:${other}`, source: id, target: other, data: { kind: "touches", choice: id, state: "chosen", by: "sorter" } });
      }
    }
  }
  return { id: "dense-garden", boxes, edges };
}
