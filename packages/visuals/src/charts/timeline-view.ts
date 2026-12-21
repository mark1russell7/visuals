import { TICK_GAP, chartElements, followSize, setAttribute as set, thinTexts } from "./dom.ts";
import { pixel as fmt } from "./frame.ts";
import { renderTelemetry, type ChartRenderFacts, type ChartTelemetry } from "./telemetry.ts";
import { createTimeWindow, sameRange, type TimeRange, type TimeWindow } from "./time-window.ts";
import { TIMELINE_WORDS, moveWindow, nearestStop, timelineGrip, timelinePicture, timelineSet, timelineTexts, timelineTime, timelineX, type TimelineData, type TimelineGrip, type TimelinePicture, type TimelineWords } from "./timeline-model.ts";

/** The parts of the look of a timeline that change with the data. */
export interface TimelineLook {
  /** The name of the timeline for a person who does not see it. A look with no name keeps the name of the timeline. */
  readonly label?: string | undefined;
}

/** The options of the view of a timeline. */
export interface TimelineOptions extends TimelineLook {
  /** The name of the timeline for a person who does not see it, for example "The jobs of the night". */
  readonly label: string;
  /** All the data: values over time, or spans of time. */
  readonly data: TimelineData;
  /** The window that the timeline shares with other viewers. With no window, the timeline makes its own. */
  readonly window?: TimeWindow | undefined;
  /** The words of the timeline. The default is `TIMELINE_WORDS`. */
  readonly words?: Partial<TimelineWords> | undefined;
  /** This function gives the text of a time, for example in a local time zone. With no function, the texts are in UTC. */
  readonly format?: ((time: number) => string) | undefined;
  /** This function starts after a person changes the window. A change of the window from the page does not start it. */
  readonly onWindow?: ((range: TimeRange | undefined) => void) | undefined;
  /** The tracer and the meter of the page. Each render gets a span and a point of the metrics of the render. With no telemetry, a render records nothing. */
  readonly telemetry?: ChartTelemetry | undefined;
}

/** The view of a timeline in a page. It has the low picture of all the data, the window on it, and a readout of the window. */
export interface TimelineView {
  /** The element of the timeline. It is in the container. */
  readonly element: HTMLElement;
  /** The window of the timeline. Bind each other viewer to it with `bindWindow`. */
  readonly window: TimeWindow;
  /** This function gives the faults of the data. The timeline draws no picture of data with a fault. */
  faults(): readonly { readonly part: string; readonly message: string }[];
  /** This function sets new data, and optionally a new name. The window stays. */
  setData(data: TimelineData, look?: TimelineLook): void;
  /** This function removes the timeline from the page. */
  dispose(): void;
}

/** The distance from an end of the window in which a mouse holds that end, in CSS pixels. */
const REACH = 8;

/** The same distance for a finger or a pen. A finger thus has a target of 44 pixels. */
const TOUCH_REACH = 22;

/** The least move of a pointer that makes a new window, in CSS pixels. A press outside the window with a smaller move removes the window. */
const MOVE = 4;

/** The size of the sign of an end of the window, in CSS pixels. */
const HANDLE = { width: 6, height: 20 } as const;

/** A move of a pointer that is in progress. */
interface Drag {
  readonly pointer: number;
  readonly grip: TimelineGrip;
  /** The `x` of the start of the move, and its time. */
  readonly x: number;
  readonly time: number;
  /** The window at the start of the move. */
  readonly before: TimeRange | undefined;
  moved: boolean;
}

/**
 * This function makes a timeline in a container of a page. The style sheet `@mark1russell7/visuals/charts.css` draws it.
 *
 * A person pulls over the picture to choose a window of time. A pull at an end of the window moves that end, and a pull in the window moves all of it.
 * A press outside the window, the key Escape and the button remove the window.
 * The timeline has two sliders for a keyboard and a screen reader: the start and the end of the window.
 * The view writes no inline style and no inline script.
 */
