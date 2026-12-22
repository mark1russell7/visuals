import { quantity } from "@mark1russell7/quantity";
import { chartElements, followSize, setAttribute as set, thinTexts } from "../charts/dom.ts";
import { renderTelemetry, type ChartRenderFacts, type ChartTelemetry } from "../charts/telemetry.ts";
import { lensAxis, secondsOf, type LensAxis, type LensFault, type LensScale } from "./axis.ts";
import { say, sayBand, type Lane, type LaneEvent, type LaneNames } from "./contract.ts";
import { LANE_LEVELS, laneAt, laneLine, laneText, type LensWords } from "./state.ts";
import type { Quantity } from "@mark1russell7/quantity";

/** The words of a timeline of lanes. A page with a different language gives its own words. */
export interface LensLanesWords extends Partial<LensWords> {
  /** This function gives the readout when no lane is chosen. `known` is the count of the lanes with an answer. */
  readonly at?: ((time: string, known: number, lanes: number) => string) | undefined;
  /** The label of the button that opens the table of the events. */
  readonly table?: string | undefined;
  /** The heads of the columns of the table. */
  readonly columns?: readonly [time: string, lane: string, event: string] | undefined;
  /** The text of a timeline with no lanes. */
  readonly empty?: string | undefined;
}

/** The options of a timeline of lanes. */
export interface LensLanesOptions {
  /** The text of the timeline for a person who does not see it. */
  readonly label: string;
  readonly lanes: readonly Lane[];
  /** This function gives the names of a lane. */
  readonly names: (id: string) => LaneNames;
  readonly fault?: LensFault | null | undefined;
  /** The scale of the axis. The default is `log`. */
  readonly scale?: LensScale | undefined;
  /** The least end of the axis. The default is 1 s. */
  readonly least?: Quantity | undefined;
  /** The time of the cursor, in seconds. The default is 0. */
  readonly time?: number | undefined;
  /** The timeline starts this function when a person moves the cursor. The time is in seconds. */
  readonly onTime?: ((time: number) => void) | undefined;
  /** The timeline starts this function when a person chooses a lane, or removes the choice. */
  readonly onLane?: ((id: string | undefined) => void) | undefined;
  readonly words?: LensLanesWords | undefined;
  /** The tracer and the meter of the page. With none, a render records nothing. */
  readonly telemetry?: ChartTelemetry | undefined;
}

/** A timeline of lanes in a page. */
export interface LensLanesView {
  readonly element: HTMLElement;
  /** The axis of the timeline. Give its `place` to `createLensStack`, so the planes fill with the cursor. */
  axis(): LensAxis;
  time(): number;
  /** This function moves the cursor. It does not start `onTime`. */
  setTime(time: number): void;
  /** This function sets new lanes, and a new fault or a new scale. The cursor stays at its time when the axis has it. */
  setLanes(lanes: readonly Lane[], next?: { readonly fault?: LensFault | null | undefined; readonly scale?: LensScale | undefined }): void;
  lane(): string | undefined;
  /** This function chooses a lane. It does not start `onLane`. */
  setLane(id: string | undefined): void;
  dispose(): void;
}

const LANE = 50;
const TOP = 32;
const BOTTOM = 32;
const RIGHT = 14;
/** The width below which the timeline shows the short names. */
const NARROW = 560;
/** The least distance between two lines of the grid, in CSS pixels. */
const TICK_SPACE = 46;
/** The width of a picture that is not in view. */
const DEFAULT_WIDTH = 640;
/** The count of the steps of the slider. */
const STEPS = 1000;

const fmt = (value: number): string => String(Math.round(value * 100) / 100);
const sayAt = (time: number): string => say(quantity(time, "s"));

/** This function gives the path of the sign of an event. Each kind has its own shape, so the color is not the only source. */
function eventPath(kind: LaneEvent["kind"], x: number, y: number): string {
  const at = (dx: number, dy: number): string => `${fmt(x + dx)} ${fmt(y + dy)}`;
  const ring = (radius: number): string => `M${at(-radius, 0)}a${String(radius)} ${String(radius)} 0 1 0 ${String(2 * radius)} 0a${String(radius)} ${String(radius)} 0 1 0 ${String(-2 * radius)} 0Z`;
  switch (kind) {
    case "send":
      return ring(4);
    case "probe":
      return `M${at(0, -5)}L${at(5, 0)}L${at(0, 5)}L${at(-5, 0)}Z`;
    case "fire":
      return `M${at(0, -6)}L${at(0, 6)}`;
    case "detect":
      return `M${at(0, 9)}L${at(0, -10)}L${at(8, -6.5)}L${at(0, -3)}Z`;
    case "recover":
      return ring(5.5);
  }
}

