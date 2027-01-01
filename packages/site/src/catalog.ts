import { byId, copyText, h, setupTheme } from "@mark1russell7/site-pages/chrome";
import { createHeldBar } from "@mark1russell7/visuals/charts/held";
import visuals from "@mark1russell7/visuals/package.json" with { type: "json" };
import { loadMount } from "./catalog-loaders.ts";
import { CATALOG_RECORDS, catalogEntries, catalogShare, entryOf, nameOf, rowsOf, sourceOf, type CatalogRecord } from "./catalog-model.ts";

setupTheme(byId<HTMLButtonElement>("theme"), "theme");

const entries = catalogEntries(Object.keys(visuals.exports));
/** The records with an example that did not start. */
const stopped = new Set<string>();

// The gauge: the entries with a live example, as a part of all entries.
const gaugeOf = (): { readonly held: number; readonly need: number } => {
  const { live, all } = catalogShare(entries, stopped);
  return { held: live, need: all };
};
const gauge = createHeldBar(byId("catalog-gauge"), {
  label: "The entries with a live example",
  bar: gaugeOf(),
  words: { of: (held, need) => `${held} of ${need} entries have a live example here`, short: (gap) => `the other ${gap} have a note below`, met: "each entry has one" },
});

/** This function takes an example out of the gauge. */
function stop(record: CatalogRecord, box: HTMLElement): void {
  stopped.add(record.id);
  gauge.setData(gaugeOf());
  box.dataset["state"] = "stopped";
}

/** This function starts the example of a record. An example that does not start, or that has a fault and no picture, shows its fault. The gauge does not count it. */
async function start(record: CatalogRecord, box: HTMLElement): Promise<void> {
  try {
    const mount = await loadMount(entryOf(record), record.module.export);
    box.textContent = "";
    mount(box, { props: record.preview.props, rows: rowsOf(record) });
    if (box.querySelector('[data-state="fault"]') === null) box.dataset["state"] = "live";
    else stop(record, box);
  } catch (error) {
    stop(record, box);
    box.textContent = `This example did not start: ${error instanceof Error ? error.message : String(error)}`;
  }
}

/** This function makes the card of a record: its name, its example and its source text. */
function cardOf(record: CatalogRecord): { readonly card: HTMLElement; readonly box: HTMLElement } {
  const title = h("h2", { id: `${record.id}-title` }, record.title);
  const box = h("div", { class: "catalog-example" });
  const code = h("pre", { class: "scroll-cue", tabindex: "0", role: "region", "aria-label": `The source of ${record.title}` }, h("code", {}, sourceOf(record)));
  const copy = h("button", { type: "button" }, "Copy");
  copy.addEventListener("click", () => {
    void copyText(copy, sourceOf(record));
  });
  const more = h("details", { class: "catalog-source" }, h("summary", {}, "Source"), code, copy);
  const name = h("p", { class: "catalog-name" }, h("code", {}, nameOf(entryOf(record))));
  const card = h("article", { id: record.id, class: "catalog-card", "aria-labelledby": title.id }, title, h("p", { class: "catalog-hint" }, record.hint), box, name, more);
  return { card, box };
}

const cards = CATALOG_RECORDS.map((record) => ({ record, ...cardOf(record) }));
byId("catalog-examples").append(...cards.map(({ card }) => card));

// An example starts when it comes near the screen, so the page does not load each module at once.
const near = new IntersectionObserver(
  (changes) => {
    for (const { target, isIntersecting } of changes) {
      const found = isIntersecting ? cards.find(({ box }) => box === target) : undefined;
      if (found === undefined) continue;
      near.unobserve(target);
      void start(found.record, found.box);
    }
  },
  { rootMargin: "400px 0px" },
);
for (const { box } of cards) near.observe(box);

const notes = byId("catalog-notes");
const noted = entries.flatMap(({ name, note }) => {
  if (note === undefined) return [];
  const term = h("dt", {}, h("code", {}, name));
  return [{ text: `${name} ${note}`, parts: [term, h("dd", {}, `${note.charAt(0).toUpperCase()}${note.slice(1)}.`)] }];
});
notes.append(...noted.flatMap(({ parts }) => parts));

// The field keeps the cards and the notes that have each of its words.
const field = byId<HTMLInputElement>("catalog-find");
const wordsOf = ({ id, title, hint, accepts, module }: CatalogRecord): string => [id, title, hint, ...accepts.map(({ shape }) => shape), module.export].join(" ").toLowerCase();
function find(): void {
  const words = field.value.toLowerCase().split(/\s+/).filter((word) => word !== "");
  const has = (text: string): boolean => words.every((word) => text.toLowerCase().includes(word));
  for (const { record, card } of cards) card.hidden = !has(wordsOf(record));
  for (const { text, parts } of noted) for (const part of parts) part.hidden = !has(text);
  const shown = cards.filter(({ card }) => !card.hidden).length;
  byId("catalog-rest").hidden = noted.every(({ parts }) => parts[0]?.hidden);
  byId("catalog-count").textContent = words.length === 0 ? `${String(cards.length)} examples` : `${String(shown)} of ${String(cards.length)} examples`;
}
field.addEventListener("input", find);
find();