export function createTimeline(container: HTMLElement, options: TimelineOptions): TimelineView {
  const { make, shape, text } = chartElements(container.ownerDocument);
  const words: TimelineWords = { ...TIMELINE_WORDS, ...options.words };
  const model = options.window ?? createTimeWindow();
  let label = options.label;
  let data = timelineSet(options.data);
  let picture: TimelinePicture | undefined;
  let drag: Drag | undefined;

  const element = make("div", "visuals-chart visuals-timeline");
  element.setAttribute("role", "group");
  const plot = make("div", "visuals-timeline-plot");
  const slider = (name: string, title: string): HTMLInputElement => {
    const range = make("input", `visuals-timeline-range ${name}`);
    range.type = "range";
    range.min = "0";
    range.step = "1";
    range.setAttribute("aria-label", title);
    return range;
  };
  const start = slider("visuals-timeline-start", words.start);
  const end = slider("visuals-timeline-end", words.end);
  const svg = shape("svg", "visuals-timeline-picture", { "aria-hidden": "true", focusable: "false" });
  const message = make("p", "visuals-timeline-message");
  plot.append(start, end, svg, message);
  const foot = make("div", "visuals-timeline-foot");
  const readout = make("p", "visuals-timeline-readout");
  const all = make("button", "visuals-timeline-all");
  all.type = "button";
  all.textContent = words.all;
  foot.append(readout, all);
  element.append(plot, foot);

  // The parts of the window. They stay the same elements, so a move changes only their places.
  const before = shape("rect", "visuals-timeline-out");
  const after = shape("rect", "visuals-timeline-out");
  const inside = shape("rect", "visuals-timeline-window");
  const handle = (name: string): { readonly group: SVGGElement; readonly line: SVGPathElement; readonly grip: SVGRectElement } => {
    const group = shape("g", "visuals-timeline-handle", { "data-end": name });
    const line = shape("path", "visuals-timeline-edge");
    const grip = shape("rect", "visuals-timeline-grip", { width: HANDLE.width, height: HANDLE.height, rx: 3 });
    group.append(line, grip);
    return { group, line, grip };
  };
  const first = handle("start");
  const last = handle("end");

  const state = (): "ready" | "empty" | "fault" => (data.faults.length > 0 ? "fault" : data.all === undefined ? "empty" : "ready");
  /** This function records each render with a span and the metrics of the render. The marks are the times of the data. */
  const render = renderTelemetry("timeline", options.telemetry);
  const facts = (): ChartRenderFacts => ({ state: state(), marks: data.lines.times.length });

  /** This function shows the window: its place in the picture, the sliders, the readout and the button. */
  function showWindow(): void {
    const range = model.range();
    const shown = range ?? data.all;
    element.toggleAttribute("data-window", range !== undefined);
    // A button that goes away gives its focus to the slider of the start.
    if (range === undefined && (all.getRootNode() as Document | ShadowRoot).activeElement === all) start.focus({ preventScroll: true });
    all.hidden = range === undefined;
    if (shown === undefined) {
      readout.textContent = "";
      return;
    }
    const write = options.format ?? timelineTexts(data, range);
    for (const [slide, time] of [[start, shown.from], [end, shown.to]] as const) {
      slide.value = String(data.stops.indexOf(nearestStop(data.stops, time)));
      set(slide, "aria-valuetext", write(time));
    }
    readout.textContent = words.span(write(shown.from), write(shown.to));
    if (picture === undefined) return;
    const box = picture.plot;
    const from = timelineX(picture, shown.from), to = timelineX(picture, shown.to);
    const put = (rect: SVGRectElement, left: number, right: number): void => {
      set(rect, "x", fmt(left));
      set(rect, "width", fmt(Math.max(0, right - left)));
      set(rect, "y", fmt(box.y));
      set(rect, "height", fmt(box.h));
    };
    put(before, box.x, from);
    put(after, to, box.x + box.w);
    put(inside, from, to);
    for (const [{ line, grip }, x] of [[first, from], [last, to]] as const) {
      set(line, "d", `M${fmt(x)} ${fmt(box.y)}V${fmt(box.y + box.h)}`);
      set(grip, "x", fmt(x - HANDLE.width / 2));
      set(grip, "y", fmt(box.y + (box.h - HANDLE.height) / 2));
    }
  }

  /** This function shows the parts that do not change with the size: the name, the sliders and the message. */
  function drawFrame(): void {
    const now = state();
    set(element, "data-state", now);
    set(element, "aria-label", label);
    for (const slide of [start, end]) {
      slide.max = String(Math.max(0, data.stops.length - 1));
      slide.disabled = data.stops.length < 2;
    }
    message.hidden = now === "ready";
    message.textContent = now === "empty" ? words.empty : now === "fault" ? words.fault(data.faults[0]?.message ?? "") : "";
  }

  /** This function draws the picture for the size of the plot. A plot with no size has no picture. */
  function draw(): void {
    const size = { width: plot.clientWidth, height: plot.clientHeight };
    picture = size.width > 0 && size.height > 0 ? timelinePicture(data, size, options.format) : undefined;
    if (picture === undefined) svg.replaceChildren();
    else {
      const box = picture.plot;
      const base = box.y + box.h;
      const ticks = picture.xTicks.map((tick) => text(tick.text, { x: fmt(tick.at), y: fmt(base + TICK_GAP), dy: "0.8em", "text-anchor": tick.align }));
      svg.replaceChildren(
        inside,
        ...picture.lines.map((d) => shape("path", "visuals-timeline-line", { d })),
        before,
        after,
        shape("path", "visuals-chart-zero", { d: `M${fmt(box.x)} ${fmt(base)}H${fmt(box.x + box.w)}` }),
        ...ticks,
        first.group,
        last.group,
      );
      thinTexts(ticks);
    }
    showWindow();
  }

  /** This function sets the window after an action of a person. */
  function choose(range: TimeRange | undefined): void {
    if (sameRange(range, model.range())) {
      // A slider that a person moves too far goes back to its place.
      showWindow();
      return;
    }
    model.set(range);
    options.onWindow?.(range);
  }

  const stop = new AbortController();
  const on = { signal: stop.signal };
  const placeOf = (event: PointerEvent): number => event.clientX - svg.getBoundingClientRect().left;

  plot.addEventListener(
    "pointerdown",
    (event) => {
      if (picture === undefined || drag !== undefined || event.button !== 0 || data.stops.length < 2) return;
      const x = placeOf(event);
      const range = model.range();
      const grip = timelineGrip(picture, range, x, event.pointerType === "mouse" ? REACH : TOUCH_REACH);
      drag = { pointer: event.pointerId, grip, x, time: timelineTime(picture, x), before: range, moved: false };
      set(plot, "data-grip", grip);
      // The plot then gets each move of the pointer, also outside the picture.
      try {
        plot.setPointerCapture?.(event.pointerId);
      } catch {
        // The pointer ended before this event came, or a program sent the event. The moves in the plot still come.
      }
    },
    on,
  );
  plot.addEventListener(
    "pointermove",
    (event) => {
      if (picture === undefined) return;
      const x = placeOf(event);
      if (drag === undefined) {
        // The pointer tells which part it can hold.
        set(plot, "data-grip", timelineGrip(picture, model.range(), x, REACH));
        return;
      }
      if (event.pointerId !== drag.pointer) return;
      drag.moved ||= Math.abs(x - drag.x) >= MOVE;
      if (drag.moved) choose(moveWindow(data, drag.grip, drag.before, drag.time, timelineTime(picture, x)));
    },
    on,
  );
  plot.addEventListener(
    "pointerup",
    (event) => {
      if (drag === undefined || event.pointerId !== drag.pointer) return;
      const { grip, moved } = drag;
      drag = undefined;
      if (!moved && grip === "new") choose(undefined);
      // The arrow keys then continue from the window of the pointer.
      (grip === "end" ? end : start).focus({ preventScroll: true });
    },
    on,
  );
  plot.addEventListener(
    "pointercancel",
    (event) => {
      if (drag === undefined || event.pointerId !== drag.pointer) return;
      // The browser takes the pointer, for example for a move of the page. The window goes back.
      const range = drag.before;
      drag = undefined;
      choose(range);
    },
    on,
  );
  // The default of this event takes the focus from a slider and marks the texts of the page.
  plot.addEventListener("mousedown", (event) => void event.preventDefault(), on);
  for (const [slide, grip] of [[start, "start"], [end, "end"]] as const) {
    slide.addEventListener(
      "input",
      () => {
        const at = Number(slide.value);
        // The two ends keep one step between them.
        const other = Number((grip === "start" ? end : start).value);
        const kept = grip === "start" ? Math.min(at, other - 1) : Math.max(at, other + 1);
        const time = data.stops[Math.min(data.stops.length - 1, Math.max(0, kept))];
        if (time !== undefined) choose(moveWindow(data, grip, model.range(), time, time));
      },
      on,
    );
  }
  element.addEventListener(
    "keydown",
    (event) => {
      if (event.key !== "Escape" || model.range() === undefined) return;
      // A dialog around the timeline then stays open.
      event.preventDefault();
      event.stopPropagation();
      choose(undefined);
    },
    on,
  );
  all.addEventListener("click", () => void choose(undefined), on);

  const drawAll = (): ChartRenderFacts => {
    drawFrame();
    draw();
    return facts();
  };
  container.append(element);
  render("create", drawAll);
  const unlisten = model.listen(showWindow);
  // The picture has the width of its container. A new width gives new ticks, and the texts keep their size.
  let unfollow: (() => void) | undefined = followSize(
    plot,
    () => picture?.size,
    () => {
      render("size", () => {
        draw();
        return facts();
      });
    },
  );

  return {
    element,
    window: model,
    faults: () => data.faults,
    setData(next, look): void {
      data = timelineSet(next);
      label = look?.label ?? label;
      render("data", drawAll);
    },
    dispose(): void {
      if (unfollow === undefined) return;
      unfollow();
      unfollow = undefined;
      unlisten();
      stop.abort();
      element.remove();
    },
  };
}
