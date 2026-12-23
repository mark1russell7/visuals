import { pathBounds, type PictureBox, type PictureLabel, type PictureRoute } from "@mark1russell7/layout-contract";
import { KEPT_GAP, type BoxImage, type BoxLook, type BoxMark, type LabelLook, type PictureLooks, type RouteLook } from "@mark1russell7/visuals/graph";
import type { TubeColor, TubeHue } from "@mark1russell7/visuals";
import { choiceOf, edgeKind, edgeState, hasLandmarkRole, imageOf, isDone, isLinked, isLive, isProposal, relationOf, waitsOf } from "./document.ts";
import { isPanelLine, type ThreadPicture } from "./picture.ts";
import { entryImage, entryRow } from "./place.ts";
import { GROUP_LOOK, IMAGE_LOOK, isTopicLook, MESSAGE_LOOK, type LeafSize } from "./sizes.ts";

/** The tube look of the lines and the titles of a thread picture. */
export interface ThreadTube {
  /** The strength of the glow, from 0 to 1. A light page gives 0: the lines and the titles then have their colors and no halo. */
  readonly strength: number;
  /** The colors, for example `DARK_TUBE_COLORS`. */
  readonly colors: Readonly<Record<TubeHue, TubeColor>>;
}

/** The colors of a thread picture. */
export interface ThreadTheme {
  /** The color of the page behind the picture. */
  readonly background: string;
  /** The inside of a row: a part, or an entry. */
  readonly surface: string;
  /** The inside of the card of a message, behind its rows. */
  readonly tray: string;
  /** The border of a card. */
  readonly stroke: string;
  readonly text: string;
  /** The text of a date and of a tag. */
  readonly muted: string;
  /** The line of a chosen topic, of a proposal and of a relation. */
  readonly edge: string;
  /** The line of a reply. */
  readonly edgeStrong: string;
  /** The selection, the record below the pointer and the sign of a part with a topic that is not the first proposal. */
  readonly accent: string;
  /** The inside of a topic. */
  readonly topicFill: string;
  /** The text of a topic. */
  readonly topicText: string;
  /** The sign of a part with proposals and no topic. */
  readonly open: string;
  /** The bars of a text that is too small to read. */
  readonly quiet: string;
  /** The border and the text of an entry that waits, and its inside in a far view. The default is the color `open`. */
  readonly waits?: string | undefined;
  /** The inside of an entry that waits, in a near view. The default is the color `surface`. */
  readonly waitsFill?: string | undefined;
  /** The tube look of the lines and the titles. With no value, each line is a plain line. */
  readonly tube?: ThreadTube | undefined;
}

/** The colors of a thread picture on a light page. */
export const LIGHT_THREAD_THEME: ThreadTheme = {
  background: "#f5f6f9",
  surface: "#ffffff",
  tray: "#e9ecf3",
  stroke: "#c3c9d6",
  text: "#151c2e",
  muted: "#5f6880",
  edge: "#a9b0c2",
  edgeStrong: "#5f6880",
  accent: "#2346c4",
  topicFill: "#1c2540",
  topicText: "#ffffff",
  open: "#a55a00",
  quiet: "#d3d8e3",
  waits: "#b0235f",
  waitsFill: "#fdeef4",
};

/** The colors of a thread picture on a dark page. */
export const DARK_THREAD_THEME: ThreadTheme = {
  background: "#0e1220",
  surface: "#171d30",
  tray: "#1f2640",
  stroke: "#3a4365",
  text: "#e6e9f3",
  muted: "#949cb3",
  edge: "#4d5779",
  edgeStrong: "#949cb3",
  accent: "#93abff",
  topicFill: "#dfe4f3",
  topicText: "#0e1220",
  open: "#f0b45a",
  quiet: "#2f3855",
  waits: "#f783ac",
  waitsFill: "#3a1c2f",
};

/** The zoom at which a person reads the text of a part. Below it, the text of a part is a row of bars, and the name of a topic keeps its height. */
export const TEXT_ZOOM = 0.7;

/** The smallest height on the screen of a bar of text, in CSS pixels. A smaller text has no paint. */
const SMALLEST_BAR = 2.5;

/** The share of its color that a topic keeps when it is done. */
export const DONE_OPACITY = 0.45;

/** The share of its color that a proposal keeps when a person shows each proposal. */
export const PROPOSAL_OPACITY = 0.55;

/** The share of its color that the line of a chosen topic keeps in a far view. A far view has many lines, so each line is light. */
export const FAR_LINE_OPACITY = 0.6;

