import type { Rect } from "@mark1russell7/layout-contract";
import { MAX_THETA } from "ireko/strategies/force";
import { describe, expect, it } from "vitest";
import { fakeAdvance } from "./advance.test-util.ts";
import type { ThreadDocument } from "./document.ts";
import { aimOf, ASPECT_RANGE, entryImage, entryRow, EXACT_MOST, FAR_THETA, farTheta, firstScale, GROUP_RULES, groupLayout, KEEP_SHARE, keepsPlaces, layoutThread, mostLayouts, placeThread, sizedBoxes, THREAD_FORCE, threadEngine } from "./place.ts";
import { THREAD_FEATURES } from "./nest.ts";
import { sampleThread } from "./sample.ts";
import { flatSample } from "./sample.test-util.ts";
import { GROUP_LOOK, IMAGE_LOOK, MESSAGE_LOOK, threadSizes } from "./sizes.ts";

const sample = flatSample();
const sizes = threadSizes(sample, fakeAdvance);
const places = placeThread(sample, sizes);

/** This function tells if a rectangle is in a different rectangle, with a tolerance for the sums of floats. */
const inside = (inner: Rect, outer: Rect): boolean => inner.x >= outer.x - 1e-6 && inner.y >= outer.y - 1e-6 && inner.x + inner.w <= outer.x + outer.w + 1e-6 && inner.y + inner.h <= outer.y + outer.h + 1e-6;

/** This function tells if two rectangles have an area in common. */
const overlap = (a: Rect, b: Rect): boolean => a.x < b.x + b.w - 1e-6 && b.x < a.x + a.w - 1e-6 && a.y < b.y + b.h - 1e-6 && b.y < a.y + a.h - 1e-6;

