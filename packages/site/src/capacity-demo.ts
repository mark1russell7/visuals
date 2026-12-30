import { h } from "@mark1russell7/site-pages/chrome";
import { fitView, replayOf } from "@mark1russell7/visuals";
import { capacityAnchor, capacitySigns, capacityText, drawCapacity, drawPart, drawTokens, tokenLine, type CapacityMark } from "@mark1russell7/visuals/capacity";
import { createCapacity, createNest } from "@mark1russell7/visuals/capacity-stage";
import { createLabels } from "@mark1russell7/visuals/labels";
import { createArcs, createMarkers, createTokens, signReach } from "@mark1russell7/visuals/markers";
import { partPorts, tokenPlace, type LinkMark, type Mark, type TokenMark } from "@mark1russell7/visuals/marks";
import { createScrubber } from "@mark1russell7/visuals/scrubber";
import { createStage, stackContents, type Stage } from "@mark1russell7/visuals/three";
import { CAPACITY_LINKS, CAPACITY_MARKS, CAPACITY_TIMES, CAPACITY_TOKENS, NEST_MARKS, NEST_PARENTS, STAGE_MARKS, SWITCH } from "./capacity-sample.ts";
import { capacityTheme, onThemeChange, type CapacityDemoTheme } from "./colors.ts";

/** The elements of the page that the capacity demo uses. */
export interface CapacityElements {
  /** The box of the picture. It has a size before the demo starts. */
  readonly picture: HTMLElement;
  /** The line that names the mark under the pointer, or the selected mark. */
  readonly readout: HTMLElement;
  /** The box of the control of the time. */
  readonly time: HTMLElement;
  /** The box of the buttons of the views. Each button has the name of its view in `data-view`. */
  readonly views: HTMLElement;
  /** The line that tells how to use the picture. */
  readonly hint: HTMLElement;
  /** The list of the flat pictures. The demo puts one item for each mark in it. */
  readonly cards: HTMLElement;
}

type Value = CapacityMark | LinkMark | Mark | TokenMark;

/** The smallest distance between the name of a mark and an edge of the picture, in CSS pixels. */
const NAME_EDGE = 2;

/** One flat picture of the list: its record, its SVG at a time and its line of text at that time. */
interface Card {
  readonly record: string;
  readonly draw: (theme: CapacityDemoTheme, time: number) => string;
  readonly line: (time: number) => string;
  /** The picture changes with the time. */
  readonly moves: boolean;
}

/** This function draws the way of the packets from the front, with each packet at its place at a time. The picture is 320 by 80 pixels. */
function drawPackets(theme: CapacityDemoTheme, time: number): string {
  const to = ({ x, y }: { readonly x: number; readonly y: number }): { x: number; y: number } => ({ x: 14 + (x + 4.4) * 46, y: 72 - y * 11 });
  const ways = (CAPACITY_TOKENS[0]?.hops ?? []).map(({ points }) => `<polyline points="${points.map((point) => `${to(point).x.toFixed(1)},${to(point).y.toFixed(1)}`).join(" ")}" fill="none" stroke="${theme.track}" stroke-width="3"/>`);
  const title = `<text x="0" y="14" font-weight="600" font-size="14" fill="currentColor">Packets</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 80" width="320" height="80">${title}${ways.join("")}${drawTokens(CAPACITY_TOKENS, time, { colors: theme, to })}</svg>`;
}

/** This function gives the lines of the packets that are on their way at a time. */
function packetsLine(time: number): string {
  const lines = CAPACITY_TOKENS.filter((token) => tokenPlace(token, time) !== undefined).map((token) => tokenLine(token, time));
  return lines.length === 0 ? "Packets: no packet is on its way." : lines.join(" ");
}

/**
 * This function starts the capacity demo.
 * A stage shows each mark of a capacity in space, and a list shows the same marks as flat pictures.
 * One control sets the time of the two forms. A browser with no WebGL 2 gets the list and no picture.
 */
