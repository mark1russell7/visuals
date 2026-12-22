import type { Point, Rect } from "@mark1russell7/layout-contract";
import { axisPart, axisText, niceAxis, tightAxis, valueText, type ChartAxis } from "./axis.ts";
import { plotOf, stepCount, ticksAcross, ticksUp, type ChartInset, type ChartSize, type ChartTick } from "./frame.ts";
import { TIME_LIMIT, timeAxis, timeTexts, timeTicks, type TimeAxis } from "./time-axis.ts";
import { CHART_WORDS } from "./words.ts";

/** One bar of a lane: the part of the resource of the lane that one piece of work holds for a time. */
export interface LaneBar {
  /**
   * The id of the bar. No two bars of a chart have one id. With an id, a bar stays the same bar in new data.
   * The view keeps it as the chosen bar and keeps its place in the lane. It also uses the same element.
   */
  readonly id?: string | undefined;
  /** The name of the bar, for the readout and the table. */
  readonly name: string;
  /** The time of the start of the bar. */
  readonly start: number;
  /** The time of the end of the bar. For a bar that runs or is planned, it is the expected end. */
  readonly end: number;
  /** The part of the resource that the bar holds, in the unit of the lane. The default is 1. */
  readonly size?: number | undefined;
  /**
   * The part of the size that the work uses, in the unit of the lane. The picture shows it as the full color from the base of the bar.
   * The part that is held but not used has less color. A use above the size fills the bar, and its text has the real value.
   * A bar with no such value is full.
   */
  readonly used?: number | undefined;
  /** With `true`, the bar is planned: its work did not start. The picture shows a planned bar as a ghost. */
  readonly planned?: boolean | undefined;
  /** The index of the group of the bar in `groups` of the chart. The default is 0. */
  readonly group?: number | undefined;
}

/** A change of the capacity of a lane, for example one more computer from 9:00. */
export interface LaneCapacityStep {
  /** The time of the change. */
  readonly time: number;
  /** The capacity from that time until the next change, in the unit of the lane. The value 0 is a resource that is off. */
  readonly capacity: number;
}

/** A time with a name, for example a release or the start of a night. The picture has a line through all lanes there. */
export interface LaneMarker {
  readonly name: string;
  readonly time: number;
}

/** One lane: a resource on the shared axis of the time, and the bars that hold parts of it. */
export interface Lane {
  readonly name: string;
  /** The capacity of the resource, in the unit of the lane. The picture has a line at this value. */
  readonly capacity?: number | undefined;
  /** The changes of the capacity, in increasing order of their times. Before the first change, the lane has the value `capacity`. */
  readonly capacitySteps?: readonly LaneCapacityStep[] | undefined;
  readonly bars: readonly LaneBar[];
}

/**
 * Lanes of work on one axis of the time. A lane is a resource, and a bar holds a part of it from a start to an end.
 * The chart plans nothing. A producer gives the bars that run and the bars of its plan, and the chart shows them.
 */
export interface Lanes {
  readonly lanes: readonly Lane[];
  /** The names of the groups of the bars. Each group has its own color and pattern. A chart has `LANES_GROUP_LIMIT` groups or fewer. */
  readonly groups?: readonly string[] | undefined;
  /** The time of the present. The picture has a line there. A bar that runs is solid before the line, and a ghost after it. */
  readonly now?: number | undefined;
  /** The times with a name. A marker out of the picture has no line, and it does not change the range of the time. */
  readonly markers?: readonly LaneMarker[] | undefined;
  /** The first time that the picture shows. The default is the first time of the bars. */
  readonly from?: number | undefined;
  /** The last time that the picture shows. The default is the last time of the bars. */
  readonly to?: number | undefined;
  /**
   * With `true`, each time is in milliseconds after 1970-01-01, 00:00 UTC. The ticks of the time are then at full units in UTC.
   * The default texts of the times are dates. The default is `false`: a time is a number in the unit of the producer.
   */
  readonly utc?: boolean | undefined;
  /** With `true`, each tick of the sizes is a whole number. Use it when each size is a count. The default is `false`. */
  readonly whole?: boolean | undefined;
}

/**
 * The largest count of the groups of a chart. Each group has one of three colors and one of three patterns: full, stripes or dots.
 * Three colors stay different for each person, also for a person who does not see each color. A fourth color does not.
 * Thus the first three groups are full, and the fourth group has the first color again, with stripes.
 */
export const LANES_GROUP_LIMIT = 9;

