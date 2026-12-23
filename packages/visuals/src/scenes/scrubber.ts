// The entry `./scenes/scrubber`: the mount of a control of the time. It imports no three.js, and its record is in `./catalog`.
import { timeTexts, timeAxis, timeTicks } from "../charts/time-axis.ts";
import { replayOf, replayPlay, replaySeek, replaySpan, spanOfTimes, type Replay, type TimeSpan } from "../replay.ts";
import { createScrubber } from "../scrubber/scrubber.ts";
import { adoptScrubberStyle } from "../scrubber/style.ts";
import { numberIn, textIn } from "./row-values.ts";
import type { SceneRead } from "./rows.ts";
import { MOMENTS_SHAPE } from "./shapes/moments.ts";
import { mountScene, type SceneModel, type SceneMount, type SceneMountInput, type SceneProps } from "./shell.ts";

export type { SceneLogger, SceneMount, SceneMountInput, ScenePicked, SceneProps, SceneTheme } from "./shell.ts";

/** The props of the scrubber. */
export interface ScrubberSceneProps extends SceneProps {
  /** The time at the start, as an ISO 8601 text or a number in milliseconds. The default is the last moment. */
  readonly at?: string | number | undefined;
  /** With `true`, the replay starts by itself. A person who asks for less motion starts it with the button. The default is false. */
  readonly play?: boolean | undefined;
}

/** The payload of the event `time` of a scrubber. */
export interface SceneTime {
  /** The time of the picture, in milliseconds since 1970-01-01T00:00:00Z. */
  readonly at: number;
  /** The same time as an ISO 8601 text. */
  readonly time: string;
  readonly playing: boolean;
}

/** The model of the scrubber. */
interface MomentsModel {
  readonly times: readonly number[];
  readonly span: TimeSpan;
  readonly labels: readonly { readonly at: number; readonly text: string }[];
  readonly format: (time: number) => string;
}

/** The largest count of the labels of the axis. */
const MOST_NAMES = 4;

/** This function makes the model of the scrubber from its rows. */
function momentsModel(parts: SceneRead["parts"]): SceneModel<MomentsModel> {
  const rows = [...(parts["moments"] ?? [])].sort((a, b) => numberIn(a, "time") - numberIn(b, "time"));
  const times = [...new Set(rows.map((row) => numberIn(row, "time")))];
  const span = spanOfTimes(times) ?? { from: 0, to: 0 };
  const named = rows.filter((row) => textIn(row, "label") !== "").map((row) => ({ at: numberIn(row, "time"), text: textIn(row, "label") }));
  const axis = timeAxis(span.from, span.to, MOST_NAMES);
  const tick = timeTicks(axis.unit);
  return { model: { times, span, labels: named.length > 0 ? named : axis.ticks.map((at) => ({ at, text: tick(at) })), format: timeTexts(times) }, items: [], marks: times.length };
}

/** This function gives the time of the prop `at`, in milliseconds. A text with no time gives `undefined`. */
function timeOf(at: string | number | undefined): number | undefined {
  const time = typeof at === "string" ? Date.parse(at) : at;
  return time !== undefined && Number.isFinite(time) ? time : undefined;
}

/**
 * This function puts a control of the time in an element for a host of components. It shows the moments of the shape `scene-moments` on an axis, with a button for the replay.
 * The control gives a time to other blocks: the event `time` has the time after each change that a person or the replay makes.
 * Off the screen, the control makes no picture, and the time of a replay continues with a timer, because other blocks follow it.
 * `SCRUBBER_SCENE_RECORD` of `./catalog` names this function as the live component.
 */
export function mountScrubber(element: HTMLElement, input: SceneMountInput<ScrubberSceneProps, (event: "time", payload: SceneTime) => void>): SceneMount<ScrubberSceneProps> {
  return mountScene<MomentsModel, ScrubberSceneProps>(
    {
      kind: "scene.scrubber",
      label: "The time of the page",
      shapes: [MOMENTS_SHAPE],
      control: true,
      model: (parts) => momentsModel(parts),
      open(box, look) {
        adoptScrubberStyle(box.getRootNode() as Document | ShadowRoot);
        let shown = look();
        const first = replayOf(shown.model.span, timeOf(shown.props.at));
        const labelsOf = (model: MomentsModel) => model.labels.map(({ at, text }) => ({ at, text }));
        const scrubber = createScrubber(box, {
          label: shown.label,
          replay: shown.props.play === true ? replayPlay(first) : first,
          format: (at) => shown.model.format(at),
          times: shown.model.times,
          labels: labelsOf(shown.model),
          onChange: ({ at, playing }: Replay) => input.emit?.("time", { at, time: new Date(at).toISOString(), playing }),
        });
        return {
          show(next) {
            const before = shown;
            shown = next;
            if (next.label !== before.label) scrubber.element.setAttribute("aria-label", next.label);
            if (next.model !== before.model) {
              scrubber.setReplay(replaySpan(scrubber.replay(), next.model.span));
              scrubber.setTimes(next.model.times);
              scrubber.setLabels(labelsOf(next.model));
            }
            const at = timeOf(next.props.at);
            if (at !== undefined && next.props.at !== before.props.at) scrubber.setReplay(replaySeek(scrubber.replay(), at));
          },
          select: () => undefined,
          dispose: () => scrubber.dispose(),
        };
      },
    },
    element,
    input,
    () => undefined,
  );
}
