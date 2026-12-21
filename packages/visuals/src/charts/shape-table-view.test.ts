import { describe, expect, it } from "vitest";
import { tableOf } from "./shape-table-model.ts";
import { createShapeTable, type ShapeTableOptions, type ShapeTableView } from "./shape-table-view.ts";

/** The part of an element of a page that the view uses. The tests have no browser. */
class FakeElement {
  readonly children: (FakeElement | string)[] = [];
  readonly attributes = new Map<string, string>();
  readonly tag: string;
  readonly ownerDocument = { createElement: (tag: string): FakeElement => new FakeElement(tag) };
  parent: FakeElement | undefined;
  className = "";
  hidden = false;

  constructor(tag: string) {
    this.tag = tag;
  }

  get textContent(): string {
    return this.children.map((child) => (typeof child === "string" ? child : child.textContent)).join("");
  }

  set textContent(text: string) {
    this.children.splice(0, this.children.length, text);
  }

  append(...items: (FakeElement | string)[]): void {
    for (const item of items) if (typeof item !== "string") item.parent = this;
    this.children.push(...items);
  }

  replaceChildren(...items: (FakeElement | string)[]): void {
    this.children.length = 0;
    this.append(...items);
  }

  remove(): void {
    this.parent?.children.splice(this.parent.children.indexOf(this), 1);
  }

  getAttribute(name: string): string | null {
    return this.attributes.get(name) ?? null;
  }

  setAttribute(name: string, value: string): void {
    this.attributes.set(name, value);
  }

  /** This function gives each element of a tag below this element. */
  all(tag: string): FakeElement[] {
    return this.children.flatMap((child) => (typeof child === "string" ? [] : [...(child.tag === tag ? [child] : []), ...child.all(tag)]));
  }
}

const GRAPH = { nodes: [{ id: "web", label: "Web app" }, { id: "db" }], edges: [{ source: "web", target: "db", weight: 3 }] };

function show(options: Partial<ShapeTableOptions> = {}): { readonly box: FakeElement; readonly root: FakeElement; readonly view: ShapeTableView } {
  const box = new FakeElement("div");
  const view = createShapeTable(box as unknown as HTMLElement, { label: "The parts of the app", shape: "graph", data: GRAPH, ...options });
  return { box, root: view.element as unknown as FakeElement, view };
}

const texts = (elements: readonly FakeElement[]): readonly string[] => elements.map((element) => element.textContent);
const message = (root: FakeElement): FakeElement | undefined => root.all("p")[0];