export function startCapacity(elements: CapacityElements): void {
  let theme = capacityTheme();
  let time = CAPACITY_TIMES.start;
  let hovered: string | undefined;
  let selected: string | undefined;

  const capacity = createCapacity(STAGE_MARKS);
  capacity.setTime(time);
  const host = NEST_MARKS.slice(0, 1);
  const named = [...STAGE_MARKS.filter((mark) => mark.kind !== "gate"), ...host];
  const ports = partPorts(SWITCH);
  const markers = createMarkers([...capacitySigns(named), ...ports]);
  const arcs = createArcs(CAPACITY_LINKS, { style: () => "dashed", width: 0.05 });
  const tokens = createTokens(CAPACITY_TOKENS, { radius: 0.12 });
  tokens.setTime(time);
  const names = createLabels(elements.picture, {
    labels: named.map((mark) => ({ record: mark.record, at: capacityAnchor(mark), text: mark.label, kind: mark.kind, clear: signReach(mark.level) })),
    edge: NAME_EDGE,
  });
  const content = stackContents<Value, CapacityDemoTheme>([capacity, createNest(NEST_MARKS, NEST_PARENTS), arcs, tokens, markers, names]);
  const stage: Stage<Value, CapacityDemoTheme> | undefined = createStage<Value, CapacityDemoTheme>(elements.picture, {
    content,
    theme,
    label: "A sample computer: its memory, its places for jobs, its load, its machines, a queue and a switch",
    views: { all: fitView({ polar: 0.95, azimuth: 0.35 }), plan: fitView({ polar: 0, azimuth: 0 }), front: fitView({ polar: 1.4, azimuth: 0 }) },
    home: "all",
    onHover: (pick) => {
      hover(pick?.record);
    },
    onSelect: (pick) => {
      select(pick?.record);
    },
  });
  if (stage === undefined) {
    content.dispose();
    elements.picture.hidden = true;
    elements.views.hidden = true;
    elements.hint.textContent = "This browser has no WebGL 2, so the page shows no picture in space. The list has each mark as a flat picture.";
  }

  /** The text of each record of the picture at the time of the picture. */
  const lineOfMark = (record: string): string => {
    const mark = CAPACITY_MARKS.find((each) => each.record === record);
    if (mark !== undefined) return capacityText(mark, { time }).line;
    if (record === SWITCH.record) return drawPart(SWITCH, theme).line;
    const token = CAPACITY_TOKENS.find((each) => each.record === record);
    if (token !== undefined) return tokenLine(token, time);
    if (record === "packets") return packetsLine(time);
    return [...STAGE_MARKS, ...NEST_MARKS, ...CAPACITY_LINKS, ...ports].find((each) => each.record === record)?.label ?? "";
  };

  const cards: readonly Card[] = [
    ...CAPACITY_MARKS.map((mark): Card => ({
      record: mark.record,
      draw: (colors, at) => drawCapacity(mark, colors, { time: at }).svg,
      line: (at) => capacityText(mark, { time: at }).line,
      moves: mark.type === "belt" || mark.type === "beam",
    })),
    { record: SWITCH.record, draw: (colors) => drawPart(SWITCH, colors, { mostHeight: 80 }).svg, line: () => drawPart(SWITCH, theme).line, moves: false },
    { record: "packets", draw: drawPackets, line: packetsLine, moves: true },
  ];
  const parser = new DOMParser();
  const items = cards.map((card) => {
    const button = h("button", { class: "capacity-card", type: "button", "data-record": card.record, "aria-pressed": "false" });
    button.addEventListener("click", () => {
      select(selected === card.record ? undefined : card.record);
    });
    button.addEventListener("pointerenter", () => {
      hover(card.record);
    });
    button.addEventListener("pointerleave", () => {
      hover(undefined);
    });
    elements.cards.append(h("li", {}, button));
    return { card, button };
  });

  /** This function draws the flat pictures. With `all` false, it draws only the pictures that change with the time. */
  function draw(all: boolean): void {
    for (const { card, button } of items) {
      if (!all && !card.moves) continue;
      button.replaceChildren(document.importNode(parser.parseFromString(card.draw(theme, time), "image/svg+xml").documentElement, true));
      // The name has the texts of the picture in their sequence, so a voice command can use them (WCAG 2.5.3)
      const texts = [...button.querySelectorAll("text")];
      for (const text of texts.slice(0, -1)) text.after(" ");
      const [first, ...rest] = texts.map((text) => (text.textContent ?? "").trim()).filter((text) => text !== "");
      const line = card.line(time);
      button.setAttribute("aria-label", first === undefined ? line : `${first}: ${rest.length > 0 ? `${rest.join(" ")}.` : line}`);
    }
  }

  /** This function shows the highlights of the pointer and of the selection in the two forms and in the line of the name. */
  function paint(): void {
    stage?.highlight(hovered === undefined ? [] : [hovered]);
    for (const { card, button } of items) {
      button.classList.toggle("is-hovered", card.record === hovered);
      button.setAttribute("aria-pressed", String(card.record === selected));
    }
    const record = hovered ?? selected;
    elements.readout.textContent = record === undefined ? "" : lineOfMark(record);
  }

  function hover(record: string | undefined): void {
    if (record === hovered) return;
    hovered = record;
    paint();
  }

  function select(record: string | undefined): void {
    selected = record;
    stage?.select(record);
    paint();
  }

  for (const button of elements.views.querySelectorAll<HTMLButtonElement>("button[data-view]")) {
    button.addEventListener("click", () => {
      stage?.setView(button.dataset["view"] ?? "all");
    });
  }

  const { from, to } = CAPACITY_TIMES;
  createScrubber(elements.time, {
    label: "Time of the marks",
    replay: replayOf({ from, to }, time),
    // One second of the sample is one second of the replay.
    duration: (to - from) * 1000,
    times: Array.from({ length: to - from + 1 }, (_, index) => from + index),
    format: (at) => `${at.toFixed(1)} s`,
    onChange: (replay) => {
      time = replay.at;
      capacity.setTime(time);
      tokens.setTime(time);
      draw(false);
      paint();
      stage?.refresh();
    },
  });

  onThemeChange(() => {
    theme = capacityTheme();
    draw(true);
    stage?.setTheme(theme);
  });
  draw(true);
}
