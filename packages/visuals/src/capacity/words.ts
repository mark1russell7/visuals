import type { Level } from "../marks/levels.ts";
import type { CapacityMark, CapacityState } from "./mark.ts";
import { beltCounts, blockFill, slotCounts, type BeltCounts, type BlockFill } from "./model.ts";

/** The words of the marks of capacity. Each function gives a text for a person. A page with a different language gives its own words. */
export interface CapacityWords {
  /** The word of each level. */
  readonly levels: Readonly<Record<Level, string>>;
  /** This function gives the text of the parts of a block. `unit` is the text of the unit of the amounts. */
  readonly block: (fill: BlockFill, unit: string) => string;
  /** This function gives the text of the cells of a grid. */
  readonly slots: (counts: Readonly<Record<CapacityState, number>>) => string;
  /** This function gives the text of a dial. A dial with no limit has no `limit`. */
  readonly dial: (value: number, limit: number | undefined) => string;
  /** This function gives the text of the items of a belt at one time. */
  readonly belt: (counts: BeltCounts) => string;
  /** This function gives the text of the rate of a beam, in pulses for each second. */
  readonly beam: (rate: number) => string;
}

/** This function gives the text of a number with two decimals at most. */
const short = (value: number): string => String(Number(value.toFixed(2)));
const percent = (value: number): string => `${String(Number((value * 100).toFixed(1)))}%`;

/** The English words of the marks of capacity. */
export const CAPACITY_WORDS: CapacityWords = {
  levels: { unknown: "Unknown", ok: "OK", near: "Near the limit", over: "Over the limit" },
  block({ used, held, free, whole, excess }, unit) {
    const of = (value: number): string => `${short(value)} ${unit}`.trim();
    const parts = `${of(used)} used, ${of(held)} held, ${of(free)} free of ${of(whole - excess)}`;
    return excess > 0 ? `${parts}, ${of(excess)} too much` : parts;
  },
  slots: ({ used, held, free }) => `${String(used)} used, ${String(held)} held, ${String(free)} free of ${String(used + held + free)}`,
  dial: (value, limit) => (limit === undefined ? percent(value) : `${percent(value)}, limit ${percent(limit)}`),
  belt: ({ later, on, gone }) => `${String(on)} on the belt, ${String(later)} to enter, ${String(gone)} gone`,
  beam: (rate) => (rate > 0 ? `${short(rate)} each second` : "No flow"),
};

/** The options of the text of a mark of capacity. */
export interface CapacityTextOptions {
  /** The time of the text in seconds, for the items of a belt. The default is 0. */
  readonly time?: number | undefined;
  /** The words that replace the English words. */
  readonly words?: Partial<CapacityWords> | undefined;
}

/** The text of a mark of capacity. */
export interface CapacityText {
  /** The word of the level. */
  readonly level: string;
  /** The values of the mark, for example `3 used, 1 held, 4 free of 8`. */
  readonly state: string;
  /** One line with the label, the level and the values, for a screen reader or for a readout. */
  readonly line: string;
}

/** This function gives the text of a mark of capacity. A picture shows it, so no state is in the color alone. */
export function capacityText(mark: CapacityMark, options: CapacityTextOptions = {}): CapacityText {
  const words = { ...CAPACITY_WORDS, ...options.words };
  const stateOf = (): string => {
    switch (mark.type) {
      case "block":
        return words.block(blockFill(mark), mark.unit);
      case "slots":
        return words.slots(slotCounts(mark));
      case "dial":
        return words.dial(mark.value, mark.limit);
      case "belt":
        return words.belt(beltCounts(mark, options.time ?? 0));
      case "beam":
        return words.beam(mark.rate);
    }
  };
  const state = stateOf();
  const level = words.levels[mark.level];
  return { level, state, line: `${mark.label}: ${state}. ${level}.` };
}
