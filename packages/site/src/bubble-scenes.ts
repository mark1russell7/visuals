import { h } from "@mark1russell7/site-pages/chrome";
import { fitView } from "@mark1russell7/visuals";
import { bubbleAbove, trailText, type BubbleRef, type BubbleSource, type BubbleTrail } from "@mark1russell7/visuals/bubble";
import { createBubbleStage, type BubbleScene } from "@mark1russell7/visuals/bubble-stage";
import { createLabels, type LabelsContent, type StageLabel } from "@mark1russell7/visuals/labels";
import { createCubes } from "@mark1russell7/visuals/markers";
import type { Mark } from "@mark1russell7/visuals/marks";
import { stackContents, workGraphContent, type StageContent } from "@mark1russell7/visuals/three";
import { blockText, workGraphOf, type WorkBlock } from "@mark1russell7/visuals/work-graph";
import { CARD_TASK, CUBE_SIDE, ORDER, orderData, PACK_BUBBLE, PACK_TASK, PARCEL, SHOP, SHOP_BUBBLES, SHOP_MARKS, type ParcelBox } from "./bubble-sample.ts";
import { bubbleTheme, onThemeChange, type BubbleDemoTheme } from "./colors.ts";
import { parcelContent } from "./parcel.ts";

/** The elements of the page that the bubble demo uses. */
export interface BubbleElements {
  /** The box of the picture. */
  readonly picture: HTMLElement;
  /** The box of the line of the open bubbles. */
  readonly trail: HTMLElement;
  /** The box of the button that changes the document of the order. */
  readonly card: HTMLElement;
  /** The line that names the record under the pointer. */
  readonly readout: HTMLElement;
  readonly hint: HTMLElement;
}

/** The view of the parcel: all of the glass around it. */
const PARCEL_HOME = fitView({ polar: 1.05, azimuth: 0.55 }, 1.5);

/** The value of a pick in the demo: a part of the shop, a task of the order or a part of the parcel. */
type DemoPick = Mark | WorkBlock | ParcelBox;
type DemoScene = BubbleScene<DemoPick, BubbleDemoTheme>;

/** This function gives one line of text for a pick. */
function lineOf(pick: DemoPick | undefined): string {
  if (pick === undefined) return "";
  if ("needs" in pick) return `${pick.label}: ${blockText(pick)}.`;
  return `${"name" in pick ? pick.name : pick.label}.`;
}

const taskRecord = ({ id }: WorkBlock): string => `task-${String(id)}`;

/** This function starts the stage of the bubble demo. The scenes come from documents, and a change of a document shows in each bubble that holds it. */
export function startBubbleStage(elements: BubbleElements): void {
  let card = false;
  /** The functions that a change of the order starts. */
  const watches = new Set<() => void>();
  /** The names of the scenes. Only the open scene shows its names. */
  const names = new Map<LabelsContent, BubbleRef>();
  let open: BubbleRef = SHOP;
  const showNames = (): void => names.forEach((ref, layer) => layer.show(() => ref === open));
  /** This function puts the names of its records on a scene. */
  const withNames = (ref: BubbleRef, content: StageContent<DemoPick, BubbleDemoTheme>, labels: readonly StageLabel[]): StageContent<DemoPick, BubbleDemoTheme> => {
    const layer = createLabels(elements.picture, { labels, edge: 4 });
    names.set(layer, ref);
    layer.show(() => ref === open);
    const all = stackContents<DemoPick, BubbleDemoTheme>([content, layer]);
    const { dispose } = all;
    return Object.assign(all, {
      dispose: (): void => {
        names.delete(layer);
        dispose();
      },
    });
  };

  const cubes: BubbleSource<DemoScene> = {
    scene(id) {
      if (id !== SHOP.id) return undefined;
      const content = createCubes(SHOP_MARKS, { size: CUBE_SIDE });
      const labels = content.forms.filter(({ mark }) => mark.type === "point").map(({ mark, anchor }): StageLabel => ({ record: mark.record, at: anchor, text: mark.label }));
      return { content: withNames(SHOP, content, labels), bubbles: SHOP_BUBBLES, home: fitView({ polar: 1.12, azimuth: 0.32 }) };
    },
  };
  const graph: BubbleSource<DemoScene> = {
    scene(id) {
      const found = id === ORDER.id ? workGraphOf(orderData(card)).graph : undefined;
      if (found === undefined) return undefined;
      const top = ({ x, z, w, d, h: y }: WorkBlock): StageLabel["at"] => ({ x: x + w / 2, y, z: z + d / 2 });
      const labels = found.blocks.map((block): StageLabel => ({ record: taskRecord(block), at: top(block), text: block.label, rank: block.waiting.length }));
      const pack = found.blocks.find(({ label }) => label === PACK_TASK)!;
      return {
        content: withNames(ORDER, workGraphContent(found, { recordOf: taskRecord }), labels),
        bubbles: [{ record: PACK_BUBBLE, label: "The parcel of this order", center: bubbleAbove(top(pack), 62, 0.6), radius: 62, content: PARCEL }],
      };
    },
    watch(id, changed) {
      if (id === ORDER.id) watches.add(changed);
      return () => watches.delete(changed);
    },
  };
  const object: BubbleSource<DemoScene> = { scene: (id) => (id === PARCEL.id ? { content: parcelContent(), home: PARCEL_HOME } : undefined) };

  /** The scene that each trail opens. */
  const refOf = (trail: BubbleTrail): BubbleRef => (trail.length === 0 ? SHOP : trailText(trail) === `/${SHOP_BUBBLES[0]!.record}` ? ORDER : PARCEL);
  elements.picture.replaceChildren();
  const bubbles = createBubbleStage<DemoPick, BubbleDemoTheme>(elements.picture, {
    sources: { cubes, graph, object },
    root: SHOP,
    rootLabel: "The shop",
    nav: elements.trail,
    theme: bubbleTheme(),
    label: "The parts of a small shop as cubes, with two clear bubbles: one order and a parcel",
    keys: { h: "home" },
    onHover: (pick) => {
      elements.readout.textContent = lineOf(pick);
    },
    onSelect: (pick) => {
      elements.readout.textContent = lineOf(pick);
    },
    onTrail: (trail) => {
      open = refOf(trail);
      showNames();
      elements.picture.dataset["trail"] = trailText(trail);
      elements.readout.textContent = "";
    },
  });
  if (bubbles === undefined) {
    elements.picture.hidden = true;
    elements.card.hidden = true;
    elements.hint.textContent = "This browser has no WebGL 2, so the page shows no bubbles.";
    return;
  }
  elements.picture.dataset["trail"] = "";
  const button = h("button", { type: "button", "aria-pressed": "false" }, `Add the task “${CARD_TASK}”`);
  button.addEventListener("click", () => {
    card = !card;
    button.setAttribute("aria-pressed", String(card));
    for (const changed of watches) changed();
  });
  elements.card.replaceChildren(button);
  onThemeChange(() => bubbles.stage.setTheme(bubbleTheme()));
}
