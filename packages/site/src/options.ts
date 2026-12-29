import { byId, h, setupTheme } from "@mark1russell7/site-pages/chrome";
import { barsTable, createBars, type ChartTelemetry } from "@mark1russell7/visuals/charts/bars";
import { createLine, lineSet, lineTable } from "@mark1russell7/visuals/charts/line";
import { OPTION_SAMPLES, type BarsOption, type LineOption } from "./options-sample.ts";

setupTheme(byId<HTMLButtonElement>("theme"), "theme");

/** This function makes the table of an example. The first cell of a row is its head. */
function tableOf(sample: LineOption | BarsOption): HTMLElement {
  const { head, rows } = sample.kind === "line" ? lineTable(lineSet(sample.data, sample.choice), sample.choice.format) : barsTable(sample.data, sample.choice.format, undefined, sample.choice);
  const cells = (row: readonly string[]): readonly HTMLElement[] => row.map((text, at) => (at === 0 ? h("th", { scope: "row" }, text) : h("td", {}, text)));
  const names = head.map((name) => h("th", { scope: "col" }, name));
  const table = h("table", {}, h("caption", {}, sample.label), h("thead", {}, h("tr", {}, names)), h("tbody", {}, rows.map((row) => h("tr", {}, cells(row)))));
  const box = h("div", { class: "line-table scroll-cue", role: "region", "aria-label": `The values of the example: ${sample.title}`, tabindex: "0" }, table);
  return h("details", { class: "line-data" }, h("summary", {}, "The values as a table"), box);
}

/** A tracer and a meter that count, and the line of the page that tells their counts. */
interface Counts {
  readonly telemetry: ChartTelemetry;
  readonly line: HTMLElement;
}

/** This function makes a tracer and a meter that count in the page. A real page gives the tracer and the meter of OpenTelemetry. */
function countsOf(): Counts {
  const line = h("p", { class: "note", role: "status" });
  let spans = 0, points = 0, marks = 0;
  const show = (): void => {
    line.textContent = `Spans: ${String(spans)}. Points of the metrics: ${String(points)}. Bars of the last render: ${String(marks)}.`;
  };
  const point = (): void => {
    points += 1;
    show();
  };
  const telemetry: ChartTelemetry = {
    tracer: {
      startSpan: () => ({
        setAttributes: (attributes) => {
          marks = Number(attributes["visuals.chart.marks"] ?? marks);
        },
        setStatus: () => undefined,
        recordException: () => undefined,
        end: () => {
          spans += 1;
          show();
        },
      }),
    },
    meter: { createCounter: () => ({ add: point }), createHistogram: () => ({ record: point }) },
  };
  return { telemetry, line };
}

/** This function starts the chart of an example in its box. It gives the parts of the card that are below the chart. */
function start(sample: LineOption | BarsOption, box: HTMLElement): readonly HTMLElement[] {
  if (sample.kind === "line") {
    createLine(box, { ...sample.choice, label: sample.label, data: sample.data });
    return [];
  }
  const { data, next, label, choice } = sample;
  if (next === undefined) {
    createBars(box, { ...choice, label, data });
    return [];
  }
  const { telemetry, line } = countsOf();
  const chart = createBars(box, { ...choice, label, data, telemetry });
  const button = h("button", { type: "button" }, "New data");
  button.addEventListener("click", () => {
    chart.setData(chart.data() === data ? next : data);
  });
  return [line, h("p", {}, button)];
}

// A chart reads the size of its box, so the card is in the page before its chart starts.
const examples = byId("options-examples");
for (const sample of OPTION_SAMPLES) {
  const title = h("h2", { id: `${sample.id}-title` }, sample.title);
  const box = h("div", { class: sample.kind === "bars" && sample.narrow === true ? "catalog-narrow" : "catalog-example" });
  const card = h("article", { class: "catalog-card", id: sample.id, "aria-labelledby": title.id }, title, h("p", { class: "catalog-hint" }, sample.read), box);
  examples.append(card);
  card.append(...start(sample, box), tableOf(sample));
}