describe("placeThread", () => {
  it("places each box of the document", () => {
    expect(places.size).toBe(sample.boxes.length);
    for (const place of places.values()) expect([place.x, place.y, place.w, place.h].every(Number.isFinite)).toBe(true);
  });

  it("puts each part in the card of its message, below the header", () => {
    for (const box of sample.boxes) {
      if (box.parent === undefined) continue;
      const part = places.get(box.id);
      const card = places.get(box.parent);
      expect(part !== undefined && card !== undefined && inside(part, card)).toBe(true);
      expect((part?.y ?? 0) - (card?.y ?? 0)).toBeGreaterThanOrEqual(MESSAGE_LOOK.header - 1e-6);
      expect(part?.w).toBe(sizes.get(box.id)?.w);
      expect(part?.h).toBe(sizes.get(box.id)?.h);
    }
  });

  it("gives an entry a card with a header above its text", () => {
    const card = places.get("e01");
    const size = sizes.get("e01");
    if (card === undefined || size === undefined) throw new Error("no entry");
    const row = entryRow(card, size);
    expect(inside(row, card)).toBe(true);
    expect(row.y - card.y).toBeGreaterThanOrEqual(MESSAGE_LOOK.header - 1e-6);
  });

  it("gives an entry with an image a card with the image between its header and its text", () => {
    const pictured = { ...sample, boxes: sample.boxes.map((box) => (box.id === "e03" ? { ...box, data: { ...box.data, image: "/pictures/plan.png" } } : box)) };
    const measured = threadSizes(pictured, fakeAdvance);
    const card = placeThread(pictured, measured).get("e03");
    const size = measured.get("e03");
    const plain = places.get("e03");
    if (card === undefined || size === undefined || plain === undefined) throw new Error("no entry");
    expect(card.h).toBeCloseTo(plain.h + IMAGE_LOOK.height + IMAGE_LOOK.gap, 6);
    const row = entryRow(card, size);
    const image = entryImage(card, size);
    if (image === undefined) throw new Error("no image");
    expect(inside(row, card)).toBe(true);
    expect(inside(image, card)).toBe(true);
    expect(image.y - card.y).toBeGreaterThanOrEqual(MESSAGE_LOOK.header - 1e-6);
    expect([image.x, image.w, image.h]).toEqual([row.x, row.w, IMAGE_LOOK.height]);
    // The text row is below the image, with the gap between them. It has the height of the row of the entry with no image.
    expect(row.y).toBeCloseTo(image.y + image.h + IMAGE_LOOK.gap, 6);
    expect(row.h).toBe(sizes.get("e03")?.h);
    expect(row.y + row.h).toBeCloseTo(card.y + card.h - MESSAGE_LOOK.padding, 6);
  });

  it("gives no image area to an entry with no image, and its text row has all the row", () => {
    const card = places.get("e01");
    const size = sizes.get("e01");
    if (card === undefined || size === undefined) throw new Error("no entry");
    expect(entryImage(card, size)).toBeUndefined();
    expect(entryRow(card, size)).toEqual({ x: card.x + MESSAGE_LOOK.padding, y: card.y + card.h - MESSAGE_LOOK.padding - size.h, w: size.w, h: size.h });
    expect(entryRow({ x: 0, y: 0, w: 266, h: 240 }, { w: 256, h: 200, image: 163 })).toEqual({ x: 5, y: 198, w: 256, h: 37 });
    expect(entryImage({ x: 0, y: 0, w: 266, h: 240 }, { w: 256, h: 200, image: 163 })).toEqual({ x: 5, y: 35, w: 256, h: 160 });
  });

  it("puts no card and no topic on a different one", () => {
    const top = sample.boxes.filter((box) => box.parent === undefined).map((box) => ({ id: box.id, place: places.get(box.id) }));
    const hits: string[] = [];
    top.forEach((a, i) => {
      for (const b of top.slice(i + 1)) if (a.place !== undefined && b.place !== undefined && overlap(a.place, b.place)) hits.push(`${a.id} on ${b.id}`);
    });
    expect(hits).toEqual([]);
  });

  it("gives the same places for the same document", () => {
    expect([...placeThread(sample, sizes)]).toEqual([...places]);
  });

  it("moves the boxes when the springs are different", () => {
    expect([...placeThread({ ...sample, edges: [] }, sizes)]).not.toEqual([...places]);
  });

  it("gives no place for a document with no box", () => {
    expect(placeThread({ id: "empty", boxes: [] }, new Map()).size).toBe(0);
  });
});

describe("placeThread with a shape", () => {
  const top = sample.boxes.filter((box) => box.parent === undefined);

  /** This function gives the width of the cards and the topics of a result divided by their height. */
  const shapeOf = (result: ReadonlyMap<string, Rect>): number => {
    const rects = top.flatMap((box) => result.get(box.id) ?? []);
    const width = Math.max(...rects.map((rect) => rect.x + rect.w)) - Math.min(...rects.map((rect) => rect.x));
    const height = Math.max(...rects.map((rect) => rect.y + rect.h)) - Math.min(...rects.map((rect) => rect.y));
    return width / height;
  };

  const wide = placeThread(sample, sizes, { aspect: 2 });
  const tall = placeThread(sample, sizes, { aspect: 0.5 });

  it("makes a wide picture for a wide area and a tall picture for a tall area", () => {
    expect(shapeOf(wide)).toBeGreaterThan(1.4);
    expect(shapeOf(tall)).toBeLessThan(0.75);
    expect(shapeOf(wide)).toBeGreaterThan(shapeOf(places));
    expect(shapeOf(tall)).toBeLessThan(shapeOf(places));
  });

  it("keeps the size of each box, each part in its card, and no card on a different one", () => {
    for (const result of [wide, tall]) {
      expect(result.size).toBe(sample.boxes.length);
      const hits: string[] = [];
      top.forEach((a, i) => {
        for (const b of top.slice(i + 1)) if (overlap(result.get(a.id) ?? { x: 0, y: 0, w: 0, h: 0 }, result.get(b.id) ?? { x: 0, y: 0, w: 0, h: 0 })) hits.push(`${a.id} on ${b.id}`);
      });
      expect(hits).toEqual([]);
      for (const box of sample.boxes) {
        const place = result.get(box.id);
        expect([place?.w, place?.h]).toEqual([places.get(box.id)?.w, places.get(box.id)?.h]);
        if (box.parent === undefined) continue;
        const card = result.get(box.parent);
        expect(place !== undefined && card !== undefined && inside(place, card)).toBe(true);
      }
    }
  });

  it("gives the same places for the same shape, and uses the nearest limit for a shape out of the range", () => {
    expect([...placeThread(sample, sizes, { aspect: 2 })]).toEqual([...wide]);
    expect([...placeThread(sample, sizes, { aspect: 100 })]).toEqual([...placeThread(sample, sizes, { aspect: ASPECT_RANGE.most })]);
    expect([...placeThread(sample, sizes, { aspect: Number.NaN })]).toEqual([...places]);
  });
});

