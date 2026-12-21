// The plugin of the build that gives a file as text. `tsdown.config.ts` starts it. No entry of the package imports this file.
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

/** The query at the end of an import of a file as text. Vite knows the same query. */
export const RAW_QUERY = "?raw";

/** The part of a plugin of Rolldown that this plugin has. */
export interface RawTextPlugin {
  readonly name: string;
  resolveId(source: string, importer: string | undefined): string | null;
  load(id: string): string | null;
}

/**
 * This function gives a plugin of the build that gives the module of a file as its text, for an import that ends with `?raw`.
 * The default export of the module is the text of the file. Vite does the same in a page and in the tests.
 * Thus the file `styles/scrubber.css` is the one source of `SCRUBBER_STYLE`.
 */
export function rawText(): RawTextPlugin {
  return {
    name: "visuals-raw-text",
    resolveId(source, importer) {
      if (!source.endsWith(RAW_QUERY) || importer === undefined) return null;
      return resolve(dirname(importer), source.slice(0, -RAW_QUERY.length)) + RAW_QUERY;
    },
    load(id) {
      if (!id.endsWith(RAW_QUERY)) return null;
      return `export default ${JSON.stringify(readFileSync(id.slice(0, -RAW_QUERY.length), "utf8"))};\n`;
    },
  };
}
