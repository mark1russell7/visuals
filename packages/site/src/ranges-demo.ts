import { h } from "@mark1russell7/site-pages/chrome";
import { createRangeCards, rangeTable } from "@mark1russell7/visuals/charts/ranges";
import { RANGES_SAMPLES, type RangesSample } from "./ranges-sample.ts";

/** The elements of the page that the demo of the range cards uses. */
export interface RangesElements {
  /** The box of the chart. The demo puts the chart of the package in it. */
  readonly picture: HTMLElement;
  /** The line of the title of the chart. */
  readonly title: HTMLElement;
  /** The box of the buttons of the samples. The demo puts one button for each sample in it. */
  readonly views: HTMLElement;
  /** The line that tells how to read the picture of the sample. */
  readonly read: HTMLElement;
  /** The box of the table of the cards. It scrolls to the side on a narrow page. */
  readonly table: HTMLElement;
}

/** This function makes the table of a sample: one row for each card. The first cell of a row is its head. */
function tableOf(sample: RangesSample): { readonly table: HTMLTableElement; readonly rows: readonly HTMLTableRowElement[] } {
  const { head, rows } = rangeTable(sample.data, sample.format);
  const cells = (row: readonly string[]): readonly HTMLElement[] => row.map((text, at) => (at === 0 ? h("th", { scope: "row" }, text) : h("td", {}, text)));
  const lines = rows.map((row) => h("tr", {}, cells(row)));
  const names = head.map((name) => h("th", { scope: "col" }, name));
  const table = h("table", {}, h("caption", {}, sample.title), h("thead", {}, h("tr", {}, names)), h("tbody", {}, lines));
  return { table, rows: lines };
}

/**
 * This function starts the demo of the range cards: a grid of cards, a button for each sample, and the table of the cards.
 * A button gives new data to the same chart. The row of the table under the pointer sets the card of the chart.
 */
export function startRanges(elements: RangesElements): void {
  const first = RANGES_SAMPLES[0];
  if (first === undefined) return;
  let sample = first;
  let rows: readonly HTMLTableRowElement[] = [];
  /** This function marks the row of the chosen card. */
  const mark = (index: number | undefined): void => {
    rows.forEach((row, at) => row.classList.toggle("is-step", at === index));
  };
  const chart = createRangeCards(elements.picture, { label: first.title, data: first.data, format: first.format, onCard: mark });

  const buttons = RANGES_SAMPLES.map((item) => h("button", { type: "button", "data-sample": item.id, "aria-pressed": "false" }, item.name));
  elements.views.replaceChildren(...buttons);

  /** This function shows the sample: its title, its text and its table. `fresh` is false for the data that the chart has from its start. */
  const show = (fresh: boolean): void => {
    if (fresh) chart.setData(sample.data, { label: sample.title, format: sample.format });
    elements.title.textContent = sample.title;
    elements.read.textContent = sample.read;
    const made = tableOf(sample);
    rows = made.rows;
    elements.table.replaceChildren(made.table);
    buttons.forEach((button) => button.setAttribute("aria-pressed", String(button.dataset["sample"] === sample.id)));
    mark(chart.card());
  };
  show(false);

  elements.views.addEventListener("click", (event) => {
    const id = (event.target as Element | null)?.closest<HTMLElement>("[data-sample]")?.dataset["sample"];
    const next = RANGES_SAMPLES.find((item) => item.id === id);
    if (next === undefined) return;
    sample = next;
    elements.table.scrollLeft = 0;
    show(true);
  });

  // The row under the pointer is the card of the chart. The function `setCard` does not start `onCard`, so the demo marks the row.
  const choose = (index: number | undefined): void => {
    chart.setCard(index);
    mark(chart.card());
  };
  elements.table.addEventListener("pointerover", (event) => {
    const row = (event.target as Element | null)?.closest("tr");
    const index = row instanceof HTMLTableRowElement ? rows.indexOf(row) : -1;
    if (index >= 0) choose(index);
  });
  elements.table.addEventListener("pointerleave", (event) => {
    // A touch has no pointer that stays, so its card stays.
    if (event.pointerType === "mouse") choose(undefined);
  });
}
