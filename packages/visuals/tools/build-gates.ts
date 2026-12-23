// The gates of the build that `tsdown.config.ts` starts. No entry of the package imports this file.
import { escapeRegExp } from "@mark1russell7/text";

/** The name of the module of the logs of otel-ts. A view loads it with a dynamic import, only in Node. */
export const OTEL_LOG = "@mark1russell7/otel-ts/log";

/** The comments that tell Vite and webpack not to resolve the dynamic import of `OTEL_LOG` in a page that bundles a view. */
export const IGNORE_COMMENTS = ["/* @vite-ignore */", "/* webpackIgnore: true */"] as const;

/** The part of a chunk of the build that the gates read. */
export interface BuiltCode {
  readonly code: string;
  readonly imports: readonly string[];
  readonly dynamicImports: readonly string[];
}

/** The names and the source files of a chunk of the build. */
export interface BuiltModule {
  /** The names that the file exports. */
  readonly exports: readonly string[];
  /** The full paths of the source files in the chunk. */
  readonly moduleIds: readonly string[];
}

/** The start of a dynamic import: the word `import` with no letter, digit, `$`, `_` or `.` before it. */
const IMPORT_START = /(?<![\w$.])import\s*\(/g;

/** This function gives the index after the end of the string or the comment that starts at `at`, or `at` for each other character. */
function skipText(code: string, at: number): number {
  const char = code[at];
  const next = code[at + 1];
  if (char === "/" && next === "*") {
    const end = code.indexOf("*/", at + 2);
    return end === -1 ? code.length : end + 2;
  }
  if (char === "/" && next === "/") {
    const end = code.indexOf("\n", at + 2);
    return end === -1 ? code.length : end + 1;
  }
  if (char !== '"' && char !== "'" && char !== "`") return at;
  for (let index = at + 1; index < code.length; index += 1) {
    if (code[index] === "\\") index += 1;
    else if (code[index] === char) return index + 1;
  }
  return code.length;
}

/**
 * This function gives the text between the parentheses of each dynamic import of a chunk, with its comments.
 * It ignores the parentheses in strings and in comments.
 */
export function dynamicImportTexts(code: string): string[] {
  const texts: string[] = [];
  for (const match of code.matchAll(IMPORT_START)) {
    const start = match.index + match[0].length;
    let depth = 1;
    let index = start;
    while (index < code.length && depth > 0) {
      const after = skipText(code, index);
      if (after !== index) {
        index = after;
        continue;
      }
      if (code[index] === "(") depth += 1;
      else if (code[index] === ")") depth -= 1;
      index += 1;
    }
    if (depth === 0) texts.push(code.slice(start, index - 1));
  }
  return texts;
}

/** This function removes the comments from the text of an import, and gives the rest with no spaces at its ends. */
const withoutComments = (text: string): string => text.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, "").trim();

/**
 * This function tells if the text of an import loads `module`: the name of the module as a string,
 * or a name that the chunk sets to that string.
 */
function loads(code: string, text: string, module: string): boolean {
  const argument = withoutComments(text);
  if ([`"${module}"`, `'${module}'`, `\`${module}\``].includes(argument)) return true;
  if (!/^[A-Za-z_$][\w$]*$/.test(argument)) return false;
  return new RegExp(`(?<![\\w$.])${escapeRegExp(argument)}\\s*=\\s*(["'\`])${escapeRegExp(module)}\\1`).test(code);
}

/** The file of the entry `./charts/otel`. It gives the telemetry of a page from otel-ts, and no view loads it. */
export const TELEMETRY_FILE = "charts/otel.js";

/**
 * This function gives the faults of the dynamic import of the logger of otel-ts.
 * Each comment must be inside the parentheses of each `import()` that loads the module, because a bundler reads it only there.
 * A `.js` file with the name of the module and no dynamic import of it is a fault too, because the gate cannot read it.
 * Only `TELEMETRY_FILE` can have a static import of the module: a page with a bundler loads that entry.
 */
export function ignoreFaults(code: ReadonlyMap<string, BuiltCode>): string[] {
  const faults: string[] = [];
  for (const [file, chunk] of code) {
    if (!file.endsWith(".js") || !chunk.code.includes(OTEL_LOG)) continue;
    const texts = dynamicImportTexts(chunk.code).filter((text) => loads(chunk.code, text, OTEL_LOG));
    if (texts.length === 0 && file === TELEMETRY_FILE && chunk.imports.includes(OTEL_LOG)) continue;
    if (texts.length === 0) faults.push(`The file ${file} has the name ${OTEL_LOG}, but the gate finds no dynamic import of it.`);
    for (const text of texts) {
      for (const comment of IGNORE_COMMENTS) {
        if (!text.includes(comment)) faults.push(`The file ${file} loads ${OTEL_LOG} with no comment ${comment} in the import(). A bundler of a page then tries to resolve it.`);
      }
    }
  }
  return faults;
}

/**
 * This function gives a fault for each name that an entry exports and its declarations do not have.
 * An entry can be the shared chunk of its own code, and the bundler can then add names to it that no document tells.
 */
export function exportFaults(code: ReadonlyMap<string, BuiltModule>, entries: readonly string[]): string[] {
  return entries.flatMap((entry) => {
    const declared = code.get(`${entry}.d.ts`)?.exports ?? [];
    const extra = (code.get(`${entry}.js`)?.exports ?? []).filter((name) => !declared.includes(name));
    return extra.length === 0 ? [] : [`The entry ./${entry} exports ${extra.join(", ")}, and its declarations do not have the name.`];
  });
}

/**
 * This function gives a fault for each file of a chart that has code of a scene. A page with one chart then loads code that it does not use.
 * `filesOf` gives the files that a page loads for an entry.
 */
export function sceneFaults(code: ReadonlyMap<string, BuiltModule>, charts: readonly string[], filesOf: (entry: string) => readonly string[]): string[] {
  return charts.flatMap((entry) =>
    filesOf(entry).flatMap((file) => {
      const scenes = (code.get(file)?.moduleIds ?? []).filter((id) => /[\\/]src[\\/]scenes[\\/]/.test(id));
      return scenes.length === 0 ? [] : [`The entry ./${entry} loads ${file} with code of the scenes: ${scenes.join(", ")}.`];
    }),
  );
}

/**
 * This function gives a fault for each file of a scene that has the list of the shapes of all scenes. A scene imports only its own shape.
 * `filesOf` gives the files that a page loads for an entry.
 */
export function shapeFaults(code: ReadonlyMap<string, BuiltModule>, scenes: readonly string[], filesOf: (entry: string) => readonly string[]): string[] {
  return scenes.flatMap((entry) =>
    filesOf(entry)
      .filter((file) => code.get(file)?.moduleIds.some((id) => /[\\/]src[\\/]scenes[\\/]shapes\.ts$/.test(id)) === true)
      .map((file) => `The entry ./${entry} loads ${file} with the shapes of all scenes. Import the shape from its module in scenes/shapes/.`),
  );
}
