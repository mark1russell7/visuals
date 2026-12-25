import { describe, expect, it } from "vitest";
import { fakeHost, type FakeElement } from "../../test/fake-page.ts";
import { createSelection } from "./selection.ts";
import { createShapeTable, type ShapeTableCell, type ShapeTableOptions } from "./shape-table-view.ts";
import { mountTable } from "./table-mount.ts";

const ROWS = {
  rows: [
    { job: "Typecheck", minutes: 9, owner: "Ann" },
    { job: "Unit tests", minutes: 30, owner: "Bo" },
    { job: "Lint", minutes: 4, owner: "" },
  ],
};

function show(options: Partial<ShapeTableOptions> = {}) {
  const host = fakeHost();
  const view = createShapeTable(host as unknown as HTMLElement, { label: "Jobs", shape: "table", data: ROWS, ...options });
  const rows = (): FakeElement[] => host.all("visuals-table-row");
  return { host, view, rows };
}

/** This function gives a node of the page with a text, as a page makes it for a cell. */
function chip(host: FakeElement, text: string): Node {
  const made = (host.ownerDocument as { createElement(tag: string): FakeElement }).createElement("span");
  made.className = "chip";
  made.textContent = text;
  return made as unknown as Node;
}

/** This function sends an event to a row, as an event that starts in an element of a tag in one of its cells. */
function sendFrom(row: FakeElement, tag: string, event: Event): Event {
  Object.assign(row, { closest: (selector: string) => (selector.split(",").some((part) => part.trim() === tag) ? row : null) });
  row.dispatchEvent(event);
  return event;
}

const press = (key: string): Event => Object.assign(new Event("keydown", { cancelable: true }), { key });

describe("the content that a page gives to the cells", () => {
  it("shows the node of the page, and the text of the view for each other cell", () => {
    const asked: ShapeTableCell[] = [];
    const page = fakeHost();
    const { host, rows } = show({
      content: (cell) => {
        asked.push(cell);
        return cell.column.field === "owner" && cell.value !== "" ? chip(page, `@${String(cell.value)}`) : undefined;
      },
    });
    expect(rows().map((row) => row.textContent)).toEqual(["Typecheck9@Ann", "Unit tests30@Bo", "Lint4"]);
    expect(host.all("chip")).toHaveLength(2);
    expect(asked).toHaveLength(9);
    expect(asked[4]).toEqual({ value: 30, column: { field: "minutes", name: "minutes", kind: "number" }, row: { part: "rows", cells: ["Unit tests", 30, "Bo"] }, index: 1 });
  });

  it("gives content to the first cell and to a link cell too, and the first cell stays the head of its row", () => {
    const page = fakeHost();
    const { host, rows } = show({ data: { rows: [{ job: "Lint", log: { href: "/log", text: "Log" } }] }, content: ({ column }) => chip(page, column.name) });
    expect(rows().map((row) => row.textContent)).toEqual(["joblog"]);
    expect(host.all("visuals-table-link")).toEqual([]);
    expect(rows()[0]?.all("visuals-table-head")[0]?.getAttribute("scope")).toBe("row");
  });

  it("sorts and filters by the value and the text of the cell, not by the content", () => {
    const page = fakeHost();
    const { host, rows } = show({ sortable: true, filterable: true, content: ({ column }) => (column.field === "minutes" ? chip(page, "x") : undefined) });
    host.all("visuals-table-sort")[1]?.dispatchEvent(new Event("click"));
    expect(rows().map((row) => row.textContent)).toEqual(["Lintx", "TypecheckxAnn", "Unit testsxBo"]);
    const field = host.all("visuals-table-filter")[0]!;
    field.value = "30";
    field.dispatchEvent(new Event("input"));
    expect(rows().map((row) => row.textContent)).toEqual(["Unit testsxBo"]);
  });
});