/**
 * This function makes the timeline of the lanes of one or more lenses. The style sheets `charts.css` and `lens.css` draw it.
 *
 * - Each lane is one row: its band, its events and its measured medians. The part of the picture after the cursor is weak.
 * - The slider on the picture moves the cursor, with a pointer, a touch or the keys.
 * - A click on a lane chooses it, and the readout tells its state in words.
 * - A table below the picture has each time as a text.
 *
 * The view writes no inline style and no inline script.
 */
export function createLensLanes(container: HTMLElement, options: LensLanesOptions): LensLanesView {
  const page = container.ownerDocument;
  const { make, shape, text } = chartElements(page);
  const render = renderTelemetry("lens", options.telemetry);
  const { words = {}, names } = options;
  const at = words.at ?? ((time: string, known: number, lanes: number): string => `${time}. ${String(known)} of ${String(lanes)} lanes have an answer.`);
  const columns = words.columns ?? ["Time", "Lane", "Event"];
  let { lanes, fault = null, scale } = options;
  let axis = lensAxis(lanes, { scale, fault, least: options.least });
  let time = options.time ?? 0;
  let chosen: string | undefined;
  let width: number | undefined;
  /** The place of the time on the picture, in CSS pixels. */
  let across: (time: number) => number = () => 0;
  /** The parts that become strong when the cursor is at their time. */
  let parts: { readonly mark: SVGElement; readonly from: number }[] = [];
  let rows: { readonly lane: Lane; readonly mark: SVGGElement }[] = [];
  let cursor: SVGLineElement | undefined;
  let now: SVGTextElement | undefined;

  const element = make("div", "visuals-chart visuals-lens");
  element.setAttribute("role", "group");
  element.setAttribute("aria-label", options.label);
  const plot = make("div", "visuals-lens-plot");
  const svg = shape("svg", "visuals-lens-picture", { "aria-hidden": "true", focusable: "false" });
  const range = make("input", "visuals-lens-range");
  for (const [name, value] of Object.entries({ type: "range", min: "0", max: String(STEPS), step: "1", "aria-label": options.label })) range.setAttribute(name, value);
  plot.append(range, svg);
  const message = make("p", "visuals-lens-message");
  message.textContent = words.empty ?? "There are no lanes.";
  const readout = make("p", "visuals-lens-readout");
  // The slider has the same text as the readout. A screen reader says it one time.
  readout.setAttribute("aria-hidden", "true");
  const details = make("details", "visuals-lens-events");
  const open = make("summary", "visuals-lens-open");
  open.textContent = words.table ?? "Each time as a table";
  const scroll = make("div", "visuals-lens-scroll");
  details.append(open, scroll);
  element.append(plot, message, readout, details);

  /** This function shows the time: the cursor, the strong parts, the states of the lanes and the readout. */
  function showTime(): void {
    const x = fmt(across(time));
    for (const name of ["x1", "x2"]) if (cursor !== undefined) set(cursor, name, x);
    if (now !== undefined) {
      const edge = 30;
      set(now, "x", fmt(Math.min(Math.max(across(time), across(0) + edge), (width ?? DEFAULT_WIDTH) - RIGHT - edge)));
      now.textContent = sayAt(time);
    }
    for (const { mark, from } of parts) set(mark, "data-seen", String(from <= time));
    for (const { lane, mark } of rows) set(mark, "data-state", laneAt(lane, time).state);
    range.value = String(Math.round(Math.min(axis.place(time), 1) * STEPS));
    showChoice();
  }

  function showChoice(): void {
    for (const { lane, mark } of rows) set(mark, "data-chosen", String(lane.id === chosen));
    const lane = lanes.find(({ id }) => id === chosen);
    const line = lane === undefined ? at(sayAt(time), lanes.filter((one) => LANE_LEVELS[laneAt(one, time).state] === "ok").length, lanes.length) : laneLine(lane, names(lane.id), time, words);
    readout.textContent = line;
    set(range, "aria-valuetext", line);
  }

  function choose(id: string | undefined): void {
    if (id === chosen) return;
    chosen = id;
    showChoice();
    options.onLane?.(id);
  }

  /** This function makes an element of the picture that becomes strong at a time, with its text as the title. */
  function timed<E extends SVGElement>(mark: E, from: number, title: string): E {
    const name = shape("title", "");
    name.textContent = title;
    mark.append(name);
    parts.push({ mark, from });
    return mark;
  }

  /** This function draws one lane. The place of a time after the end of the axis is an arrow at the right. */
  function laneRow(lane: Lane, row: number, left: number, right: number, narrow: boolean): SVGGElement {
    const y = TOP + LANE * row + LANE / 2;
    const { title, label, short } = names(lane.id);
    const mark = shape("g", "visuals-lens-lane", { "data-lane": lane.id, "data-verdict": lane.verdict });
    const name = shape("text", "visuals-lens-name", { x: 8, y: y + 4 });
    name.textContent = narrow ? short : label;
    mark.append(shape("rect", "visuals-lens-row", { x: 0, y: y - LANE / 2, width: fmt(right + RIGHT), height: LANE }), name, shape("path", "visuals-lens-line", { d: `M${fmt(left)} ${fmt(y)}H${fmt(right)}` }));
    const inside = (when: number): boolean => when <= axis.end;
    const answers = lane.verdict === "detects" || lane.verdict === "recovers";
    const later: string[] = [];
    if (!answers || lane.band === null) {
      const note = shape("text", "visuals-lens-note", { x: fmt(left + 8), y: fmt(y - 10) });
      note.textContent = laneText(lane, 0, words);
      mark.append(note);
    } else {
      const [low, high] = [secondsOf(lane.band.low), secondsOf(lane.band.high)];
      if (inside(low)) {
        const [from, to] = [across(low), Math.min(across(high), right)];
        const flip = from > left + (right - left) * 0.6;
        const band = shape("rect", "visuals-lens-band", { x: fmt(from), y: y - 9, width: fmt(Math.max(to - from, 3)), height: 18, rx: 2 });
        const when = shape("text", "visuals-lens-when", { x: fmt(flip ? to : from), y: y - 13, "text-anchor": flip ? "end" : "start" });
        when.textContent = say(lane.band.low);
        mark.append(timed(band, low, `${title}: ${sayBand(lane.band)}`), when);
      } else later.push(say(lane.band.low));
    }
    for (const event of lane.marks) {
      const when = secondsOf(event.t);
      if (inside(when)) mark.append(timed(shape("path", "visuals-lens-event", { d: eventPath(event.kind, across(when), y), "data-kind": event.kind }), when, `${event.label}: ${say(event.t)}`));
    }
    const hidden = lane.marks.filter((event) => !inside(secondsOf(event.t))).length;
    for (const each of lane.measured) {
      if (each.at === null || !inside(secondsOf(each.at))) continue;
      const when = secondsOf(each.at);
      mark.append(timed(shape("circle", "visuals-lens-measured", { cx: fmt(across(when)), cy: y, r: 4.5 }), when, `${each.cell}: ${each.measured}`));
    }
    if (later.length === 0 && hidden > 0) later.push(`+${String(hidden)}`);
    if (later.length > 0) {
      const more = shape("text", "visuals-lens-later", { x: fmt(right), y: y + 4, "text-anchor": "end" });
      more.textContent = `${later.join(" ")} →`;
      mark.append(more);
    }
    mark.addEventListener("click", () => {
      choose(chosen === lane.id ? undefined : lane.id);
    });
    return mark;
  }

  /** This function draws the fault: its span, its edges and its name. */
  function faultMark(left: number, right: number, bottom: number): SVGGElement | undefined {
    if (fault === null || fault === undefined) return undefined;
    const from = across(fault.start === undefined ? 0 : secondsOf(fault.start));
    const to = fault.end === null ? right : Math.min(across(secondsOf(fault.end)), right);
    const flip = from > left + (right - left) * 0.6;
    const mark = shape("g", "visuals-lens-fault");
    const name = shape("text", "visuals-lens-fault-name", { x: fmt(flip ? from - 4 : from + 4), y: TOP - 16, "text-anchor": flip ? "end" : "start" });
    name.textContent = fault.label;
    mark.append(
      shape("rect", "visuals-lens-fault-span", { x: fmt(from), y: TOP - 6, width: fmt(Math.max(to - from, 1)), height: bottom - TOP + 6 }),
      shape("path", "visuals-lens-fault-edge", { d: `M${fmt(from)} ${String(TOP - 26)}V${String(bottom)}${fault.end === null ? "" : `M${fmt(to)} ${String(TOP - 6)}V${String(bottom)}`}` }),
      name,
    );
    return mark;
  }

  /** This function makes the table: each event, each band and each measured median, in the order of their times. */
  function paintTable(): void {
    const all = lanes.flatMap((lane) => {
      const { title } = names(lane.id);
      return [
        ...lane.marks.map((event) => ({ when: secondsOf(event.t), text: say(event.t), title, event: event.label })),
        ...(lane.band === null ? [] : [{ when: secondsOf(lane.band.low), text: sayBand(lane.band), title, event: laneText(lane, -1, words) }]),
        ...lane.measured.map((each) => ({ when: each.at === null ? Infinity : secondsOf(each.at), text: each.at === null ? each.measured : say(each.at), title, event: `${each.cell}: ${each.measured} (${each.computed})` })),
        ...(lane.band === null ? [{ when: Infinity, text: "", title, event: laneText(lane, 0, words) }] : []),
      ];
    });
    all.sort((a, b) => (a.when === b.when ? 0 : a.when - b.when));
    const table = make("table", "visuals-lens-table");
    const head = make("tr", "");
    for (const column of columns) {
      const cell = make("th", "");
      cell.setAttribute("scope", "col");
      cell.textContent = column;
      head.append(cell);
    }
    const top = make("thead", "");
    top.append(head);
    const body = make("tbody", "");
    for (const { text: when, title, event } of all) {
      const line = make("tr", "visuals-lens-record");
      for (const value of [when, title, event]) {
        const cell = make("td", "");
        cell.textContent = value;
        line.append(cell);
      }
      body.append(line);
    }
    table.append(top, body);
    scroll.replaceChildren(table);
  }

  function draw(): ChartRenderFacts {
    const empty = lanes.length === 0;
    plot.hidden = readout.hidden = details.hidden = empty;
    message.hidden = !empty;
    set(element, "data-state", empty ? "empty" : "ready");
    parts = [];
    rows = [];
    svg.replaceChildren();
    if (empty) return { state: "empty", marks: 0 };
    width = plot.clientWidth > 0 ? plot.clientWidth : DEFAULT_WIDTH;
    const narrow = width < NARROW;
    const left = narrow ? 64 : 112;
    const right = Math.max(width - RIGHT, left + 40);
    const bottom = TOP + LANE * lanes.length;
    const height = bottom + BOTTOM;
    across = (when) => left + (right - left) * Math.min(axis.place(when), 1);
    set(svg, "viewBox", `0 0 ${fmt(width)} ${String(height)}`);
    set(svg, "width", fmt(width));
    set(svg, "height", String(height));
    const ticks: number[] = [];
    for (const tick of axis.ticks) {
      const last = ticks.at(-1);
      if (last === undefined || across(tick) - across(last) >= TICK_SPACE) ticks.push(tick);
    }
    const grid = shape("path", "visuals-lens-grid", { d: ticks.map((tick) => `M${fmt(across(tick))} ${String(TOP - 6)}V${String(bottom)}`).join("") });
    const labels = ticks.map((tick) => {
      const label = text(sayAt(tick), { x: fmt(across(tick)), y: height - 4, "text-anchor": across(tick) > right - 24 ? "end" : "middle" });
      return label;
    });
    rows = lanes.map((lane, row) => ({ lane, mark: laneRow(lane, row, left, right, narrow) }));
    cursor = shape("line", "visuals-lens-cursor", { y1: TOP - 6, y2: bottom + 2 });
    now = shape("text", "visuals-lens-now", { y: bottom + 13, "text-anchor": "middle" });
    const span = faultMark(left, right, bottom);
    svg.append(...(span === undefined ? [] : [span]), grid, ...labels, ...rows.map(({ mark }) => mark), cursor, now);
    thinTexts(labels);
    // The slider has the width of the plot, so its thumb is at the cursor.
    set(range, "data-narrow", String(narrow));
    paintTable();
    showTime();
    return { state: "ready", marks: lanes.reduce((sum, lane) => sum + 1 + lane.marks.length + lane.measured.length, 0) };
  }

  const move = (next: number): void => {
    if (next === time) return;
    time = next;
    showTime();
    options.onTime?.(time);
  };
  range.addEventListener("input", () => {
    move(axis.time(Number(range.value) / STEPS));
  });
  range.addEventListener("keydown", (event) => {
    if (event.key === "Escape") choose(undefined);
  });

  container.append(element);
  render("create", draw);
  const stop = followSize(
    plot,
    () => (width === undefined ? undefined : { width, height: plot.clientHeight }),
    () => void render("size", draw),
  );

  let on = true;
  return {
    element,
    axis: () => axis,
    time: () => time,
    setTime(next): void {
      time = next;
      if (rows.length > 0) showTime();
    },
    setLanes(next, look = {}): void {
      lanes = next;
      if ("fault" in look) fault = look.fault ?? null;
      scale = look.scale ?? scale;
      axis = lensAxis(lanes, { scale, fault, least: options.least });
      time = Math.min(time, axis.end);
      if (!lanes.some(({ id }) => id === chosen)) chosen = undefined;
      render("data", draw);
    },
    lane: () => chosen,
    setLane(id): void {
      chosen = lanes.some((lane) => lane.id === id) ? id : undefined;
      if (rows.length > 0) showChoice();
    },
    dispose(): void {
      if (!on) return;
      on = false;
      stop();
      element.remove();
    },
  };
}
