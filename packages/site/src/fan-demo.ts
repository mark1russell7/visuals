import { h } from "@mark1russell7/site-pages/chrome";
import { FAN_WORDS, createFan, fanTable, type FanWords } from "@mark1russell7/visuals/charts";
import { FAN_SAMPLES, type FanSample } from "./fan-sample.ts";

/** The elements of the page that the fan demo uses. */
export interface FanElements {
  /** The box of the chart. The demo puts the chart of the package in it. */
  readonly picture: HTMLElement;
  /** The line of the title of the chart: the quantity of the sample and its unit. */
  readonly title: HTMLElement;
  /** The box of the buttons of the samples. The demo puts one button for each sample in it. */
  readonly views: HTMLElement;
  /** The line that tells how to read the picture of the sample. */
  readonly read: HTMLElement;
  /** The box of the table of the values. It scrolls to the side on a narrow page. */
  readonly table: HTMLElement;
}

/** The words of the chart of the page. The steps of each sample are times. */
const WORDS: FanWords = { ...FAN_WORDS, step: "Time" };

/** This function makes the table of a sample: one row for each step. The first cell of a row is its head. */
function tableOf(sample: FanSample): { readonly table: HTMLTableElement; readonly rows: readonly HTMLTableRowElement[] } {
  const { head, rows } = fanTable(sample.fan, sample.format, WORDS);
  const cells = (row: readonly string[]): readonly HTMLElement[] => row.map((text, at) => (at === 0 ? h("th", { scope: "row" }, text) : h("td", {}, text)));
  const lines = rows.map((row) => h("tr", {}, cells(row)));
  const names = head.map((name) => h("th", { scope: "col" }, name));
  const table = h("table", {}, h("caption", {}, sample.title), h("thead", {}, h("tr", {}, names)), h("tbody", {}, lines));
  return { table, rows: lines };
}

/**
 * This function starts the fan demo: a chart of a sample forecast, a button for each sample and the table of the values.
 * A button gives new data to the same chart. The row of the table under the pointer sets the step of the chart.
 */
export function startFan(elements: FanElements): void {
  const first = FAN_SAMPLES[0];
  if (first === undefined) return;
  let rows: readonly HTMLTableRowElement[] = [];
  /** This function marks the row of the chosen step. */
  const mark = (index: number | undefined): void => {
    rows.forEach((row, at) => row.classList.toggle("is-step", at === index));
  };
  const chart = createFan(elements.picture, { label: first.title, fan: first.fan, format: first.format, zero: first.zero, words: WORDS, onStep: mark });

  const buttons = FAN_SAMPLES.map((sample) => h("button", { type: "button", "data-fan": sample.id, "aria-pressed": "false" }, sample.name));
  elements.views.replaceChildren(...buttons);

  /** This function shows a sample: its title, its text and its table. `fresh` is false for the sample that the chart has from its start. */
  const show = (sample: FanSample, fresh: boolean): void => {
    if (fresh) chart.setFan(sample.fan, { label: sample.title, format: sample.format, zero: sample.zero });
    elements.title.textContent = sample.title;
    elements.read.textContent = sample.read;
    const made = tableOf(sample);
    rows = made.rows;
    elements.table.replaceChildren(made.table);
    elements.table.scrollLeft = 0;
    buttons.forEach((button) => button.setAttribute("aria-pressed", String(button.dataset["fan"] === sample.id)));
    mark(chart.step());
  };
  show(first, false);

  elements.views.addEventListener("click", (event) => {
    const id = (event.target as Element | null)?.closest<HTMLElement>("[data-fan]")?.dataset["fan"];
    const sample = FAN_SAMPLES.find((item) => item.id === id);
    if (sample !== undefined) show(sample, true);
  });

  // The row under the pointer is the step of the chart. The function `setStep` does not start `onStep`, so the demo marks the row.
  const choose = (index: number | undefined): void => {
    chart.setStep(index);
    mark(chart.step());
  };
  elements.table.addEventListener("pointerover", (event) => {
    const row = (event.target as Element | null)?.closest("tr");
    const index = row instanceof HTMLTableRowElement ? rows.indexOf(row) : -1;
    if (index >= 0) choose(index);
  });
  elements.table.addEventListener("pointerleave", (event) => {
    // A touch has no pointer that stays, so its step stays.
    if (event.pointerType === "mouse") choose(undefined);
  });
}
