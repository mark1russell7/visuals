import { describe, expect, it } from "vitest";
import { SCENE_PALETTES } from "./palette.ts";
import { readScene } from "./rows.ts";
import { TERRAIN_SCENE_RECORD } from "./terrain-record.ts";
import { TERRAIN_SHAPE } from "./shapes/terrain.ts";
import { terrainModel, terrainStill } from "./terrain-model.ts";

const { rows, props } = TERRAIN_SCENE_RECORD.preview;

describe("the model of the scene of a terrain", () => {
  it("has one record for each row, with its facts in the unit of the props", () => {
    const { items, model, marks } = terrainModel(readScene(TERRAIN_SHAPE, rows).parts, props);
    expect(marks).toBe(4);
    expect(items.map(({ id, text }) => [id, text])).toEqual([
      ["build", "Build: at most 7.6 GB at 10:00, near its limit of 8 GB"],
      ["index", "Index: at most 5.2 GB at 12:00, over its limit of 4 GB in 2 of 5"],
      ["tests", "Tests: at most 4 GB at 10:00, in its limit of 6 GB"],
      ["docs", "Docs: at most 1.2 GB at 12:00, in its limit of 3 GB"],
    ]);
    expect(model.blocks).toHaveLength(rows.cells.length);
  });

  it("leaves out the second cell of one pair, and names it as a fault", () => {
    const twice = { ...rows, cells: [...rows.cells, { row: "docs", column: 13, value: 99 }] };
    const { model, faults } = terrainModel(readScene(TERRAIN_SHAPE, twice).parts, props);
    expect(model.top).toBe(8);
    expect(faults).toEqual([{ pointer: `/cells/${String(rows.cells.length)}`, part: `cells[${String(rows.cells.length)}]`, message: "an earlier cell has this row and this column" }]);
  });

  it("draws the still in the colors of the scheme and from the view of the props", () => {
    const { model, items } = terrainModel(readScene(TERRAIN_SHAPE, rows).parts, props);
    const look = { model, items, props, label: "Memory" };
    const light = terrainStill({ ...look, scheme: "light" })[0]!;
    expect(light).toContain(SCENE_PALETTES.light.levels.over);
    expect(terrainStill({ ...look, scheme: "dark" })[0]).toContain(SCENE_PALETTES.dark.levels.over);
    expect(terrainStill({ ...look, props: { ...props, view: "flat" }, scheme: "light" })[0]).not.toContain('class="f"');
    expect(light).toContain('class="f"');
  });
});