/**
 * The length on the screen, in CSS pixels, above which the line of a chosen topic is long in a near view.
 * A long line goes to a topic far from its part, and many of them cross the picture. The value is about the width of two cards.
 */
export const LONG_LINE = 480;

/** The share of its color that a long line of a chosen topic keeps in a near view. A selection or a pointer on its part lights it. */
export const LONG_LINE_OPACITY = 0.22;

/** This function gives the length of a route on the screen at a zoom, in CSS pixels. It is the longer side of the bounds of its path. */
export function screenLength(route: PictureRoute, zoom: number): number {
  if (route.path.length === 0) return 0;
  const bounds = pathBounds(route.path);
  return Math.max(bounds.w, bounds.h) * zoom;
}

/** The width of the border of an entry that waits. */
export const WAITS_WIDTH = 2;

/** The radius of the corners of a panel. */
export const PANEL_RADIUS = 10;

/** The dashes of the line from an entry to a linked topic: longer than the dashes of a proposal, and a thinner line. */
export const LINK_DASH: readonly number[] = [8, 4];

/** The dashes of the line from a box to its panel. */
export const PANEL_DASH: readonly number[] = [3, 4];

/**
 * The ranks of the names in a far view. A name with a higher rank has the first choice of a place.
 * Thus a far view names the topics first, and a nearer view has room for the names of the groups and the panels too.
 * No name covers a box with no child of a different record, so a name with no free place waits for a nearer view.
 */
export const FAR_RANK = { topic: 2, group: 1 } as const;

/** The height on the screen of the name of a panel in a far view. */
export const PANEL_NAME_LINE = 15;

/** The radius of the corners of the frame of a group. */
export const GROUP_RADIUS = 12;

/** The share of its color that the frame of a group has. The page shows through the frame, so a frame in a frame is darker. */
export const GROUP_OPACITY = 0.35;

/** The share of its color that the frame of a group has below the pointer and when it is selected. */
export const GROUP_LIT_OPACITY = 0.6;

/** The largest height on the screen of the name of a group in a far view. `top` is for a group at the top, and `inner` for a group in a group. */
export const GROUP_NAME_LINE = { top: 20, inner: 16 } as const;

/** The smallest height on the screen of the name of a group in a far view: a line with letters of 10 CSS pixels. */
export const GROUP_NAME_LEAST = 14;

/**
 * This function gives the height on the screen of the name of a group in a far view. `top` is true for a group with no group around it.
 *
 * - The name gets the height of its header on the screen, less the gap between two names. Thus a group and a group in it show their names together.
 * - The name is not higher than `GROUP_NAME_LINE`, and not lower than `GROUP_NAME_LEAST`.
 * - In a view with no room for the two names, the stage shows the name of the larger group.
 */
export function groupNameLine(zoom: number, top: boolean): number {
  const most = top ? GROUP_NAME_LINE.top : GROUP_NAME_LINE.inner;
  // The stage keeps `KEPT_GAP` between two names. One more pixel is the tolerance for the sums of floats.
  const room = GROUP_LOOK.header * zoom - KEPT_GAP - 1;
  return Math.min(most, Math.max(GROUP_NAME_LEAST, room));
}

/** This function gives the color of an entry that waits: the color `waits` of a theme, or its color `open`. */
export function waitsColor(theme: ThreadTheme): string {
  return theme.waits ?? theme.open;
}

/** The width of the dashes of a current divided by the width of its line. With a halo, the dash is narrow, because a wide pale dash hides the color. */
const CURRENT_WIDTH = { tube: 1.6, plain: 3.2 } as const;

/** This function gives the color of the tube of a line by its kind. The dashes and the arrows of the kinds stay, so the color is not the only sign. */
export function tubeHue(kind: string | undefined): TubeHue {
  return kind === "touches" ? "cyan" : kind === "reply" ? "pink" : "amber";
}

/**
 * This function gives the look of a line with the tube look of a theme. A lit line keeps the accent.
 *
 * - A far view and a light line have only one layer of the halo, because such a view has many lines.
 * - A line with live work has a current, and it keeps all of its color at each zoom.
 */
function tubeLook(look: RouteLook, route: PictureRoute, lit: boolean, zoom: number, theme: ThreadTheme): RouteLook {
  const { tube } = theme;
  if (tube === undefined) return look;
  const live = isLive(route);
  const stroke = lit ? look.stroke : tube.colors[tubeHue(edgeKind(route))].line;
  const quiet = !lit && !live && (zoom < TEXT_ZOOM || (look.opacity ?? 1) < 1);
  const glows = tube.strength > 0;
  const width = look.width ?? 1.25;
  return {
    ...look,
    stroke,
    ...(live ? { opacity: 1, current: { color: glows ? "#ffffff" : stroke, width: width * (glows ? CURRENT_WIDTH.tube : CURRENT_WIDTH.plain) } } : {}),
    ...(glows ? { tube: { strength: tube.strength, halos: quiet ? 1 : 3 } } : {}),
  };
}