/**
 * These are the codes of the faults of lanes:
 * - `number`: a number is not finite, or a time of lanes with `utc` is not a time of a date.
 * - `order`: the end of a bar is before its start, or `to` is not after `from`. Or a change of a capacity is not after the change before it.
 * - `size`: the size of a bar or the capacity of a lane is not more than 0. Or a used part or a later capacity is less than 0.
 * - `name`: a lane, a bar, a group or a marker has no name, or two lanes or two groups have one name. An id is empty, or two bars have one id.
 * - `group`: the group of a bar is not the index of a group, or the chart has more groups than `LANES_GROUP_LIMIT`.
 */
export const LANES_FAULT_CODES: readonly ["number", "order", "size", "name", "group"] = ["number", "order", "size", "name", "group"];

/** A code of a fault of lanes. */
export type LanesFaultCode = (typeof LANES_FAULT_CODES)[number];

/** One fault of lanes. */
export interface LanesFault {
  readonly code: LanesFaultCode;
  /** The part of the data with the fault, for example `lanes[0].bars[3].end`. */
  readonly part: string;
  /** The fault in plain words, with the values. */
  readonly message: string;
}

/** This function gives the size of a bar. A bar with no size has the size 1. */
const sizeOf = (bar: LaneBar): number => bar.size ?? 1;

/**
 * This function gives the faults of lanes. Data with no fault gives an empty list.
 * It examines the values that the types do not hold: finite numbers, the sequence of a start and an end, sizes, names and groups.
 * A producer of lanes uses it as a gate in its tests. A chart with no lane has no fault: it is a chart with no data.
 */
export function checkLanes(lanes: Lanes): readonly LanesFault[] {
  const faults: LanesFault[] = [];
  const fault = (code: LanesFaultCode, part: string, message: string): void => {
    faults.push({ code, part, message });
  };
  const finite = (part: string, value: number | undefined): boolean => {
    if (value === undefined || Number.isFinite(value)) return true;
    fault("number", part, `${part} is not a finite number: ${String(value)}`);
    return false;
  };
  /** A time is a finite number. With `utc`, it is also a time that a date can have. */
  const time = (part: string, value: number | undefined): boolean => {
    if (!finite(part, value)) return false;
    if (lanes.utc !== true || value === undefined || Math.abs(value) <= TIME_LIMIT) return true;
    fault("number", part, `${part} is not a time of a date: ${String(value)}`);
    return false;
  };
  /** A size is a finite number above 0. */
  const size = (part: string, value: number | undefined): void => {
    if (finite(part, value) && value !== undefined && value <= 0) fault("size", part, `${part} is not more than 0: ${String(value)}`);
  };
  /** A used part and a later capacity are finite numbers that are not less than 0. */
  const amount = (part: string, value: number | undefined): void => {
    if (finite(part, value) && value !== undefined && value < 0) fault("size", part, `${part} is less than 0: ${String(value)}`);
  };
  /** A name has a character. In a list of names, a name is not there a second time: `before` is the part of the list before the name. */
  const name = (part: string, value: string, before: readonly string[] = []): void => {
    if (value.trim() === "") fault("name", part, `${part} is empty`);
    else if (before.includes(value)) fault("name", part, `${part} is the name of an earlier part: ${value}`);
  };

  const groups = lanes.groups ?? [];
  if (groups.length > LANES_GROUP_LIMIT) fault("group", "groups", `the chart has ${String(groups.length)} groups, and a chart has ${String(LANES_GROUP_LIMIT)} groups or fewer`);
  groups.forEach((group, at) => {
    name(`groups[${String(at)}]`, group, groups.slice(0, at));
  });
  time("now", lanes.now);
  const from = time("from", lanes.from);
  if (time("to", lanes.to) && from && lanes.from !== undefined && lanes.to !== undefined && lanes.to <= lanes.from) fault("order", "to", `to is not more than from: ${String(lanes.to)} after ${String(lanes.from)}`);

  lanes.markers?.forEach((marker, at) => {
    name(`markers[${String(at)}].name`, marker.name);
    time(`markers[${String(at)}].time`, marker.time);
  });

  const names = lanes.lanes.map((lane) => lane.name);
  const ids = new Set<string>();
  lanes.lanes.forEach((lane, at) => {
    const part = `lanes[${String(at)}]`;
    name(`${part}.name`, lane.name, names.slice(0, at));
    size(`${part}.capacity`, lane.capacity);
    lane.capacitySteps?.forEach((step, index, steps) => {
      const item = `${part}.capacitySteps[${String(index)}]`;
      const before = steps[index - 1]?.time;
      if (time(`${item}.time`, step.time) && before !== undefined && step.time <= before) fault("order", `${item}.time`, `${item}.time is not after the change before it: ${String(step.time)} after ${String(before)}`);
      amount(`${item}.capacity`, step.capacity);
    });
    lane.bars.forEach((bar, index) => {
      const item = `${part}.bars[${String(index)}]`;
      name(`${item}.name`, bar.name);
      if (bar.id !== undefined) {
        name(`${item}.id`, bar.id, ids.has(bar.id) ? [bar.id] : []);
        ids.add(bar.id);
      }
      const start = time(`${item}.start`, bar.start);
      if (time(`${item}.end`, bar.end) && start && bar.end < bar.start) fault("order", `${item}.end`, `${item}.end is before its start: ${String(bar.end)} after ${String(bar.start)}`);
      size(`${item}.size`, bar.size);
      amount(`${item}.used`, bar.used);
      const group = bar.group ?? 0;
      if (!Number.isInteger(group) || group < 0 || group >= Math.max(1, groups.length)) fault("group", `${item}.group`, `${item}.group is not the index of a group: ${String(group)}`);
    });
  });
  return faults;
}

