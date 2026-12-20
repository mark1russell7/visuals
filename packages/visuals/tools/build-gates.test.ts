import { describe, expect, it } from "vitest";
import { dynamicImportTexts, ignoreFaults, OTEL_LOG, type BuiltCode } from "./build-gates.ts";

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

  it("reads only the .js files that name the logger", () => {
    const code = new Map<string, BuiltCode>([
      ["log.d.ts", { code: `import(${JSON.stringify(OTEL_LOG)})`, imports: [], dynamicImports: [] }],
      ["bars.js", { code: "import('./other.js')", imports: [], dynamicImports: [] }],
    ]);
    expect(ignoreFaults(code)).toEqual([]);
  });
});
