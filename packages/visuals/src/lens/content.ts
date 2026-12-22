import type { LinkMark, Mark, PointMark } from "../marks/mark.ts";
import type { CapacityMark } from "../capacity/mark.ts";
import { createCapacity, type CapacityTheme } from "../capacity/content.ts";
import { createArcs, type ArcsTheme } from "../markers/arcs.ts";
import { createMarkers, type MarkersTheme } from "../markers/content.ts";
import { createTokens } from "../markers/tokens.ts";
import type { TokenMark } from "../marks/tokens.ts";
import type { StageContent } from "../stage/stage.ts";
import { stackContents } from "../stage/stack.ts";
import type { LensFault } from "./axis.ts";
import type { Lane } from "./contract.ts";
import { faultAt, lensBlocks, lensCuts, lensSigns, lensWires, type LensStack, type LensStackOptions } from "./stack.ts";
import { LANE_LEVELS, laneAt } from "./state.ts";

/** The colors of a stack of lenses. One record with the colors of the capacity marks and of the markers is sufficient. */
export interface LensStackTheme extends CapacityTheme, MarkersTheme, ArcsTheme {}

/** The value of a pick of a stack: the plane, the sign, the wire or the request below the pointer. */
export type LensStackPick = CapacityMark | Mark | LinkMark | TokenMark;

/** The options of a stack of lenses on a stage. */
export interface LensStageOptions extends LensStackOptions {
  /** The requests or the packets that go through the stack. `lensToken` makes them. */
  readonly tokens?: readonly TokenMark[] | undefined;
  /** The fault of the story. The wires with `cut` show its sign while it is there. */
  readonly fault?: LensFault | undefined;
}

/** The content of a stage that draws a stack of lenses. Start `refresh` of the stage after each of its functions. */
export interface LensStackContent extends StageContent<LensStackPick, LensStackTheme> {
  /** This function sets the time of the picture, in seconds from the start of the story. */
  setTime(time: number): void;
}

/**
 * This function makes the content of a stage for a stack of lenses. It draws the levels of each host as planes, the wires, the requests and the fault.
 *
 * - The planes are the blocks of `lensBlocks`. A plane fills until its lane knows of the fault, so the time of each level is in the picture.
 * - The sign at the right of a plane has the shape of the level of its lane. So no state is in the color alone.
 * - The record of a plane is the name of its lane. A timeline of the same lanes thus shares its highlight and its selection.
 * - For new settings, make a new content and give it to `setContent` of the stage. The camera stays.
 */
export function createLensStack(stack: LensStack, lanes: readonly Lane[], options: LensStageOptions = {}): LensStackContent {
  const { fault, tokens = [] } = options;
  const byId = new Map(lanes.map((lane) => [lane.id, lane]));
  const planes = createCapacity(lensBlocks(stack, lanes, 0, options));
  const wires = createArcs(lensWires(stack, options), { rise: 0, width: 0.07 });
  const signs = createMarkers([...lensSigns(stack, lanes, options), ...(fault === undefined ? [] : lensCuts(stack, fault, options))]);
  const requests = createTokens(tokens, { radius: 0.2 });
  const content = stackContents<LensStackPick, LensStackTheme>([planes, wires, requests, signs]);
  const setTime = (time: number): void => {
    planes.setMarks(lensBlocks(stack, lanes, time, options));
    requests.setTime(time);
    const shown = (mark: PointMark): boolean => {
      if (mark.kind === "fault") return fault !== undefined && faultAt(fault, time);
      const lane = byId.get(mark.record);
      return lane !== undefined && LANE_LEVELS[laneAt(lane, time).state] === mark.level;
    };
    signs.show((mark) => mark.type === "point" && shown(mark));
  };
  setTime(0);
  return {
    objects: content.objects,
    get extent() {
      return content.extent;
    },
    has: (record) => content.has(record),
    pick: (ray) => content.pick(ray),
    paint(theme, highlight): void {
      content.paint(theme, highlight);
    },
    step: (frame) => content.step?.(frame) ?? false,
    dispose(): void {
      content.dispose();
    },
    setTime,
  };
}
