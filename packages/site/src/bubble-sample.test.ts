import { NO_TRAIL, openBubble, resolveTrail, trailText, type SceneBubble, type BubbleSource } from "@mark1russell7/visuals/bubble";
import { cubeForms } from "@mark1russell7/visuals/marks";
import { workGraphOf } from "@mark1russell7/visuals/work-graph";
import { expect, it } from "vitest";
import { CARD_TASK, CUBE_SIDE, ORDER, orderData, PACK_BUBBLE, PACK_TASK, PARCEL, SHOP_BUBBLES, SHOP_MARKS } from "./bubble-sample.ts";

it("has a cube for each part of the shop, and a row of cubes for each call", () => {
  const forms = cubeForms(SHOP_MARKS, { size: CUBE_SIDE });
  expect(forms).toHaveLength(SHOP_MARKS.length);
  for (const { mark, cubes } of forms) expect(mark.type === "point" ? cubes.length === 1 : cubes.length > 3).toBe(true);
});

it("has a graph and a 3D object in the bubbles, two levels deep", () => {
  expect(SHOP_BUBBLES.map(({ content }) => content)).toEqual([ORDER, PARCEL]);
  const pack: SceneBubble = { record: PACK_BUBBLE, label: "The parcel", center: { x: 0, y: 0, z: 0 }, radius: 1, content: PARCEL };
  const only = (bubbles: readonly SceneBubble[]): BubbleSource<readonly SceneBubble[]> => ({ scene: () => bubbles });
  const way = openBubble(openBubble(NO_TRAIL, SHOP_BUBBLES[0]!.record), PACK_BUBBLE);
  const { trail, fault } = resolveTrail(SHOP_BUBBLES, way, { graph: only([pack]), object: only([]) }, (bubbles) => bubbles);
  expect([trailText(trail), fault]).toEqual(["/in-orders/in-pack", undefined]);
});

it("keeps the bubbles of the shop off each other and off the cubes", () => {
  const [one, two] = SHOP_BUBBLES as readonly [SceneBubble, SceneBubble];
  const away = Math.hypot(one.center.x - two.center.x, one.center.y - two.center.y, one.center.z - two.center.z);
  expect(away).toBeGreaterThan(one.radius + two.radius);
  for (const { center, radius } of SHOP_BUBBLES) expect(center.y - radius).toBeGreaterThan(CUBE_SIDE);
});

it("gives an order with no fault, with and without the added task", () => {
  for (const card of [false, true]) {
    const { graph, faults } = workGraphOf(orderData(card));
    expect(faults).toEqual([]);
    expect(graph!.blocks.some(({ label }) => label === PACK_TASK)).toBe(true);
    expect(graph!.blocks.some(({ label }) => label === CARD_TASK)).toBe(card);
  }
});
