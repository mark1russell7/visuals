import type { BubbleTheme } from "@mark1russell7/visuals/bubble-stage";
import type { CapacityTheme } from "@mark1russell7/visuals/capacity-stage";
import type { PictureTheme } from "@mark1russell7/visuals/graph";
import type { GlobeTheme } from "@mark1russell7/visuals/globe";
import type { ArcsTheme, CubesTheme, MarkersTheme } from "@mark1russell7/visuals/markers";
import type { WorkGraphTheme } from "@mark1russell7/visuals/three";
import type { ZoomColors } from "@mark1russell7/visuals/zoom";
import { watchTheme } from "@mark1russell7/visuals/dom";
import type { ParcelTheme } from "./parcel.ts";
import type { RoomTheme } from "./room-solids.ts";
import type { ThreadTheme } from "./thread/looks.ts";

/** This function reads a color of the page: the value of a custom property of the root element, as a CSS hex color. */
function color(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

/** The part of the light that the surface of a warning area of each level stops. A higher level stops more light. */
const AREA_OPACITY = { advisory: 0.3, watch: 0.36, warning: 0.44 } as const;

/**
 * This function makes the theme of the globe from the colors of the page.
 * The style sheet is the one home of each color, so the legend and the globe always agree.
 */
export function globeTheme(): GlobeTheme {
  const ring = color("--quake-ring");
  return {
    // The globe has no surface that takes light, so the colors of the light change nothing.
    sky: "#ffffff",
    ground: "#ffffff",
    ball: color("--sea"),
    grid: color("--grid"),
    shade: color("--rim"),
    styles: {
      land: { fill: color("--land") },
      advisory: { fill: color("--advisory"), opacity: AREA_OPACITY.advisory, line: color("--advisory") },
      watch: { fill: color("--watch"), opacity: AREA_OPACITY.watch, line: color("--watch") },
      warning: { fill: color("--warning"), opacity: AREA_OPACITY.warning, line: color("--warning") },
      quake: { fill: color("--quake"), line: ring },
    },
    other: { fill: color("--land") },
    hovered: color("--highlight"),
    selected: color("--highlight-strong"),
  };
}

/** The number of the colors of the scale of a field. The style sheet has the colors `--field-1` to `--field-5`. */
const FIELD_COLORS = 5;

/**
 * This function makes the theme of the room demo from the colors of the page.
 * The line around a sign has the color of the page, so a sign is clear on each surface.
 */
export function roomTheme(): RoomTheme {
  return {
    // The two lights are white. Thus each surface has the color of the style sheet, with a small change from its direction.
    sky: "#ffffff",
    ground: "#ffffff",
    wall: color("--room-wall"),
    floor: color("--room-floor"),
    solid: color("--room-solid"),
    edge: color("--room-edge"),
    levels: { unknown: color("--level-unknown"), ok: color("--level-ok"), near: color("--level-near"), over: color("--level-over") },
    halo: color("--page"),
    accent: color("--highlight-strong"),
    field: Array.from({ length: FIELD_COLORS }, (_, index) => color(`--field-${String(index + 1)}`)),
    fieldOpacity: 0.85,
  };
}

/** The theme of the capacity demo: the colors of the marks of a capacity, of the signs and of the arcs. */
export interface CapacityDemoTheme extends CapacityTheme, MarkersTheme, ArcsTheme {}

/** This function makes the theme of the capacity demo from the colors of the page. The flat pictures use the same record. */
export function capacityTheme(): CapacityDemoTheme {
  return {
    sky: "#ffffff",
    ground: "#808080",
    levels: { unknown: color("--level-unknown"), ok: color("--level-ok"), near: color("--level-near"), over: color("--level-over") },
    held: color("--state-held"),
    free: color("--state-free"),
    track: color("--state-track"),
    halo: color("--page"),
    accent: color("--highlight-strong"),
    field: [],
  };
}

/** The theme of the zoom demo: the colors of the boxes on the stage and in the flat picture. */
export interface ZoomDemoTheme extends CapacityTheme, ZoomColors {}

/** This function makes the theme of the zoom demo from the colors of the page. The two pictures use the same record. */
export function zoomTheme(): ZoomDemoTheme {
  return { ...capacityTheme(), ink: color("--ink"), surface: color("--page") };
}

/** The theme of the bubble demo: the glass, the cubes of the shop, the tasks of the order and the parcel. */
export interface BubbleDemoTheme extends BubbleTheme, CubesTheme, WorkGraphTheme, ParcelTheme {}

/** This function makes the theme of the bubble demo from the colors of the page. */
export function bubbleTheme(): BubbleDemoTheme {
  const { sky, ground, levels, halo, accent } = capacityTheme();
  return {
    sky,
    ground,
    levels,
    halo,
    accent,
    bubble: { glass: color("--link"), floor: color("--room-floor"), accent },
    block: levels.ok,
    route: color("--quiet"),
    text: color("--page"),
    waiting: levels.near,
    hover: color("--highlight"),
    pick: accent,
    parcel: { box: color("--parcel"), tape: color("--parcel-tape"), paper: color("--parcel-paper") },
  };
}

/**
 * This function makes the theme of the conversation from the colors of the page.
 * A card has the color of the page, and the card of a message has the color of a panel.
 */
export function threadTheme(): ThreadTheme {
  return {
    background: color("--page"),
    surface: color("--page"),
    tray: color("--panel"),
    stroke: color("--line"),
    text: color("--ink"),
    muted: color("--quiet"),
    edge: color("--topic-line"),
    edgeStrong: color("--quiet"),
    accent: color("--link"),
    topicFill: color("--ink"),
    topicText: color("--page"),
    open: color("--topic-open"),
    quiet: color("--line"),
    waits: color("--topic-waits"),
    waitsFill: color("--topic-waits-fill"),
  };
}

/** This function makes the theme of the graph with beats from the colors of the page. A beat has the color of a link. */
export function beatsTheme(): PictureTheme {
  return {
    box: color("--page"),
    boxLine: color("--quiet"),
    container: color("--panel"),
    containerLine: color("--line"),
    text: color("--ink"),
    mutedText: color("--quiet"),
    route: color("--topic-line"),
    accent: color("--link"),
    paper: color("--page"),
  };
}

/**
 * This function starts `change` each time the page changes between its light colors and its dark colors.
 */
export function onThemeChange(change: () => void): void {
  watchTheme(document, change);
}