describe("the search of placeThread", () => {
  it("starts at the scale 1 for a tall area or no shape, and at a larger scale for a wide area", () => {
    expect(firstScale(undefined)).toBe(1);
    expect(firstScale(Number.NaN)).toBe(1);
    expect(firstScale(0.4)).toBe(1);
    expect(firstScale(0.6)).toBe(1);
    expect(firstScale(1.2)).toBeCloseTo(2, 9);
    expect(firstScale(1.9)).toBe(3);
    expect(firstScale(100)).toBe(3);
  });

  it("gives each layout to a small picture and one layout to a picture of many cards", () => {
    expect([0, 1, 71, 100].map(mostLayouts)).toEqual([5, 5, 5, 5]);
    expect([101, 112, 130, 158].map(mostLayouts)).toEqual([4, 3, 2, 2]);
    expect([159, 300, 5000].map(mostLayouts)).toEqual([1, 1, 1]);
  });

  const many: ThreadDocument = { id: "many", boxes: Array.from({ length: 170 }, (_, at) => ({ id: `entry-${String(at).padStart(3, "0")}`, data: { kinds: ["entry", "ask"], text: `The entry ${String(at)} of a test` } })), edges: [] };
  const manySizes = threadSizes(many, fakeAdvance);

  it("reads each pair of boxes in a small picture, and groups the far boxes in a picture of many cards", () => {
    expect([0, 1, 100, EXACT_MOST].map(farTheta)).toEqual([0, 0, 0, 0]);
    expect([EXACT_MOST + 1, 800, 5000].map(farTheta)).toEqual([FAR_THETA, FAR_THETA, FAR_THETA]);
    expect(FAR_THETA).toBeGreaterThan(0);
    expect(FAR_THETA).toBeLessThanOrEqual(MAX_THETA);
  });

  it("gives a picture of many cards other places than a test of each pair, and the option force replaces theta", () => {
    const far = placeThread(many, manySizes);
    const exact = placeThread(many, manySizes, { force: { theta: 0 } });
    expect(far.size).toBe(170);
    expect([...far]).not.toEqual([...exact]);
    expect([...placeThread(many, manySizes, { force: { theta: FAR_THETA } })]).toEqual([...far]);
    // The sample is a small picture, so the option changes nothing there.
    expect([...placeThread(sample, sizes, { force: { theta: 0 } })]).toEqual([...places]);
  });

  it("with the option start order, the first top boxes of the document go nearer the top left", () => {
    // The ids go down while the document goes on, so the order of the ids is the reverse of the order of the document.
    const reversed: ThreadDocument = { id: "reversed", boxes: Array.from({ length: 40 }, (_, at) => ({ id: `entry-${String(99 - at)}`, data: { kinds: ["entry", "ask"], text: `The entry ${String(at)} of a test` } })), edges: [] };
    const reversedSizes = threadSizes(reversed, fakeAdvance);
    const ids = reversed.boxes.map((box) => box.id);
    const corner = (places: ReadonlyMap<string, Rect>, part: readonly string[]): number => part.reduce((sum, id) => sum + (places.get(id)?.x ?? 0) + (places.get(id)?.y ?? 0), 0) / part.length;
    const first = ids.slice(0, 10), last = ids.slice(-10);
    const byOrder = placeThread(reversed, reversedSizes, { start: "order" });
    const byId = placeThread(reversed, reversedSizes, { start: "id" });
    expect(corner(byOrder, first)).toBeLessThan(corner(byOrder, last));
    expect(corner(byId, last)).toBeLessThan(corner(byId, first));
    // With no value, the strategy keeps its default, the order of the ids.
    expect([...placeThread(reversed, reversedSizes)]).toEqual([...byId]);
    expect(THREAD_FEATURES).toContain("force-start");
  });

  it("gives a picture of many cards a wider shape for a wide area, with no card on a different one", () => {
    const shapeOf = (result: ReadonlyMap<string, Rect>): number => {
      const rects = [...result.values()];
      const width = Math.max(...rects.map((rect) => rect.x + rect.w)) - Math.min(...rects.map((rect) => rect.x));
      const height = Math.max(...rects.map((rect) => rect.y + rect.h)) - Math.min(...rects.map((rect) => rect.y));
      return width / height;
    };
    const free = placeThread(many, manySizes);
    const wide = placeThread(many, manySizes, { aspect: 1.9 });
    expect(wide.size).toBe(170);
    expect(shapeOf(wide)).toBeGreaterThan(shapeOf(free));
    const rects = [...wide.values()];
    expect(rects.flatMap((a, i) => rects.slice(i + 1).filter((b) => overlap(a, b))).length).toBe(0);
  });
});

