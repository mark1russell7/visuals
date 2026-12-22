import { convert, format, formatDuration, isUnbounded, quantity, valueIn, type Extent, type Quantity, type Unknown } from "@mark1russell7/quantity";

/**
 * The lens contract: one visual of a system as a set of named knobs, a pure model and its lanes.
 * A lane is one row of a timeline: a verdict, a band, marks, facts and measured values.
 *
 * A knob has one name in all lenses. Thus a page of many lenses has one control for each knob, and `controlsOf` gives it.
 * Each time is a quantity of `@mark1russell7/quantity`, from the start of the story of the page. Each time prints through `say`.
 */

/** A band is the range of times in which an event comes, from the start of the story. */
export interface Band {
  readonly low: Quantity;
  readonly high: Quantity;
}

/** A verdict tells what a lane does with the fault. A `silent` lane does not learn of the fault, and a `blind` lane cannot see it. */
export type Verdict = "detects" | "recovers" | "silent" | "blind";

/** The kinds of the events on a lane. */
export type LaneEventKind = "send" | "fire" | "probe" | "detect" | "recover";

/** One event on a lane: a send, a timer that fires, a probe, a detection or a recovery. */
export interface LaneEvent {
  readonly t: Quantity;
  readonly label: string;
  readonly kind: LaneEventKind;
}

/** A measured value of a test beside the value that the page computes. */
export interface Measured {
  /** The name of the test that measured the value. */
  readonly cell: string;
  readonly measured: string;
  readonly computed: string;
  readonly href: string;
  /** The measured median on the timeline, from the start of the story, or null. */
  readonly at: Quantity | null;
}

/** The source of a fact: the model of the lens, or a diagnosis of a real system. */
export type FactSource = "model" | "diagnosis";

/** One value of a lane, with its label. */
export interface Fact {
  readonly label: string;
  readonly value: string;
  /** The source of the value. With no source, the model of the lens computed it. */
  readonly source?: FactSource | undefined;
}

/** A lane is one row of the timeline, and one card below it. */
export interface Lane<Id extends string = string> {
  readonly id: Id;
  readonly verdict: Verdict;
  /** The band in which the lane finds the fault or recovers from it, or null. */
  readonly band: Band | null;
  /** One sentence that tells what the lane does. */
  readonly summary: string;
  readonly facts: readonly Fact[];
  readonly marks: readonly LaneEvent[];
  readonly measured: readonly Measured[];
  /** A warning for these settings, or null. */
  readonly warning: string | null;
}

/** The names of a lane for a reader: on its card, on the timeline, and on a narrow timeline. */
export interface LaneNames {
  /** The title of the card, for example "The program". */
  readonly title: string;
  /** The name on the timeline, for example "Program". */
  readonly label: string;
  /** The name on a narrow timeline, for example "Prog". */
  readonly short: string;
  /** The term of the glossary of the page that explains the lane, or null. */
  readonly term: string | null;
}

/**
 * A lens is a set of named knobs, a pure model and its lanes.
 * `S` is the settings of the page: one value for each knob of each lens on it.
 */
export interface Lens<S, Id extends string = string> {
  readonly id: Id;
  readonly names: LaneNames;
  /** The knobs whose controls the lens shows, in their order on its card. */
  readonly knobs: ReadonlyArray<keyof S & string>;
  /** The model: the lanes of the lens for the settings. It is pure, so the same settings give the same lanes. */
  readonly lanes: (settings: S) => ReadonlyArray<Lane<Id>>;
}

/** This function gives the lanes of each lens for the settings, in the order of the lenses. */
export function lanesOf<S, Id extends string>(lenses: ReadonlyArray<Lens<S, Id>>, settings: S): Array<Lane<Id>> {
  return lenses.flatMap((lens) => lens.lanes(settings));
}

/**
 * This function gives the controls of each lens on a page of many lenses: each knob one time, on the first lens that shows it.
 * A later lens that reads the same knob shows no second control.
 */
export function controlsOf<S>(lenses: ReadonlyArray<Lens<S>>): ReadonlyMap<string, ReadonlyArray<keyof S & string>> {
  const shown = new Set<string>();
  const out = new Map<string, ReadonlyArray<keyof S & string>>();
  for (const lens of lenses) {
    const own = lens.knobs.filter((knob) => !shown.has(knob));
    for (const knob of own) shown.add(knob);
    out.set(lens.id, own);
  }
  return out;
}

/**
 * This function makes a pure function remember its results, by the identity of its settings.
 * Two lenses that need one model compute it one time.
 */
export function memo<S extends object, R>(model: (settings: S) => R): (settings: S) => R {
  const seen = new WeakMap<S, { readonly result: R }>();
  return (settings) => {
    const known = seen.get(settings);
    if (known !== undefined) return known.result;
    const result = model(settings);
    seen.set(settings, { result });
    return result;
  };
}

/**
 * This function adds the facts of a diagnosis to a lane. A fact of the model with the same label stays, so a reader compares the two.
 * The facts of an earlier diagnosis go out of the lane.
 */
export function withDiagnosis<Id extends string>(lane: Lane<Id>, facts: readonly Pick<Fact, "label" | "value">[]): Lane<Id> {
  return { ...lane, facts: [...lane.facts.filter((fact) => fact.source !== "diagnosis"), ...facts.map(({ label, value }): Fact => ({ label, value, source: "diagnosis" }))] };
}

