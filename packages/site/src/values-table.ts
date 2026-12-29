import { h } from "@mark1russell7/site-pages/chrome";

/** The table of the values of a chart in the page, with the element of each row. */
export interface ValuesTable {
  readonly table: HTMLTableElement;
  readonly rows: readonly HTMLTableRowElement[];
}

/** This function makes the table of the values of a chart from its texts. The first cell of a row is its head. */
export function valuesTable({ head, rows }: { readonly head: readonly string[]; readonly rows: readonly (readonly string[])[] }, caption: string): ValuesTable {
  const cells = (row: readonly string[]): readonly HTMLElement[] => row.map((text, at) => (at === 0 ? h("th", { scope: "row" }, text) : h("td", {}, text)));
  const lines = rows.map((row) => h("tr", {}, cells(row)));
  const names = head.map((name) => h("th", { scope: "col" }, name));
  return { table: h("table", {}, h("caption", {}, caption), h("thead", {}, h("tr", {}, names)), h("tbody", {}, lines)), rows: lines };
}