/** The state of a bar: it ended, it is in progress, or it is planned. */
export type LaneBarState = "done" | "running" | "planned";

/**
 * This function gives the state of a bar at the time `now`. A planned bar is `planned` at each time.
 * A different bar is in progress until its end, and then it is done. With no `now`, such a bar has no state.
 */
export function laneBarState(bar: LaneBar, now: number | undefined): LaneBarState | undefined {
  return bar.planned === true ? "planned" : now === undefined ? undefined : bar.end <= now ? "done" : "running";
}

/**
 * This function gives the base of each bar of a lane: the part of the resource below the bar, in the unit of the lane.
 * A bar gets the lowest base where it touches no bar of the same time (first fit). Thus a bar keeps one base for all its time.
 * The bars that are not planned get their bases first, in the sequence of their starts. Then the planned bars get theirs.
 * Thus a later bar and a new plan do not move a bar that is in progress.
 *
 * `held` has the bases of an earlier picture, by the id of the bar. A bar with such a base keeps it, if no other bar with such a base is there.
 * Thus a bar does not fall when the bar below it is not in the data any more. `lanesBases` gives these bases.
 */
export function laneStack(bars: readonly LaneBar[], held?: ReadonlyMap<string, number>): readonly number[] {
  const bases = bars.map(() => 0);
  const placed: { readonly bar: LaneBar; readonly base: number }[] = [];
  /** The bars that are in the lane at a time of a bar, from the lowest base to the highest. */
  const beside = (bar: LaneBar): typeof placed => placed.filter((item) => item.bar.start < bar.end && item.bar.end > bar.start).sort((a, b) => a.base - b.base);
  const order = bars.map((bar, at) => ({ bar, at })).sort((a, b) => Number(a.bar.planned === true) - Number(b.bar.planned === true) || a.bar.start - b.bar.start || a.at - b.at);
  const put = (bar: LaneBar, at: number, base: number): void => {
    bases[at] = base;
    placed.push({ bar, base });
  };
  const open = order.filter(({ bar, at }) => {
    const base = bar.id === undefined ? undefined : held?.get(bar.id);
    if (base === undefined) return true;
    const size = sizeOf(bar);
    // Two bars that touch are not one above the other, also when a sum of sizes has a small error.
    if (beside(bar).some((other) => base + size > other.base + size * 1e-9 && other.base + sizeOf(other.bar) > base + size * 1e-9)) return true;
    put(bar, at, base);
    return false;
  });
  for (const { bar, at } of open) {
    const size = sizeOf(bar);
    let base = 0;
    for (const other of beside(bar)) {
      // A hole takes a bar of its own size, also when a sum of sizes has a small error.
      if (base + size <= other.base + size * 1e-9) break;
      base = Math.max(base, other.base + sizeOf(other.bar));
    }
    put(bar, at, base);
  }
  return bases;
}

/** The base of each bar that has an id: by the name of its lane, then by the id of the bar. */
export type LanesBases = ReadonlyMap<string, ReadonlyMap<string, number>>;

/**
 * This function gives the base of each bar that has an id. `before` has the bases of the data before this data.
 * A bar keeps its base while it is in the data. A bar above the capacity does not: it gets the lowest free base again.
 * A page that draws `lanesPicture` for live data gives these bases as the option `bases`. The view of `createLanes` does this for each new data.
 */
