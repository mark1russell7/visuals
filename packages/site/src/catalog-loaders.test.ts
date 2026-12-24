import { describe, expect, it } from "vitest";
import { LOADERS, loadMount } from "./catalog-loaders.ts";
import { CATALOG_RECORDS, entryOf } from "./catalog-model.ts";

describe("the modules of the examples", () => {
  it("has one module for each entry with an example, and no other", () => {
    expect(Object.keys(LOADERS).sort()).toEqual([...new Set(CATALOG_RECORDS.map(entryOf))].sort());
  });

  it("gives the mount function of each record", async () => {
    for (const record of CATALOG_RECORDS) expect(await loadMount(entryOf(record), record.module.export), record.id).toBeTypeOf("function");
  }, 60_000);

  it("tells the entry and the name of a function that does not exist", async () => {
    await expect(loadMount("./charts/bars", "mountNothing")).rejects.toThrow("The entry ./charts/bars has no function mountNothing.");
    await expect(loadMount("./charts/new", "mountNew")).rejects.toThrow("The entry ./charts/new has no function mountNew.");
  });
});
