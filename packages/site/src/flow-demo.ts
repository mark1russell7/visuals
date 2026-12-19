import { h } from "@mark1russell7/site-pages/chrome";
import { createFlow } from "@mark1russell7/visuals/charts/flow";
import { FLOW_SAMPLES } from "./flow-sample.ts";

/** The elements of the page that the demo of the flow chart uses. */
export interface FlowElements {
  /** The box of the chart. The demo puts the chart of the package in it. */
  readonly picture: HTMLElement;
  /** The line of the title of the chart: the quantity of the sample. */
  readonly title: HTMLElement;
  /** The box of the buttons of the samples. The demo puts one button for each sample in it. */
  readonly views: HTMLElement;
  /** The line that tells how to read the picture of the sample. */
  readonly read: HTMLElement;
}

/**
 * This function starts the demo of the flow chart: a chart of a sample and a button for each sample.
 * A button gives new data to the same chart. The sample with a loop shows the fault and the table of the links.
 */
export function startFlow(elements: FlowElements): void {
  const first = FLOW_SAMPLES[0];
  if (first === undefined) return;
  let sample = first;
  const chart = createFlow(elements.picture, { label: first.title, data: first.data, format: first.format });

  const buttons = FLOW_SAMPLES.map((item) => h("button", { type: "button", "data-sample": item.id, "aria-pressed": "false" }, item.name));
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
    const next = FLOW_SAMPLES.find((item) => item.id === id);
    if (next === undefined) return;
    sample = next;
    chart.setData(next.data, { label: next.title, format: next.format });
    show();
  });
}
