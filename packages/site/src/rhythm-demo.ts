import { h } from "@mark1russell7/site-pages/chrome";
import { createRhythm } from "@mark1russell7/visuals/charts/rhythm";
import { RHYTHM_SAMPLES } from "./rhythm-sample.ts";

/** The elements of the page that the demo of the rhythms uses. */
export interface RhythmElements {
  /** The box of the chart. The demo puts the chart of the package in it. */
  readonly picture: HTMLElement;
  /** The line of the title of the chart. */
  readonly title: HTMLElement;
  /** The box of the buttons of the samples. The demo puts one button for each sample in it. */
  readonly views: HTMLElement;
  /** The line that tells how to read the picture of the sample. */
  readonly read: HTMLElement;
}

/** This function starts the demo of the rhythms: one chart, and a button for each sample. A button gives new data to the same chart. */
export function startRhythm(elements: RhythmElements): void {
  const first = RHYTHM_SAMPLES[0];
  if (first === undefined) return;
  const chart = createRhythm(elements.picture, { label: first.title, data: first.data });
  const buttons = RHYTHM_SAMPLES.map((sample) => h("button", { type: "button", "data-sample": sample.id }, sample.name));
  const show = (sample: (typeof RHYTHM_SAMPLES)[number]): void => {
    elements.title.textContent = sample.title;
    elements.read.textContent = sample.read;
    buttons.forEach((button) => button.setAttribute("aria-pressed", String(button.dataset["sample"] === sample.id)));
  };
  buttons.forEach((button, at) => {
    button.addEventListener("click", () => {
      const sample = RHYTHM_SAMPLES[at];
      if (sample === undefined) return;
      chart.setData(sample.data, { label: sample.title });
      show(sample);
    });
  });
  elements.views.replaceChildren(...buttons);
  show(first);
}
