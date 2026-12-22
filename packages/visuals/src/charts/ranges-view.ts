import type { ChartAxis } from "./axis.ts";
import { chartElements, followChoice, followSize, setAttribute as set, thinTexts } from "./dom.ts";
import { pixel as fmt, stepCount, type ChartSize } from "./frame.ts";
import {
  RANGE_MEASURES,
  RANGE_WORDS,
  checkRanges,
  rangeAxes,
  rangeBar,
  rangeCardText,
  rangeCardTexts,
  rangeStrip,
  rangeStripHeight,
  rangeText,
  rangeValuesText,
  type RangeCardTexts,
  type RangeCards,
  type RangeFact,
  type RangeFault,
  type RangeFormat,
  type RangeWords,
} from "./ranges-model.ts";
import { renderTelemetry, type ChartRenderFacts, type ChartTelemetry } from "./telemetry.ts";

/** The parts of the look of range cards that change with the data. */
export interface RangeCardsLook {
  /** The name of the chart for a person who does not see it. A look with no name keeps the name of the chart. */
  readonly label?: string | undefined;
  /** The texts of the values: the values of the cards, the ticks, the readout and the text for a screen reader. */
  readonly format?: RangeFormat | undefined;
}

/** The options of the view of range cards. */
export interface RangeCardsOptions extends RangeCardsLook {
  /** The name of the chart for a person who does not see it, for example "The wait of each level of the queue". */
  readonly label: string;
  /** The first data of the chart. */
  readonly data: RangeCards;
  /** The words of the chart. The default is `RANGE_WORDS`. */
  readonly words?: Partial<RangeWords> | undefined;
  /**
   * This function starts after a person chooses a card with a pointer or a key, or leaves the chart.
   * The index is the index of the card in the data. A page shows the details of that card.
   */
  readonly onCard?: ((index: number | undefined) => void) | undefined;
  /**
   * The tracer and the meter of the page. Each render gets a span and a point of the metrics of the render. `chartTelemetry` of `./charts/otel` gives them.
   * With no telemetry, a render records nothing.
   */
  readonly telemetry?: ChartTelemetry | undefined;
}

/** The view of range cards in a page. It has a legend, a grid of cards, and a readout of the chosen card. */
export interface RangeCardsView {
  /** The element of the chart. It is in the container. */
  readonly element: HTMLElement;
  /** This function gives the data of the chart. */
  data(): RangeCards;
  /** This function gives the faults of the data. The chart shows no card of data with a fault. */
  faults(): readonly RangeFault[];
  /** This function sets new data, and optionally a new look. A part of the look that it does not get stays. */
  setData(data: RangeCards, look?: RangeCardsLook): void;
  /** This function gives the index of the chosen card, or `undefined` when the chart shows no card. */
  card(): number | undefined;
  /** This function sets the chosen card from the page. It does not start `onCard`. */
  setCard(index: number | undefined): void;
  /** This function removes the chart from the page. */
  dispose(): void;
}

/** The space in CSS pixels for each step of an axis. A narrow card thus has fewer ticks. */
const STEP_SPACE = 56;

/** The largest count of the steps of an axis. */
const STEP_LIMIT = 6;

/** The parts of one card in the page. */
interface CardParts {
  readonly card: HTMLElement;
  /** The box that has the width of the picture. */
  readonly strip: HTMLElement;
  readonly svg: SVGSVGElement;
  /** The ghost of each measure: the bar of the chosen card, in this card. */
  ghosts: SVGRectElement[];
  /** The track of each measure, where the ghost goes. */
  tracks: { readonly x: number; readonly y: number; readonly w: number; readonly h: number }[];
}

/**
 * This function makes the view of range cards in a container of a page. The style sheet `@mark1russell7/visuals/charts.css` draws it.
 *
 * Each card has its name, its key fact, a note, its facts and a picture. The picture has one row for each measure.
 * A row has the bar of the range of the card, from its low value to its high value. A mark shows the middle value.
 * Each card shows a measure on the same axis, so a person can compare the cards: they are small multiples.
 *
 * A pointer chooses the card below it. Each other card then shows the bars of the chosen card as outlines. The readout tells its values.
 * The chart has an `input` of the type `range`, so a keyboard and a screen reader go through the cards.
 * The view writes no inline style and no inline script.
 */