/**
 * The exit of a stage: the story goes to the next stage in a band, or it ends in the stage.
 * An end with no band is an end that no event marks, for example a client that waits with no limit.
 */
export type Exit =
  | { readonly kind: "pass"; readonly at: Band; readonly label: string }
  | { readonly kind: "end"; readonly at: Band | null; readonly label: string };

/**
 * A stage is a part of one story: its lenses and its exit. The times of a stage count from its start.
 * Thus a lens keeps its own page, and a page of many stages puts the same lens after the stage before it.
 */
export interface LensStage<S, Id extends string = string> {
  readonly id: string;
  /** The name of the stage for a reader, for example "The accept queue". */
  readonly title: string;
  /** A short name for the side of a timeline, for example "Queue". */
  readonly short: string;
  readonly lenses: ReadonlyArray<Lens<S, Id>>;
  /** The model of the exit. It is pure, so the same settings give the same exit. */
  readonly exit: (settings: S) => Exit;
}

/** A stage on the whole timeline: its start, its lanes in its own time and on the whole timeline, and its exit. */
export interface StagedLenses<S, Id extends string = string> {
  readonly stage: LensStage<S, Id>;
  /** The start of the stage on the whole timeline, or null when the story ends before the stage. */
  readonly start: Band | null;
  /** The lanes in the time of the stage, from its start. */
  readonly own: ReadonlyArray<Lane<Id>>;
  /** The lanes on the whole timeline. */
  readonly lanes: ReadonlyArray<Lane<Id>>;
  /** The exit on the whole timeline, or null when the story ends before the stage. */
  readonly exit: Exit | null;
}

const seconds = (value: number): Quantity => quantity(value, "s");
const plus = (a: Quantity, b: Quantity): Quantity => seconds(valueIn(a, "s") + valueIn(b, "s"));

/** This function gives a band in seconds. One time gives a band of one point. */
export function bandOf(low: Quantity, high: Quantity = low): Band {
  return { low: convert(low, "s"), high: convert(high, "s") };
}

/** This function moves a band by a band: the low end by the low end, and the high end by the high end. */
export function shiftBand(band: Band, by: Band): Band {
  return { low: plus(band.low, by.low), high: plus(band.high, by.high) };
}

/**
 * This function moves a lane by the start of its stage. A band moves by the band of the start.
 * An event and a measured median are points, so they move by the low end of the start.
 */
export function shiftLane<Id extends string>(lane: Lane<Id>, by: Band): Lane<Id> {
  return {
    ...lane,
    band: lane.band === null ? null : shiftBand(lane.band, by),
    marks: lane.marks.map((mark) => ({ ...mark, t: plus(mark.t, by.low) })),
    measured: lane.measured.map((each) => ({ ...each, at: each.at === null ? null : plus(each.at, by.low) })),
  };
}

/** This function moves an exit by the start of its stage. */
export function shiftExit(exit: Exit, by: Band): Exit {
  return exit.kind === "pass" ? { ...exit, at: shiftBand(exit.at, by) } : { ...exit, at: exit.at === null ? null : shiftBand(exit.at, by) };
}

/**
 * This function puts the stages of one story on one timeline. The first stage starts at 0 s.
 * Each next stage starts at the pass of the stage before it. After an end, the next stages get no start and no lanes.
 */
export function sequence<S, Id extends string>(stages: ReadonlyArray<LensStage<S, Id>>, settings: S): Array<StagedLenses<S, Id>> {
  const out: Array<StagedLenses<S, Id>> = [];
  let start: Band | null = bandOf(seconds(0));
  for (const stage of stages) {
    if (start === null) {
      out.push({ stage, start: null, own: [], lanes: [], exit: null });
      continue;
    }
    const from: Band = start;
    const own = lanesOf(stage.lenses, settings);
    const exit = shiftExit(stage.exit(settings), from);
    out.push({ stage, start: from, own, lanes: own.map((lane) => shiftLane(lane, from)), exit });
    start = exit.kind === "pass" ? exit.at : null;
  }
  return out;
}

/** This function tells if an extent is a finite quantity. */
export function finite(extent: Extent | Unknown | undefined): extent is Quantity {
  return extent !== undefined && !("unknown" in extent) && !isUnbounded(extent);
}

/**
 * This function prints a time for a reader, for example "12.3 µs", "204 ms", "6.528 s", "15 min 25 s" or "never".
 * Each form comes from `format` or `formatDuration` of the quantity package, in a unit that suits the size.
 */
export function say(extent: Extent | Unknown | undefined): string {
  if (extent === undefined) return "never";
  if ("unknown" in extent) return `unknown (${extent.unknown})`;
  if (isUnbounded(extent)) return "never";
  const value = valueIn(extent, "s");
  const size = Math.abs(value);
  if (value === 0) return format(seconds(0));
  if (size < 0.001) return format(convert(extent, "us"), { digits: 1 });
  if (size < 1) return format(convert(extent, "ms"), { digits: size < 0.01 ? 2 : 1 });
  if (size < 120) return format(convert(extent, "s"), { digits: 3 });
  return formatDuration(extent, 3);
}

/** This function prints a band, for example "21 s to 31.092 s", or one time when the two ends are the same. */
export function sayBand(band: Band): string {
  return valueIn(band.low, "s") === valueIn(band.high, "s") ? say(band.low) : `${say(band.low)} to ${say(band.high)}`;
}
