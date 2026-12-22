import { fieldOf, numberOf, textOf } from "@mark1russell7/optional/read";
import { CHART_FAULT_MESSAGE, omissionLog } from "./log.ts";
import { partRows, themed, type ChartMount, type ChartMountInput } from "./mount-parts.ts";
import type { ChartOmission } from "./parts.ts";
import { rangeFormat, type RangeCard, type RangeCards, type RangeFormat, type RangeValues } from "./ranges-model.ts";
import { createRangeCards } from "./ranges-view.ts";

/**
 * The rows of the range cards: data of the shape `options`. Each option is a card.
 * Each measure is one range of a card: `lo` and `hi` are its ends, and `value` is its middle value.
 */
export interface RangesRows {
  readonly options: readonly { readonly id: string | number; readonly title: string; readonly summary?: string | undefined }[];
  readonly measures?: readonly { readonly option: string | number; readonly name: string; readonly value: number; readonly unit?: string | undefined; readonly lo?: number | undefined; readonly hi?: number | undefined }[] | undefined;
  readonly recommended?: readonly { readonly option: string | number }[] | undefined;
}

/** The props of the range cards in a page document. Each prop is optional, and `RANGES_RECORD` has their JSON Schema. */
export interface RangesProps {
  /** The name of the chart for a person who does not see it. */
  readonly label?: string | undefined;
  /** The names of the measures with a log axis, for values across many powers of 10. Each other measure has a linear axis. */
  readonly log?: readonly string[] | undefined;
}

/** The payload of the event `pick` of the range cards: the id of the chosen option, or `null` when a person leaves the chart. */
export interface RangesPicked {
  readonly id: string | number | null;
}

/** The input of `mountRanges`. */
export type RangesMountInput = ChartMountInput<RangesProps, RangesRows, (event: "pick", payload: RangesPicked) => void>;

/** Range cards that a host of components put in its page. */
export type RangesMount = ChartMount<RangesRows, RangesProps>;

/** This function gives the id of a card: the text or the number of the field. */
const idOf = (row: unknown, key: string): string | number | undefined => textOf(row, key) ?? numberOf(row, key);

/** The range cards of a set of rows, with the id of each card and the texts of the values. */
interface RangesOfRows {
  readonly data: RangeCards;
  readonly ids: readonly (string | number | null)[];
  readonly format: RangeFormat;
  readonly faults: readonly ChartOmission[];
}

/** This function reads the range cards from the rows of the shape `options`. `log` has the names of the measures with a log axis. */
function rangesOf(rows: unknown, log: readonly string[] = []): RangesOfRows {
  const options = partRows(rows, "options");
  const measures = fieldOf(rows, "measures") === undefined ? { list: [], faults: [] } : partRows(rows, "measures");
  const faults: ChartOmission[] = [...options.faults, ...measures.faults];
  const ids = options.list.map((row) => idOf(row, "id") ?? null);
  const recommended = idOf((fieldOf(rows, "recommended") as readonly unknown[] | undefined)?.[0], "option");
  const names: string[] = [];
  const units = new Map<number, string>();
  const ranges = new Map<string | number, Map<number, RangeValues>>();
  measures.list.forEach((row, index) => {
    const option = idOf(row, "option");
    const name = textOf(row, "name");
    if (option === undefined || name === undefined || !ids.includes(option)) {
      faults.push({ part: `measures[${String(index)}]`, message: `measures[${String(index)}] has no name, or no option of the data` });
      return;
    }
    if (!names.includes(name)) names.push(name);
    const measure = names.indexOf(name);
    const unit = textOf(row, "unit");
    if (unit !== undefined && !units.has(measure)) units.set(measure, unit);
    const value = numberOf(row, "value") ?? Number.NaN;
    const card = ranges.get(option) ?? ranges.set(option, new Map()).get(option)!;
    if (card.has(measure)) faults.push({ part: `measures[${String(index)}]`, message: `the option ${String(option)} has the measure ${name} two times` });
    card.set(measure, { low: numberOf(row, "lo") ?? value, mid: value, high: numberOf(row, "hi") ?? value });
  });
  const cards = options.list.map((row, at): RangeCard => {
    const id = ids[at] ?? null;
    const note = textOf(row, "summary");
    return {
      name: textOf(row, "title") ?? "",
      ...(note === undefined ? {} : { note }),
      ...(id !== null && id === recommended ? { tag: { name: "Choice", value: "Recommended" } } : {}),
      ranges: names.map((_name, measure) => (id === null ? undefined : ranges.get(id)?.get(measure))),
    };
  });
  const data: RangeCards = { measures: names.map((name) => ({ name, scale: log.includes(name) ? "log" : "linear" })), cards };
  const plain = rangeFormat(data);
  const value = (number: number, measure: number): string => {
    const unit = units.get(measure);
    return unit === undefined ? plain(number, measure) : `${plain(number, measure)} ${unit}`;
  };
  return { data, ids, format: { value }, faults };
}

/**
 * This function puts range cards in an element for a host of components. `RANGES_RECORD` names this function as the live component.
 * The chart has a text of the cards for a screen reader. The colors follow the property `color-scheme` of the page.
 */
export function mountRanges(element: HTMLElement, input: RangesMountInput): RangesMount {
  const { emit, theme, telemetry, logger } = input;
  const log = omissionLog("ranges", logger, CHART_FAULT_MESSAGE);
  const labelOf = (props: RangesProps | null | undefined): string => props?.label ?? "The range of each measure of each choice";
  let now = rangesOf(input.rows, input.props?.log);
  const view = createRangeCards(element, {
    label: labelOf(input.props),
    data: now.data,
    format: now.format,
    telemetry,
    onCard: (index) => emit?.("pick", { id: index === undefined ? null : (now.ids[index] ?? null) }),
  });
  themed(view.element, theme);
  void log(labelOf(input.props), [...now.faults, ...view.faults()]);
  let on = true;
  return {
    update(rows, props): void {
      if (!on) return;
      now = rangesOf(rows, props?.log);
      view.setData(now.data, { label: labelOf(props), format: now.format });
      void log(labelOf(props), [...now.faults, ...view.faults()]);
    },
    destroy(): void {
      on = false;
      view.dispose();
    },
  };
}
