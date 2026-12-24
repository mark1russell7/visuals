import { lessMotion } from "../motion.ts";
import { frameLoop, watchOnScreen } from "../stage/loop.ts";
import { chartElements, followChoice, followSize, setAttribute as set, thinTexts } from "./dom.ts";
import { pixel as fmt } from "./frame.ts";
import { CHART_FAULT_MESSAGE, omissionLog, type ChartLogger } from "./log.ts";
import {
  RHYTHM_LIMITS,
  RHYTHM_LOOP,
  RHYTHM_PLAY_TIME,
  RHYTHM_PULSE,
  RHYTHM_SIZES,
  RHYTHM_WORDS,
  checkRhythms,
  rhythmBeats,
  rhythmPassed,
  rhythmPicture,
  rhythmText,
  rhythmTexts,
  rhythmWindow,
  rhythmX,
  type RhythmBeat,
  type RhythmFault,
  type RhythmMark,
  type RhythmPicture,
  type RhythmWindow,
  type RhythmWords,
  type Rhythms,
} from "./rhythm-model.ts";
import type { ShapeCell, ShapeTable, ShapeTableColumn } from "./shape-table-model.ts";
import { createShapeTable } from "./shape-table-view.ts";
import { renderTelemetry, type ChartRenderFacts, type ChartTelemetry } from "./telemetry.ts";

/** The parts of the look of the rhythms that change with the data. */
export interface RhythmLook {
  /** The name of the chart for a person who does not see it. A look with no name keeps the name of the chart. */
  readonly label?: string | undefined;
}

/** The options of the view of the rhythms. */
export interface RhythmOptions extends RhythmLook {
  /** The name of the chart for a person who does not see it, for example "Three beats against four". */
  readonly label: string;
  /** The first data of the chart. */
  readonly data: Rhythms;
  /** The words of the chart. The default is `RHYTHM_WORDS`. */
  readonly words?: Partial<RhythmWords> | undefined;
  /** This function starts after a person chooses a mark with a pointer or a key, or leaves the chart. */
  readonly onMark?: ((mark: RhythmMark | undefined) => void) | undefined;
  /**
   * This function starts at each beat that the player goes through. Beats of more than one rhythm at one time start it one time.
   * A page plays its sound here. The chart itself has no sound.
   */
  readonly onBeat?: ((beat: RhythmBeat) => void) | undefined;
  /** The logger of the warnings about data that the chart cannot draw. With no logger, the warnings go to otel-ts in Node, and nowhere in a browser. */
  readonly logger?: ChartLogger | undefined;
  /**
   * The tracer and the meter of the page. Each render gets a span and a point of the metrics of the render. `chartTelemetry` of `./charts/otel` gives them.
   * With no telemetry, a render records nothing.
   */
  readonly telemetry?: ChartTelemetry | undefined;
}

/** The view of the rhythms in a page. It has the buttons, a legend, the picture, a readout of the chosen mark and a table of the times. */
export interface RhythmView {
  /** The element of the chart. It is in the container. */
  readonly element: HTMLElement;
  /** This function gives the data of the chart. */
  data(): Rhythms;
  /** This function gives the faults of the data. Data with a fault has no picture. */
  faults(): readonly RhythmFault[];
  /** This function sets new data, and optionally a new look. The player stops, and the chart shows the full loop. */
  setData(data: Rhythms, look?: RhythmLook): void;
  /** This function gives the part of the loop that the chart shows. */
  window(): RhythmWindow;
  /** This function sets the part of the loop that the chart shows. A window outside the loop goes to the nearest place inside it. */
  setWindow(window: RhythmWindow): void;
  /** This function gives the chosen mark, or `undefined` when the chart has no chosen mark. */
  mark(): RhythmMark | undefined;
  /** This function tells if the player plays. */
  playing(): boolean;
  play(): void;
  pause(): void;
  /** This function stops the player and removes the chart from the page. */
  dispose(): void;
}

