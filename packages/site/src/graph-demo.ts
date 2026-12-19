import { h } from "@mark1russell7/site-pages/chrome";
import { createGraph } from "@mark1russell7/visuals/charts/graph";
import { graphRoutes } from "@mark1russell7/visuals/charts/graph-routes";
import { createShapeTable } from "@mark1russell7/visuals/charts/table";
import { GRAPH_SAMPLES } from "./graph-sample.ts";

/** The elements of the page that the demo of the graph view uses. */
export interface GraphElements {
  /** The box of the chart. The demo puts the chart of the package in it. */
  readonly picture: HTMLElement;
  /** The line of the title of the chart. */
  readonly title: HTMLElement;
  /** The box of the buttons of the samples. The demo puts one button for each sample in it. */
  readonly views: HTMLElement;
  /** The line that tells how to read the picture of the sample. */
  readonly read: HTMLElement;
  /** The box of the table of the data. */
  readonly table: HTMLElement;
}

/**
 * This function starts the demo of the graph view: a chart of a sample and a button for each sample.
 * The layout comes from `ireko`, and the routes come from the router of `@mark1russell7/highways`.
 * The demo also shows the data of the sample in the table view of the package.
 */
export function startGraph(elements: GraphElements): void {
  const first = GRAPH_SAMPLES[0];
  if (first === undefined) return;
  let sample = first;
  const chart = createGraph(elements.picture, { label: first.title, input: first.input, router: graphRoutes() });
  const table = createShapeTable(elements.table, { label: first.title, shape: first.input.shape, data: first.input.data });

  const buttons = GRAPH_SAMPLES.map((item) => h("button", { type: "button", "data-sample": item.id, "aria-pressed": "false" }, item.name));
  elements.views.replaceChildren(...buttons);

  /** This function shows the sample: its title, its text and its table. `fresh` is false for the data that the chart has from its start. */
  const show = (fresh: boolean): void => {
    if (fresh) {
      chart.setInput(sample.input, { label: sample.title });
      table.setData(sample.input.data, { shape: sample.input.shape, label: sample.title });
    }
    elements.title.textContent = sample.title;
    elements.read.textContent = sample.read;
    buttons.forEach((button) => button.setAttribute("aria-pressed", String(button.dataset["sample"] === sample.id)));
  };
  show(false);

  elements.views.addEventListener("click", (event) => {
    const id = (event.target as Element | null)?.closest<HTMLElement>("[data-sample]")?.dataset["sample"];
    const next = GRAPH_SAMPLES.find((item) => item.id === id);
    if (next === undefined) return;
    sample = next;
    show(true);
  });
}
