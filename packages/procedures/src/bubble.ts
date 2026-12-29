/**
 * The procedure of the bubbles: `bubble.trail`. It gives the values of the plain functions of `@mark1russell7/visuals/bubble`.
 * A procedure has no effect, and the telemetry is in the wrapper only.
 */
import { NO_TRAIL, backBubble, findScene, openBubble, readTrail, resolveTrail, trailText, type SceneBubble, type BubbleSource } from "@mark1russell7/visuals/bubble";
import { createProcedure, PURE_EFFECTS, type AnyProcedure } from "@procedures/client/browser";
import { bubbleTrailInputSchema, bubbleTrailOutputSchema, type BubbleSceneEntry, type BubbleTrailInput, type BubbleTrailOutput } from "./bubble-schemas.ts";
import { observed } from "./telemetry.ts";

/** A trail does not depend on the place of a bubble, so the scenes of the input have none. */
const bubblesOf = ({ bubbles = [] }: BubbleSceneEntry): readonly SceneBubble[] => bubbles.map((bubble) => ({ ...bubble, center: { x: 0, y: 0, z: 0 }, radius: 1 }));

/** This function gives the source of each kind of the scenes. */
function sourcesOf(scenes: readonly BubbleSceneEntry[]): Readonly<Record<string, BubbleSource<BubbleSceneEntry>>> {
  const kinds = new Map<string, Map<string, BubbleSceneEntry>>();
  for (const scene of scenes) kinds.set(scene.kind, (kinds.get(scene.kind) ?? new Map<string, BubbleSceneEntry>()).set(scene.id, scene));
  return Object.fromEntries([...kinds].map(([kind, byId]) => [kind, { scene: (id: string) => byId.get(id) }]));
}

/** This function gives the open bubbles after the step of an input, and the bubbles that a person can open next. */
function trailOf({ root, scenes, path = "", back = 0, open }: BubbleTrailInput): BubbleTrailOutput {
  const sources = sourcesOf(scenes);
  const first = findScene(sources, root);
  if (first.fault !== undefined) return { path: "", scene: root, open: [], bubbles: [], fault: { code: first.fault.code, message: first.fault.message } };
  const before = backBubble(readTrail(path) ?? NO_TRAIL, back);
  const { trail, steps, fault } = resolveTrail(first.scene, open === undefined ? before : openBubble(before, open), sources, bubblesOf);
  const scene = steps.at(-1)?.scene ?? first.scene;
  return {
    path: trailText(trail),
    scene: { kind: scene.kind, id: scene.id },
    open: steps.map(({ bubble: { record, label } }, at) => ({ record, label, path: trailText(trail.slice(0, at + 1)) })),
    bubbles: bubblesOf(scene).map(({ record, label }) => ({ record, label, path: trailText(openBubble(trail, record)) })),
    fault: fault === undefined ? null : { code: fault.code, message: fault.message },
  };
}

/** The procedure `bubble.trail`: the open bubbles after a step in or back, with `readTrail`, `openBubble`, `backBubble` and `resolveTrail`. */
export const bubbleTrail: AnyProcedure = createProcedure()
  .path(["bubble", "trail"])
  .input(bubbleTrailInputSchema)
  .output(bubbleTrailOutputSchema)
  .meta({ description: "Open a bubble of a scene or go back, and give the path, the open bubbles and the bubbles that can open next", output: "json", effects: PURE_EFFECTS })
  .handler(
    async (input: BubbleTrailInput): Promise<BubbleTrailOutput> =>
      observed(
        {
          path: ["bubble", "trail"],
          input: { "visuals.bubble.scenes": input.scenes.length },
          output: (result: BubbleTrailOutput) => ({ "visuals.bubble.depth": result.open.length, "visuals.bubble.next": result.bubbles.length, "visuals.bubble.faults": result.fault === null ? 0 : 1 }),
        },
        () => trailOf(input),
      ),
  )
  .build();

/** The procedures of the bubbles, in the order of their paths. */
export const bubbleProcedures: readonly AnyProcedure[] = [bubbleTrail];