describe("placeThread after a change of the document", () => {
  /** This function gives the places of the cards and the topics of a document: the boxes that are in no box. */
  const topOf = (document: ThreadDocument, result: ReadonlyMap<string, Rect>): Map<string, Rect> => {
    const out = new Map<string, Rect>();
    for (const box of document.boxes) {
      const place = result.get(box.id);
      if (box.parent === undefined && place !== undefined) out.set(box.id, place);
    }
    return out;
  };
  /** This function gives the pairs of cards and topics of a result that have an area in common. */
  const hitsOf = (document: ThreadDocument, result: ReadonlyMap<string, Rect>): string[] => {
    const top = [...topOf(document, result)];
    return top.flatMap(([a, at], i) => top.slice(i + 1).flatMap(([b, other]) => (overlap(at, other) ? [`${a} on ${b}`] : [])));
  };
  const before = topOf(sample, places);
  /** The sample with one more entry: a reply to the entry `e04`, with the topic of that entry. */
  const reply: ThreadDocument = {
    ...sample,
    boxes: [...sample.boxes, { id: "e99", data: { kinds: ["entry", "comment"], text: "The gravel comes on Friday.", at: "2026-09-03T12:00:00Z" } }],
    edges: [
      ...(sample.edges ?? []),
      { id: "reply:e04:e99", source: "e04", target: "e99", data: { kind: "reply" } },
      { id: "touches:e99:trench", source: "e99", target: "trench", data: { kind: "touches", choice: "e99", state: "chosen", by: "sorter" } },
    ],
  };
  const replySizes = threadSizes(reply, fakeAdvance);
  const after = placeThread(reply, replySizes, { before });

  /** This function gives the boxes of `places` that have a different top left corner in a result. */
  const movedIn = (result: ReadonlyMap<string, Rect>): string[] => [...places].flatMap(([id, place]) => (result.get(id)?.x === place.x && result.get(id)?.y === place.y ? [] : [id]));

  it("moves no box of before when one entry is new", () => {
    expect(after.size).toBe(reply.boxes.length);
    expect(movedIn(after)).toEqual([]);
    // The new entry changes the count of its topic, so the sizes of some topics are different. A message has the same parts, so its card is the same.
    expect(after.get("m01")).toEqual(places.get("m01"));
    expect(after.get("m01#0")).toEqual(places.get("m01#0"));
    expect(hitsOf(reply, after)).toEqual([]);
  });

  it("puts the new entry in the first free place below the entry of its reply, when no side of that entry is free", () => {
    // The cards of the sample are the gap apart near the entry `e04`, so no side of it has room for a card.
    const entry = after.get("e99");
    const parent = after.get("e04");
    if (entry === undefined || parent === undefined) throw new Error("no entry");
    const bottom = Math.max(...[...before.values()].map((place) => place.y + place.h));
    expect(entry.y).toBeGreaterThan(parent.y + parent.h);
    expect(entry.y).toBeLessThanOrEqual(bottom + THREAD_FORCE.gap);
    expect(Math.abs(entry.x + entry.w / 2 - parent.x - parent.w / 2)).toBeLessThan(parent.w);
    expect(hitsOf(reply, after)).toEqual([]);
  });

  it("puts a new entry at the gap below the entry of its reply, when that side is free", () => {
    const entry = (id: string, text: string) => ({ id, data: { kinds: ["entry", "comment"], label: text, text } });
    const two: ThreadDocument = { id: "two", boxes: [entry("a", "Bed 6."), entry("b", "Bed 2.")], edges: [] };
    const size = placeThread(two, threadSizes(two, fakeAdvance)).get("a");
    if (size === undefined) throw new Error("no card");
    const apart = new Map<string, Rect>([
      ["a", { x: 0, y: 0, w: size.w, h: size.h }],
      ["b", { x: 1000, y: 0, w: size.w, h: size.h }],
    ]);
    const three: ThreadDocument = { ...two, boxes: [...two.boxes, entry("n", "Bed 4.")], edges: [{ id: "reply:a:n", source: "a", target: "n", data: { kind: "reply" } }] };
    const result = placeThread(three, threadSizes(three, fakeAdvance), { before: apart });
    expect(result.get("a")).toEqual(apart.get("a"));
    expect(result.get("b")).toEqual(apart.get("b"));
    expect(result.get("n")).toEqual({ x: 0, y: size.h + THREAD_FORCE.gap, w: size.w, h: size.h });
  });

  it("gives the same places for the same change", () => {
    expect([...placeThread(reply, replySizes, { before })]).toEqual([...after]);
  });

  it("moves no box when a box goes away", () => {
    const back = placeThread(sample, sizes, { before: topOf(reply, after) });
    expect([...back]).toEqual([...places]);
  });

  it("gives a place to a new box with no spring, and moves no box of before", () => {
    const alone: ThreadDocument = { ...sample, boxes: [...sample.boxes, { id: "bees", data: { kinds: ["topic"], label: "Bees" } }] };
    const result = placeThread(alone, threadSizes(alone, fakeAdvance), { before });
    expect(result.has("bees")).toBe(true);
    expect(movedIn(result)).toEqual([]);
    expect(hitsOf(alone, result)).toEqual([]);
  });

  it("keeps the corner of a box that has a different size", () => {
    const shorter: ThreadDocument = { ...sample, boxes: sample.boxes.map((box) => (box.id === "e03" ? { ...box, data: { ...box.data, label: "Bed 6.", text: "Bed 6." } } : box)) };
    const result = placeThread(shorter, threadSizes(shorter, fakeAdvance), { before });
    expect(result.get("e03")?.h).toBeLessThan(places.get("e03")?.h ?? 0);
    expect(movedIn(result)).toEqual([]);
    expect(hitsOf(shorter, result)).toEqual([]);
  });

  it("moves a box that is on a different box after a change of its size, and no other box", () => {
    const entry = (id: string, text: string) => ({ id, data: { kinds: ["entry", "comment"], label: text, text } });
    const short: ThreadDocument = { id: "three", boxes: [entry("a", "Bed 6."), entry("b", "Bed 2."), entry("c", "Bed 4.")], edges: [] };
    const long: ThreadDocument = { ...short, boxes: [entry("a", "The tomatoes move to bed 6 this week, and the beans go to bed 2."), entry("b", "Bed 2."), entry("c", "Bed 4.")] };
    const shortSizes = threadSizes(short, fakeAdvance);
    const cards = placeThread(short, shortSizes);
    const size = cards.get("a");
    if (size === undefined) throw new Error("no card");
    // The card `b` is 10 below the card `a`, so a higher card `a` is on it.
    const stack = new Map<string, Rect>([
      ["a", { x: 0, y: 0, w: size.w, h: size.h }],
      ["b", { x: 0, y: size.h + 10, w: size.w, h: size.h }],
      ["c", { x: size.w + 100, y: 0, w: size.w, h: size.h }],
    ]);
    const result = placeThread(long, threadSizes(long, fakeAdvance), { before: stack });
    expect(result.get("a")?.h).toBeGreaterThan(size.h + 10);
    expect(result.get("b")).toEqual(stack.get("b"));
    expect(result.get("c")).toEqual(stack.get("c"));
    expect(hitsOf(long, result)).toEqual([]);
  });

  it("gives each box a new place after a large change", () => {
    const few: ThreadDocument = { ...sample, boxes: sample.boxes.filter((box) => box.parent === undefined).slice(0, 4), edges: [] };
    const fewSizes = threadSizes(few, fakeAdvance);
    expect(few.boxes.length).toBeLessThan(KEEP_SHARE * before.size);
    expect([...placeThread(few, fewSizes, { before })]).toEqual([...placeThread(few, fewSizes)]);
  });

  it("tells that a change is small when the kept boxes are half of the boxes before and after, or more", () => {
    expect(keepsPlaces(294, 294, 295)).toBe(true);
    expect(keepsPlaces(20, 40, 20)).toBe(true);
    expect(keepsPlaces(20, 20, 40)).toBe(true);
    expect(keepsPlaces(19, 40, 19)).toBe(false);
    expect(keepsPlaces(40, 40, 300)).toBe(false);
    expect(keepsPlaces(40, 300, 40)).toBe(false);
    expect(keepsPlaces(0, 0, 0)).toBe(false);
  });
});

