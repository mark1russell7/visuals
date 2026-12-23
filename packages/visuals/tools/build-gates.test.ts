import { describe, expect, it } from "vitest";
import { dynamicImportTexts, exportFaults, ignoreFaults, OTEL_LOG, sceneFaults, shapeFaults, TELEMETRY_FILE, type BuiltCode, type BuiltModule } from "./build-gates.ts";

/** This function gives a build of one chunk `log.js` with the code. */
const build = (code: string): ReadonlyMap<string, BuiltCode> => new Map([["log.js", { code, imports: [], dynamicImports: [] }]]);

/** The dynamic import of the logger, as the build writes it today. */
const GOOD = `const OTEL_LOG = "${OTEL_LOG}";
const logModule = () => import(
	/* @vite-ignore */
	/* webpackIgnore: true */
	OTEL_LOG
).then((log) => log, () => void 0);`;

describe("dynamicImportTexts", () => {
  it("gives the text between the parentheses of each import(), also with parentheses in strings and comments", () => {
    const code = `a(); import("x" + f(")")); b.import(y); /* import( */ import(/* (c) */ z)`;
    expect(dynamicImportTexts(code)).toEqual([`"x" + f(")")`, "/* (c) */ z"]);
  });
});

describe("ignoreFaults", () => {
  it("finds no fault when the two comments are in the import() of the logger", () => {
    expect(ignoreFaults(build(GOOD))).toEqual([]);
  });

  it("finds no fault for an import of the name as a string", () => {
    expect(ignoreFaults(build(`import(/* @vite-ignore */ /* webpackIgnore: true */ "${OTEL_LOG}")`))).toEqual([]);
  });

  it("finds a fault when a comment is in the chunk but out of the import()", () => {
    const code = `/* webpackIgnore: true */\nconst OTEL_LOG = "${OTEL_LOG}";\nimport(/* @vite-ignore */ OTEL_LOG);`;
    expect(ignoreFaults(build(code))).toEqual([
      `The file log.js loads ${OTEL_LOG} with no comment /* webpackIgnore: true */ in the import(). A bundler of a page then tries to resolve it.`,
    ]);
  });

  it("finds a fault when a second import() of the logger has no comments", () => {
    const code = `${GOOD}\nconst again = () => import(OTEL_LOG);`;
    expect(ignoreFaults(build(code))).toHaveLength(2);
  });

  it("finds a fault when the chunk names the logger but has no import() of it that the gate reads", () => {
    const code = `const OTEL_LOG = "${OTEL_LOG}";\nconst load = (name) => import(/* @vite-ignore */ /* webpackIgnore: true */ name);`;
    expect(ignoreFaults(build(code))).toEqual([`The file log.js has the name ${OTEL_LOG}, but the gate finds no dynamic import of it.`]);
  });

  it("accepts a static import of the logger only in the entry of the telemetry", () => {
    const chunk: BuiltCode = { code: `import { diagnostics } from "${OTEL_LOG}";`, imports: [OTEL_LOG], dynamicImports: [] };
    expect(ignoreFaults(new Map([[TELEMETRY_FILE, chunk]]))).toEqual([]);
    expect(ignoreFaults(new Map([["charts/line.js", chunk]]))).toHaveLength(1);
    expect(ignoreFaults(new Map([[TELEMETRY_FILE, { ...chunk, imports: [] }]]))).toHaveLength(1);
  });

  it("reads only the .js files that name the logger", () => {
    const code = new Map<string, BuiltCode>([
      ["log.d.ts", { code: `import(${JSON.stringify(OTEL_LOG)})`, imports: [], dynamicImports: [] }],
      ["bars.js", { code: "import('./other.js')", imports: [], dynamicImports: [] }],
    ]);
    expect(ignoreFaults(code)).toEqual([]);
  });
});

describe("exportFaults", () => {
  const build = (js: readonly string[], dts: readonly string[]): ReadonlyMap<string, BuiltModule> => new Map([["a.js", { exports: js, moduleIds: [] }], ["a.d.ts", { exports: dts, moduleIds: [] }]]);

  it("finds no fault for an entry whose declarations have each name and more types", () => {
    expect(exportFaults(build(["draw"], ["draw", "Options"]), ["a"])).toEqual([]);
  });

  it("finds the name that the bundler adds to an entry", () => {
    expect(exportFaults(build(["draw", "t"], ["draw"]), ["a"])).toEqual(["The entry ./a exports t, and its declarations do not have the name."]);
  });
});

describe("sceneFaults", () => {
  const code: ReadonlyMap<string, BuiltModule> = new Map([
    ["bars.js", { exports: [], moduleIds: ["/p/src/charts/bars.ts"] }],
    ["shared.js", { exports: [], moduleIds: ["/p/src/charts/dom.ts", "/p/src/scenes/rows.ts"] }],
  ]);

  it("finds no fault for a chart with no code of a scene", () => {
    expect(sceneFaults(code, ["bars"], () => ["bars.js"])).toEqual([]);
  });

  it("finds the shared file that has code of a scene", () => {
    expect(sceneFaults(code, ["bars"], () => ["bars.js", "shared.js"])).toEqual(["The entry ./bars loads shared.js with code of the scenes: /p/src/scenes/rows.ts."]);
  });
});

describe("shapeFaults", () => {
  const code: ReadonlyMap<string, BuiltModule> = new Map([
    ["scenes/capacity.js", { exports: [], moduleIds: ["/p/src/scenes/shapes/capacity.ts", "/p/src/scenes/capacity.ts"] }],
    ["rows.js", { exports: [], moduleIds: ["/p/src/scenes/rows.ts", "/p/src/scenes/shapes.ts"] }],
  ]);

  it("finds no fault for a scene with its own shape", () => {
    expect(shapeFaults(code, ["scenes/capacity"], () => ["scenes/capacity.js", "three"])).toEqual([]);
  });

  it("finds the shared file that has the shapes of all scenes", () => {
    expect(shapeFaults(code, ["scenes/capacity"], () => ["scenes/capacity.js", "rows.js"])).toEqual([
      "The entry ./scenes/capacity loads rows.js with the shapes of all scenes. Import the shape from its module in scenes/shapes/.",
    ]);
  });
});