export function lanesBases(lanes: Lanes, before?: LanesBases): LanesBases {
  return new Map(
    lanes.lanes.map((lane) => {
      const held = new Map(before?.get(lane.name));
      for (const bar of lane.bars) {
        const base = bar.id === undefined ? undefined : held.get(bar.id);
        if (bar.id !== undefined && base !== undefined && base > 0 && base + sizeOf(bar) > (laneCapacity(lane, bar.start) ?? Infinity) * (1 + 1e-9)) held.delete(bar.id);
      }
      const bases = laneStack(lane.bars, held);
      return [lane.name, new Map(lane.bars.flatMap((bar, at) => (bar.id === undefined ? [] : [[bar.id, bases[at] ?? 0] as const])))] as const;
    }),
  );
}

/** This function gives the capacity of a lane at a time. A lane with no capacity at that time gives `undefined`. */
export function laneCapacity(lane: Lane, time: number): number | undefined {
  let capacity = lane.capacity;
  for (const step of lane.capacitySteps ?? []) {
    if (step.time > time) break;
    capacity = step.capacity;
  }
  return capacity;
}

/**
 * This function gives the part of the resource that the bars hold at a time. It is the sum of the sizes of the bars of that time.
 * A bar is there from its start, and it is not there at its end.
 */
export function laneLoad(bars: readonly LaneBar[], time: number): number {
  let load = 0;
  for (const bar of bars) if (bar.start <= time && time < bar.end) load += sizeOf(bar);
  return load;
}

/** A span of time. */
export interface LaneSpan {
  readonly from: number;
  readonly to: number;
}

/** This function gives the spans of time in which the bars of a lane hold more than its capacity. Each span has one capacity. */
function overParts(lane: Lane): readonly (LaneSpan & { readonly capacity: number })[] {
  const steps = lane.capacitySteps ?? [];
  if (lane.capacity === undefined && steps.length === 0) return [];
  const times = [...new Set([...lane.bars.flatMap((bar) => [bar.start, bar.end]), ...steps.map((step) => step.time)])].sort((a, b) => a - b);
  const parts: (LaneSpan & { readonly capacity: number })[] = [];
  times.forEach((from, at) => {
    const to = times[at + 1];
    const capacity = laneCapacity(lane, from);
    // A sum of sizes can have a small error, and that error is not a load above the capacity.
    if (to === undefined || capacity === undefined || laneLoad(lane.bars, from) <= capacity * (1 + 1e-9)) return;
    const last = parts[parts.length - 1];
    if (last?.to === from && last.capacity === capacity) parts[parts.length - 1] = { ...last, to };
    else parts.push({ from, to, capacity });
  });
  return parts;
}

/**
 * This function gives the spans of time in which the bars of a lane hold more than its capacity, in increasing order.
 * It counts the planned bars too, so a span in the future tells that the plan does not fit. A lane with no capacity has no span.
 */
export function laneOver(lane: Lane): readonly LaneSpan[] {
  const spans: LaneSpan[] = [];
  for (const { from, to } of overParts(lane)) {
    const last = spans[spans.length - 1];
    if (last?.to === from) spans[spans.length - 1] = { from: last.from, to };
    else spans.push({ from, to });
  }
  return spans;
}

/** The functions that give the texts of the numbers of lanes. A page gives them for a unit or for a different language. */
export interface LanesFormat {
  /** This function gives the text of a time, for example "9:30". */
  readonly x?: ((time: number) => string) | undefined;
  /** This function gives the text of a size in a lane, for example "4 GB". `lane` is the index of the lane, because each lane has its own unit. */
  readonly y?: ((size: number, lane: number) => string) | undefined;
}

/** The two functions of the texts of lanes, each with a value. `lanesFormat` gives them. */
export interface LanesTexts {
  readonly x: (time: number) => string;
  readonly y: (size: number, lane: number) => string;
}

/** The value 0 and each capacity of a lane. */
const capacitiesOf = (lane: Lane): readonly number[] => [lane.capacity ?? 0, ...(lane.capacitySteps ?? []).map((step) => step.capacity)];

/** The range of the time of lanes: `from` and `to`, or the first and the last time of the bars and of `now`. Lanes with no time have no range. */
function rangeOf(lanes: Lanes): LaneSpan {
  const times = lanes.lanes.flatMap((lane) => lane.bars.flatMap((bar) => [bar.start, bar.end]));
  if (lanes.now !== undefined) times.push(lanes.now);
  return { from: lanes.from ?? Math.min(...times), to: lanes.to ?? Math.max(...times) };
}

