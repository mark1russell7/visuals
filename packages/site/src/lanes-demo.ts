import { h } from "@mark1russell7/site-pages/chrome";
import { createLanes, lanesTable } from "@mark1russell7/visuals/charts/lanes";
import { LANES_CLOCK, LANES_SAMPLES, clockText, lanesAt, type LanesSample } from "./lanes-sample.ts";

/** The elements of the page that the lanes demo uses. */
export interface LanesElements {
  /** The box of the chart. The demo puts the chart of the package in it. */
  readonly picture: HTMLElement;
  /** The line of the title of the chart: the quantity of the sample and its time. */
  readonly title: HTMLElement;
  /** The box of the buttons of the samples. The demo puts one button for each sample in it. */
  readonly views: HTMLElement;
  /** The slider of the present. A move replays the morning of the sample. */
  readonly now: HTMLInputElement;
  /** The text of the present, next to its slider. */
  readonly nowText: HTMLElement;
  /** The line that tells how to read the picture of the sample. */
  readonly read: HTMLElement;
  /** The box of the table of the bars. It scrolls to the side on a narrow page. */
  readonly table: HTMLElement;
}

/** This function makes the table of a sample at a present: one row for each bar. The first cell of a row is its head. */
function tableOf(sample: LanesSample, now: number): { readonly table: HTMLTableElement; readonly rows: readonly HTMLTableRowElement[] } {
  const { head, rows } = lanesTable(lanesAt(sample, now), sample.format);
  const cells = (row: readonly string[]): readonly HTMLElement[] => row.map((text, at) => (at === 0 ? h("th", { scope: "row" }, text) : h("td", {}, text)));
  const lines = rows.map((row) => h("tr", {}, cells(row)));
  const names = head.map((name) => h("th", { scope: "col" }, name));
  const table = h("table", {}, h("caption", {}, sample.title), h("thead", {}, h("tr", {}, names)), h("tbody", {}, lines));
  return { table, rows: lines };
}

/**
 * This function starts the lanes demo: a chart of a sample schedule and a button for each sample.
 * The demo also has a slider of the present and the table of the bars.
 * A button gives new data to the same chart. The slider moves the present, so a planned bar starts and becomes solid.
 * The row of the table under the pointer sets the bar of the chart.
 */
export function startLanes(elements: LanesElements): void {
  const first = LANES_SAMPLES[0];
  if (first === undefined) return;
  let sample = first;
  let now = LANES_CLOCK.start;
  let rows: readonly HTMLTableRowElement[] = [];
  /** This function marks the row of the chosen bar. */
  const mark = (index: number | undefined): void => {
    rows.forEach((row, at) => row.classList.toggle("is-step", at === index));
  };
  const chart = createLanes(elements.picture, { label: first.title, lanes: lanesAt(first, now), format: first.format, onBar: mark });

  elements.now.min = String(LANES_CLOCK.from);
  elements.now.max = String(LANES_CLOCK.to);
  elements.now.step = String(LANES_CLOCK.step);
  elements.now.value = String(now);

  const buttons = LANES_SAMPLES.map((item) => h("button", { type: "button", "data-sample": item.id, "aria-pressed": "false" }, item.name));
  elements.views.replaceChildren(...buttons);

  /** This function shows the sample at the present: its title, its text and its table. `fresh` is false for the data that the chart has from its start. */
  const show = (fresh: boolean): void => {
    if (fresh) chart.setLanes(lanesAt(sample, now), { label: sample.title, format: sample.format });
    elements.title.textContent = sample.title;
    elements.read.textContent = sample.read;
    elements.nowText.textContent = clockText(now);
    elements.now.setAttribute("aria-valuetext", clockText(now));
    const made = tableOf(sample, now);
    rows = made.rows;
    elements.table.replaceChildren(made.table);
    buttons.forEach((button) => button.setAttribute("aria-pressed", String(button.dataset["sample"] === sample.id)));
    mark(chart.bar());
  };
  show(false);

  elements.views.addEventListener("click", (event) => {
    const id = (event.target as Element | null)?.closest<HTMLElement>("[data-sample]")?.dataset["sample"];
    const next = LANES_SAMPLES.find((item) => item.id === id);
    if (next === undefined) return;
    sample = next;
    elements.table.scrollLeft = 0;
    show(true);
  });

  elements.now.addEventListener("input", () => {
    now = Number(elements.now.value);
    show(true);
  });

  // The row under the pointer is the bar of the chart. The function `setBar` does not start `onBar`, so the demo marks the row.
  const choose = (index: number | undefined): void => {
    chart.setBar(index);
    mark(chart.bar());
  };
  elements.table.addEventListener("pointerover", (event) => {
    const row = (event.target as Element | null)?.closest("tr");
    const index = row instanceof HTMLTableRowElement ? rows.indexOf(row) : -1;
    if (index >= 0) choose(index);
  });
  elements.table.addEventListener("pointerleave", (event) => {
    // A touch has no pointer that stays, so its bar stays.
    if (event.pointerType === "mouse") choose(undefined);
  });
}