describe("sizedBoxes", () => {
  it("gives each box its measured size, and 0 for a box with no measure", () => {
    const boxes = sizedBoxes(sample, sizes);
    expect(boxes.find((box) => box.id === "m01#0")).toMatchObject({ w: sizes.get("m01#0")?.w, h: sizes.get("m01#0")?.h });
    expect(boxes.find((box) => box.id === "m01")).toMatchObject({ w: 0, h: 0 });
  });
});

describe("groupLayout", () => {
  const frame = { padding: GROUP_LOOK.padding, gap: GROUP_LOOK.gap, header: GROUP_LOOK.header };

  it("gives a group with no layout the first rule with room for its boxes", () => {
    expect(groupLayout({}, 1)).toEqual({ ...frame, type: "grid", columns: 1, justify: "start", align: "start" });
    expect(groupLayout({}, 3)).toMatchObject({ type: "grid", columns: 1 });
    expect(groupLayout({}, 4)).toEqual({ ...frame, type: "columns", columns: 0, justify: "start" });
    expect(groupLayout({}, 4, GROUP_RULES, 1.7)).toEqual({ ...frame, type: "columns", columns: 0, justify: "start", shape: 1.7 });
    // A layout of the data, and a rule with a shape of its own, keep their shape.
    expect(groupLayout({ data: { layout: { type: "columns", shape: 0.5 } } }, 9, GROUP_RULES, 1.7)).toEqual({ ...frame, type: "columns", shape: 0.5 });
    expect(groupLayout({}, 9, [{ most: 9, layout: { type: "columns", shape: 2 } }], 0.8)).toEqual({ ...frame, type: "columns", shape: 2 });
    expect(groupLayout({}, 2, GROUP_RULES, 1.7)).toEqual({ ...frame, type: "grid", columns: 1, justify: "start", align: "start" });
    expect(groupLayout({ data: { layout: null } }, 150)).toMatchObject({ type: "columns", columns: 0 });
    const rules = [{ most: 9, layout: { type: "force" } }];
    expect(groupLayout({}, 9, rules)).toEqual({ ...frame, type: "force" });
    // No rule has room for the boxes: the layout has no name, and the engine gives a finding.
    expect(groupLayout({}, 10, rules)).toEqual(frame);
  });

  it("takes the layout of the data of the box: a name, or a name with options", () => {
    expect(groupLayout({ data: { layout: "force" } }, 2)).toEqual({ ...frame, type: "force" });
    expect(groupLayout({ data: { layout: { type: "grid", columns: 2, gap: 4 } } }, 9)).toEqual({ ...frame, type: "grid", columns: 2, gap: 4 });
  });

  it("keeps the header of the frame, because the picture draws the name there", () => {
    expect(groupLayout({ data: { layout: { type: "grid", header: 99, padding: 2 } } }, 2)).toEqual({ ...frame, type: "grid", padding: 2 });
  });

  it("gives a layout with no name for data of a different type", () => {
    expect(groupLayout({ data: { layout: 5 } }, 2)).toEqual(frame);
    expect(groupLayout({ data: { layout: ["grid"] } }, 2)).toEqual(frame);
  });

  it("has only rules that name a strategy of the engine, and a last rule with room for each count", () => {
    const { strategies } = threadEngine();
    for (const rule of GROUP_RULES) expect(strategies.has(rule.layout.type)).toBe(true);
    expect(strategies.has("force")).toBe(true);
    expect(GROUP_RULES.at(-1)?.most).toBe(Number.POSITIVE_INFINITY);
    expect(GROUP_RULES.map((rule) => rule.most)).toEqual([...GROUP_RULES.map((rule) => rule.most)].sort((a, b) => a - b));
  });
});

