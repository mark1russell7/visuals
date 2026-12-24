import { h } from "@mark1russell7/site-pages/chrome";
import { aimRects, createPictureContent, createPictureStage, plainLooks, stackPictureContents, type PictureRecord, type PictureTheme } from "@mark1russell7/visuals/graph";
import { createRhythmLayer } from "@mark1russell7/visuals/graph/rhythm";
import { BEAT_NODES, BEATS, beatName, BEATS_PICTURE } from "./beats-sample.ts";
import { beatsTheme, onThemeChange } from "./colors.ts";

/** The elements of the page that the demo of the beats of a graph uses. */
export interface BeatsElements {
  /** The box of the picture. */
  readonly picture: HTMLElement;
  /** The box of the buttons of the views: one for the graph and one for each node. */
  readonly views: HTMLElement;
  /** The switch that turns the beats on or off. */
  readonly toggle: HTMLButtonElement;
  /** The line with the beats as text. */
  readonly text: HTMLElement;
}

/** The time of one loop, in seconds. */
const LOOP = 4;
/** The limits of the zoom of the picture. */
const LIMITS = { min: 0.2, max: 12 };
/** The free space around a node after a zoom to it, in CSS pixels. */
const NODE_PADDING = 24;

/** This function starts the demo: a graph whose nodes have beats, a button for each node, and a switch that turns the beats off. */
export function startBeats(elements: BeatsElements): void {
  const layer = createRhythmLayer<PictureTheme>(BEATS_PICTURE, { beats: BEATS, loop: LOOP, label: "The beats of a light, a pump and a fan" });
  const content = stackPictureContents<PictureRecord, PictureTheme>([createPictureContent(BEATS_PICTURE, { looks: plainLooks({ radius: 10, keepNames: true }), focus: "none" }), layer]);
  const text = layer.text(beatName);
  elements.text.textContent = text;
  const stage = createPictureStage<PictureRecord, PictureTheme>(elements.picture, {
    content,
    theme: beatsTheme(),
    label: `A graph with beats. ${text}`,
    limits: LIMITS,
    onSelect: (pick) => {
      if (pick !== undefined) go(pick.id);
    },
  });
  if (stage === undefined) {
    elements.toggle.disabled = true;
    return;
  }

  const buttons = ["", ...BEAT_NODES].map((node) => {
    const button = h("button", { type: "button", "data-node": node, "aria-pressed": String(node === "") }, node === "" ? "The graph" : beatName(node));
    button.addEventListener("click", () => {
      go(node);
    });
    return button;
  });
  elements.views.replaceChildren(...buttons);

  /** This function moves the camera to a node, or to the graph for an empty text. */
  function go(node: string): void {
    const box = BEATS_PICTURE.boxes.find(({ id }) => id === node);
    stage?.setView(box === undefined ? "all" : aimRects([box], { least: LIMITS.min, limits: LIMITS, padding: NODE_PADDING }));
    stage?.select(box?.id);
    for (const button of buttons) button.setAttribute("aria-pressed", String(button.dataset["node"] === node));
  }

  elements.toggle.addEventListener("click", () => {
    layer.setOn(!layer.on());
    elements.toggle.setAttribute("aria-pressed", String(layer.on()));
    stage.refresh();
  });
  onThemeChange(() => {
    stage.setTheme(beatsTheme());
  });
}
