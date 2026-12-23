import type { PictureBox, PictureLabel, PictureRoute } from "@mark1russell7/layout-contract";
import { DARK_TUBE_COLORS, LIGHT_TUBE_COLORS, TUBE_STRENGTH } from "@mark1russell7/visuals";
import { KEPT_GAP, type RecordState } from "@mark1russell7/visuals/graph";
import { describe, expect, it } from "vitest";
import { fakeAdvance } from "./advance.test-util.ts";
import { DONE_OPACITY, FAR_LINE_OPACITY, LONG_LINE, LONG_LINE_OPACITY, screenLength, FAR_RANK, farNameLine, GROUP_LIT_OPACITY, GROUP_NAME_LEAST, GROUP_NAME_LINE, GROUP_OPACITY, GROUP_RADIUS, groupNameLine, INNER_TOPIC_LINE, LIGHT_THREAD_THEME, PANEL_DASH, PANEL_NAME_LINE, PANEL_RADIUS, PROPOSAL_OPACITY, TEXT_ZOOM, threadLooks, TOPIC_LEADER_DASH, TOPIC_LEADER_DOT, TOPIC_LEADER_REACH, TOPIC_NAME_PAD, WAITS_WIDTH, waitsColor, type ThreadLookState, type ThreadTheme } from "./looks.ts";
import { panelId, withPanels } from "./panel.test-util.ts";
import { labelId, threadPicture } from "./picture.ts";
import { sampleThread } from "./sample.ts";
import { flatSample } from "./sample.test-util.ts";
import { GROUP_LOOK, IMAGE_LOOK, isTopicLook, MESSAGE_LOOK, PART_LOOK } from "./sizes.ts";

const thread = threadPicture(flatSample(), fakeAdvance, { timeZone: "UTC" });
const theme = LIGHT_THREAD_THEME;
const near: RecordState = { highlight: 0, focus: "all", zoom: 1, container: false };
const far: RecordState = { ...near, zoom: TEXT_ZOOM / 2 };

let state: ThreadLookState = { thread, proposals: false };
const looks = threadLooks(() => state);
const withState = <T>(next: Partial<ThreadLookState>, read: () => T): T => {
  state = { thread, proposals: false, ...next };
  try {
    return read();
  } finally {
    state = { thread, proposals: false };
  }
};

const box = (id: string): PictureBox => {
  const found = thread.picture.boxes.find((entry) => entry.id === id);
  if (found === undefined) throw new Error(`no box ${id}`);
  return found;
};
const route = (id: string): PictureRoute => {
  const found = thread.picture.routes.find((entry) => entry.id === id);
  if (found === undefined) throw new Error(`no route ${id}`);
  return found;
};
const label = (id: string): PictureLabel => {
  const found = thread.picture.labels.find((entry) => entry.id === id);
  if (found === undefined) throw new Error(`no label ${id}`);
  return found;
};
const labelLook = (id: string, of: string, at: RecordState) => looks.label(label(id), at, theme, { type: "box", id: of, box: box(of) });