/**
 * This function gives the two functions of the texts of lanes. A function that `format` does not have gets a default.
 * A default text has the decimals that its number needs, and at most two more than a tick of an axis of five steps.
 * With `utc`, the default text of a time is its date in UTC, with the smallest unit that one of the times needs.
 */
export function lanesFormat(lanes: Lanes, format: LanesFormat = {}): LanesTexts {
  if (format.x !== undefined && format.y !== undefined) return { x: format.x, y: format.y };
  const range = rangeOf(lanes);
  const x = tightAxis(range.from, range.to);
  const y = lanes.lanes.map((lane) => niceAxis(0, Math.max(...capacitiesOf(lane), ...lane.bars.map(sizeOf))));
  return { x: format.x ?? (lanes.utc === true ? datesOf(lanes) : (time) => valueText(x, time)), y: format.y ?? ((size, lane) => valueText(y[lane] ?? x, size)) };
}

/** This function gives the texts of the times of lanes with `utc`. */
function datesOf(lanes: Lanes): (time: number) => string {
  const times = lanes.lanes.flatMap((lane) => lane.bars.flatMap((bar) => [bar.start, bar.end]));
  for (const time of [lanes.now, lanes.from, lanes.to, ...(lanes.markers ?? []).map((marker) => marker.time)]) if (time !== undefined) times.push(time);
  return timeTexts(times);
}

/** The words of lanes. A page in a different language gives its own words. */
export interface LanesWords {
  /** The name of the state of a bar that ended. */
  readonly done: string;
  /** The name of the state of a bar that runs. */
  readonly running: string;
  /** The name of the state of a planned bar, and the name of a ghost in the legend. */
  readonly planned: string;
  /** The name of the line of the capacity in the legend. */
  readonly capacity: string;
  /** The name of the used part of a bar in the legend, and the head of its column in the table. */
  readonly used: string;
  /** This function gives the text of the used part of a bar, for example "3 GB used". */
  readonly usedPart: (used: string) => string;
  /** The name of the hatch in the legend: the spans with more load than the capacity. */
  readonly over: string;
  /** The text at the line of the present. */
  readonly now: string;
  /** This function gives the head of a lane, from its name, the text of its load at the present and the text of its capacity. */
  readonly load: (name: string, load: string, capacity: string | undefined) => string;
  /** This function gives the text of a count of bars of one state, for example "3 planned". */
  readonly count: (count: number, state: string) => string;
  /** This function gives the text of a range, from the texts of its two ends. */
  readonly span: (from: string, to: string) => string;
  /** This function gives the text of one value with its name, for a person who does not see the chart. */
  readonly item: (name: string, value: string) => string;
  /** The heads of the columns of the table of lanes. */
  readonly lane: string;
  readonly bar: string;
  readonly group: string;
  readonly start: string;
  readonly end: string;
  readonly size: string;
  readonly state: string;
  /** The text of a chart with no lane. */
  readonly empty: string;
  /** This function gives the text of a chart that has a fault, from the message of its first fault. */
  readonly fault: (message: string) => string;
}

/** The English words of lanes. */
export const LANES_WORDS: LanesWords = {
  done: "Done",
  running: "Running",
  planned: "Planned",
  capacity: "Capacity",
  used: "Used",
  usedPart: (used) => `${used} used`,
  over: "Over the capacity",
  now: "Now",
  load: (name, load, capacity) => `${name}: ${load}${capacity === undefined ? "" : ` of ${capacity}`} now`,
  count: (count, state) => `${String(count)} ${state.toLowerCase()}`,
  span: CHART_WORDS.span,
  item: CHART_WORDS.item,
  lane: "Lane",
  bar: "Bar",
  group: "Group",
  start: "Start",
  end: "End",
  size: "Size",
  state: "State",
  empty: CHART_WORDS.empty,
  fault: CHART_WORDS.fault,
};

/** The texts of one bar, for a readout, a table and a screen reader. */
export interface LaneBarTexts {
  /** The name of the lane of the bar. */
  readonly lane: string;
  readonly name: string;
  /** The name of the group of the bar. A chart with no groups has no such name. */
  readonly group: string | undefined;
  readonly start: string;
  readonly end: string;
  readonly size: string;
  /** The text of the used part of the bar. A bar with no used part has no such text. */
  readonly used?: string | undefined;
  /** The name of the state of the bar. With no `now`, a bar that is not planned has no state. */
  readonly state: string | undefined;
}