export function createRangeCards(container: HTMLElement, options: RangeCardsOptions): RangeCardsView {
  const page = container.ownerDocument;
  const { make, shape, text, sign } = chartElements(page);
  const words: RangeWords = { ...RANGE_WORDS, ...options.words };
  let data = options.data;
  let look: RangeCardsLook = { label: options.label, format: options.format };
  let faults = checkRanges(data);
  /** The texts of the cards, in the sequence of their indexes. Data with a fault has no card. */
  let texts: readonly RangeCardTexts[] = [];
  let parts: CardParts[] = [];
  let axes: readonly ChartAxis[] = [];
  /** The size of the plot after the last picture. The plot gets a new picture when its size changes. */
  let drawn: ChartSize | undefined;
  let chosen: number | undefined;

  /** The sign of a range: a bar with the mark of its middle value. */
  const barSign = (): SVGSVGElement => sign(shape("rect", "visuals-ranges-bar", { x: 1, y: 2.5, width: 14, height: 5, rx: 1 }));
  const midSign = (): SVGSVGElement => sign(shape("path", "visuals-ranges-mid", { d: "M8 0.5V9.5" }));
  const ghostSign = (): SVGSVGElement => sign(shape("rect", "visuals-ranges-ghost", { x: 1, y: 2.5, width: 14, height: 5, rx: 1 }));

  const element = make("div", "visuals-chart visuals-ranges");
  element.setAttribute("role", "group");
  const legend = make("ul", "visuals-chart-legend");
  const plot = make("div", "visuals-ranges-plot");
  const range = make("input", "visuals-ranges-range");
  range.type = "range";
  range.min = "0";
  range.step = "1";
  const grid = make("div", "visuals-ranges-grid");
  const message = make("p", "visuals-ranges-message");
  plot.append(range, grid, message);
  /** The chart as one text. The style sheet hides it from the eye, and a screen reader reads it. */
  const summary = make("p", "visuals-ranges-summary");
  const readout = make("p", "visuals-ranges-readout");
  // The slider has the same values as its text. A screen reader says them one time.
  readout.setAttribute("aria-hidden", "true");
  element.append(legend, plot, summary, readout);

  /** The state of the data: data with a fault and data with no card have no picture. */
  const state = (): "ready" | "empty" | "fault" => (faults.length > 0 ? "fault" : data.cards.length === 0 ? "empty" : "ready");

  /** This function makes the list of the facts of a card. A card with no fact has no list. */
  function factList(facts: readonly RangeFact[]): HTMLDListElement[] {
    if (facts.length === 0) return [];
    const list = make("dl", "visuals-ranges-facts");
    for (const fact of facts) {
      const name = make("dt", "visuals-ranges-term");
      name.textContent = fact.name;
      const value = make("dd", "visuals-ranges-detail");
      value.textContent = fact.value;
      list.append(name, value);
    }
    return [list];
  }

  /** This function makes the card of a text: its head, its note, its facts and the box of its picture. */
  function makeCard(card: RangeCardTexts, index: number): CardParts {
    const box = make("div", "visuals-ranges-card");
    box.setAttribute("data-index", String(index));
    const head = make("p", "visuals-ranges-head");
    const name = make("span", "visuals-ranges-name");
    name.textContent = card.name;
    head.append(name);
    if (card.tag !== undefined) {
      const tag = make("span", "visuals-ranges-tag");
      // The name of the key fact is for a screen reader. The eye sees its value next to the name of the card.
      const hidden = make("span", "visuals-ranges-hidden");
      hidden.textContent = `${card.tag.name}: `;
      tag.append(hidden, card.tag.value);
      head.append(tag);
    }
    box.append(head);
    if (card.note !== undefined) {
      const note = make("p", "visuals-ranges-note");
      note.textContent = card.note;
      box.append(note);
    }
    box.append(...factList(card.facts));
    const strip = make("div", "visuals-ranges-strip");
    const svg = shape("svg", "visuals-ranges-picture", { "aria-hidden": "true", focusable: "false" });
    strip.append(svg);
    box.append(strip);
    return { card: box, strip, svg, ghosts: [], tracks: [] };
  }

  /**
   * This function shows the parts of the chart that do not change with its size.
   * They are the name, the legend, the slider, the message, the cards and the text of the chart.
   */
  function drawFrame(): void {
    const now = state();
    const ready = now === "ready";
    texts = ready ? rangeCardTexts(data, look.format, words) : [];
    const entry = (part: SVGElement, name: string): HTMLLIElement => {
      const item = make("li", "visuals-chart-entry");
      item.append(part, name);
      return item;
    };
    set(element, "data-state", now);
    set(element, "aria-label", look.label ?? "");
    set(range, "aria-label", look.label ?? "");
    const middle = data.cards.some((card) => card.ranges.some((item) => item?.mid !== undefined));
    legend.replaceChildren(...(ready && data.measures.length > 0 ? [entry(barSign(), words.span(words.low, words.high)), ...(middle ? [entry(midSign(), words.mid)] : [])] : []));
    parts = texts.map(makeCard);
    grid.replaceChildren(...parts.map((part) => part.card));
    grid.hidden = !ready;
    range.max = String(Math.max(0, texts.length - 1));
    range.disabled = texts.length === 0;
    if (!(Number(range.value) < texts.length)) range.value = "0";
    message.hidden = ready;
    message.textContent = now === "empty" ? words.empty : now === "fault" ? words.fault(faults[0]?.message ?? "") : "";
    summary.textContent = ready ? rangeText(data, look.format, words) : "";
  }

  /** This function draws the picture of each card for the width of its box. A card with no width has no picture. */
  function draw(): void {
    // The function reads each width before it writes, so the page computes its layout one time.
    const widths = parts.map((part) => part.strip.clientWidth);
    const first = widths.find((width) => width > 0) ?? 0;
    // Each card has the same axes, from the width of the first card. The cards of a grid have one width.
    axes = rangeAxes(data, stepCount(first, STEP_SPACE, STEP_LIMIT));
    const { line, mid } = RANGE_MEASURES;
    parts.forEach((part, index) => {
      const width = widths[index] ?? 0;
      const height = rangeStripHeight(data.measures.length);
      set(part.svg, "width", String(width));
      set(part.svg, "height", String(height));
      set(part.svg, "viewBox", `0 0 ${String(width)} ${String(height)}`);
      if (width <= 0) {
        part.svg.replaceChildren();
        part.ghosts = [];
        part.tracks = [];
        return;
      }
      const strip = rangeStrip(data, index, width, axes, { format: look.format });
      const told = texts[index];
      const children: SVGElement[] = [];
      const labels: SVGTextElement[][] = [];
      part.ghosts = [];
      part.tracks = [];
      for (const row of strip.rows) {
        const measure = data.measures[row.measure];
        const range = told?.ranges[row.measure];
        const name = shape("text", "visuals-ranges-measure", { x: fmt(row.track.x), y: fmt(row.top + line / 2), dy: "0.35em" });
        name.textContent = measure === undefined ? "" : measure.scale === "log" ? words.log(measure.name) : measure.name;
        const said = shape("text", "visuals-ranges-value", { x: fmt(row.track.x + row.track.w), y: fmt(row.top + line / 2), dy: "0.35em", "text-anchor": "end" });
        said.textContent = range === undefined ? words.none : range.mid !== undefined ? words.point(words.mid, range.mid) : words.span(range.low, range.high);
        said.toggleAttribute("data-none", range === undefined);
        const lines = row.ticks.map((tick) =>
          shape("path", "visuals-chart-grid", { d: `M${fmt(Math.round(tick.at) + 0.5)} ${fmt(row.track.y - 2)}V${fmt(row.track.y + row.track.h + 2)}` }),
        );
        const track = shape("rect", "visuals-ranges-track", { x: fmt(row.track.x), y: fmt(row.track.y + row.track.h / 2 - 1), width: fmt(row.track.w), height: 2 });
        const ghost = shape("rect", "visuals-ranges-ghost", { rx: 2 });
        part.ghosts.push(ghost);
        part.tracks.push(row.track);
        children.push(name, said, ...lines, track, ghost);
        if (row.bar !== undefined) {
          const bar = row.bar.bar;
          children.push(shape("rect", "visuals-ranges-bar", { x: fmt(bar.x), y: fmt(bar.y), width: fmt(bar.w), height: fmt(bar.h), rx: 2 }));
          if (row.bar.mid !== undefined) {
            const center = row.track.y + row.track.h / 2;
            children.push(shape("path", "visuals-ranges-mid", { d: `M${fmt(row.bar.mid)} ${fmt(center - mid / 2)}V${fmt(center + mid / 2)}` }));
          }
        }
        const ticks = row.ticks.map((tick) => text(tick.text, { x: fmt(tick.at), y: fmt(row.tickY), dy: "0.35em", "text-anchor": tick.align }));
        labels.push(ticks);
        children.push(...ticks);
      }
      part.svg.replaceChildren(...children);
      // The texts of the ticks of a narrow card touch each other. Some of them go.
      for (const ticks of labels) thinTexts(ticks);
    });
    drawn = { width: plot.clientWidth, height: plot.clientHeight };
    show();
  }

  /** This function shows the chosen card: its border, the ghosts in the other cards, the readout, and the text of the slider. */
  function show(): void {
    const here = texts[Number(range.value)];
    set(range, "aria-valuetext", here === undefined ? (message.textContent ?? "") : rangeCardText(data, here, words));
    const card = chosen === undefined ? undefined : data.cards[chosen];
    parts.forEach((part, index) => {
      part.card.toggleAttribute("data-on", index === chosen);
      part.ghosts.forEach((ghost, measure) => {
        const track = part.tracks[measure];
        const axis = axes[measure];
        const shown = index === chosen || card === undefined || track === undefined || axis === undefined ? undefined : rangeBar(card.ranges[measure], axis, track);
        ghost.toggleAttribute("data-on", shown !== undefined);
        if (shown === undefined) return;
        set(ghost, "x", fmt(shown.bar.x));
        set(ghost, "y", fmt(shown.bar.y));
        set(ghost, "width", fmt(shown.bar.w));
        set(ghost, "height", fmt(shown.bar.h));
      });
    });
    const told = chosen === undefined ? undefined : texts[chosen];
    if (told === undefined) {
      readout.replaceChildren();
      return;
    }
    const name = make("span", "visuals-ranges-chosen");
    name.append(ghostSign(), told.name);
    const facts = data.measures.map((measure, at) => {
      const fact = make("span", "visuals-ranges-fact");
      fact.textContent = words.item(measure.name, rangeValuesText(told.ranges[at], words));
      return fact;
    });
    readout.replaceChildren(name, ...facts);
  }

  /** This function sets the chosen card. `tell` is true for a change that the page did not make. */
  function choose(index: number | undefined, tell: boolean): void {
    const next = index !== undefined && index >= 0 && index < texts.length ? index : undefined;
    if (next === chosen) return;
    chosen = next;
    if (next !== undefined) range.value = String(next);
    show();
    if (tell) options.onCard?.(next);
  }

  const unchoose = followChoice(
    plot,
    range,
    (event) => {
      // The card below the pointer is the card that has its point. The target of the event is not always that card, for example during a capture.
      const at = parts.findIndex((part) => {
        const box = part.card.getBoundingClientRect();
        return event.clientX >= box.left && event.clientX < box.right && event.clientY >= box.top && event.clientY < box.bottom;
      });
      // In the space between two cards, the chosen card stays.
      return at < 0 ? chosen : at;
    },
    () => chosen,
    (index) => {
      choose(index, true);
    },
  );

  /** This function records each render with a span and the metrics of the render. */
  const render = renderTelemetry("ranges", options.telemetry);
  const facts = (): ChartRenderFacts => ({ state: state(), marks: data.cards.length });

  range.value = "0";
  container.append(element);
  render("create", () => {
    drawFrame();
    draw();
    return facts();
  });

  // A card has the width of its column. A new width gives new ticks, and the bars keep their values.
  let unfollow: (() => void) | undefined = followSize(
    plot,
    () => drawn,
    () => {
      render("size", () => {
        draw();
        return facts();
      });
    },
  );

  return {
    element,
    data: () => data,
    faults: () => faults,
    setData(next, nextLook): void {
      data = next;
      if (nextLook !== undefined) look = { ...look, ...nextLook, label: nextLook.label ?? look.label };
      render("data", () => {
        faults = checkRanges(data);
        drawFrame();
        if (chosen !== undefined && chosen >= texts.length) chosen = undefined;
        draw();
        return facts();
      });
    },
    card: () => chosen,
    setCard(index): void {
      choose(index, false);
    },
    dispose(): void {
      if (unfollow === undefined) return;
      unfollow();
      unfollow = undefined;
      unchoose();
      element.remove();
    },
  };
}