describe("layoutThread", () => {
  const nested = sampleThread();
  const nestedSizes = threadSizes(nested, fakeAdvance);
  const laid = layoutThread(nested, nestedSizes);

  /** This function makes a document of one group with entries in it. `layout` is the `data.layout` of the group. */
  const group = (count: number, layout?: unknown): ThreadDocument => ({
    id: "one-group",
    boxes: [
      { id: "g", data: { kinds: ["group"], label: "A group", ...(layout === undefined ? {} : { layout }) } },
      ...Array.from({ length: count }, (_unused, place) => ({ id: `x${String(place)}`, parent: "g", data: { kinds: ["entry", "ask"], label: `Entry ${String(place)}`, text: `Entry ${String(place)}` } })),
    ],
  });
  const layoutOf = (document: ThreadDocument) => layoutThread(document, threadSizes(document, fakeAdvance));

  it("gives a place to each box, with each box in the frame of its group, below the header", () => {
    expect(laid.issues).toEqual([]);
    expect(laid.places.size).toBe(nested.boxes.length);
    for (const box of nested.boxes) {
      const place = laid.places.get(box.id);
      const frame = box.parent === undefined ? undefined : laid.places.get(box.parent);
      if (place === undefined || frame === undefined) continue;
      expect(inside(place, frame), `${box.id} in ${String(box.parent)}`).toBe(true);
      if (["water", "trench", "t01"].includes(box.parent ?? "")) expect(place.y).toBeGreaterThanOrEqual(frame.y + GROUP_LOOK.header - 1e-6);
    }
  });

  it("keeps the boxes of one group apart, and the boxes at the top apart", () => {
    const apart = (a: Rect, b: Rect): boolean => a.x + a.w <= b.x + 1e-6 || b.x + b.w <= a.x + 1e-6 || a.y + a.h <= b.y + 1e-6 || b.y + b.h <= a.y + 1e-6;
    for (const a of nested.boxes) {
      for (const b of nested.boxes) {
        if (a.id >= b.id || a.parent !== b.parent) continue;
        const first = laid.places.get(a.id);
        const second = laid.places.get(b.id);
        if (first !== undefined && second !== undefined) expect(apart(first, second), `${a.id} and ${b.id}`).toBe(true);
      }
    }
  });

  it("gives the same places for the same document", () => {
    expect([...layoutThread(nested, nestedSizes).places]).toEqual([...laid.places]);
  });

  it("puts a few boxes of a group in one column, and more boxes in balanced columns near a square", () => {
    const columns = (count: number): number => {
      const { places, issues } = layoutOf(group(count));
      expect(issues).toEqual([]);
      return new Set(Array.from({ length: count }, (_unused, place) => places.get(`x${String(place)}`)?.x)).size;
    };
    // The shape of the frame of the group: its width divided by its height, as a ratio of 1 or more.
    const off = (count: number): number => {
      const frame = layoutOf(group(count)).places.get("g");
      if (frame === undefined) throw new Error("the group has no place");
      return Math.max(frame.w / frame.h, frame.h / frame.w);
    };
    expect(columns(3)).toBe(1);
    expect(columns(30)).toBeGreaterThan(1);
    for (const count of [9, 30, 80]) expect(off(count), `${String(count)} boxes`).toBeLessThan(2);
  });

  it("gives a group of many boxes approximately the shape of the area", () => {
    const shape = (aspect: number): number => {
      const frame = layoutThread(group(30), threadSizes(group(30), fakeAdvance), { aspect }).places.get("g");
      if (frame === undefined) throw new Error("the group has no place");
      return frame.w / frame.h;
    };
    expect(aimOf({ aspect: 9 })).toBe(ASPECT_RANGE.most);
    expect(aimOf({})).toBeUndefined();
    const wide = shape(2);
    const tall = shape(0.5);
    expect(wide).toBeGreaterThan(tall);
    expect(Math.max(wide / 2, 2 / wide), `wide ${wide.toFixed(2)}`).toBeLessThan(1.6);
    expect(Math.max(tall / 0.5, 0.5 / tall), `tall ${tall.toFixed(2)}`).toBeLessThan(1.6);
  });

  it("packs the boxes of a group that names a packer, in its frame and below its header", () => {
    for (const layout of ["skyline", "maxrects", "guillotine", { type: "shelf", shape: 2 }]) {
      const { places, issues } = layoutOf(group(9, layout));
      expect(issues).toEqual([]);
      const frame = places.get("g")!;
      const entries = Array.from({ length: 9 }, (_unused, place) => places.get(`x${String(place)}`)!);
      for (const entry of entries) {
        expect(inside(entry, frame)).toBe(true);
        expect(entry.y).toBeGreaterThanOrEqual(frame.y + GROUP_LOOK.header - 1e-6);
      }
      expect(new Set(entries.map((entry) => `${String(entry.x)} ${String(entry.y)}`)).size).toBe(9);
    }
  });

  it("gives a finding for a layout that the engine does not have, and places the boxes", () => {
    const { places, issues } = layoutOf(group(2, "spiral"));
    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatchObject({ box: "g", code: "UNKNOWN_LAYOUT", severity: "error" });
    expect(issues[0]?.message).toContain("spiral");
    expect(places.size).toBe(3);
  });

  it("gives a finding for a layout with no name, and for an option that is not good", () => {
    expect(layoutOf(group(2, 5)).issues).toMatchObject([{ box: "g", code: "INVALID_OPTION", severity: "warning" }]);
    expect(layoutOf(group(2, { type: "grid", columns: "many" })).issues).toMatchObject([{ box: "g", code: "INVALID_OPTION", severity: "warning" }]);
    expect(layoutOf(group(2, { type: "grid", columns: 2 })).issues).toEqual([]);
  });

  it("gives the places of `placeThread` for a document with no group, with no finding", () => {
    const flat = layoutThread(sample, sizes);
    expect(flat.issues).toEqual([]);
    expect([...flat.places]).toEqual([...places]);
  });
});
