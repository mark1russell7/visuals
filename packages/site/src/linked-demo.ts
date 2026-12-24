import { createBars } from "@mark1russell7/visuals/charts/bars";
import { createSelection } from "@mark1russell7/visuals/charts/core";
import { mountForms } from "@mark1russell7/visuals/charts/forms";
import { mountHeat } from "@mark1russell7/visuals/charts/heat";
import { createLine } from "@mark1russell7/visuals/charts/line";
import { createShapeTable } from "@mark1russell7/visuals/charts/table";
import { LINKED_BARS, LINKED_CELLS, LINKED_LINE, LINKED_ROWS, keysOfBar, keysOfCell, keysOfPoint, keysOfRow, linkedText } from "./linked-sample.ts";

/** The elements of the page that the demo of the linked viewers uses. */
export interface LinkedElements {
  /** The box of the bar chart: the minutes of each step. */
  readonly steps: HTMLElement;
  /** The box of the line chart: the minutes of each hour. */
  readonly hours: HTMLElement;
  /** The box of the heat map with its switch to a table: the minutes of each step in each hour. */
  readonly cells: HTMLElement;
  /** The box of the table: one row for each job. */
  readonly jobs: HTMLElement;
  /** The line that tells the count of the selected jobs. It is a live region, so a screen reader says each change. */
  readonly count: HTMLElement;
  /** The button that clears the selection. */
  readonly clear: HTMLElement;
}

/** This function starts the demo of the linked viewers. A bar chart, a line chart, a heat map and a table have one selection of jobs. The heat map has a switch to its own table. */
export function startLinked(elements: LinkedElements): void {
  const model = createSelection();
  createBars(elements.steps, { label: "Minutes of each step", data: LINKED_BARS, whole: true, selection: { model, keys: keysOfBar } });
  createLine(elements.hours, { label: "Minutes of the jobs of each hour", data: LINKED_LINE, floor: 0, whole: true, selection: { model, keys: keysOfPoint } });
  mountForms(elements.cells, { mount: mountHeat, shape: "matrix", input: { rows: LINKED_CELLS, props: { label: "Minutes of each step in each hour", whole: true }, selection: { model, keys: keysOfCell } } });
  createShapeTable(elements.jobs, { label: "Jobs of the morning", shape: "table", data: LINKED_ROWS, selection: { model, keys: keysOfRow } });
  const show = (): void => {
    elements.count.textContent = linkedText(model.keys());
  };
  model.listen(show);
  show();
  elements.clear.addEventListener("click", () => {
    model.clear();
  });
}