/** This function gives the color and the glow of a title with the tube look. A theme with no tube look gives no part. */
function titleLook(theme: ThreadTheme, lit: boolean): Partial<LabelLook> {
  if (theme.tube === undefined) return {};
  const { line, title } = theme.tube.colors.cyan;
  return { ...(lit ? {} : { color: title }), glow: { color: lit ? theme.accent : line, strength: theme.tube.strength } };
}

/** This function gives the color of the name of an author. Only a kind that the legend names has the accent, and an unknown author is quiet. */
function authorColor(label: PictureLabel, theme: ThreadTheme): string {
  if (label.data?.["named"] === true) return theme.accent;
  return label.data?.["known"] === true ? theme.text : theme.muted;
}

/** What the looks of a thread picture read at the time of each paint. */
export interface ThreadLookState {
  /** The picture that the stage shows. */
  readonly thread: ThreadPicture;
  /** With `true`, each proposal has a line. With `false`, only the proposals of `part` have lines. */
  readonly proposals: boolean;
  /** The selected part or entry. */
  readonly part?: string | undefined;
  /** The topic that a row of the card of the page points at. The topic gets a ring, and its edge gets the accent. */
  readonly hint?: { readonly topic: string; readonly edge?: string | undefined } | undefined;
}

/** This function gives the height on the screen of the names of a topic in a far view, from the size of its text. A larger topic keeps a larger name. */
export function farNameLine(size: number): number {
  return Math.round((12 + (size - 15) / 3) * 1.28);
}

/** The largest height on the screen of the name of a topic in a group, in a far view. Thus the topics of a group have room for their names. */
export const INNER_TOPIC_LINE = 14;

/**
 * The distances between the name of a topic and the line of its pill in a far view, in CSS pixels.
 * The pill becomes larger around its name, so the name is in the pill at each zoom.
 */
export const TOPIC_NAME_PAD = { x: 8, y: 4 } as const;

/** The longest line from a pill to its name in a far view, in CSS pixels. A name farther from its pill is hard to connect to it. */
export const TOPIC_LEADER_REACH = 96;

/** The dashes of the line from a name to its topic. No route has these dashes together with a dot, so a person does not read the line as an edge. */
export const TOPIC_LEADER_DASH: readonly number[] = [2, 2];

/** The radius of the dot on the border of the topic, at the end of the line from its name, in units of a look. */
export const TOPIC_LEADER_DOT = 2.5;

/**
 * This function gives the image of the card of an entry: the image of its `data.image`, between the header and the text.
 *
 * - The image fills the width of the row. It shows its top, so the image of a page shows the top of the page.
 * - The area has the color `quiet` until the image is ready, and when the image has no load.
 * - A view too far for the image gives `undefined`: the height of the area on the screen is less than `IMAGE_LOOK.least`.
 */
function entryPicture(box: PictureBox, size: LeafSize, zoom: number, theme: ThreadTheme): BoxImage | undefined {
  const src = imageOf(box);
  const area = src === undefined ? undefined : entryImage(box, size);
  if (src === undefined || area === undefined || area.h * zoom < IMAGE_LOOK.least) return undefined;
  return { src, x: area.x - box.x, y: area.y - box.y, w: area.w, h: area.h, fit: "cover", alignY: 0, radius: IMAGE_LOOK.radius, fill: theme.quiet };
}

/**
 * This function gives the looks of a thread picture. `read` gives the state at the time of a paint, so a change of the state needs only a new paint.
 *
 * - A message is a card, and each part is a row of it. An entry is a card with one text. A topic is a pill.
 * - A sign at the left end of a row tells the state of its topic. A full dot is a topic that is not the first proposal, and a ring is no topic.
 * - An entry that waits has a border and an inside of the color `waits`, and its header tells who it waits on.
 * - An entry with an image shows the image above its text, at each zoom that has room for it.
 * - A reply has an arrow. A chosen topic is a thin line with a dot at its part.
 * - A proposal is a line of dashes, and a relation is a line of dots.
 * - A linked topic is a thin line of long dashes with no dot, so it differs from the line to the home of the entry.
 * - A record of the focus, the record below the pointer and the selected record have the accent.
 * - In a far view, the text of a part is a row of bars. The name of a topic keeps a height that a person reads.
 * - In a far view, the pill of a topic becomes larger around its name. A topic in a group keeps a smaller name.
 * - In a far view, the line of a chosen topic is thin and light, with no dot.
 * - In a far view, an entry that waits has all its inside in the color `waits`, so a person finds it between many cards.
 * - A panel is an empty card, and a line of short dashes joins it to its box. In a far view, the panel shows its name.
 * - A group is a frame with its name in a header. A frame in a frame is darker. In a far view, the name keeps a height that a person reads.
 * - With the tube look (`tube` of the theme), each line and the name of each group and panel has a color of the look. A line with live work has a current.
 * - A group with a finding about its layout has a sign at the right end of its header. The short text of the finding is before the sign.
 */
