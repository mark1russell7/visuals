import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { rawText } from "./raw-text.ts";

describe("the plugin rawText", () => {
  it("gives the module of a file with ?raw as the text of the file", () => {
    const folder = mkdtempSync(join(tmpdir(), "raw-text-"));
    const text = '.a { content: "x"; }\n/* a note */\n';
    writeFileSync(join(folder, "a.css"), text);
    const plugin = rawText();
    const id = plugin.resolveId("./a.css?raw", join(folder, "b.ts"));
    expect(id).toBe(`${join(folder, "a.css")}?raw`);
    expect(plugin.load(id!)).toBe(`export default ${JSON.stringify(text)};\n`);
  });

  it("does not take an import with no ?raw, or with no importer", () => {
    const plugin = rawText();
    expect(plugin.resolveId("./a.css", "/x/b.ts")).toBeNull();
    expect(plugin.resolveId("./a.css?raw", undefined)).toBeNull();
    expect(plugin.load("/x/a.css")).toBeNull();
  });
});