describe("the controls in a row of a selection", () => {
  const select = () => {
    const model = createSelection();
    const { rows } = show({ selection: { model, keys: (_row, index) => [String(index)] } });
    return { model, row: rows()[0]! };
  };

  it.each(["a", "label", "button", "summary", "[role=button]", "input", "select", "textarea", "[contenteditable]"])("a click in %s does not select the row", (tag) => {
    const { model, row } = select();
    sendFrom(row, tag, new Event("click"));
    expect([...model.keys()]).toEqual([]);
    sendFrom(row, "span", new Event("click"));
    expect([...model.keys()]).toEqual(["0"]);
  });

  it.each([
    ["a", ["Enter"]],
    ["button", ["Enter", " "]],
    ["summary", ["Enter", " "]],
    ["[role=button]", ["Enter", " "]],
    ["input", ["Enter", " ", "ArrowDown", "Escape"]],
    ["span", []],
  ])("%s keeps its own keys %j", (tag, own) => {
    for (const key of ["Enter", " ", "ArrowDown", "Escape"]) {
      const { model, row } = select();
      model.set(["9"]);
      const event = sendFrom(row, tag, press(key));
      const before = [...model.keys()].join() === "9" && !event.defaultPrevented;
      expect(before, `${tag} ${key}`).toBe(own.includes(key));
    }
  });
});

describe("the rows of a table as cards", () => {
  const roles = (parts: readonly FakeElement[]): (string | null)[] => parts.map((part) => part.getAttribute("role"));

  it("has the mark for the style sheet, the name of the column in each cell, and each role of a table", () => {
    const { host, view, rows } = show({ narrow: "cards" });
    expect(view.element.getAttribute("data-narrow")).toBe("cards");
    expect(rows()[0]?.all("visuals-table-cell").map((cell) => cell.getAttribute("data-name"))).toEqual(["minutes", "owner"]);
    expect(rows()[0]?.all("visuals-table-head")[0]?.getAttribute("data-name")).toBeNull();
    expect(roles(["visuals-table-grid", "visuals-table-top", "visuals-table-names", "visuals-table-body"].flatMap((name) => host.all(name)))).toEqual(["table", "rowgroup", "row", "rowgroup"]);
    expect(roles(host.all("visuals-table-names")[0]!.all("visuals-table-head"))).toEqual(["columnheader", "columnheader", "columnheader"]);
    expect(roles([rows()[0]!, ...(rows()[0]!.children as FakeElement[])])).toEqual(["row", "rowheader", "cell", "cell"]);
  });

  it("has the roles of a grid with a selection", () => {
    const { host, rows } = show({ narrow: "cards", selection: { model: createSelection(), keys: (_row, index) => [String(index)] } });
    expect(roles(host.all("visuals-table-grid"))).toEqual(["grid"]);
    expect(roles(rows()[0]!.children as FakeElement[])).toEqual(["rowheader", "gridcell", "gridcell"]);
  });

  it("changes nothing in the page of a table that scrolls", () => {
    for (const { host, view, rows } of [show(), show({ narrow: "scroll" })]) {
      expect(view.element.getAttribute("data-narrow")).toBeNull();
      expect(roles([...host.all("visuals-table-grid"), ...rows()])).toEqual([null, null, null, null]);
      expect(host.all("visuals-table-cell").every((cell) => !cell.hasAttribute("data-name"))).toBe(true);
    }
  });

  it("follows the prop of the component", () => {
    const host = fakeHost();
    const mounted = mountTable(host as unknown as HTMLElement, { rows: ROWS, props: { narrow: "cards" }, emit: () => undefined });
    const layout = (): (string | null | undefined)[] => host.all("visuals-table").map((view) => view.getAttribute("data-narrow"));
    expect(layout()).toEqual(["cards"]);
    mounted.update(ROWS, {});
    expect(layout()).toEqual([null]);
    mounted.update(ROWS, { narrow: "cards" });
    expect(layout()).toEqual(["cards"]);
    mounted.destroy();
  });
});
