import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/** This function reads a file from its path in the package of the site. */
const file = (path: string): string => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

// The modules of the pages. A test has no page, and the probe runs in the page of the check with no import.
const modules = readdirSync(new URL(".", import.meta.url), { recursive: true, encoding: "utf8" })
  .map((name) => name.replaceAll("\\", "/"))
  .filter((name) => name.endsWith(".ts") && !/\.(?:test|test-util|probe)\.ts$/.test(name));

/** This function gives the modules with a text that matches a pattern. */
const withText = (pattern: RegExp): readonly string[] => modules.filter((name) => pattern.test(file(`src/${name}`))).sort();

describe("the shared parts of the pages", () => {
  it.each([
    ["index.html", "index.ts"],
    ["catalog/index.html", "catalog.ts"],
    ["charts/index.html", "options.ts"],
  ])("give %s its helpers: its entry imports them from site-pages", (page, entry) => {
    expect(file(page)).toMatch(new RegExp(`<script type="module" src="\\.{1,2}/src/${entry}"></script>`));
    expect(file(`src/${entry}`)).toMatch(/import \{[^}]*\bbyId\b[^}]*\bsetupTheme\b[^}]*\} from "@mark1russell7\/site-pages\/chrome";/);
  });

  it("have no copy in the site: no module makes an element, copies a text or keeps the theme with code of its own", () => {
    expect(modules.length).toBeGreaterThan(50);
    expect(withText(/\bdocument\.createElement(?:NS)?\(/)).toEqual([]);
    expect(withText(/\bnavigator\.clipboard\b|\blocalStorage\b/)).toEqual([]);
  });

  it("have one table of the values of a chart: only values-table.ts makes the rows of a table", () => {
    expect(withText(/\bh\("(?:table|thead|tbody|tr|th|td)"/)).toEqual(["values-table.ts"]);
  });
});
