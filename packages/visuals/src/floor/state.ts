import { fieldOf } from "@mark1russell7/optional/read";
import type { LeaderSide } from "../labels/leader.ts";
import { FLOOR_SIDES } from "./place.ts";

/** One open panel as plain JSON. A page keeps it, for example in its address, and gives it to `restore`. */
export interface FloorPanelState {
  /** The name of the record of the panel. */
  readonly id: string;
  /** The side of the mark that the panel is on. */
  readonly side: LeaderSide;
  readonly pinned: boolean;
  /** The distance that the content is scrolled, in whole CSS pixels of the panel. */
  readonly scroll: number;
}

/** A panel that `restore` opens. A value with no correct side gives the panel the nearest free side. */
export type FloorPanelWish = Omit<FloorPanelState, "side"> & { readonly side: LeaderSide | undefined };

/**
 * This function reads the panels of a value that comes from outside, for example from an address.
 *
 * - A value that is not a list gives `undefined`.
 * - An entry with no `id` is not in the result. The second entry of an `id` is also not in it.
 * - Each other incorrect field gets its default: no side, not pinned, no scroll.
 */
export function readFloorState(value: unknown): readonly FloorPanelWish[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const found = new Map<string, FloorPanelWish>();
  for (const entry of value as readonly unknown[]) {
    const id = fieldOf(entry, "id");
    if (typeof id !== "string" || found.has(id)) continue;
    const side = fieldOf(entry, "side");
    const scroll = fieldOf(entry, "scroll");
    found.set(id, {
      id,
      side: FLOOR_SIDES.find((one) => one === side),
      pinned: fieldOf(entry, "pinned") === true,
      scroll: typeof scroll === "number" && Number.isFinite(scroll) ? Math.max(0, Math.round(scroll)) : 0,
    });
  }
  return [...found.values()];
}