describe("the look of a box", () => {
  it("makes a card of a message and of an entry, and a row of a part", () => {
    expect(looks.box(box("m01"), near, theme)).toEqual({ fill: theme.tray, stroke: theme.stroke, width: 1, radius: 9 });
    expect(looks.box(box("e01"), near, theme)).toMatchObject({ fill: theme.surface, stroke: theme.stroke, radius: 9, marks: [] });
    expect(looks.box(box("m01#0"), near, theme)).toEqual({ fill: theme.surface, radius: 6, marks: [] });
  });

  it("shows the state of the topic of a part with a sign at the left end of its row", () => {
    const changed = looks.box(box("m04#1"), near, theme)?.marks;
    const open = looks.box(box("m05#1"), near, theme)?.marks;
    expect(changed).toEqual([{ shape: "dot", x: 6, y: box("m04#1").h / 2, radius: 2.5, color: theme.accent }]);
    expect(open).toEqual([{ shape: "ring", x: 6, y: box("m05#1").h / 2, radius: 2.75, color: theme.open, width: 1.5 }]);
  });

  it("puts the sign of an entry in its text row", () => {
    const first = { id: "touches:e01:water", source: "e01", target: "water", data: { kind: "touches", choice: "e01", state: "proposed", rank: 1 } };
    const next = threadPicture({ ...thread.document, edges: [...(thread.document.edges ?? []), first] }, fakeAdvance, { keep: thread });
    const mark = withState({ thread: next }, () => looks.box(box("e01"), near, theme)?.marks?.[0]);
    expect(mark?.x).toBe(MESSAGE_LOOK.padding + 6);
    expect(mark?.y).toBeGreaterThan(MESSAGE_LOOK.header);
    expect(mark?.y).toBeLessThan(box("e01").h);
  });

  it("makes a pill of a topic, with less color when the topic is done", () => {
    const size = thread.sizes.get("water");
    const radius = size !== undefined && isTopicLook(size.look) ? size.look.radius : undefined;
    expect(looks.box(box("water"), near, theme)).toEqual({ fill: theme.topicFill, radius, opacity: 1, ring: undefined });
    expect(looks.box(box("fence"), near, theme)?.opacity).toBe(DONE_OPACITY);
    // A topic has the same colors at each zoom: in a far view, its pill becomes larger around its name.
    expect(looks.box(box("water"), far, theme)).toEqual(looks.box(box("water"), near, theme));
  });

  it("puts a ring around a topic with a highlight, and around the topic that the page points at", () => {
    const ring = { color: theme.accent, width: 2, gap: 3 };
    expect(looks.box(box("water"), { ...far, highlight: 1 }, theme)).toMatchObject({ fill: theme.topicFill, ring });
    expect(withState({ hint: { topic: "water" } }, () => looks.box(box("water"), near, theme)?.ring)).toEqual(ring);
    expect(withState({ hint: { topic: "water" } }, () => looks.box(box("north"), near, theme)?.ring)).toBeUndefined();
  });

  it("gives the accent to the border of a box with a highlight", () => {
    expect(looks.box(box("m01"), { ...near, highlight: 2 }, theme)).toMatchObject({ stroke: theme.accent, width: 2 });
    expect(looks.box(box("m01#0"), { ...near, highlight: 1 }, theme)).toMatchObject({ stroke: theme.accent, width: 1 });
  });

  it("makes an entry that waits stand out, with all its inside in the color in a far view", () => {
    expect(looks.box(box("e04"), near, theme)).toEqual({ fill: theme.waitsFill, stroke: theme.waits, width: WAITS_WIDTH, radius: 9, marks: [] });
    expect(looks.box(box("e04"), far, theme)).toMatchObject({ fill: theme.waits, stroke: theme.waits, width: WAITS_WIDTH });
    expect(looks.box(box("e04"), { ...near, highlight: 2 }, theme)).toMatchObject({ fill: theme.waitsFill, stroke: theme.accent });
    expect(looks.box(box("e01"), far, theme)).toMatchObject({ fill: theme.surface, stroke: theme.stroke });
  });

  it("uses the colors of a part with no topic and of a row for a theme with no colors of an entry that waits", () => {
    const { waits: _waits, waitsFill: _fill, ...old } = theme;
    expect(waitsColor(old)).toBe(theme.open);
    expect(looks.box(box("e04"), near, old)).toMatchObject({ fill: theme.surface, stroke: theme.open, width: WAITS_WIDTH });
    expect(looks.box(box("e04"), far, old)).toMatchObject({ fill: theme.open });
  });
});