/** This function gives the texts of one bar. `at` is the index of its lane, and `text` has the functions of `lanesFormat`. */
export function laneBarTexts(lanes: Lanes, at: number, bar: LaneBar, text: LanesTexts, words: LanesWords): LaneBarTexts {
  const state = laneBarState(bar, lanes.now);
  return {
    lane: lanes.lanes[at]?.name ?? "",
    name: bar.name,
    group: lanes.groups?.[bar.group ?? 0],
    start: text.x(bar.start),
    end: text.x(bar.end),
    size: text.y(sizeOf(bar), at),
    used: bar.used === undefined ? undefined : text.y(bar.used, at),
    state: state === undefined ? undefined : words[state],
  };
}

/**
 * This function gives the texts of each bar of the chart: the bars of the first lane, then the bars of each lane after it.
 * The index of a bar in this list is the index of the bar in the chart.
 */
export function lanesBars(lanes: Lanes, format: LanesFormat = {}, words: LanesWords = LANES_WORDS): readonly LaneBarTexts[] {
  const text = lanesFormat(lanes, format);
  return lanes.lanes.flatMap((lane, at) => lane.bars.map((bar) => laneBarTexts(lanes, at, bar, text, words)));
}

/**
 * This function gives one bar as one text, for a person who does not see the chart.
 * The text has the lane, the name and the size of the bar, its used part, its group, its time and its state.
 */
export function laneBarText(bar: LaneBarTexts, words: LanesWords = LANES_WORDS): string {
  return `${[bar.lane, words.item(bar.name, bar.size), bar.used === undefined ? undefined : words.usedPart(bar.used), bar.group, words.span(bar.start, bar.end), bar.state].filter((part) => part !== undefined).join(". ")}.`;
}

/**
 * This function gives the head of each lane. With `now`, a head has the load of the lane at the present and its capacity.
 * The load is the sum of the bars that run. With no `now`, a head is the name of the lane.
 */
export function lanesHeads(lanes: Lanes, format: LanesFormat = {}, words: LanesWords = LANES_WORDS): readonly string[] {
  const text = lanesFormat(lanes, format);
  const now = lanes.now;
  return lanes.lanes.map((lane, at) => {
    if (now === undefined) return lane.name;
    const load = laneLoad(
      lane.bars.filter((bar) => bar.planned !== true),
      now,
    );
    const capacity = laneCapacity(lane, now);
    return words.load(lane.name, text.y(load, at), capacity === undefined ? undefined : text.y(capacity, at));
  });
}

/**
 * This function gives the chart as one text, for a person who does not see it.
 * The text has one part for each lane: its head, the count of the bars that run and the count of the planned bars.
 * After the lanes, the text has the name and the time of each marker.
 */
export function lanesText(lanes: Lanes, format: LanesFormat = {}, words: LanesWords = LANES_WORDS): string {
  const heads = lanesHeads(lanes, format, words);
  const text = lanesFormat(lanes, format);
  const parts = lanes.lanes.map((lane, at) => {
    const count = (state: LaneBarState): string => words.count(lane.bars.filter((bar) => laneBarState(bar, lanes.now) === state).length, words[state]);
    return `${[heads[at] ?? "", ...(lanes.now === undefined ? [] : [count("running")]), count("planned")].join(". ")}.`;
  });
  return [...parts, ...(lanes.markers ?? []).map((marker) => `${words.item(marker.name, text.x(marker.time))}.`)].join(" ");
}

/** The table of lanes: the head of each column, and one row of texts for each bar. */
export interface LanesTable {
  readonly head: readonly string[];
  readonly rows: readonly (readonly string[])[];
}

/**
 * This function gives the table of lanes, with one row for each bar, in the sequence of `lanesBars`.
 * A row has the lane, the bar, its start, its end, its size and its state. A chart with groups has a column of the groups.
 * A chart with a used part has a column of the used parts, after the sizes.
 * A page shows it as the table view of the chart.
 */
