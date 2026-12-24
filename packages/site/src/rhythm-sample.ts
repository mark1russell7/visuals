import type { Rhythms } from "@mark1russell7/visuals/charts/rhythm";

/** One sample of the chart of the rhythms. */
export interface RhythmSample {
  readonly id: string;
  /** The text of the button. */
  readonly name: string;
  /** The title of the chart. */
  readonly title: string;
  /** The text that tells how to read the picture. */
  readonly read: string;
  readonly data: Rhythms;
}

/** The samples of the page. Each loop has a time in seconds, so each beat has a place in the loop and a time. */
export const RHYTHM_SAMPLES: readonly RhythmSample[] = [
  {
    id: "three-four",
    name: "3 against 4",
    title: "Three beats against four, in a loop of 2 seconds",
    read: "The two hands meet only at the start of the loop. The nearest other beats are at 1/4 and 1/3 of the loop: they are 1/12 of the loop apart.",
    data: { parts: [{ name: "Right hand", beats: 3 }, { name: "Left hand", beats: 4 }], loop: 2 },
  },
  {
    id: "five-seven",
    name: "5 against 7",
    title: "Five beats against seven, in a loop of 4 seconds",
    read: "The bell and the drum meet only at the start of the loop. Their nearest other beats are at 2/5 and 3/7 of the loop: they are 1/35 of the loop apart.",
    data: { parts: [{ name: "Bell", beats: 5 }, { name: "Drum", beats: 7 }], loop: 4 },
  },
  {
    id: "four-six",
    name: "4 against 6",
    title: "Four checks against six writes, in a loop of 60 seconds",
    read: "The check of a service and its write meet two times in each minute: at the start, and at 30 seconds. At these times, the service does the two together.",
    data: { parts: [{ name: "Check", beats: 4 }, { name: "Write", beats: 6 }], loop: 60 },
  },
];