describe("the image of an entry", () => {
  const src = "/pictures/plan.png";
  const boxes = thread.document.boxes.map((entry) => (entry.id === "e03" || entry.id === "e04" ? { ...entry, data: { ...entry.data, image: src } } : entry));
  const pictured = threadPicture({ ...thread.document, boxes }, fakeAdvance, { timeZone: "UTC" });
  const picturedLooks = threadLooks(() => ({ thread: pictured, proposals: false }));
  const card = (id: string): PictureBox => {
    const found = pictured.picture.boxes.find((entry) => entry.id === id);
    if (found === undefined) throw new Error(`no box ${id}`);
    return found;
  };

  it("shows the image between the header and the text of the card, in the width of the row", () => {
    const image = picturedLooks.box(card("e03"), near, theme)?.image;
    expect(image).toMatchObject({ src, w: PART_LOOK.width, h: IMAGE_LOOK.height, fit: "cover", alignY: 0, radius: IMAGE_LOOK.radius, fill: theme.quiet });
    expect(image?.x).toBeCloseTo(MESSAGE_LOOK.padding, 6);
    expect(image?.y).toBeGreaterThanOrEqual(MESSAGE_LOOK.header - 1e-6);
    // The text of the entry is below the image.
    const text = pictured.picture.labels.find((entry) => entry.id === labelId("text", "e03"));
    expect(text?.y).toBeGreaterThanOrEqual(card("e03").y + (image?.y ?? 0) + IMAGE_LOOK.height + IMAGE_LOOK.gap - 1e-6);
    expect((text?.y ?? 0) + (text?.h ?? 0)).toBeLessThanOrEqual(card("e03").y + card("e03").h);
  });

  it("keeps the image in a far view, and gives none in a view too far for it", () => {
    expect(picturedLooks.box(card("e03"), far, theme)?.image).toMatchObject({ src });
    const least = IMAGE_LOOK.least / IMAGE_LOOK.height;
    expect(picturedLooks.box(card("e03"), { ...near, zoom: least * 1.1 }, theme)?.image).toMatchObject({ src });
    expect(picturedLooks.box(card("e03"), { ...near, zoom: least * 0.9 }, theme)?.image).toBeUndefined();
  });

  it("keeps the colors of an entry that waits, and gives no image to an entry with no address", () => {
    expect(picturedLooks.box(card("e04"), near, theme)).toMatchObject({ fill: theme.waitsFill, stroke: theme.waits, image: { src } });
    expect(picturedLooks.box(card("e04"), far, theme)).toMatchObject({ fill: theme.waits, image: { src } });
    expect(picturedLooks.box(card("e01"), near, theme)?.image).toBeUndefined();
    expect(looks.box(box("e03"), near, theme)?.image).toBeUndefined();
  });

  it("puts the sign of an entry in its text row, below the image", () => {
    const first = { id: "touches:e03:water", source: "e03", target: "water", data: { kind: "touches", choice: "e03", state: "proposed", rank: 1 } };
    const next = threadPicture({ ...pictured.document, edges: [...(pictured.document.edges ?? []).filter((edge) => edge.source !== "e03"), first] }, fakeAdvance, { keep: pictured });
    const nextLooks = threadLooks(() => ({ thread: next, proposals: false }));
    const found = next.picture.boxes.find((entry) => entry.id === "e03");
    const look = found === undefined ? undefined : nextLooks.box(found, near, theme);
    expect(look?.marks).toHaveLength(1);
    expect(look?.marks?.[0]?.y).toBeGreaterThan((look?.image?.y ?? 0) + IMAGE_LOOK.height);
    expect(look?.marks?.[0]?.y).toBeLessThan(found?.h ?? 0);
  });
});

