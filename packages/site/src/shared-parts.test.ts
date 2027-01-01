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

/** Each page with the module of its entry. */
const PAGES: readonly (readonly [page: string, entry: string])[] = [
  ["index.html", "index.ts"],
  ["catalog/index.html", "catalog.ts"],
  ["charts/index.html", "options.ts"],
];

describe("the shared parts of the pages", () => {
  it.each(PAGES)("give %s its helpers: its entry imports them from site-pages", (page, entry) => {
    expect(file(page)).toMatch(new RegExp(`<script type="module" src="\\.{1,2}/src/${entry}"></script>`));
    expect(file(`src/${entry}`)).toMatch(/import \{[^}]*\bbyId\b[^}]*\bsetupTheme\b[^}]*\} from "@mark1russell7\/site-pages\/chrome";/);
  });

  it("give each page its theme script: no page has a script text of its own, and the key is the key of the theme button", () => {
    const key = /siteShell\(\{[^}]*\bthemeKey: ("[^"]+")/.exec(file("vite.config.ts"))?.[1];
    expect(key).toBeDefined();
    for (const [page, entry] of PAGES) {
      expect(file(page)).not.toMatch(/<script(?![^>]*\bsrc=)/);
      expect(/\bsetupTheme\([^;]*, ("[^"]+")\);/.exec(file(`src/${entry}`))?.[1]).toBe(key);
    }
  });

  it("have no copy in the site: no module makes an element, copies a text or keeps the theme with code of its own", () => {
    expect(modules.length).toBeGreaterThan(50);
    // A canvas that measures a text is not a part of a page.
    expect(withText(/\.createElement(?:NS)?\(\s*(?!"canvas"\))/)).toEqual([]);
    expect(withText(/\bnavigator\.clipboard\b|\blocalStorage\b/)).toEqual([]);
  });

  it("have one table of the values of a chart: only values-table.ts makes the rows of a table", () => {
    expect(withText(/\bh\(\s*"(?:table|thead|tbody|tr|th|td)"/)).toEqual(["values-table.ts"]);
  });
});
