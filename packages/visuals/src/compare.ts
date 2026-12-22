import type { Point3 } from "@mark1russell7/layout-contract";

/** What a record does between two scenes. A record with a different shape or a different look is `changed`, also when it moved. */
export type SceneChange = "added" | "removed" | "moved" | "changed" | "same";

/** The difference of one record between two scenes. */
export interface SceneDifference<T> {
  readonly record: string;
  readonly change: SceneChange;
  /** The parts of the record in the first scene. The list is empty for a record that the second scene adds. */
  readonly before: readonly T[];
  /** The parts of the record in the second scene. The list is empty for a record that the second scene removes. */
  readonly after: readonly T[];
  /** The distance that the record moved, in the unit of the scenes. It is 0 for each other change. */
  readonly distance: number;
}

/** How the comparison reads a part of a scene. */
export interface SceneReader<T> {
  /** This function gives the name of the record of a part. The parts of one record have one name. */
  readonly record: (part: T) => string;
  /** This function gives the points of a part, for example two opposite corners of a box. The sequence of the points has a meaning. */
  readonly points: (part: T) => readonly Point3[];
  /** This function gives the look of a part as a text, for example its color and its kind. With no function, only the points count. */
  readonly look?: ((part: T) => string) | undefined;
  /** The largest distance between two points that are the same point. The default is `SAME_POINT`. */
  readonly tolerance?: number | undefined;
}

/** The default largest distance between two points that are the same point. In a scene with the unit meter, it is 1 mm. */
export const SAME_POINT = 0.001;

/** This function puts the parts of a scene in one list for each record, in the sequence of the scene. */
function partsOf<T>(scene: readonly T[], record: (part: T) => string): Map<string, T[]> {
  const parts = new Map<string, T[]>();
  for (const part of scene) {
    const name = record(part);
    const list = parts.get(name);
    if (list === undefined) parts.set(name, [part]);
    else list.push(part);
  }
  return parts;
}

/** This function compares the parts of a record that is in the two scenes. */
function changeOf<T>(before: readonly T[], after: readonly T[], reader: SceneReader<T>): { readonly change: SceneChange; readonly distance: number } {
  const changed = { change: "changed", distance: 0 } as const;
  const tolerance = reader.tolerance ?? SAME_POINT;
  const looks = (parts: readonly T[]): readonly string[] => parts.map((part) => reader.look?.(part) ?? "");
  const looksAfter = looks(after);
  if (before.length !== after.length || looks(before).some((look, at) => look !== looksAfter[at])) return changed;
  const pointsAfter = after.map(reader.points);
  let step: Point3 | undefined;
  for (const [at, part] of before.entries()) {
    const from = reader.points(part);
    const to = pointsAfter[at] ?? [];
    if (from.length !== to.length) return changed;
    for (const [index, point] of from.entries()) {
      const goal = to[index];
      if (goal === undefined) return changed;
      const moved = { x: goal.x - point.x, y: goal.y - point.y, z: goal.z - point.z };
      step ??= moved;
      // Each point of a record that moves has the same step. A different step is a turn or a new shape.
      if (Math.hypot(moved.x - step.x, moved.y - step.y, moved.z - step.z) > tolerance) return changed;
    }
  }
  const distance = step === undefined ? 0 : Math.hypot(step.x, step.y, step.z);
  return distance > tolerance ? { change: "moved", distance } : { change: "same", distance: 0 };
}

/**
 * This function compares two scenes, record by record. It gives one difference for each record: first the records of the first scene, then the added records.
 *
 * - A record with each part moved by one step is `moved`, and its difference has the distance.
 * - A record with a turn, a new size, a new count of parts or a new look is `changed`.
 */
export function compareScenes<T>(before: readonly T[], after: readonly T[], reader: SceneReader<T>): readonly SceneDifference<T>[] {
  const first = partsOf(before, reader.record);
  const second = partsOf(after, reader.record);
  const differences: SceneDifference<T>[] = [];
  for (const [record, parts] of first) {
    const others = second.get(record);
    if (others === undefined) differences.push({ record, change: "removed", before: parts, after: [], distance: 0 });
    else differences.push({ record, before: parts, after: others, ...changeOf(parts, others, reader) });
  }
  for (const [record, parts] of second) {
    if (!first.has(record)) differences.push({ record, change: "added", before: [], after: parts, distance: 0 });
  }
  return differences;
}
