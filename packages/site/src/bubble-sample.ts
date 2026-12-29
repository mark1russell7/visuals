/** The sample of the bubble demo: the parts of a small shop, the tasks of one order and a parcel. Each value is made up. */
import type { GraphData } from "@mark1russell7/visuals/work-graph";
import { bubbleAbove, type SceneBubble, type BubbleRef } from "@mark1russell7/visuals/bubble";
import type { Level, LinkMark, PointMark } from "@mark1russell7/visuals/marks";

/** The first scene of the demo, and the two scenes in its bubbles. */
export const SHOP: BubbleRef = { kind: "cubes", id: "shop" };
export const ORDER: BubbleRef = { kind: "graph", id: "order" };
export const PARCEL: BubbleRef = { kind: "object", id: "parcel" };

/** The side of the cube of a part of the shop. */
export const CUBE_SIDE = 1.1;

const part = (record: string, label: string, x: number, z: number, level: Level = "ok"): PointMark => ({ type: "point", record, kind: "part", level, label, size: CUBE_SIDE, frame: { at: { x, y: 0, z }, out: { x: 0, y: 1, z: 0 } } });
const PARTS: readonly PointMark[] = [part("page", "Shop page", 0, 2.5), part("orders", "Orders", 4.2, 2.5), part("pay", "Payment", 7.8, 0, "near"), part("stock", "Stock", 8.4, 5), part("delivery", "Delivery", 12.6, 2.5)];
/** This function gives the link between two parts, at half of the height of their cubes. */
function link(from: string, to: string): LinkMark {
  const end = (record: string): LinkMark["from"] => {
    const { x, z } = PARTS.find((one) => one.record === record)!.frame.at;
    return { record, at: { x, y: CUBE_SIDE / 2, z } };
  };
  return { type: "link", record: `${from}-${to}`, kind: "call", level: "ok", label: `${from} to ${to}`, from: end(from), to: end(to) };
}

/** The shop as marks: each part is a cube, and each call between two parts is a row of cubes. */
export const SHOP_MARKS: readonly (PointMark | LinkMark)[] = [...PARTS, link("page", "orders"), link("orders", "pay"), link("orders", "stock"), link("pay", "delivery"), link("stock", "delivery")];

/** This function gives a bubble above the cube of a part. */
function above(record: string, label: string, radius: number, content: BubbleRef): SceneBubble {
  const { x, z } = PARTS.find((one) => one.record === record)!.frame.at;
  return { record: `in-${record}`, label, center: bubbleAbove({ x, y: CUBE_SIDE, z }, radius), radius, content };
}

/** The bubbles of the shop: a graph above the orders, and an object above the stock. */
export const SHOP_BUBBLES: readonly SceneBubble[] = [above("orders", "One order", 2.2, ORDER), above("stock", "A parcel", 1.3, PARCEL)];

/** The task that a person adds to the order while the page shows it. */
export const CARD_TASK = "Write a gift card";
const TASKS = ["Take the order", "Check the payment", "Pick the goods", "Print the label", "Pack the parcel", "Send the parcel"];

/** This function gives the document of one order: its tasks, and which task waits for which. `card` adds one task. */
export function orderData(card: boolean): GraphData {
  const edges = [[0, 1], [0, 2], [1, 3], [2, 4], [3, 4], [4, 5], ...(card ? [[0, 6], [6, 4]] : [])];
  return { nodes: [...TASKS, ...(card ? [CARD_TASK] : [])].map((label, id) => ({ id, label })), edges: edges.map(([source, target]) => ({ source: source!, target: target! })) };
}

/** The task that has a bubble, and the name of the bubble. */
export const PACK_TASK = "Pack the parcel";
export const PACK_BUBBLE = "in-pack";

/** One box of the parcel: its name, its center and its size. The unit is a centimeter. */
export interface ParcelBox {
  readonly name: string;
  readonly look: "box" | "tape" | "paper";
  readonly center: readonly [x: number, y: number, z: number];
  readonly size: readonly [x: number, y: number, z: number];
}

/** The parcel: a box, its tape and the paper with the address. */
export const PARCEL_BOXES: readonly ParcelBox[] = [
  { name: "The box", look: "box", center: [0, 12, 0], size: [36, 24, 26] },
  { name: "The tape", look: "tape", center: [0, 12, 0], size: [5, 24.6, 26.6] },
  { name: "The address", look: "paper", center: [10.5, 24.2, 3], size: [11, 0.6, 14] },
];
