import type { LayoutEdge, PictureRoute } from "@mark1russell7/layout-contract";
import type { RecordState } from "@mark1russell7/visuals/graph";
import { describe, expect, it } from "vitest";
import { fakeAdvance } from "./advance.test-util.ts";
import { cardOf, chooseTopic, MOST_CHOICES } from "./card.ts";
import { choicesOf, isChosen, isLinked, isSpring, partStates, topicCounts, type ThreadDocument } from "./document.ts";
import { FAR_LINE_OPACITY, LIGHT_THREAD_THEME, LINK_DASH, LONG_LINE_OPACITY, TEXT_ZOOM, threadLooks } from "./looks.ts";
import { threadPicture } from "./picture.ts";

const touch = (source: string, target: string, data: Readonly<Record<string, unknown>>): LayoutEdge => ({ id: `touches:${source}:${target}`, source, target, data: { kind: "touches", choice: source, ...data } });

/** One entry with a home, two links and four proposals, and one entry with only a link. */
const EDGES: readonly LayoutEdge[] = [
  touch("e1", "c", { state: "linked" }),
  touch("e1", "a", { state: "chosen", by: "Ana" }),
  touch("e1", "b", { state: "linked" }),
  ...["p1", "p2", "p3", "p4"].map((topic, at) => touch("e1", topic, { state: "proposed", rank: at + 1 })),
  touch("e2", "a", { state: "linked" }),
];
const DOCUMENT: ThreadDocument = {
  id: "links",
  boxes: [...["a", "b", "c", "p1", "p2", "p3", "p4"].map((id) => ({ id, data: { kinds: ["topic"], label: id } })), ...["e1", "e2"].map((id) => ({ id, data: { kinds: ["entry"], label: id } }))],
  edges: EDGES,
};
const thread = threadPicture(DOCUMENT, fakeAdvance);

describe("a linked topic", () => {
  it("is not the home of an entry, and it pulls no box", () => {
    const link = EDGES[0]!;
    expect([isLinked(link), isChosen(link), isSpring(link)]).toEqual([true, false, false]);
    expect(isLinked({ data: { kind: "relates", state: "linked" } })).toBe(false);
    expect([...topicCounts(EDGES)]).toEqual([["a", 1]]);
    // An entry with only a link has no proposal, so it has no sign that asks for a choice.
    expect([...partStates(EDGES)]).toEqual([["e1", "changed"]]);
  });

  it("comes after the home and the proposals in the list of an entry, and the limit of the proposals does not hide it", () => {
    expect(choicesOf(EDGES, "e1").map((choice) => [choice.target, choice.chosen, choice.linked])).toEqual([
      ["a", true, false],
      ["p1", false, false],
      ["p2", false, false],
      ["p3", false, false],
      ["p4", false, false],
      ["c", false, true],
      ["b", false, true],
    ]);
    const choices = cardOf(thread, "e1")?.choices ?? [];
    expect(choices.map((choice) => choice.id)).toEqual(["a", "p1", "p2", "p3", "c", "b"]);
    expect(choices.filter((choice) => !choice.chosen && !choice.linked)).toHaveLength(MOST_CHOICES);
  });

  it("stays linked after a person gives the entry a different home", () => {
    const next = chooseTopic(DOCUMENT, { choice: "e1", target: "p1" }).edges ?? [];
    expect(next.filter(isChosen).map((edge) => edge.target)).toEqual(["p1"]);
    expect(next.filter((edge) => isLinked(edge) && edge.source === "e1").map((edge) => edge.target)).toEqual(["c", "b"]);
    // A linked topic that becomes the home is not a link after that.
    const home = chooseTopic(DOCUMENT, { choice: "e1", target: "b" }).edges ?? [];
    expect(home.filter(isChosen).map((edge) => edge.target)).toEqual(["b"]);
    expect(home.filter((edge) => isLinked(edge) && edge.source === "e1").map((edge) => edge.target)).toEqual(["c"]);
  });

  it("has a thin line of dashes with no dot, and the line to the home has a dot and no dashes", () => {
    const theme = LIGHT_THREAD_THEME;
    const looks = threadLooks(() => ({ thread, proposals: false }));
    const near: RecordState = { highlight: 0, focus: "all", zoom: 1, container: false };
    /** A short line, so the length of a route in this picture has no effect. */
    const line = (id: string, w = 100): PictureRoute => {
      const found = thread.picture.routes.find((route) => route.id === id);
      if (found === undefined) throw new Error(`no route ${id}`);
      return { ...found, path: [{ kind: "move", to: { x: 0, y: 0 } }, { kind: "line", to: { x: w, y: 0 } }] };
    };
    const link = line("touches:e1:b");
    expect(looks.route(link, near, theme)).toEqual({ stroke: theme.edge, width: 1, dash: LINK_DASH, opacity: 1 });
    expect(looks.route(link, { ...near, zoom: TEXT_ZOOM / 2 }, theme)).toMatchObject({ dash: LINK_DASH, opacity: FAR_LINE_OPACITY });
    expect(looks.route(line("touches:e1:b", 2000), near, theme)).toMatchObject({ dash: LINK_DASH, opacity: LONG_LINE_OPACITY });
    expect(looks.route(link, { ...near, highlight: 2 }, theme)).toEqual({ stroke: theme.accent, width: 2, dash: LINK_DASH, opacity: 1 });
    const home = looks.route(line("touches:e1:a"), near, theme);
    expect(home).toMatchObject({ width: 1.25, start: { shape: "dot" } });
    expect(home).not.toHaveProperty("dash");
  });
});
