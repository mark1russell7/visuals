import type { Point3 } from "@mark1russell7/layout-contract";
import { pathPart, pathStarts, pointBetween3 } from "../marks/path.ts";

/** A reference to what a bubble holds, for example a graph document or a 3D object. It is plain data, so a document can store it. */
export interface BubbleRef {
  /** The kind of the content. The host has one source for each kind, for example `graph` or `object`. */
  readonly kind: string;
  /** The id of the content in its source. */
  readonly id: string;
}

/** A clear ball in a scene that holds a scene of its own. A bubble is plain data. */
export interface SceneBubble {
  /** The name of the bubble. Each bubble of one scene has its own name. */
  readonly record: string;
  /** One line of text: the name of the bubble for a person and for a screen reader. */
  readonly label: string;
  /** The center of the ball, in the space of the scene. */
  readonly center: Point3;
  /** The radius of the ball, in the unit of the scene. */
  readonly radius: number;
  readonly content: BubbleRef;
}

/** The source of the scenes of one kind. The host gives it. `S` is the type of a scene. */
export interface BubbleSource<S> {
  /** This function gives the scene of an id with its last change, or `undefined` for an id that the source does not have. */
  scene(id: string): S | undefined;
  /**
   * This function starts `changed` after each change of the document of an id. The result stops the watch.
   * With no `watch`, the host tells the stage of a change.
   */
  watch?(id: string, changed: () => void): () => void;
}

/** The sources of a host, each under the word of its kind. */
export type BubbleSources<S> = Readonly<Record<string, BubbleSource<S>>>;

/** The codes of the faults of a bubble. */
export const BUBBLE_FAULT_CODES: readonly ["unknown-kind", "no-scene", "failed", "unknown-bubble"] = ["unknown-kind", "no-scene", "failed", "unknown-bubble"];

/**
 * The code of a fault of a bubble.
 *
 * - `unknown-kind`: the host has no source for the kind.
 * - `no-scene`: the source has no scene for the id.
 * - `failed`: the source throws.
 * - `unknown-bubble`: a scene has no bubble with the name of a step of a trail.
 */
export type BubbleFaultCode = (typeof BUBBLE_FAULT_CODES)[number];

/** A bubble that has no content, as data. */
export interface BubbleFault {
  readonly code: BubbleFaultCode;
  /** One line of text for a person. */
  readonly message: string;
  /** The error of a source that throws. */
  readonly error?: unknown;
}

/** The scene of a reference, or the fault. */
export type BubbleFound<S> = { readonly scene: S; readonly fault?: undefined } | { readonly scene?: undefined; readonly fault: BubbleFault };

/** This function gives the scene of a reference from the sources of the host. It does not throw: a source that throws gives a fault. */
export function findScene<S>(sources: BubbleSources<S>, ref: BubbleRef): BubbleFound<S> {
  const source = Object.hasOwn(sources, ref.kind) ? sources[ref.kind] : undefined;
  if (source === undefined) return { fault: { code: "unknown-kind", message: `No source gives the kind ${JSON.stringify(ref.kind)}.` } };
  try {
    const scene = source.scene(ref.id);
    return scene === undefined ? { fault: { code: "no-scene", message: `The source ${JSON.stringify(ref.kind)} has no scene ${JSON.stringify(ref.id)}.` } } : { scene };
  } catch (error) {
    return { fault: { code: "failed", message: `The source ${JSON.stringify(ref.kind)} cannot give the scene ${JSON.stringify(ref.id)}.`, error } };
  }
}

/** The space between a node and the bubble above it, as a part of the radius of the bubble. */
const GAP = 0.15;

/** This function gives the center of a bubble that is above a point, for example above the middle of the top of a node. */
export function bubbleAbove(at: Point3, radius: number, gap: number = GAP): Point3 {
  return { x: at.x, y: at.y + radius * (1 + gap), z: at.z };
}

/** This function gives the center of a bubble on an edge: the point at the middle of the length of its path. A path with no point gives `undefined`. */
export function bubbleAlong(path: readonly Point3[]): Point3 | undefined {
  const [first] = path;
  if (first === undefined) return undefined;
  const starts = pathStarts(path);
  const { segment, part } = pathPart(starts, starts[starts.length - 1]! / 2);
  return pointBetween3(path[segment]!, path[segment + 1] ?? first, part);
}