/** This function tells if two marks are the same place of the same rhythm. A zoom makes new marks, and the chosen mark stays. */
const sameMark = (a: RhythmMark, b: RhythmMark | undefined): boolean => a.part === b?.part && a.exact === b.exact;

/**
 * This function makes the view of the rhythms of one loop in a container of a page. The style sheet `@mark1russell7/visuals/charts.css` draws it.
 *
 * Each rhythm is a lane with one dot for each beat. A line through the lanes joins the beats at the same time. Each time is a fraction with no rounding.
 * A person moves closer with the buttons, or with the keys + and -. Each lane then shows the next subdivisions of its beats. The key 0 shows the full loop.
 *
 * A pointer chooses the nearest mark. The chart has an `input` of the type `range`, so a keyboard and a screen reader go through the marks.
 * The button Play moves a line through the loop, and each beat becomes large for a moment. A person who asks for less motion sees the line go from beat to beat, with no pulse.
 * A table has the same times as text. The view writes no inline style and no HTML from the data.
 */
export function createRhythm(container: HTMLElement, options: RhythmOptions): RhythmView {
  const { make, shape, text, sign } = chartElements(container.ownerDocument);
  const words: RhythmWords = { ...RHYTHM_WORDS, ...options.words };
  const log = omissionLog("rhythm", options.logger, CHART_FAULT_MESSAGE);
  let data = options.data;
  let label = options.label;
  let faults = checkRhythms(data);
  let beats: readonly RhythmBeat[] = [];
  let shown: RhythmWindow = RHYTHM_LOOP;
  let picture: RhythmPicture | undefined;
  /** The marks of the picture in the order of the slider: by rhythm, then by time. */
  let marks: readonly RhythmMark[] = [];
  let dots: readonly SVGElement[] = [];
  let lines: readonly SVGElement[] = [];
  let chosen: RhythmMark | undefined;
  /** The place that a zoom keeps in its middle: the last chosen mark, or the middle of the window. */
  let middle: number | undefined;
  /** The place of the player, in loops since its start. */
  let place = 0;
  let playing = false;
  /** The marks that are large, with the time at which each becomes small again. */
  let pulses: { readonly mark: SVGElement; readonly until: number }[] = [];

  const state = (): "ready" | "empty" | "fault" => (faults.length > 0 ? "fault" : data.parts.length === 0 ? "empty" : "ready");

  const element = make("div", "visuals-chart visuals-rhythm");
  element.setAttribute("role", "group");
  const button = (name: string, says: string, press: () => void, key?: string): HTMLButtonElement => {
    const made = make("button", `visuals-rhythm-${name}`);
    made.setAttribute("type", "button");
    made.textContent = says;
    if (key !== undefined) made.setAttribute("aria-keyshortcuts", key);
    made.addEventListener("click", press);
    return made;
  };
  const tools = make("div", "visuals-rhythm-tools");
  const toggle = button("play", words.play, () => {
    if (playing) pause();
    else play();
  });
  const closer = button("closer", words.closer, () => void zoom(1 / 2), "+");
  const wider = button("wider", words.wider, () => void zoom(2), "-");
  const earlier = button("earlier", words.earlier, () => void move(-1));
  const later = button("later", words.later, () => void move(1));
  const all = button("all", words.all, () => void show(RHYTHM_LOOP), "0");
  tools.append(toggle, closer, wider, earlier, later, all);
  const legend = make("ul", "visuals-chart-legend");
  const plot = make("div", "visuals-rhythm-plot");
  const range = make("input", "visuals-rhythm-range");
  range.type = "range";
  range.min = "0";
  range.step = "1";
  const svg = shape("svg", "visuals-rhythm-picture", { "aria-hidden": "true", focusable: "false" });
  const ring = shape("circle", "visuals-rhythm-ring", { r: RHYTHM_SIZES.beat + 4 });
  const cursor = shape("path", "visuals-rhythm-cursor");
  const message = make("p", "visuals-rhythm-message");
  plot.append(range, svg, message);
  /** The chart as one text. The style sheet hides it from the eye, and a screen reader reads it. */
  const summary = make("p", "visuals-rhythm-summary");
  const readout = make("p", "visuals-rhythm-readout");
  // The slider has the same values as its text. A screen reader says them one time.
  readout.setAttribute("aria-hidden", "true");
  const more = make("details", "visuals-rhythm-table");
  const title = make("summary", "visuals-rhythm-title");
  title.textContent = words.table;
  more.append(title);
  element.append(tools, legend, plot, summary, readout, more);

  const beatSign = (): SVGSVGElement => sign(shape("circle", "visuals-rhythm-beat", { cx: 8, cy: 5, r: 4.5 }));
  const sharedSign = (): SVGSVGElement => sign(shape("circle", "visuals-rhythm-beat", { cx: 8, cy: 5, r: 4.5, "data-shared": "" }));
  const partSign = (): SVGSVGElement => sign(shape("path", "visuals-rhythm-part", { d: "M8 0V10" }));

  /** This function gives the table of the marks that the picture shows. */
  function tableOf(): ShapeTable {
    const [rhythm, mark, at, time, same] = words.columns;
    const columns: readonly ShapeTableColumn[] = [
      { field: "rhythm", name: rhythm, kind: "text" },
      { field: "mark", name: mark, kind: "text" },
      { field: "place", name: at, kind: "text" },
      ...(data.loop === undefined ? [] : [{ field: "time", name: time, kind: "text" as const }]),
      { field: "same", name: same, kind: "text" },
    ];
    const rows = marks.map((one): readonly ShapeCell[] => {
      const { name = "", beats: count = 0 } = data.parts[one.part] ?? {};
      const seconds = one.seconds === undefined || one.time === undefined ? [] : [words.seconds(one.seconds, one.time)];
      return [name, words.mark(one.beat + 1, count, one.inside), one.exact, ...seconds, one.same.map((part) => data.parts[part]?.name ?? "").join(", ")];
    });
    return { shape: "rhythm", title: words.table, parts: [{ name: "marks", title: words.table, columns, rows }], faults: [] };
  }
  const table = createShapeTable(more, { shape: "rhythm", data: undefined, label: words.table, read: tableOf });

  /** This function shows the parts of the chart that do not change with its size or its window. */
  function drawFrame(): void {
    const now = state();
    const ready = now === "ready";
    beats = ready ? rhythmBeats(data) : [];
    set(element, "data-state", now);
    set(element, "aria-label", label);
    set(range, "aria-label", label);
    message.hidden = ready;
    message.textContent = now === "empty" ? words.empty : now === "fault" ? words.fault(faults[0]?.message ?? "") : "";
    summary.textContent = ready ? rhythmText(data, words) : "";
    more.hidden = !ready;
    toggle.disabled = !ready;
    void log(label, faults);
  }

  /** This function draws the window for the width of the plot. */
  function draw(): void {
    const width = plot.clientWidth;
    picture = state() === "ready" && width > 0 ? rhythmPicture(data, width, shown) : undefined;
    svg.toggleAttribute("data-empty", picture === undefined);
    pulses = [];
    if (picture === undefined) {
      marks = [];
      dots = [];
      lines = [];
      set(svg, "height", "0");
      svg.replaceChildren();
    } else {
      const { height, plot: box, lanes, shared, ticks } = picture;
      set(svg, "width", String(width));
      set(svg, "height", String(height));
      set(svg, "viewBox", `0 0 ${String(width)} ${String(height)}`);
      const bottom = box.y + box.h;
      const grid = ticks.map((tick) => shape("path", "visuals-chart-grid", { d: `M${fmt(Math.round(tick.at) + 0.5)} ${fmt(box.y)}V${fmt(bottom)}` }));
      const [first, last] = [lanes[0]?.y ?? 0, lanes.at(-1)?.y ?? 0];
      lines = shared.map(({ x }) => shape("path", "visuals-rhythm-shared", { d: `M${fmt(x)} ${fmt(first)}V${fmt(last)}` }));
      const places = lanes.flatMap(({ marks: own, y }) => own.map((one) => ({ ...one, y })));
      marks = places.map(({ mark }) => mark);
      dots = places.map(({ mark, x, y }) => {
        // A smaller subdivision has a shorter line.
        const half = Math.max(3, 9 - 2 * mark.level);
        if (mark.level > 0) return shape("path", "visuals-rhythm-part", { d: `M${fmt(x)} ${fmt(y - half)}V${fmt(y + half)}` });
        const dot = shape("circle", "visuals-rhythm-beat", { cx: fmt(x), cy: fmt(y), r: RHYTHM_SIZES.beat });
        dot.toggleAttribute("data-shared", mark.same.length > 0);
        return dot;
      });
      const lane = lanes.map(({ y }) => shape("path", "visuals-rhythm-lane", { d: `M${fmt(box.x)} ${fmt(y)}H${fmt(box.x + box.w)}` }));
      // The line of the beats at the start of the loop stays clear of the texts next to it.
      const names = lanes.map(({ part, top }) => {
        const { name = "", beats: count = 0 } = data.parts[part] ?? {};
        const head = shape("text", "visuals-rhythm-name", { x: fmt(box.x + 8), y: fmt(top + 14) });
        head.textContent = words.item(name, words.beats(count));
        return head;
      });
      const told = places.flatMap(({ x, y, label: says }) => (says === undefined ? [] : [text(says, { x: fmt(x < box.x + 12 ? x + 8 : x), y: fmt(y + 21), "text-anchor": x < box.x + 12 ? "start" : x > box.x + box.w - 12 ? "end" : "middle" })]));
      const axis = shape("path", "visuals-chart-zero", { d: `M${fmt(box.x)} ${fmt(bottom + 0.5)}H${fmt(box.x + box.w)}` });
      const labels = ticks.map((tick) => text(tick.text, { x: fmt(tick.at), y: fmt(bottom + 17), "text-anchor": tick.align }));
      svg.replaceChildren(...grid, ...lines, ...lane, cursor, ...dots, ring, ...names, ...told, axis, ...labels);
      thinTexts(labels);
    }
    range.max = String(Math.max(0, marks.length - 1));
    range.disabled = marks.length === 0;
    const at = marks.findIndex((mark) => sameMark(mark, chosen));
    if (at >= 0) range.value = String(at);
    else if (!(Number(range.value) < marks.length)) range.value = "0";
    const span = shown.to - shown.from;
    const has = picture !== undefined;
    closer.disabled = !has || span <= RHYTHM_LIMITS.span;
    wider.disabled = !has || span >= 1;
    all.disabled = wider.disabled;
    earlier.disabled = !has || shown.from <= 0;
    later.disabled = !has || shown.to >= 1;
    legend.replaceChildren(
      ...(has
        ? [
            [beatSign, words.beat, true] as const,
            [sharedSign, words.shared, beats.some(({ parts }) => parts.length > 1)] as const,
            [partSign, words.subdivision, marks.some(({ level }) => level > 0)] as const,
          ].flatMap(([signOf, name, used]) => {
            if (!used) return [];
            const item = make("li", "visuals-chart-entry");
            item.append(signOf(), name);
            return [item];
          })
        : []),
    );
    table.setData(undefined);
    drawCursor();
    tell();
  }

  /** This function puts the line of the player at its place. A player that did not start has no line. */
  function drawCursor(): void {
    const at = place % 1;
    const inside = picture !== undefined && (playing || place > 0) && at >= shown.from && at <= shown.to;
    cursor.toggleAttribute("data-on", inside);
    if (!inside || picture === undefined) return;
    const { plot: box } = picture;
    set(cursor, "d", `M${fmt(rhythmX(picture, at))} ${fmt(box.y + 18)}V${fmt(box.y + box.h)}`);
  }

  /** This function shows the chosen mark: its ring, the readout and the text of the slider. */
  function tell(): void {
    const here = marks[Number(range.value)];
    const saysOf = (mark: RhythmMark): readonly string[] => {
      const { mark: name, time, gaps } = rhythmTexts(data, mark, words);
      return [name, time, ...gaps];
    };
    set(range, "aria-valuetext", here === undefined ? (message.textContent ?? "") : [data.parts[here.part]?.name ?? "", ...saysOf(here)].join(", "));
    const at = marks.findIndex((mark) => sameMark(mark, chosen));
    ring.toggleAttribute("data-on", at >= 0);
    if (at < 0 || chosen === undefined || picture === undefined) {
      readout.textContent = state() === "ready" ? words.window(...edges()) : "";
      return;
    }
    set(ring, "cx", fmt(rhythmX(picture, chosen.at)));
    set(ring, "cy", fmt(picture.lanes[chosen.part]?.y ?? 0));
    const name = make("span", "visuals-rhythm-value");
    name.append(chosen.level > 0 ? partSign() : chosen.same.length > 0 ? sharedSign() : beatSign(), data.parts[chosen.part]?.name ?? "");
    readout.replaceChildren(
      name,
      ...saysOf(chosen).map((part) => {
        const fact = make("span", "visuals-rhythm-fact");
        fact.textContent = part;
        return fact;
      }),
    );
  }

  /** This function gives the texts of the two ends of the window. */
  const edges = (): readonly [string, string] => [shown.from, shown.to].map((at) => String(Number(at.toFixed(4)))) as [string, string];

  /** This function sets the chosen mark, and tells the page. No index removes the choice. */
  function choose(index: number | undefined): void {
    const next = index === undefined ? undefined : marks[index];
    if (next === chosen || (next !== undefined && sameMark(next, chosen))) return;
    chosen = next;
    if (next !== undefined) {
      middle = next.at;
      range.value = String(index);
    }
    tell();
    options.onMark?.(next);
  }

  /** This function gives the index of the mark that is nearest to a pointer: first its lane, then its place in the lane. */
  function under(event: MouseEvent): number | undefined {
    if (picture === undefined) return undefined;
    const box = svg.getBoundingClientRect();
    const [x, y] = [event.clientX - box.left, event.clientY - box.top];
    const lane = Math.min(picture.lanes.length - 1, Math.max(0, Math.floor((y - picture.plot.y) / RHYTHM_SIZES.lane)));
    let best: number | undefined;
    let least = Infinity;
    marks.forEach((mark, index) => {
      const far = Math.abs(rhythmX(picture!, mark.at) - x);
      if (mark.part === lane && far < least) [best, least] = [index, far];
    });
    return best;
  }

  const render = renderTelemetry("rhythm", options.telemetry);
  const facts = (): ChartRenderFacts => ({ state: state(), marks: marks.length });
  const redraw = (cause: "data" | "size"): void =>
    void render(cause, () => {
      draw();
      return facts();
    });

  /** This function shows a different window. The middle of the next zoom is the chosen mark, or the middle of this window. */
  function show(next: RhythmWindow): void {
    const { from, to } = rhythmWindow((next.from + next.to) / 2, next.to - next.from);
    if (from === shown.from && to === shown.to) return;
    shown = { from, to };
    if (middle !== undefined && (middle < from || middle > to)) middle = undefined;
    if (chosen !== undefined && (chosen.at < from || chosen.at > to)) {
      chosen = undefined;
      options.onMark?.(undefined);
    }
    redraw("data");
  }

  function zoom(factor: number): void {
    const { from, to } = shown;
    show(rhythmWindow(middle ?? (from + to) / 2, (to - from) * factor));
  }

  /** This function moves the window by half of its size. */
  function move(side: -1 | 1): void {
    const { from, to } = shown;
    show(rhythmWindow((from + to) / 2 + (side * (to - from)) / 2, to - from));
  }

  const keys: Readonly<Record<string, () => void>> = { "+": () => void zoom(1 / 2), "=": () => void zoom(1 / 2), "-": () => void zoom(2), "0": () => void show(RHYTHM_LOOP) };
  element.addEventListener("keydown", (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || !Object.hasOwn(keys, event.key)) return;
    event.preventDefault();
    keys[event.key]?.();
  });
  const unchoose = followChoice(plot, range, under, () => (chosen === undefined ? undefined : marks.findIndex((mark) => sameMark(mark, chosen))), choose);

  /** This function tells the page of one beat, and makes its marks large for a moment. */
  function hit(beat: RhythmBeat, now: number): void {
    options.onBeat?.(beat);
    if (lessMotion()) return;
    marks.forEach((mark, at) => {
      const dot = dots[at];
      if (dot === undefined || mark.level > 0 || mark.exact !== beat.exact) return;
      dot.toggleAttribute("data-hit", true);
      pulses.push({ mark: dot, until: now + RHYTHM_PULSE });
    });
    picture?.shared.forEach((one, at) => {
      const line = lines[at];
      if (line === undefined || one.beat.exact !== beat.exact) return;
      line.toggleAttribute("data-hit", true);
      pulses.push({ mark: line, until: now + RHYTHM_PULSE });
    });
  }

  /** This function makes each mark small again after its time. */
  function rest(now: number): void {
    for (const { mark, until } of pulses) if (until <= now) mark.toggleAttribute("data-hit", false);
    pulses = pulses.filter(({ until }) => until > now);
  }

  const loop = frameLoop((now, seconds) => {
    rest(now);
    if (!playing) return pulses.length > 0;
    const next = place + seconds / (data.loop ?? RHYTHM_PLAY_TIME);
    const passed = rhythmPassed(beats, place, next);
    place = next;
    for (const beat of passed) hit(beat, now);
    // With less motion, the line goes from beat to beat, and it does not slide.
    if (passed.length > 0 || !lessMotion()) drawCursor();
    return true;
  });

  function play(): void {
    if (unfollow === undefined || playing || state() !== "ready") return;
    playing = true;
    // Each rhythm starts with a beat at the start of the loop. No picture goes through that first beat, so the player tells it here.
    const [first] = beats;
    if (place === 0 && first !== undefined) hit(first, performance.now());
    turned();
    loop.invalidate();
  }

  function pause(): void {
    if (!playing) return;
    playing = false;
    turned();
    loop.invalidate();
  }

  /** This function shows if the player plays. */
  function turned(): void {
    toggle.textContent = playing ? words.pause : words.play;
    set(element, "data-playing", String(playing));
    drawCursor();
  }

  range.value = "0";
  container.append(element);
  render("create", () => {
    drawFrame();
    draw();
    return facts();
  });
  turned();

  let unfollow: (() => void) | undefined = followSize(
    plot,
    () => (picture === undefined ? undefined : { width: picture.width, height: plot.clientHeight }),
    () => {
      redraw("size");
    },
  );
  const unwatch = watchOnScreen(element, (on) => {
    loop.setOnScreen(on);
  });

  return {
    element,
    data: () => data,
    faults: () => faults,
    setData(next, look): void {
      data = next;
      label = look?.label ?? label;
      faults = checkRhythms(data);
      playing = false;
      place = 0;
      shown = RHYTHM_LOOP;
      chosen = undefined;
      middle = undefined;
      render("data", () => {
        drawFrame();
        draw();
        return facts();
      });
      turned();
    },
    window: () => shown,
    setWindow: show,
    mark: () => chosen,
    playing: () => playing,
    play,
    pause,
    dispose(): void {
      if (unfollow === undefined) return;
      unfollow();
      unfollow = undefined;
      playing = false;
      loop.dispose();
      unwatch();
      unchoose();
      table.dispose();
      element.remove();
    },
  };
}