export function lanesTable(lanes: Lanes, format: LanesFormat = {}, words: LanesWords = LANES_WORDS): LanesTable {
  const group = (name: string | undefined): readonly string[] => (lanes.groups === undefined ? [] : [name ?? ""]);
  const some = lanes.lanes.some((lane) => lane.bars.some((bar) => bar.used !== undefined));
  const used = (part: string | undefined): readonly string[] => (some ? [part ?? ""] : []);
  return {
    head: [words.lane, words.bar, ...group(words.group), words.start, words.end, words.size, ...used(words.used), words.state],
    rows: lanesBars(lanes, format, words).map((bar) => [bar.lane, bar.name, ...group(bar.group), bar.start, bar.end, bar.size, ...used(bar.used), bar.state ?? ""]),
  };
}

/** The default space around the plots of lanes. The head of the first lane is in the space at the top. */
export const LANES_INSET: ChartInset = { top: 24, right: 12, bottom: 26, left: 40 };

/** The space between the plots of two lanes, in CSS pixels. The head of the lower lane is in this space. */
export const LANES_GAP = 36;

/** The width of the plot for one tick of the axis of the time, in CSS pixels. */
const X_TICK_SPACE = 76;

/** The height of a plot for one tick of the axis of a lane, in CSS pixels. */
const Y_TICK_SPACE = 32;

/** The distance, in CSS pixels, at which a pointer near a bar finds the bar. A thin bar is thus not too small for a finger. */
const BAR_SLACK = 4;

/** The options of the picture of lanes. */
export interface LanesPictureOptions {
  /** The space around the plots. The default is `LANES_INSET`. */
  readonly inset?: Partial<ChartInset> | undefined;
  /** The texts of the ticks. A default text has the decimals of the step of its axis. */
  readonly format?: LanesFormat | undefined;
  /** The bases that the bars keep, from `lanesBases`. A bar with no such base gets the lowest free base. */
  readonly bases?: LanesBases | undefined;
}

/** The picture of one lane. */
export interface LanePicture {
  /** The box of the plot of the lane: the part of the picture that has its bars. */
  readonly plot: Rect;
  /** The axis of the sizes of the lane. It starts at 0, and it has the capacity and the top of each bar. */
  readonly y: ChartAxis;
  readonly yTicks: readonly ChartTick[];
  /** The `y` of the value `capacity` of the lane. A lane with no such value has no `y`. */
  readonly capacity: number | undefined;
  /** The points of the line of the capacity through the picture. The line has a step at each change. A lane with no capacity has no point. */
  readonly limit: readonly Point[];
  /** The boxes above the line of the capacity, for the spans with more load than the capacity. The view draws a hatch in them. */
  readonly over: readonly Rect[];
}

/** The picture of one bar. */
export interface LaneBarPicture {
  /** The index of the bar in the chart, as in `lanesBars`. */
  readonly index: number;
  /** The index of the lane of the bar. */
  readonly lane: number;
  readonly state: LaneBarState | undefined;
  /** The index of the group of the bar. */
  readonly group: number;
  /** The box of the bar. A bar that starts before the picture or ends after it has only its part in the picture. */
  readonly box: Rect;
  /** The box of the used part, from the base of the bar. A planned bar and a bar with no used part have no such box. */
  readonly used: Rect | undefined;
  /** The `x` where the ghost of the bar starts. The bar is solid at the left of it, and a ghost at the right of it. */
  readonly ghost: number;
}

/** The picture of lanes: the geometry of each part, in CSS pixels. The origin is the top left corner, and `y` goes down. */
export interface LanesPicture {
  readonly size: ChartSize;
  /** The axis of the time, for all lanes. */
  readonly x: ChartAxis;
  readonly xTicks: readonly ChartTick[];
  /** The tick of the present. Lanes with no `now`, or with a `now` out of the picture, have no such tick. */
  readonly now: ChartTick | undefined;
  /** The markers that are in the picture. The text of a marker is its name. */
  readonly markers: readonly ChartTick[];
  readonly lanes: readonly LanePicture[];
  /** The bars that are in the picture, in the sequence of their indexes. */
  readonly bars: readonly LaneBarPicture[];
}

/**
 * This function gives the picture of lanes in a box of `size`. The function needs no browser.
 * Give it data with no fault: `checkLanes` tells the faults. The lanes have equal heights, and one axis of the time.
 */
