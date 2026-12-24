import type { PictureRoute } from "@mark1russell7/layout-contract";
import type { ChartOmission } from "../charts/parts.ts";
import { checkRhythms, rhythmBeats, RHYTHM_LIMITS, RHYTHM_PLAY_TIME, RHYTHM_PULSE, type RhythmTime } from "../charts/rhythm-model.ts";

/** The beats of the boxes of a picture: the count of the beats in one loop, by the id of the box. A box that is not in it has no beat. */
export type PictureBeats = Readonly<Record<string, number>>;

/** The ends of a route, for the beats that it shares. */
export type RhythmRoute = Pick<PictureRoute, "id" | "source" | "target">;

/** The boxes, the routes and the beats of a picture with rhythms. */
export interface RhythmGraph {
  /** The ids of the boxes. */
  readonly boxes: readonly string[];
  readonly routes: readonly RhythmRoute[];
  readonly beats: PictureBeats;
  /** The time of one loop, in seconds. With no value, each time is only a part of the loop. */
  readonly loop?: number | undefined;
}

/** A box with its beats. */
export interface BoxRhythm {
  readonly id: string;
  /** The count of the beats in one loop. */
  readonly beats: number;
  /** The exact time of each beat. */
  readonly times: readonly RhythmTime[];
}

/** A route whose two ends have beats. */
export interface RouteRhythm extends RhythmRoute {
  /** The exact times at which the two ends have a beat. The start of the loop is always one of them. */
  readonly shared: readonly RhythmTime[];
}

/** The rhythms of a picture: its boxes with beats, and its routes with shared beats. */
export interface PictureRhythms {
  readonly boxes: readonly BoxRhythm[];
  readonly routes: readonly RouteRhythm[];
}

/**
 * This function gives the faults of the beats of a picture. Beats with no fault give an empty list.
 * The beats of a box must be a whole number from 1 to 64, and the picture must have the box. The loop must be a positive time.
 */
export function checkPictureRhythms({ boxes, beats, loop }: RhythmGraph): readonly ChartOmission[] {
  const known = new Set(boxes);
  const faults: ChartOmission[] = checkRhythms({ parts: [], loop }).map(({ part, message }) => ({ part, message }));
  for (const [id, count] of Object.entries(beats)) {
    const part = `beats[${JSON.stringify(id)}]`;
    if (!known.has(id)) faults.push({ part, message: `${part} names no box of the picture` });
    if (checkRhythms({ parts: [{ name: "box", beats: count }] }).length > 0) faults.push({ part, message: `${part} is not a whole number from 1 to ${String(RHYTHM_LIMITS.beats)}: ${String(count)}` });
  }
  return faults;
}

/**
 * This function gives the exact times of the beats of each box, and the times that the two ends of each route share.
 * Two beats are at the same time only when their fractions of the loop are equal. A box or a route with a fault is not in the result.
 */
export function pictureRhythms({ boxes, routes, beats, loop }: RhythmGraph): PictureRhythms {
  const time = checkRhythms({ parts: [], loop }).length > 0 ? undefined : loop;
  const counts = new Map(boxes.flatMap((id) => {
    const count = Object.hasOwn(beats, id) ? beats[id] : undefined;
    return count === undefined || checkRhythms({ parts: [{ name: "box", beats: count }] }).length > 0 ? [] : [[id, count] as const];
  }));
  const plain = ({ parts: _parts, ...rest }: ReturnType<typeof rhythmBeats>[number]): RhythmTime => rest;
  // Many routes have the same pair of counts, so the function finds the shared beats of each pair one time.
  const pairs = new Map<string, readonly RhythmTime[]>();
  const sharedOf = (a: number, b: number): readonly RhythmTime[] => {
    const key = `${String(Math.min(a, b))}:${String(Math.max(a, b))}`;
    let shared = pairs.get(key);
    if (shared === undefined) {
      const both = { parts: [{ name: "source", beats: a }, { name: "target", beats: b }], loop: time };
      shared = rhythmBeats(both).filter(({ parts }) => parts.length === 2).map(plain);
      pairs.set(key, shared);
    }
    return shared;
  };
  return {
    boxes: [...counts].map(([id, count]) => ({ id, beats: count, times: rhythmBeats({ parts: [{ name: "box", beats: count }], loop: time }).map(plain) })),
    routes: routes.flatMap(({ id, source, target }) => {
      const [a, b] = [counts.get(source), counts.get(target)];
      return a === undefined || b === undefined || source === target ? [] : [{ id, source, target, shared: sharedOf(a, b) }];
    }),
  };
}

/**
 * This function gives the strength of the pulse of a beat, from 0 to 1. The pulse is 1 at the beat, and it is 0 after `RHYTHM_PULSE`.
 * `place` is the time of the player and `at` is the time of the beat, each as a part of the loop.
 */
export function beatPulse(place: number, at: number, loop: number = RHYTHM_PLAY_TIME): number {
  const since = ((((place - at) % 1) + 1) % 1) * loop * 1000;
  return Math.max(0, 1 - since / RHYTHM_PULSE);
}

/** This function gives the time to the next beat of a list, in milliseconds. A list with no beat gives `undefined`. */
export function nextBeat(place: number, times: readonly number[], loop: number = RHYTHM_PLAY_TIME): number | undefined {
  if (times.length === 0) return undefined;
  // A beat at this moment has its pulse already, so the next beat of its place is one loop later.
  return Math.min(...times.map((at) => 1 - ((((place - at) % 1) + 1) % 1))) * loop * 1000;
}

/**
 * This function gives the rhythms of a picture as one text, for a person who does not see the picture.
 * `nameOf` gives the name of a box. The default is its id.
 */
export function pictureRhythmText({ boxes, routes }: PictureRhythms, nameOf: (id: string) => string = (id) => id): string {
  return [
    ...boxes.map(({ id, beats }) => `${nameOf(id)}: ${String(beats)} ${beats === 1 ? "beat" : "beats"}.`),
    ...routes.map(({ source, target, shared }) => `${nameOf(source)} and ${nameOf(target)} beat together at ${shared.map(({ exact }) => exact).join(", ")} of the loop.`),
  ].join(" ");
}