describe("the look of a route", () => {
  it("shows a chosen topic, a reply and a relation", () => {
    expect(looks.route(route("touches:m01#0:water"), near, theme)).toEqual({ stroke: theme.edge, width: 1.25, start: { shape: "dot", size: 2.75 } });
    expect(looks.route(route("reply:m01:m02"), near, theme)).toEqual({ stroke: theme.edgeStrong, width: 1.5, end: { shape: "arrow", size: 7 } });
    expect(looks.route(route("relates:trench:water"), near, theme)).toEqual({ stroke: theme.edge, width: 1.5, dash: [1, 5], end: { shape: "arrow", size: 6 } });
    expect(looks.route(route("relates:fence:trench"), near, theme)?.end).toBeUndefined();
  });

  it("makes the line of a chosen topic thin and light in a far view, and keeps the accent of a highlight", () => {
    const chosen = route("touches:m01#0:water");
    expect(looks.route(chosen, far, theme)).toEqual({ stroke: theme.edge, width: 1, opacity: FAR_LINE_OPACITY });
    expect(looks.route(chosen, { ...far, highlight: 1 }, theme)).toEqual({ stroke: theme.accent, width: 2, start: { shape: "dot", size: 2.75 } });
    expect(looks.route(route("reply:m01:m02"), far, theme)).toEqual(looks.route(route("reply:m01:m02"), near, theme));
  });

  it("makes a long line of a chosen topic faint in a near view, until its part is lit", () => {
    const chosen = route("touches:m01#0:water");
    const span = screenLength(chosen, 1);
    expect(span).toBeGreaterThan(0);
    // A zoom that makes the line just longer than LONG_LINE on the screen, and one that keeps it just shorter. Both are near views.
    const long = { ...near, zoom: Math.max(TEXT_ZOOM, (LONG_LINE * 1.1) / span) };
    const short = { ...near, zoom: TEXT_ZOOM };
    expect(screenLength(chosen, long.zoom)).toBeGreaterThan(LONG_LINE);
    expect(looks.route(chosen, long, theme)).toEqual({ stroke: theme.edge, width: 1, opacity: LONG_LINE_OPACITY, start: { shape: "dot", size: 2.75 } });
    if (screenLength(chosen, short.zoom) <= LONG_LINE) expect(looks.route(chosen, short, theme)?.opacity).toBeUndefined();
    expect(looks.route(chosen, { ...long, highlight: 1 }, theme)).toMatchObject({ stroke: theme.accent, width: 2 });
    expect(looks.route(chosen, { ...long, focus: "in" }, theme)).toMatchObject({ stroke: theme.accent, width: 2 });
    // A reply keeps its look at each length.
    expect(looks.route(route("reply:m01:m02"), long, theme)).toEqual(looks.route(route("reply:m01:m02"), near, theme));
  });

  it("measures a route on the screen by the longer side of its path", () => {
    const flat: PictureRoute = { id: "flat", source: "a", target: "b", path: [{ kind: "move", to: { x: 0, y: 0 } }, { kind: "line", to: { x: 300, y: 40 } }] };
    expect(screenLength(flat, 2)).toBe(600);
    expect(screenLength({ ...flat, path: [] }, 2)).toBe(0);
  });

  it("hides a proposal until a person shows each proposal or selects its part", () => {
    const proposal = route("touches:m01#0:north");
    expect(looks.route(proposal, near, theme)).toBeUndefined();
    expect(withState({ proposals: true }, () => looks.route(proposal, near, theme))).toEqual({ stroke: theme.edge, width: 1.25, dash: [5, 5], opacity: PROPOSAL_OPACITY });
    expect(withState({ part: "m01#0" }, () => looks.route(proposal, near, theme))?.opacity).toBe(1);
    expect(withState({ part: "m01#1" }, () => looks.route(proposal, near, theme))).toBeUndefined();
  });

  it("gives the accent to a route of the focus, a route with a highlight and the route that the page points at", () => {
    const chosen = route("touches:m01#0:water");
    const lit = { stroke: theme.accent, width: 2 };
    expect(looks.route(chosen, { ...near, focus: "in" }, theme)).toMatchObject(lit);
    expect(looks.route(chosen, { ...near, highlight: 1 }, theme)).toMatchObject(lit);
    expect(withState({ hint: { topic: "water", edge: chosen.id } }, () => looks.route(chosen, near, theme))).toMatchObject(lit);
    expect(looks.route(chosen, { ...near, focus: "beside" }, theme)?.stroke).toBe(theme.edge);
  });

  it("gives no look to a part edge and to a refused proposal", () => {
    const base = { id: "x", source: "m01", target: "m01#0", path: [] };
    expect(looks.route({ ...base, data: { kind: "part" } }, near, theme)).toBeUndefined();
    expect(withState({ proposals: true }, () => looks.route({ ...base, data: { kind: "touches", state: "refused" } }, near, theme))).toBeUndefined();
  });
});

