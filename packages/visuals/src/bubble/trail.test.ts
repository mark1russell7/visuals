import { seedOf } from "@mark1russell7/rigor-generators";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { findScene, type SceneBubble, type BubbleSources } from "./model.ts";
import { NO_TRAIL, backBubble, openBubble, readTrail, resolveTrail, sameTrail, trailText, type BubbleTrail } from "./trail.ts";

const RUNS = { seed: seedOf("bubble/trail"), numRuns: 500 } as const;

/** Names with the characters that the text of a trail has a rule for, and names with no character. */
const nameArb = fc.oneof(fc.string({ unit: fc.constantFrom("/", "%", "2", "5", "F", "a", " ") }), fc.string({ unit: "grapheme" }));
const trailArb = fc.array(nameArb, { maxLength: 6 });

describe("the trail", () => {
  it("is at its start again after a person opens a bubble and goes back", () => {
    fc.assert(fc.property(trailArb, nameArb, (trail, record) => sameTrail(backBubble(openBubble(trail, record)), trail)), RUNS);
  });

  it("goes back by many levels as by one level many times, and never past the first scene", () => {
    fc.assert(
      fc.property(trailArb, fc.nat(8), (trail, levels) => {
        let one: BubbleTrail = trail;
        for (let at = 0; at < levels; at += 1) one = backBubble(one);
        expect(backBubble(trail, levels)).toEqual(one);
      }),
      RUNS,
    );
    expect([backBubble(["a"], 5), backBubble(["a"], -1), backBubble(NO_TRAIL)]).toEqual([[], ["a"], []]);
  });

  it("does not change the trail that a function gets", () => {
    const trail = Object.freeze(["a", "b"]);
    expect([openBubble(trail, "c"), backBubble(trail), trail]).toEqual([["a", "b", "c"], ["a"], ["a", "b"]]);
  });

  it("reads back the same trail from its text", () => {
    fc.assert(fc.property(trailArb, (trail) => {
        expect(readTrail(trailText(trail))).toEqual(trail);
      }), RUNS);
  });

  it("reads only the texts that a trail has: a text that it reads is the text of that trail", () => {
    const textArb = fc.string({ unit: fc.constantFrom("/", "%", "2", "5", "F", "f", "a") });
    fc.assert(
      fc.property(textArb, (text) => {
        const trail = readTrail(text);
        expect(trail === undefined ? undefined : trailText(trail)).toBe(trail === undefined ? undefined : text);
      }),
      RUNS,
    );
    expect(["orders", "/a%", "/a%2f", "/a%20"].map(readTrail)).toEqual([undefined, undefined, undefined, undefined]);
  });

  it("has a different text for the first scene, for a bubble with no name and for a name with a slash", () => {
    expect([[], [""], ["a", "b"], ["a/b"], ["100%"]].map(trailText)).toEqual(["", "/", "/a/b", "/a%2Fb", "/100%25"]);
  });
});

interface Scene {
  readonly name: string;
  readonly bubbles: readonly SceneBubble[];
}
const bubble = (record: string, kind: string, id: string): SceneBubble => ({ record, label: record, center: { x: 0, y: 0, z: 0 }, radius: 1, content: { kind, id } });
const SCENES: Readonly<Record<string, Scene>> = {
  orders: { name: "orders", bubbles: [bubble("check", "graph", "check"), bubble("lost", "graph", "none")] },
  check: { name: "check", bubbles: [bubble("again", "graph", "orders"), bubble("odd", "toString", "x"), bubble("bad", "broken", "x")] },
};
const SOURCES: BubbleSources<Scene> = {
  graph: { scene: (id) => SCENES[id] },
  broken: {
    scene: () => {
      throw new TypeError("no answer");
    },
  },
};
const ROOT: Scene = { name: "root", bubbles: [bubble("orders", "graph", "orders")] };
const resolve = (trail: readonly string[]) => resolveTrail(ROOT, trail, SOURCES, ({ bubbles }) => bubbles);

describe("resolveTrail", () => {
  it("finds the scene of each level, also through a scene that holds itself", () => {
    const { trail, steps, fault } = resolve(["orders", "check", "again"]);
    expect([trail, steps.map(({ scene }) => scene.name), fault]).toEqual([["orders", "check", "again"], ["orders", "check", "orders"], undefined]);
    expect(resolve([])).toEqual({ trail: [], steps: [] });
  });

  it("stops at the first step with no scene, and tells the cause", () => {
    const ends = [["gone"], ["orders", "gone", "check"], ["orders", "lost"], ["orders", "check", "odd"], ["orders", "check", "bad"]].map(resolve);
    expect(ends.map(({ trail, fault }) => [trail, fault?.code])).toEqual([
      [[], "unknown-bubble"],
      [["orders"], "unknown-bubble"],
      [["orders"], "no-scene"],
      [["orders", "check"], "unknown-kind"],
      [["orders", "check"], "failed"],
    ]);
    expect(ends[4]!.fault?.error).toBeInstanceOf(TypeError);
  });
});

describe("findScene", () => {
  it("gives the scene as the source has it now", () => {
    let now: Scene | undefined;
    const sources: BubbleSources<Scene> = { graph: { scene: () => now } };
    expect(findScene(sources, { kind: "graph", id: "a" }).fault?.message).toBe('The source "graph" has no scene "a".');
    now = ROOT;
    expect(findScene(sources, { kind: "graph", id: "a" })).toEqual({ scene: ROOT });
  });
});
