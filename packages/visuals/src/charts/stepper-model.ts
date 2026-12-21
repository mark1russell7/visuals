/**
 * The model of a tick stepper: a player of a pure function that gives the next state from a state.
 * The model has no page and no clock. The view gives the steps their times.
 */

/** A process that goes one tick at a time. */
export interface TickProcess<S> {
  /** The state before the first tick. */
  readonly start: S;
  /**
   * This function gives the state after one tick, or `undefined` when the process has no more ticks.
   * The function is pure: it does not change `state`. `index` is the count of the ticks before `state`.
   */
  readonly tick: (state: S, index: number) => S | undefined;
}

/** The place of a player in its process. */
export interface TickPlace<S> {
  readonly state: S;
  /** The count of the ticks from the start to the state. */
  readonly index: number;
  /** The state after the next tick, or `undefined` at the end of the process. */
  readonly next: S | undefined;
}

/** This function gives the place of a player at the start of a process. */
export function tickStart<S>(process: TickProcess<S>): TickPlace<S> {
  return { state: process.start, index: 0, next: process.tick(process.start, 0) };
}

/** This function gives the place after one tick. At the end of the process, it gives the same place. */
export function tickForward<S>(process: TickProcess<S>, place: TickPlace<S>): TickPlace<S> {
  if (place.next === undefined) return place;
  const index = place.index + 1;
  return { state: place.next, index, next: process.tick(place.next, index) };
}