describe("the look of a panel", () => {
  const id = panelId("m10#0");
  const withPanel = threadPicture(withPanels(flatSample(), "m10#0"), fakeAdvance, { timeZone: "UTC" });
  const panelLooks = threadLooks(() => ({ thread: withPanel, proposals: false }));
  const found = <T>(record: T | undefined): T => {
    if (record === undefined) throw new Error("no record of the panel");
    return record;
  };
  const panel = found(withPanel.picture.boxes.find((entry) => entry.id === id));
  const line = found(withPanel.picture.routes.find((entry) => entry.target === id));
  const name = found(withPanel.picture.labels.find((entry) => entry.box === id));

  it("makes an empty card of a panel, with a strong border and the accent of a highlight", () => {
    expect(panelLooks.box(panel, near, theme)).toEqual({ fill: theme.surface, stroke: theme.edgeStrong, width: 1, radius: PANEL_RADIUS });
    expect(panelLooks.box(panel, far, theme)).toEqual({ fill: theme.surface, stroke: theme.edgeStrong, width: 1, radius: PANEL_RADIUS });
    expect(panelLooks.box(panel, { ...near, highlight: 2 }, theme)).toEqual({ fill: theme.surface, stroke: theme.accent, width: 2, radius: PANEL_RADIUS });
  });

  it("makes a line of short dashes of the edge of a panel, in each view and with no proposal shown", () => {
    const dashes = { stroke: theme.edgeStrong, width: 1.25, dash: PANEL_DASH };
    expect(panelLooks.route(line, near, theme)).toEqual(dashes);
    expect(panelLooks.route(line, far, theme)).toEqual(dashes);
    expect(panelLooks.route(line, { ...near, highlight: 1 }, theme)).toEqual({ stroke: theme.accent, width: 2, dash: PANEL_DASH });
    // An edge of a different kind with a panel at an end is a line of a panel also.
    expect(panelLooks.route({ ...line, data: { kind: "relates" } }, near, theme)).toEqual(dashes);
  });

  it("shows the name of a panel only in a far view, where the content of the page is not visible", () => {
    const of = { type: "box", id, box: panel } as const;
    expect(panelLooks.label(name, near, theme, of)).toBeUndefined();
    expect(panelLooks.label(name, far, theme, of)).toEqual({ color: theme.text, halo: theme.surface, least: PANEL_NAME_LINE, rank: FAR_RANK.group, clear: true });
  });
});

