import { fieldOf, numberOf, readTime, textOf } from "@mark1russell7/optional/read";
import { CHART_FAULT_MESSAGE, omissionLog } from "./log.ts";
import { partRows, themed, type ChartMount, type ChartMountInput } from "./mount-parts.ts";
import type { ChartOmission } from "./parts.ts";
import type { WavePoint, WaveSignal, Waves } from "./waves-model.ts";
import { createWaves } from "./waves-view.ts";

/** The rows of the waves: data of the shape `time-series`. Each series is one signal. The sequence of the rows has no effect on a wave. */
export interface WavesRows {
  readonly points: readonly { readonly time: number | string; readonly value: number; readonly series?: string | undefined }[];
}

/** The facts of one signal in the props: its unit and its limit. The name is the name of its series. */
export interface WavesSignalProps {
  readonly name: string;
  /** The unit of the values. With no unit, the signal has the unit of the props. */
  readonly unit?: string | undefined;
  /** The value from which the signal is near its limit. With no value, the signal goes from below the limit to over it. */
  readonly near?: number | undefined;
  /** The value from which the signal is over its limit. A signal with no value here has no limit. */
  readonly over?: number | undefined;
  /** With `true`, the wave starts at the value 0. */
  readonly zero?: boolean | undefined;
  /** The least value of the top of the wave, for example 100 for a percent. */
  readonly top?: number | undefined;
}

/** The props of the waves in a page document. Each prop is optional, and `WAVES_RECORD` has their JSON Schema. */
export interface WavesProps {
  /** The name of the chart for a person who does not see it. */
  readonly label?: string | undefined;
  /** The unit of the values of each signal with no unit. */
  readonly unit?: string | undefined;
  /** The signals with a unit or a limit, in the order of the cards. A series with no entry here comes after them. A signal with no row has the state "No reading". */
  readonly signals?: readonly WavesSignalProps[] | undefined;
  /** With `true`, the cards have the worst signal first. */
  readonly worstFirst?: boolean | undefined;
}

/** The payload of the event `pick` of the waves: the chosen time in milliseconds, or `null` when a person leaves the chart. */
export interface WavesPicked {
  readonly time: number | null;
}

/** The input of `mountWaves`. */
export type WavesMountInput = ChartMountInput<WavesProps, WavesRows, (event: "pick", payload: WavesPicked) => void>;

/** The waves that a host of components put in its page. */
export type WavesMount = ChartMount<WavesRows, WavesProps>;

/** This function reads the signals from the rows and the props. */
function wavesOf(rows: unknown, props: WavesProps | null | undefined): { readonly data: Waves; readonly faults: readonly ChartOmission[] } {
  const { list, faults } = partRows(rows, "points");
  const wrong: ChartOmission[] = [...faults];
  const facts = new Map<string, unknown>((props?.signals ?? []).map((signal) => [textOf(signal, "name") ?? "", signal]));
  const series = new Map<string, WavePoint[]>([...facts.keys()].map((name) => [name, []]));
  list.forEach((row, index) => {
    const time = numberOf(row, "time") ?? readTime(fieldOf(row, "time"));
    if (time === undefined) {
      wrong.push({ part: `points[${String(index)}].time`, message: `points[${String(index)}] has no time` });
      return;
    }
    const name = textOf(row, "series") ?? "Value";
    const points = series.get(name) ?? series.set(name, []).get(name)!;
    points.push({ time, value: numberOf(row, "value") ?? Number.NaN });
  });
  const signals = [...series].map(([name, points]): WaveSignal => {
    const fact = facts.get(name);
    const over = numberOf(fact, "over");
    return {
      name,
      unit: textOf(fact, "unit") ?? props?.unit,
      points: points.sort((a, b) => a.time - b.time),
      limit: over === undefined ? undefined : { near: numberOf(fact, "near") ?? over, over },
      zero: fieldOf(fact, "zero") === true,
      top: numberOf(fact, "top"),
    };
  });
  // Data with no row has no signal, and the chart tells that it has no data.
  return { data: { signals: list.length === 0 ? [] : signals }, faults: wrong };
}

/** This function gives the name of the chart from its props. */
const labelOf = (props: WavesProps | null | undefined): string => props?.label ?? "The values of each signal over time";

/**
 * This function puts the waves of live signals in an element for a host of components. `WAVES_RECORD` names this function as the live component.
 * The chart has a text of the signals for a screen reader. The colors follow the property `color-scheme` of the page.
 */
export function mountWaves(element: HTMLElement, input: WavesMountInput): WavesMount {
  const { emit, theme, telemetry, logger } = input;
  const log = omissionLog("waves", logger, CHART_FAULT_MESSAGE);
  const first = wavesOf(input.rows, input.props);
  const view = createWaves(element, {
    label: labelOf(input.props),
    data: first.data,
    worstFirst: input.props?.worstFirst,
    telemetry,
    logger,
    onTime: (time) => emit?.("pick", { time: time ?? null }),
  });
  themed(view.element, theme);
  void log(labelOf(input.props), first.faults);
  let on = true;
  return {
    update(rows, props): void {
      if (!on) return;
      const next = wavesOf(rows, props);
      view.setData(next.data, { label: labelOf(props), worstFirst: props?.worstFirst });
      void log(labelOf(props), next.faults);
    },
    destroy(): void {
      on = false;
      view.dispose();
    },
  };
}
