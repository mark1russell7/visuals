import { mountLanes } from "@mark1russell7/visuals/charts/lanes";
import { BOOKINGS } from "./bookings-sample.ts";

/** This function starts the bookings demo: the rows of the sample as lanes, with the mount function of the catalog. */
export function startBookings(picture: HTMLElement): void {
  mountLanes(picture, { rows: BOOKINGS, props: { label: "The bookings of the rooms of a community hall" } });
}
