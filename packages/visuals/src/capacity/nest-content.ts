import type { StageContent, StagePick } from "../stage/stage.ts";
import { stackContents } from "../stage/stack.ts";
import { createCapacity, type CapacityOptions, type CapacityTheme } from "./content.ts";
import type { CapacityMark } from "./mark.ts";
import { deepestNested, nestLevels, type NestParents } from "./nest.ts";

/**
 * This function makes the content of a stage for boxes in boxes: the marks of `nestMark` with the parents of `nestParents`.
 *
 * The content of `createCapacity` gives the nearest box to the pointer. In a nest, that box is always the outside glass.
 * This content has one capacity content for each level of the nest. The pick goes one level deeper while the next box is in the chosen box.
 * Make a new content for new marks.
 */
export function createNest(marks: readonly CapacityMark[], parents: NestParents, options: CapacityOptions = {}): StageContent<CapacityMark, CapacityTheme> {
  const [first = [], ...deeper] = nestLevels(
    marks.map((mark) => mark.record),
    parents,
  );
  const layer = (level: readonly string[]): StageContent<CapacityMark, CapacityTheme> => {
    const names = new Set(level);
    return createCapacity(
      marks.filter((mark) => names.has(mark.record)),
      options,
    );
  };
  const layers = [layer(first), ...deeper.map(layer)] as const;
  return {
    ...stackContents<CapacityMark, CapacityTheme>(layers),
    pick: (ray): StagePick<CapacityMark> | undefined => {
      const hits = layers.map((each) => {
        const pick = each.pick(ray);
        return pick === undefined ? undefined : { record: pick.value.record, pick };
      });
      return deepestNested(hits, parents)?.pick;
    },
  };
}