export function threadLooks(read: () => ThreadLookState): PictureLooks<ThreadTheme> {
  const plain = plainThreadLooks(read);
  return {
    ...plain,
    route(route, state, theme): RouteLook | undefined {
      const look = plain.route(route, state, theme);
      const lit = state.highlight > 0 || state.focus === "in" || read().hint?.edge === route.id;
      return look && tubeLook(look, route, lit, state.zoom, theme);
    },
  };
}

/** This function gives the looks of a thread picture with a plain line for each route. */
function plainThreadLooks(read: () => ThreadLookState): PictureLooks<ThreadTheme> {
  return {
    box(box, state, theme): BoxLook | undefined {
      const { thread, hint } = read();
      const kind = thread.kinds.get(box.id);
      const lit = state.highlight > 0;
      const border = { stroke: lit ? theme.accent : theme.stroke, width: state.highlight === 2 ? 2 : 1 };
      if (kind === "message") return { fill: theme.tray, ...border, radius: 9 };
      if (kind === "group") {
        // The frame lets the page show through it. Thus a frame in a frame is darker, and a person reads the depth.
        return { fill: theme.quiet, stroke: lit ? theme.accent : theme.muted, width: lit ? 2 : 1, radius: GROUP_RADIUS, opacity: lit ? GROUP_LIT_OPACITY : GROUP_OPACITY };
      }
      if (kind === "panel") return { fill: theme.surface, ...border, stroke: lit ? theme.accent : theme.edgeStrong, radius: PANEL_RADIUS };
      const size = thread.sizes.get(box.id);
      if (kind === "topic") {
        const ring = lit || hint?.topic === box.id ? { color: theme.accent, width: 2, gap: 3 } : undefined;
        const radius = size !== undefined && isTopicLook(size.look) ? size.look.radius : 12;
        // A topic has the same colors at each zoom. In a far view, its pill becomes larger around its name (the look of its label).
        return { fill: theme.topicFill, radius, opacity: isDone(box) ? DONE_OPACITY : 1, ring };
      }
      const sign = thread.states.get(box.id);
      const row = kind === "entry" && size !== undefined ? entryRow(box, size) : box;
      const at = { x: kind === "entry" ? MESSAGE_LOOK.padding + 6 : 6, y: row.y - box.y + row.h / 2 };
      const marks: BoxMark[] = sign === "changed" ? [{ shape: "dot", ...at, radius: 2.5, color: theme.accent }] : sign === "open" ? [{ shape: "ring", ...at, radius: 2.75, color: theme.open, width: 1.5 }] : [];
      const image = kind === "entry" && size !== undefined ? entryPicture(box, size, state.zoom, theme) : undefined;
      if (kind === "entry" && waitsOf(box) !== undefined) {
        const waits = waitsColor(theme);
        const far = state.zoom < TEXT_ZOOM;
        return { fill: far ? waits : (theme.waitsFill ?? theme.surface), stroke: lit ? theme.accent : waits, width: WAITS_WIDTH, radius: 9, image, marks };
      }
      if (kind === "entry") return { fill: theme.surface, ...border, radius: 9, image, marks };
      return { fill: theme.surface, ...(lit ? border : {}), radius: 6, marks };
    },

    route(route, state, theme): RouteLook | undefined {
      const { thread, proposals, part, hint } = read();
      const kind = edgeKind(route);
      if (kind === "part" || edgeState(route) === "refused") return undefined;
      const lit = state.highlight > 0 || state.focus === "in" || hint?.edge === route.id;
      const line = lit ? { stroke: theme.accent, width: 2 } : undefined;
      if (isPanelLine(route, thread.kinds)) return { stroke: theme.edgeStrong, width: 1.25, ...line, dash: PANEL_DASH };
      const own = isProposal(route) && choiceOf(route) === part;
      if (isProposal(route) && !proposals && !own) return undefined;
      if (isProposal(route)) return { stroke: theme.edge, width: 1.25, ...line, dash: [5, 5], opacity: own || lit ? 1 : PROPOSAL_OPACITY };
      if (isLinked(route)) return { stroke: theme.edge, width: 1, ...line, dash: LINK_DASH, opacity: lit ? 1 : state.zoom < TEXT_ZOOM ? FAR_LINE_OPACITY : screenLength(route, state.zoom) > LONG_LINE ? LONG_LINE_OPACITY : 1 };
      if (kind === "reply") return { stroke: theme.edgeStrong, width: 1.5, ...line, end: { shape: "arrow", size: 7 } };
      if (kind === "relates") return { stroke: theme.edge, width: 1.5, ...line, dash: [1, 5], end: relationOf(route) === "sub" ? { shape: "arrow", size: 6 } : undefined };
      if (state.zoom < TEXT_ZOOM && !lit) return { stroke: theme.edge, width: 1, opacity: FAR_LINE_OPACITY };
      // A long line in a near view crossed the cards of other threads. It keeps the dot at its part, and the accent when it is lit.
      if (!lit && screenLength(route, state.zoom) > LONG_LINE) return { stroke: theme.edge, width: 1, opacity: LONG_LINE_OPACITY, start: { shape: "dot", size: 2.75 } };
      return { stroke: theme.edge, width: 1.25, ...line, start: { shape: "dot", size: 2.75 } };
    },

    label(label, state, theme, of): LabelLook | undefined {
      const { thread } = read();
      const role = label.data?.["role"];
      const far = state.zoom < TEXT_ZOOM;
      const kind = of?.type === "box" ? thread.kinds.get(of.id) : undefined;
      if (kind === "topic" && of?.type === "box") {
        if (role === "count") return far ? undefined : { color: theme.topicText, opacity: 0.72 };
        if (!far) return { color: theme.topicText };
        const size = thread.sizes.get(of.id);
        const line = farNameLine(size !== undefined && isTopicLook(size.look) ? size.look.size : 15);
        // The name keeps a height that a person reads, and the pill becomes larger around it. The ring of the pill shows a highlight.
        const least = of.box.parent === undefined ? line : Math.min(line, INNER_TOPIC_LINE);
        // A pill with no free place for its name gets the name in a pill near it, with a thin line to it.
        // With no free place near it, the name shows below the pointer, after a tap and for the row of the card with the focus.
        const onTop = state.highlight > 0 || read().hint?.topic === of.id;
        return { color: theme.topicText, least, boxed: TOPIC_NAME_PAD, rank: FAR_RANK.topic, clear: true, leader: { color: theme.muted, reach: TOPIC_LEADER_REACH, dash: TOPIC_LEADER_DASH, dot: TOPIC_LEADER_DOT }, onTop };
      }
      if (kind === "group" && of?.type === "box") {
        // The text of a finding and its sign have the color of a sign that asks for work. A far view has no room for them.
        if (role === "author") return far ? undefined : { color: authorColor(label, theme) };
        if (role === "issue" || role === "sign") return far ? undefined : { color: theme.open };
        if (role === "count") return far ? undefined : { color: theme.muted };
        const color = state.highlight > 0 ? theme.accent : theme.text;
        // In a far view, the name of a group keeps a height that a person reads. A group at the top keeps a larger name.
        // The name of a group with the role `landmark` has the first choice of a place, as the name of a topic with no box in it.
        const rank = hasLandmarkRole(of.box) ? FAR_RANK.topic : FAR_RANK.group;
        return far ? { color, halo: theme.background, least: groupNameLine(state.zoom, of.box.parent === undefined), rank, clear: true, ...titleLook(theme, state.highlight > 0) } : { color, ...titleLook(theme, state.highlight > 0) };
      }
      // In a near view, the slot of the view has the content of a panel. In a far view the slot is hidden, so the name tells the panel.
      if (kind === "panel") return far ? { color: theme.text, halo: theme.surface, least: PANEL_NAME_LINE, rank: FAR_RANK.group, clear: true, ...titleLook(theme, state.highlight > 0) } : undefined;
      if (role === "author") return far ? undefined : { color: authorColor(label, theme) };
      if (role === "waits") return far ? undefined : { color: waitsColor(theme) };
      if (role === "date" || role === "tag") return far ? undefined : { color: theme.muted };
      if (!far) return { color: theme.text };
      return label.lineHeight * state.zoom < SMALLEST_BAR ? undefined : { color: theme.quiet, as: "bars" };
    },
  };
}
