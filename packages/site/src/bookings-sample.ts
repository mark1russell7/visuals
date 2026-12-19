import type { SpanRows } from "@mark1russell7/visuals/charts/lanes";

/** This function gives an instant of the day of the sample, in milliseconds. The times are in UTC. */
const at = (hour: number, minute = 0): number => Date.UTC(2026, 11, 5, hour, minute);

/** This function gives one booking as a row of the shape `lanes`. */
const booking = (lane: string, label: string, start: number, end: number): SpanRows["spans"][number] => ({ lane, label, start, end });

/**
 * The bookings of the rooms of a community hall on one Saturday, as data of the shape `lanes`.
 * The café and the food bank are in the main hall at one time, so their bars are one above the other.
 */
export const BOOKINGS: SpanRows = {
  spans: [
    booking("Main hall", "Yoga", at(9), at(10, 30)),
    booking("Main hall", "Food bank", at(11), at(14)),
    booking("Main hall", "Café", at(12), at(15)),
    booking("Main hall", "Dance class", at(16), at(18)),
    booking("Small room", "Chess club", at(9, 30), at(12)),
    booking("Small room", "Homework help", at(13), at(16, 30)),
    booking("Kitchen", "Soup for the food bank", at(10), at(11, 30)),
    booking("Kitchen", "Cooking class", at(15), at(17, 30)),
  ],
};
