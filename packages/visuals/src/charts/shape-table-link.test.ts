import { describe, expect, it } from "vitest";
import { shapeCellText, shapeLinkHref, shapeLinkOf, tableOf } from "./shape-table-model.ts";

const ROWS = {
  rows: [
    { seller: { href: "https://shop.example/pack", text: "Shop" }, note: "in stock" },
    { seller: { href: "javascript:alert(1)", text: "Bad" }, note: "no link" },
    { seller: { href: "#need-phone" } },
  ],
};

describe("the link cells of a table", () => {
  it("give a column of the kind link for link records, with a link for each safe address", () => {
    const [part] = tableOf("table", ROWS).parts;
    expect(part?.columns).toEqual([
      { field: "seller", name: "seller", kind: "link" },
      { field: "note", name: "note", kind: "text" },
    ]);
    expect(part?.rows.map((row) => row[0])).toEqual([{ href: "https://shop.example/pack", text: "Shop" }, "Bad", { href: "#need-phone", text: "#need-phone" }]);
    const column = part?.columns[0] ?? { field: "seller", name: "seller", kind: "link" };
    expect(part?.rows.map((row) => shapeCellText(row[0] ?? null, column))).toEqual(["Shop", "Bad", "#need-phone"]);
  });

  it("keep a plain text address as text in a column of the kind text", () => {
    const [part] = tableOf("table", { rows: [{ source: "https://shop.example/pack" }] }).parts;
    expect(part?.columns[0]?.kind).toBe("text");
    expect(part?.rows[0]?.[0]).toBe("https://shop.example/pack");
  });

  it("refuse each address that a page cannot open safely", () => {
    for (const bad of ["javascript:alert(1)", "data:text/html,x", "//other.example/a", "/\\other.example", "/\t/other.example", "ftp://x.example", "", 3, null]) {
      expect(shapeLinkHref(bad)).toBeUndefined();
    }
    expect(shapeLinkHref(" HTTPS://Shop.Example/a b ")).toBe("https://shop.example/a%20b");
    expect(["/a/kit/", "#top", "?page=2", "./next"].map(shapeLinkHref)).toEqual(["/a/kit/", "#top", "?page=2", "./next"]);
    expect(shapeLinkOf({ href: "https://shop.example/", text: " " })).toEqual({ href: "https://shop.example/", text: "https://shop.example/" });
    expect(shapeLinkOf("https://shop.example/")).toEqual({ href: "https://shop.example/", text: "https://shop.example/" });
  });
});