export function lanesPicture(lanes: Lanes, size: ChartSize, options: LanesPictureOptions = {}): LanesPicture {
  const frame = plotOf(size, { ...LANES_INSET, ...options.inset });
  const count = lanes.lanes.length;
  const height = Math.max(0, (frame.h - LANES_GAP * (count - 1)) / Math.max(1, count));
  const range = rangeOf(lanes);
  const steps = stepCount(frame.w, X_TICK_SPACE, 10);
  const calendar: TimeAxis | undefined = lanes.utc === true ? timeAxis(range.from, range.to, steps) : undefined;
  const x = calendar ?? tightAxis(range.from, range.to, steps);
  const empty = !Number.isFinite(range.from) || !Number.isFinite(range.to) || range.from > range.to;
  /** The place of a time in the picture. A time out of the picture is at the border of the plot. */
  const across = (time: number): number => frame.x + Math.max(0, Math.min(1, axisPart(x, time))) * frame.w;
  const xText = options.format?.x ?? (calendar === undefined ? (time: number): string => axisText(x, time) : timeTicks(calendar.unit));
  const now = lanes.now;
  const bars: LaneBarPicture[] = [];
  let index = 0;

  const pictures = lanes.lanes.map((lane, at): LanePicture => {
    const plot = { x: frame.x, y: frame.y + at * (height + LANES_GAP), w: frame.w, h: height };
    const bases = laneStack(lane.bars, options.bases?.get(lane.name));
    const top = Math.max(...capacitiesOf(lane), ...lane.bars.map((bar, order) => (bases[order] ?? 0) + sizeOf(bar)));
    const y = niceAxis(0, top > 0 ? top : 1, stepCount(height, Y_TICK_SPACE, 6), { whole: lanes.whole });
    const up = (value: number): number => plot.y + (1 - axisPart(y, value)) * plot.h;
    lane.bars.forEach((bar, order) => {
      index += 1;
      if (empty || bar.end < x.min || bar.start > x.max) return;
      const left = across(bar.start);
      const right = across(bar.end);
      const base = bases[order] ?? 0;
      const high = up(base + sizeOf(bar));
      const ghost = bar.planned === true ? left : now === undefined ? right : Math.max(left, Math.min(right, across(now)));
      const usedTop = bar.used === undefined || bar.planned === true ? undefined : up(base + Math.min(bar.used, sizeOf(bar)));
      const used = usedTop === undefined ? undefined : { x: left, y: usedTop, w: right - left, h: up(base) - usedTop };
      bars.push({ index: index - 1, lane: at, state: laneBarState(bar, now), group: bar.group ?? 0, box: { x: left, y: high, w: right - left, h: up(base) - high }, used, ghost });
    });
    const limit: Point[] = [];
    let level = empty ? lane.capacity : laneCapacity(lane, x.min);
    if (level !== undefined) limit.push({ x: plot.x, y: up(level) });
    for (const step of empty ? [] : (lane.capacitySteps ?? [])) {
      if (step.time <= x.min || step.time > x.max) continue;
      if (level !== undefined) limit.push({ x: across(step.time), y: up(level) });
      level = step.capacity;
      limit.push({ x: across(step.time), y: up(level) });
    }
    if (level !== undefined) limit.push({ x: plot.x + plot.w, y: up(level) });
    return {
      plot,
      y,
      yTicks: ticksUp(y, plot, (value) => options.format?.y?.(value, at) ?? axisText(y, value)),
      capacity: lane.capacity === undefined ? undefined : up(lane.capacity),
      limit,
      over: empty
        ? []
        : overParts(lane)
            .filter((span) => span.to > x.min && span.from < x.max)
            .map((span) => ({ x: across(span.from), y: plot.y, w: across(span.to) - across(span.from), h: up(span.capacity) - plot.y })),
    };
  });

  return {
    size,
    x,
    xTicks: empty ? [] : ticksAcross(x, frame, xText),
    now: now === undefined || empty || now < x.min || now > x.max ? undefined : ticksAcross({ ...x, ticks: [now] }, frame, xText)[0],
    markers: empty ? [] : (lanes.markers ?? []).filter((marker) => marker.time >= x.min && marker.time <= x.max).flatMap((marker) => ticksAcross({ ...x, ticks: [marker.time] }, frame, () => marker.name)),
    lanes: pictures,
    bars,
  };
}

/**
 * This function gives the index of the bar at a point of the picture, or `undefined` for a point with no bar.
 * A point that is a small distance from a bar finds that bar.
 */
export function lanesBarAt(picture: LanesPicture, point: Point): number | undefined {
  let nearest: number | undefined;
  let distance = BAR_SLACK;
  for (const bar of picture.bars) {
    const far = Math.max(bar.box.x - point.x, point.x - bar.box.x - bar.box.w, bar.box.y - point.y, point.y - bar.box.y - bar.box.h, 0);
    if (far <= distance) {
      distance = far;
      nearest = bar.index;
    }
  }
  return nearest;
}