describe("the look of a label", () => {
  it("shows the text of a near view", () => {
    expect(labelLook(labelId("text", "m01#0"), "m01#0", near)).toEqual({ color: theme.text });
    expect(labelLook(labelId("date", "m01"), "m01", near)).toEqual({ color: theme.muted });
    expect(labelLook(labelId("text", "water"), "water", near)).toEqual({ color: theme.topicText });
    expect(labelLook(labelId("count", "water"), "water", near)).toEqual({ color: theme.topicText, opacity: 0.72 });
  });

  it("tells who an entry waits on in a near view only, in the color of that entry", () => {
    expect(labelLook(labelId("waits", "e04"), "e04", near)).toEqual({ color: theme.waits });
    expect(labelLook(labelId("waits", "e04"), "e04", far)).toBeUndefined();
  });

  it("makes bars of the text of a part in a far view, and no paint of a very small text", () => {
    expect(labelLook(labelId("text", "m01#0"), "m01#0", far)).toEqual({ color: theme.quiet, as: "bars" });
    expect(labelLook(labelId("text", "m01#0"), "m01#0", { ...near, zoom: 0.1 })).toBeUndefined();
    expect(labelLook(labelId("date", "m01"), "m01", far)).toBeUndefined();
  });

  it("names the topics first in a far view, and no name covers a box of a different record", () => {
    expect(FAR_RANK.topic).toBeGreaterThan(FAR_RANK.group);
    for (const id of ["trench", "water"]) expect(labelLook(labelId("text", id), id, far)).toMatchObject({ clear: true });
  });

  it("gives the line from a name to its topic dashes and a dot, and no route has the two together", () => {
    const leader = labelLook(labelId("text", "trench"), "trench", far)?.leader;
    expect(leader?.dash?.length).toBeGreaterThan(0);
    expect(leader?.dot).toBeGreaterThan(0);
    const looks = threadLooks(() => ({ thread, proposals: true }));
    for (const route of thread.picture.routes) {
      const look = looks.route(route, { highlight: 0, focus: "all", zoom: 0.2, container: false }, theme);
      if (look === undefined) continue;
      expect(look.dash).not.toEqual(leader?.dash);
      expect(look.dash !== undefined && (look.start?.shape === "dot" || look.end?.shape === "dot")).toBe(false);
    }
  });

  it("keeps the name of a topic in its pill, at a height that a person reads in a far view", () => {
    const size = thread.sizes.get("trench");
    const least = farNameLine(size !== undefined && isTopicLook(size.look) ? size.look.size : 0);
    // The pill becomes larger around the name, so the name has the color of the text of a topic.
    const leader = { color: theme.muted, reach: TOPIC_LEADER_REACH, dash: TOPIC_LEADER_DASH, dot: TOPIC_LEADER_DOT };
    expect(labelLook(labelId("text", "trench"), "trench", far)).toEqual({ color: theme.topicText, least, boxed: TOPIC_NAME_PAD, rank: FAR_RANK.topic, clear: true, leader, onTop: false });
    // The ring of the pill shows a highlight, and the pill of a topic that is done has less color.
    // A name with no free place shows on top for a highlight, and for the row of the card that points at the topic.
    expect(labelLook(labelId("text", "trench"), "trench", { ...far, highlight: 1 })).toEqual({ ...labelLook(labelId("text", "trench"), "trench", far), onTop: true });
    expect(withState({ hint: { topic: "trench" } }, () => labelLook(labelId("text", "trench"), "trench", far))).toHaveProperty("onTop", true);
    expect(withState({ hint: { topic: "fence" } }, () => labelLook(labelId("text", "trench"), "trench", far))).toHaveProperty("onTop", false);
    expect(labelLook(labelId("text", "fence"), "fence", far)).not.toHaveProperty("opacity");
    expect(labelLook(labelId("count", "trench"), "trench", far)).toBeUndefined();
    expect(farNameLine(24)).toBeGreaterThan(farNameLine(15));
  });
});

