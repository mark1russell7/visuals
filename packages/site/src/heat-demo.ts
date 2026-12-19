import { h } from "@mark1russell7/site-pages/chrome";
import { createHeat } from "@mark1russell7/visuals/charts/heat";
import { createShapeTable } from "@mark1russell7/visuals/charts/table";
import { HEAT_SAMPLES } from "./heat-sample.ts";

/** The elements of the page that the demo of the heat map uses. */
export interface HeatElements {
  /** The box of the chart. The demo puts the chart of the package in it. */
  readonly picture: HTMLElement;
  /** The line of the title of the chart: the quantity of the sample. */
  readonly title: HTMLElement;
  /** The box of the buttons of the samples. The demo puts one button for each sample in it. */
  readonly views: HTMLElement;
  /** The line that tells how to read the picture of the sample. */
  readonly read: HTMLElement;
  /** The box of the table of the values. The demo puts the table view of the shape `matrix` in it. */
  readonly table: HTMLElement;
}

/**
 * This function starts the demo of the heat map: a chart of a sample, a button for each sample and the table of the values.
 * A button gives new data to the same chart and to the same table.
 */
export function startHeat(elements: HeatElements): void {
  const first = HEAT_SAMPLES[0];
  if (first === undefined) return;
  let sample = first;
  const chart = createHeat(elements.picture, { label: first.title, data: first.data, whole: first.whole });
  const table = createShapeTable(elements.table, { shape: "matrix", label: first.title, data: first.data });

  const buttons = HEAT_SAMPLES.map((item) => h("button", { type: "button", "data-sample": item.id, "aria-pressed": "false" }, item.name));
  elements.views.replaceChildren(...buttons);

  /** This function shows the title and the text of the sample. */
  const show = (): void => {
    elements.title.textContent = sample.title;
    elements.read.textContent = sample.read;
    buttons.forEach((button) => button.setAttribute("aria-pressed", String(button.dataset["sample"] === sample.id)));
  };
  show();

  elements.views.addEventListener("click", (event) => {
    const id = (event.target as Element | null)?.closest<HTMLElement>("[data-sample]")?.dataset["sample"];
    const next = HEAT_SAMPLES.find((item) => item.id === id);
    if (next === undefined) return;
    sample = next;
    chart.setData(next.data, { label: next.title, whole: next.whole });
    table.setData(next.data, { label: next.title });
    show();
  });
}
