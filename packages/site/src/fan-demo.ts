import type { Point } from "@mark1russell7/layout-contract";
import { h } from "@mark1russell7/site-pages/chrome";
import { FAN_WORDS, createFan, fanTable, type Fan, type FanLook, type FanWords } from "@mark1russell7/visuals/charts";
import { FAN_SAMPLES, type FanSample } from "./fan-sample.ts";

/** The elements of the page that the fan demo uses. */
export interface FanElements {
  /** The box of the chart. The demo puts the chart of the package in it. */
  readonly picture: HTMLElement;
  /** The line of the title of the chart: the quantity of the sample and its unit. */
  readonly title: HTMLElement;
  /** The box of the buttons of the samples. The demo puts one button for each sample in it. */
  readonly views: HTMLElement;
  /** The control of the present: the slider with its name and its text. A sample with no line does not show it. */
  readonly clock: HTMLElement;
  /** The slider of the present. The first line of the sample ends at the present. */
  readonly now: HTMLInputElement;
  /** The text of the present. */
  readonly nowText: HTMLElement;
  /** The line that tells how to read the picture of the sample. */
  readonly read: HTMLElement;
  /** The box of the table of the values. It scrolls to the side on a narrow page. */
  readonly table: HTMLElement;
}

/** The words of the chart of the page. The steps of each sample are times, and the name of a band is its part of the runs. */
const WORDS: FanWords = { ...FAN_WORDS, step: "Time", band: (low, high) => `${String(Math.round((high - low) * 10))} of 10 runs` };

/** This function gives the look of a sample. A count has the floor 0 and whole ticks. */
const lookOf = (sample: FanSample): FanLook => ({ label: sample.title, format: sample.format, zero: sample.zero, floor: sample.count ? 0 : undefined, whole: sample.count });

/** This function gives each point of the first line of a sample: the points until its present, then the later points. */
const pathOf = (sample: FanSample): readonly Point[] => [...(sample.fan.lines?.[0]?.points ?? []), ...sample.later];

/** This function makes the table of a fan of a sample: one row for each step. The first cell of a row is its head. */
function tableOf(sample: FanSample, fan: Fan): { readonly table: HTMLTableElement; readonly rows: readonly HTMLTableRowElement[] } {
  const { head, rows } = fanTable(fan, sample.format, WORDS);
  const cells = (row: readonly string[]): readonly HTMLElement[] => row.map((text, at) => (at === 0 ? h("th", { scope: "row" }, text) : h("td", {}, text)));
  const lines = rows.map((row) => h("tr", {}, cells(row)));
  const names = head.map((name) => h("th", { scope: "col" }, name));
  const table = h("table", {}, h("caption", {}, sample.title), h("thead", {}, h("tr", {}, names)), h("tbody", {}, lines));
  return { table, rows: lines };
}

/**
 * This function starts the fan demo: a chart of a sample forecast, a button for each sample and the table of the values.
 * A button gives new data to the same chart. The row of the table under the pointer sets the step of the chart.
 * The slider of the present gives the points of the real path to the chart, and the chart draws only that path again.
 */
export function startFan(elements: FanElements): void {
  const first = FAN_SAMPLES[0];
  if (first === undefined) return;
  let sample = first;
  let rows: readonly HTMLTableRowElement[] = [];
  /** This function marks the row of the chosen step. */
  const mark = (index: number | undefined): void => {
    rows.forEach((row, at) => row.classList.toggle("is-step", at === index));
  };
  const chart = createFan(elements.picture, { ...lookOf(first), label: first.title, fan: first.fan, words: WORDS, onStep: mark });

  const buttons = FAN_SAMPLES.map((item) => h("button", { type: "button", "data-fan": item.id, "aria-pressed": "false" }, item.name));
  elements.views.replaceChildren(...buttons);

  /** This function shows the table of the data that the chart has. */
  const list = (): void => {
    const made = tableOf(sample, chart.fan());
    rows = made.rows;
    elements.table.replaceChildren(made.table);
    mark(chart.step());
  };

  /** This function shows the present of the sample: the last point of its first line. */
  const tell = (): void => {
    const text = sample.format.x?.(Number(elements.now.value)) ?? elements.now.value;
    elements.nowText.textContent = text;
    elements.now.setAttribute("aria-valuetext", text);
  };

  /** This function shows a sample: its title, its text, its present and its table. `fresh` is false for the sample that the chart has from its start. */
  const show = (next: FanSample, fresh: boolean): void => {
    sample = next;
    if (fresh) chart.setFan(sample.fan, lookOf(sample));
    elements.title.textContent = sample.title;
    elements.read.textContent = sample.read;
    // The slider has one stop for each point of the line. It starts at the last point that the sample has before a person moves it.
    const path = pathOf(sample);
    elements.clock.hidden = path.length === 0;
    elements.now.min = String(path[0]?.x ?? 0);
    elements.now.max = String(path[path.length - 1]?.x ?? 0);
    elements.now.value = String(path[path.length - 1 - sample.later.length]?.x ?? 0);
    tell();
    list();
    elements.table.scrollLeft = 0;
    buttons.forEach((button) => button.setAttribute("aria-pressed", String(button.dataset["fan"] === sample.id)));
  };
  elements.now.step = "1";
  show(first, false);

  elements.views.addEventListener("click", (event) => {
    const id = (event.target as Element | null)?.closest<HTMLElement>("[data-fan]")?.dataset["fan"];
    const next = FAN_SAMPLES.find((item) => item.id === id);
    if (next !== undefined) show(next, true);
  });

  // The real path grows to the present. The chart keeps its legend, its bands and its ticks, and draws the path again.
  elements.now.addEventListener("input", () => {
    const now = Number(elements.now.value);
    chart.setLine(
      0,
      pathOf(sample).filter((point) => point.x <= now),
    );
    tell();
    list();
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