describe("createShapeTable", () => {
  it("shows a table with a caption for each part, and a row for each mark", () => {
    const { root } = show();
    expect(root.getAttribute("data-state")).toBe("ready");
    expect(root.getAttribute("aria-label")).toBe("The parts of the app");
    expect(texts(root.all("caption"))).toEqual(["Nodes", "Edges"]);
    expect(root.all("tbody").map((body) => texts(body.all("tr")))).toEqual([["webWeb app", "db"], ["webdb3"]]);
    expect(message(root)?.hidden).toBe(true);
  });

  it("reads the first data and the new data with the function of the caller", () => {
    const known = { title: "Sites", parts: [{ name: "sites", title: "Sites", columns: [{ field: "id", name: "Id", kind: "key" as const }] }] };
    const { root, view } = show({ shape: "site-map", data: { sites: [{ id: "a" }] }, read: (shape, data) => tableOf(shape, data, known) });
    expect([root.getAttribute("data-state"), texts(root.all("caption")), texts(root.all("th")).at(-1)]).toEqual(["ready", ["Sites"], "a"]);
    view.setData({ sites: [{ id: "b" }] });
    expect([root.getAttribute("data-state"), texts(root.all("th")).at(-1)]).toEqual(["ready", "b"]);
  });

  it("gives the head of each column and of each row to a screen reader", () => {
    const { root } = show();
    const heads = root.all("th").map((head) => [head.textContent, head.getAttribute("scope")]);
    expect(heads).toEqual([["Id", "col"], ["Label", "col"], ["web", "row"], ["db", "row"], ["From", "col"], ["To", "col"], ["Weight", "col"], ["web", "row"]]);
    expect(root.all("td").map((cell) => cell.getAttribute("data-kind"))).toEqual(["text", "text", "key", "number"]);
  });

  it("lets a keyboard scroll a wide table, with a name for the region", () => {
    const regions = show().root.all("div").filter((part) => part.getAttribute("role") === "region");
    expect(regions.map((region) => [region.getAttribute("tabindex"), region.getAttribute("aria-label")])).toEqual([
      ["0", "The parts of the app: Nodes"],
      ["0", "The parts of the app: Edges"],
    ]);
  });

  it("shows the text of a cell as text, and not as HTML", () => {
    const { root } = show({ shape: "text", data: { text: [{ text: "<b>bold</b>" }] } });
    expect(root.all("b")).toEqual([]);
    expect(texts(root.all("tbody"))).toEqual(["<b>bold</b>"]);
  });

  it("takes the texts of the cells from the page", () => {
    const { root } = show({ shape: "categories", data: { items: [{ name: "figs", value: 8 }] }, cell: (value, column) => (column.kind === "number" ? `${String(value)} kg` : undefined) });
    expect(texts(root.all("tbody"))).toEqual(["figs8 kg"]);
  });

  it("tells that there are no data", () => {
    const { root } = show({ shape: "categories", data: { items: [] } });
    expect([root.getAttribute("data-state"), root.all("table").length, message(root)?.textContent, message(root)?.hidden]).toEqual(["empty", 0, "No data", false]);
  });

  it("tells the first fault, and shows the rows that it can read", () => {
    const { root, view } = show({ data: { nodes: GRAPH.nodes } });
    expect([root.getAttribute("data-state"), message(root)?.hidden, message(root)?.textContent]).toEqual(["fault", false, "The data has a fault: edges is not an array of rows."]);
    expect(texts(root.all("caption"))).toEqual(["Nodes"]);
    expect(view.table().faults).toHaveLength(1);
  });

  it("takes the words from the page", () => {
    expect(message(show({ data: 1, words: { fault: () => "Fehler" } }).root)?.textContent).toBe("Fehler");
  });

  it("shows new data, also of a different shape, and then goes away", () => {
    const { box, root, view } = show({ data: {} });
    view.setData({ items: [{ name: "figs", value: 8 }] }, { shape: "categories", label: "The fruit" });
    expect([root.getAttribute("data-state"), root.getAttribute("aria-label"), view.table().shape]).toEqual(["ready", "The fruit", "categories"]);
    expect(texts(root.all("caption"))).toEqual(["Categories"]);
    view.setData({ items: [] });
    expect([root.getAttribute("data-state"), root.getAttribute("aria-label"), view.table().shape]).toEqual(["empty", "The fruit", "categories"]);
    view.dispose();
    view.dispose();
    expect(box.children).toEqual([]);
  });
});

describe("the link cells of createShapeTable", () => {
  const LINKS = { rows: [{ name: "Pack", seller: { href: "https://shop.example/pack", text: "Shop" } }, { name: "Radio", seller: { href: "#radio", text: "Radio" } }, { name: "Bad", seller: { href: "javascript:alert(1)", text: "Bad seller" } }] };

  it("shows a link in each cell with a safe address, and a link to an other site opens in a new tab with no access to the page", () => {
    const { root } = show({ shape: "table", data: LINKS });
    const links = root.all("a");
    expect(links.map((link) => [link.textContent, link.getAttribute("href"), link.getAttribute("target"), link.getAttribute("rel")])).toEqual([
      ["Shop", "https://shop.example/pack", "_blank", "noopener noreferrer"],
      ["Radio", "#radio", null, null],
    ]);
    expect(texts(root.all("tbody")[0]?.all("tr") ?? [])).toEqual(["PackShop", "RadioRadio", "BadBad seller"]);
    expect(root.all("td").map((cell) => cell.getAttribute("data-kind"))).toEqual(["link", "link", "link"]);
  });

  it("takes the text of a link from the page", () => {
    const { root } = show({ shape: "table", data: LINKS, cell: (_value, column) => (column.kind === "link" ? "Open" : undefined) });
    expect(texts(root.all("a"))).toEqual(["Open", "Open"]);
  });
});