describe("the look of a group", () => {
  const source = sampleThread();
  const nested = threadPicture(source, fakeAdvance, { timeZone: "UTC" });
  const lit: RecordState = { ...near, highlight: 1 };
  const looksOf = (picture: typeof nested, colors: ThreadTheme = theme) => {
    const made = threadLooks(() => ({ thread: picture, proposals: false }));
    const boxOf = (id: string): PictureBox => {
      const found = picture.picture.boxes.find((entry) => entry.id === id);
      if (found === undefined) throw new Error(`no box ${id}`);
      return found;
    };
    return {
      box: (id: string, at: RecordState) => made.box(boxOf(id), at, colors),
      label: (role: "text" | "count" | "sign" | "issue", id: string, at: RecordState) => {
        const found = picture.picture.labels.find((entry) => entry.id === labelId(role, id));
        if (found === undefined) throw new Error(`no label ${role} of ${id}`);
        return made.label(found, at, colors, { type: "box", id, box: boxOf(id) });
      },
    };
  };
  const group = looksOf(nested);

  it("is a frame that lets the page show through it, darker with the pointer on it", () => {
    expect(group.box("water", { ...near, container: true })).toEqual({ fill: theme.quiet, stroke: theme.muted, width: 1, radius: GROUP_RADIUS, opacity: GROUP_OPACITY });
    expect(group.box("t01", near)).toEqual(group.box("water", near));
    expect(group.box("water", lit)).toEqual({ fill: theme.quiet, stroke: theme.accent, width: 2, radius: GROUP_RADIUS, opacity: GROUP_LIT_OPACITY });
    expect(GROUP_LIT_OPACITY).toBeGreaterThan(GROUP_OPACITY);
  });

  it("shows the count of a topic with boxes in it in a near view only", () => {
    expect(group.label("count", "trench", near)).toEqual({ color: theme.muted });
    expect(group.label("count", "trench", far)).toBeUndefined();
  });

  it("keeps the look of a topic and of an entry in a group", () => {
    expect(group.box("rota", near)).toMatchObject({ fill: theme.topicFill });
    expect(group.box("e01", near)).toMatchObject({ fill: theme.surface, stroke: theme.stroke, radius: 9 });
  });

  it("keeps a smaller name for a topic in a group, in a far view", () => {
    const leader = { color: theme.muted, reach: TOPIC_LEADER_REACH, dash: TOPIC_LEADER_DASH, dot: TOPIC_LEADER_DOT };
    expect(group.label("text", "rota", far)).toEqual({ color: theme.topicText, least: INNER_TOPIC_LINE, boxed: TOPIC_NAME_PAD, rank: FAR_RANK.topic, clear: true, leader, onTop: false });
    expect(INNER_TOPIC_LINE).toBeLessThan(farNameLine(15));
  });

  it("keeps the name of a group in a far view, larger for a group at the top", () => {
    expect(group.label("text", "water", near)).toEqual({ color: theme.text });
    expect(group.label("text", "water", lit)).toEqual({ color: theme.accent });
    expect(group.label("text", "water", far)).toEqual({ color: theme.text, halo: theme.background, least: groupNameLine(far.zoom, true), rank: FAR_RANK.group, clear: true });
    expect(group.label("text", "trench", far)).toEqual({ color: theme.text, halo: theme.background, least: groupNameLine(far.zoom, false), rank: FAR_RANK.group, clear: true });
    expect(GROUP_NAME_LINE.top).toBeGreaterThan(GROUP_NAME_LINE.inner);
  });

  it("gives the name of a group the color and the glow of a title, and leaves each other text plain", () => {
    const glowing = looksOf(nested, { ...theme, tube: { strength: TUBE_STRENGTH, colors: DARK_TUBE_COLORS } });
    const glow = { color: DARK_TUBE_COLORS.cyan.line, strength: TUBE_STRENGTH };
    expect(glowing.label("text", "water", near)).toEqual({ color: DARK_TUBE_COLORS.cyan.title, glow });
    expect(glowing.label("text", "water", far)).toMatchObject({ color: DARK_TUBE_COLORS.cyan.title, halo: theme.background, glow });
    expect(glowing.label("text", "water", lit)).toEqual({ color: theme.accent, glow: { ...glow, color: theme.accent } });
    for (const [role, id] of [["count", "trench"], ["text", "rota"], ["text", "e01"]] as const) expect(glowing.label(role, id, near)?.glow).toBeUndefined();
  });

  it("gives the name of a group the height of its header on the screen, between the two limits", () => {
    // At the zoom where a far view starts, the header has room for the largest name.
    expect(groupNameLine(TEXT_ZOOM, true)).toBe(GROUP_NAME_LINE.top);
    expect(groupNameLine(TEXT_ZOOM, false)).toBe(GROUP_NAME_LINE.inner);
    expect(groupNameLine(0.62, true)).toBeCloseTo(GROUP_LOOK.header * 0.62 - KEPT_GAP - 1);
    expect(groupNameLine(0.62, false)).toBe(Math.min(GROUP_NAME_LINE.inner, groupNameLine(0.62, true)));
    expect(groupNameLine(0.1, true)).toBe(GROUP_NAME_LEAST);
    expect(groupNameLine(0.1, false)).toBe(GROUP_NAME_LEAST);
  });

  it("gives a group and a group in it room for their two names, down to the smallest name", () => {
    // The names of a group and of a group in it are one header apart. The stage keeps `KEPT_GAP` between two names.
    // Below the zoom of the smallest name, the stage shows the name of the larger group only.
    const lowest = (GROUP_NAME_LEAST + KEPT_GAP + 1) / GROUP_LOOK.header;
    for (const zoom of [0.69, 0.6, 0.57, lowest]) {
      const apart = GROUP_LOOK.header * zoom;
      expect((groupNameLine(zoom, true) + groupNameLine(zoom, false)) / 2 + KEPT_GAP, String(zoom)).toBeLessThanOrEqual(apart);
      expect(groupNameLine(zoom, false) + KEPT_GAP, String(zoom)).toBeLessThanOrEqual(apart);
    }
  });

  it("gives the finding of a group the color of a sign that asks for work, and hides it in a far view", () => {
    const boxes = source.boxes.map((entry) => (entry.id === "water" ? { ...entry, data: { ...entry.data, layout: "spiral" } } : entry));
    const bad = looksOf(threadPicture({ ...source, boxes }, fakeAdvance, { timeZone: "UTC" }));
    for (const role of ["sign", "issue"] as const) {
      expect(bad.label(role, "water", near)).toEqual({ color: theme.open });
      expect(bad.label(role, "water", far)).toBeUndefined();
    }
    expect(bad.label("text", "water", near)).toEqual({ color: theme.text });
  });
});

