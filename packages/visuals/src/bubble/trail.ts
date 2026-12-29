import { findScene, type SceneBubble, type BubbleFault, type BubbleSources } from "./model.ts";

/**
 * The way from the first scene to the open scene: the name of each open bubble, from the outside to the inside.
 * An empty trail is the first scene. A trail is a value: each function gives a new trail.
 */
export type BubbleTrail = readonly string[];

/** The trail of the first scene. */
export const NO_TRAIL: BubbleTrail = [];

/** This function gives the trail after a person opens a bubble of the open scene. */
export function openBubble(trail: BubbleTrail, record: string): BubbleTrail {
  return [...trail, record];
}

/** This function gives the trail after a person goes back by a count of levels. The default is 1. A trail does not go back past the first scene. */
export function backBubble(trail: BubbleTrail, levels: number = 1): BubbleTrail {
  return trail.slice(0, Math.max(trail.length - Math.max(Math.trunc(levels), 0), 0));
}

/** This function tells if two trails are the same way. */
export function sameTrail(a: BubbleTrail, b: BubbleTrail): boolean {
  return a.length === b.length && a.every((record, at) => record === b[at]);
}

/**
 * This function gives a trail as one line of text, for example `/orders/check`. The first scene has the empty text.
 * Each name has a `/` before it. A name keeps its characters, but `%` is `%25` and `/` is `%2F`.
 */
export function trailText(trail: BubbleTrail): string {
  return trail.map((record) => `/${record.replaceAll("%", "%25").replaceAll("/", "%2F")}`).join("");
}

/** This function reads a trail from the text of `trailText`. It gives `undefined` for a text that `trailText` does not give. */
export function readTrail(text: string): BubbleTrail | undefined {
  if (text === "") return NO_TRAIL;
  if (!text.startsWith("/")) return undefined;
  const steps = text.slice(1).split("/");
  if (steps.some((step) => /%(?!25|2F)/.test(step))) return undefined;
  return steps.map((step) => step.replaceAll("%2F", "/").replaceAll("%25", "%"));
}

/** One open bubble of a trail, with the scene in it. */
export interface TrailStep<S> {
  readonly bubble: SceneBubble;
  readonly scene: S;
}

/** A trail in the scenes of a host. */
export interface ResolvedTrail<S> {
  /** The longest part of the trail that the scenes have. */
  readonly trail: BubbleTrail;
  /** The open bubble and the scene of each step of `trail`. */
  readonly steps: readonly TrailStep<S>[];
  /** The fault of the first step that has no scene. A trail that the scenes have in full has no fault. */
  readonly fault?: BubbleFault | undefined;
}

/**
 * This function finds the scenes of a trail, from the first scene inward. `bubblesOf` gives the bubbles of a scene.
 * A step with no bubble or no scene ends the trail there. Thus an old path of an address leads to the nearest scene that remains.
 */
export function resolveTrail<S>(root: S, trail: BubbleTrail, sources: BubbleSources<S>, bubblesOf: (scene: S) => readonly SceneBubble[]): ResolvedTrail<S> {
  const steps: TrailStep<S>[] = [];
  let scene = root;
  for (const record of trail) {
    const bubble = bubblesOf(scene).find((one) => one.record === record);
    const found = bubble === undefined ? { fault: { code: "unknown-bubble" as const, message: `The scene has no bubble ${JSON.stringify(record)}.` } } : findScene(sources, bubble.content);
    if (bubble === undefined || found.fault !== undefined) return { trail: trail.slice(0, steps.length), steps, fault: found.fault };
    steps.push({ bubble, scene: found.scene });
    scene = found.scene;
  }
  return { trail, steps };
}
