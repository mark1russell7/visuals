// Tests of the entry `./charts/bundle`: the bar chart, the line chart, their shared parts and the table view in one file.
// A page with no bundler loads this file with no three.js, so no module of the entry imports three.js.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import * as bundle from "./bundle.ts";
import * as bars from "./bars.ts";
import * as core from "./core.ts";
import * as line from "./line.ts";
import * as table from "./table.ts";

/** The import and export statements with a module name: the kind, a `type` word if one is there, the names and the module. */
const STATEMENT = /(?:^|\n)\s*(import|export)\s+(type\s+)?([\s\S]*?)\s*from\s*"([^"]+)"/g;

/** The imports for a side effect only, and the dynamic imports with a module name in quotes. */
const BARE_IMPORT = /(?:^|\n)\s*import\s*"([^"]+)"|\bimport\(\s*"([^"]+)"\s*\)/g;

/** The modules that one source file loads when it runs: relative files and packages. A type import is not in it, because the build removes it. */
function importsOf(text: string): string[] {
  const names: string[] = [];
  for (const [, , typeWord, , name] of text.matchAll(STATEMENT)) if (typeWord === undefined && name !== undefined) names.push(name);
  for (const [, side, dynamic] of text.matchAll(BARE_IMPORT)) names.push(side ?? dynamic ?? "");
  return names.filter((name) => name !== "");
}

/** The result of a walk of the imports: each source file that the walk reached, and each package that a file loads, with the file. */
interface Walk {
  readonly files: readonly string[];
  readonly packages: readonly (readonly [file: string, name: string])[];
}

/** This function walks the imports of a source file through its relative imports. */
function walk(start: URL): Walk {
  const seen = new Set<string>();
  const packages: [string, string][] = [];
  const queue = [start];
  for (let next = queue.pop(); next !== undefined; next = queue.pop()) {
    if (seen.has(next.href)) continue;
    seen.add(next.href);
    for (const name of importsOf(readFileSync(next, "utf8"))) {
      if (name.startsWith(".")) queue.push(new URL(name, next));
      else packages.push([next.pathname, name]);
    }
  }
  return { files: [...seen].map((href) => new URL(href).pathname), packages };
}

/** This function tells if a module name is three.js or a part of it. */
function isThree(name: string): boolean {
  return name === "three" || name.startsWith("three/");
}

describe("the entry ./charts/bundle", () => {
  it("loads no module of three.js, also through its relative imports", () => {
    const { files, packages } = walk(new URL("./bundle.ts", import.meta.url));
    expect(files.length).toBeGreaterThan(4);
    expect(packages.filter(([, name]) => isThree(name))).toEqual([]);
  });

  it("finds an import of three.js in a source text", () => {
    expect(importsOf('import { Scene } from "three";').filter(isThree)).toEqual(["three"]);
    expect(importsOf('import "three/addons/controls/OrbitControls.js";').filter(isThree)).toEqual(["three/addons/controls/OrbitControls.js"]);
    expect(importsOf('const three = await import("three");').filter(isThree)).toEqual(["three"]);
    expect(importsOf('import type { Scene } from "three";').filter(isThree)).toEqual([]);
  });

  it("gives each name of the bars, line, core and table entries", () => {
    const names = new Set(Object.keys(bundle));
    for (const part of [bars, core, line, table]) {
      expect(Object.keys(part).filter((name) => !names.has(name))).toEqual([]);
    }
    expect(names).toContain("createBars");
    expect(names).toContain("createLine");
    expect(names).toContain("niceAxis");
    expect(names).toContain("createShapeTable");
  });
});