describe("the tube look", () => {
  const dark = { ...theme, tube: { strength: TUBE_STRENGTH, colors: DARK_TUBE_COLORS } };
  const light = { ...theme, tube: { strength: 0, colors: LIGHT_TUBE_COLORS } };
  const kinds = [...new Map(thread.picture.routes.map((item) => [String(item.data?.["kind"]), item])).values()];
  /** This function gives a route of the sample with live work. */
  const alive = (item: PictureRoute): PictureRoute => ({ ...item, data: { ...item.data, live: true } });

  it("keeps the dashes, the arrow and the width of each kind of line", () => {
    expect(kinds.length).toBeGreaterThan(1);
    for (const item of kinds) {
      const plain = looks.route(item, near, theme);
      const glowing = looks.route(item, near, dark);
      if (plain === undefined || glowing === undefined) {
        expect(glowing).toEqual(plain);
        continue;
      }
      const { tube, stroke, ...others } = glowing;
      const { stroke: before, ...same } = plain;
      expect(others).toEqual(same);
      expect(tube?.strength).toBe(TUBE_STRENGTH);
      expect(stroke).not.toBe(before);
      expect(Object.values(DARK_TUBE_COLORS).map((color) => color.line)).toContain(stroke);
    }
  });

  it("gives a light page the colors with no halo", () => {
    for (const item of kinds) {
      const look = looks.route(item, near, light);
      expect(look?.tube).toBeUndefined();
      if (look !== undefined) expect(Object.values(LIGHT_TUBE_COLORS).map((color) => color.line)).toContain(look.stroke);
    }
  });

  it("uses one layer of the halo for a line of a far view, and each layer for a lit line", () => {
    const [item] = thread.picture.routes.filter((entry) => looks.route(entry, far, dark) !== undefined);
    if (item === undefined) throw new Error("The sample has no line.");
    expect(looks.route(item, far, dark)?.tube?.halos).toBe(1);
    expect(looks.route(item, { ...far, highlight: 1 }, dark)).toMatchObject({ stroke: theme.accent, tube: { halos: 3 } });
  });

  it("moves a current only on a line with live work, and not on a proposal", () => {
    const [item] = thread.picture.routes.filter((entry) => looks.route(entry, near, dark) !== undefined && entry.data?.["state"] !== "proposed");
    if (item === undefined) throw new Error("The sample has no line.");
    expect(looks.route(item, near, dark)?.current).toBeUndefined();
    expect(looks.route(alive(item), near, dark)?.current).toMatchObject({ color: "#ffffff" });
    expect(looks.route(alive(item), far, dark)?.opacity).toBe(1);
    // A page that does not ask for the look has no current, so its pictures do not move.
    expect(looks.route(alive(item), near, theme)).toEqual(looks.route(item, near, theme));
    const proposal = { ...item, data: { kind: "touches", state: "proposed", live: true } };
    expect(withState({ proposals: true }, () => looks.route(proposal, near, dark)?.current)).toBeUndefined();
  });
});
