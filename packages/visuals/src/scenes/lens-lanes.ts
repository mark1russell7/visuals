// The entry `./scenes/lens-lanes`: the mount of the timeline of lanes. It imports no three.js, and its record is in `./catalog`.
import { themed, type ChartMount, type ChartMountInput } from "../charts/mount-parts.ts";
import { omissionLog } from "../charts/log.ts";
import { adoptStyle, compactStyle } from "../adopt-style.ts";
import { lensSceneModel, lensTime } from "./lens-model.ts";
import { readScene } from "./rows.ts";
import { LENS_SHAPE } from "./shapes/lens.ts";
import LENS_CSS from "../../styles/lens.css?raw";
import type { LensScale } from "../lens/axis.ts";
import { createLensLanes } from "../lens/view.ts";

/** The props of the timeline of lanes for a host of components. */
export interface LensLanesProps {
  /** The name of the timeline for a person who does not see it. */
  readonly label?: string | undefined;
  /** The time of the cursor, in seconds from the start of the story. The default is 0. */
  readonly time?: number | undefined;
  /** The scale of the axis. The default is `log`. */
  readonly scale?: LensScale | undefined;
}

/** The payload of the event `pick`: the id of the chosen lane, or `null` after a person chose no lane. */
export interface LensLanePicked {
  readonly id: string | number | null;
}

/** The payload of the event `time`: the time of the cursor, in seconds from the start of the story. */
export interface LensLanesTime {
  readonly at: number;
}

/** The function that gets the events of the timeline of lanes. */
export type LensLanesEmit = (event: "pick" | "time", payload: LensLanePicked | LensLanesTime) => void;

/** The style sheet of the lanes as text, from `styles/lens.css` with no comment. */
const LENS_STYLE = compactStyle(LENS_CSS);
const LABEL = "When each level learns of the fault";

/**
 * This function puts the timeline of lanes in an element for a host of components. The rows are data of the shape `scene-lens`.
 * The event `time` has the time of the cursor. Give it to the prop `time` of `mountLens` of the entry `./scenes/lens`, and the stack follows.
 *
 * - The timeline leaves out a row with a fault, and it logs the field and the reason.
 * - `LENS_LANES_RECORD` of `./catalog` names this function as the live component.
 */
export function mountLensLanes(element: HTMLElement, input: ChartMountInput<LensLanesProps, unknown, LensLanesEmit>): ChartMount<unknown, LensLanesProps> {
  const logRows = omissionLog("lens", input.logger);
  const labelOf = (props: LensLanesProps): string => (typeof props.label === "string" && props.label !== "" ? props.label : LABEL);
  let props = input.props ?? {};
  const read = (rows: unknown) => {
    const { parts, faults } = readScene(LENS_SHAPE, rows);
    const made = lensSceneModel(parts, 0);
    void logRows(labelOf(props), [...faults, ...(made.faults ?? [])].map(({ part, message }) => ({ part, message })));
    return made;
  };
  let made = read(input.rows);
  const view = createLensLanes(element, {
    label: labelOf(props),
    lanes: made.model.lanes,
    names: (id) => made.model.names(id),
    fault: made.model.fault,
    scale: props.scale,
    time: lensTime(props.time),
    onTime: (at) => input.emit?.("time", { at }),
    onLane: (record) => input.emit?.("pick", { id: made.items.find((item) => item.record === record)?.id ?? null }),
    telemetry: input.telemetry,
  });
  themed(view.element, input.theme);
  adoptStyle(view.element.getRootNode() as Document | ShadowRoot, LENS_STYLE);
  let destroyed = false;
  return {
    update(rows, next): void {
      if (destroyed) return;
      const before = props;
      props = next ?? {};
      made = read(rows);
      view.element.setAttribute("aria-label", labelOf(props));
      view.setLanes(made.model.lanes, { fault: made.model.fault ?? null, scale: props.scale ?? "log" });
      if (props.time !== before.time) view.setTime(lensTime(props.time));
    },
    destroy(): void {
      destroyed = true;
      view.dispose();
    },
  };
}
