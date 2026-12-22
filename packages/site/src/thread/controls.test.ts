import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { aroundLegend, controlsTop, LEGEND_LEAST, legendOpenAt, placeControls, placeLegend, shapeIn, type PartParent } from "./controls.ts";
import { THREAD_FEATURES } from "./nest.ts";

/** A parent that keeps its children in a list. */
const parent = (): PartParent<string> & { readonly kids: string[] } => {
  const kids: string[] = [];
  return { kids, append: (...nodes) => kids.push(...nodes) };
};
const wrap = (part: string): string => `wrapper(${part})`;

describe("placeControls", () => {
  it("keeps the jumps and the tools in the row of the view when the page gives no host", () => {
    const row = parent();
    const places = placeControls({ jumps: "jumps", tools: "tools" }, {}, row, wrap);
    expect(row.kids).toEqual(["jumps", "tools"]);
    expect(places).toEqual({ wrappers: [], inRow: 2 });
  });

  it("puts the tools row into its host element and not on the canvas", () => {
    const row = parent();
    const host = parent();
    const places = placeControls({ jumps: "jumps", tools: "tools" }, { tools: host }, row, wrap);
    expect(row.kids).toEqual(["jumps"]);
    expect(host.kids).toEqual(["wrapper(tools)"]);
    expect(places).toEqual({ wrappers: ["wrapper(tools)"], inRow: 1 });
  });

  it("puts each part into its own host, so the row is empty and covers no part of the view", () => {
    const row = parent();
    const jumpsHost = parent();
    const toolsHost = parent();
    const places = placeControls({ jumps: "jumps", tools: "tools" }, { jumps: jumpsHost, tools: toolsHost }, row, wrap);
    expect(row.kids).toEqual([]);
    expect([jumpsHost.kids, toolsHost.kids]).toEqual([["wrapper(jumps)"], ["wrapper(tools)"]]);
    expect(controlsTop(places.inRow, false, 40)).toBe(0);
  });
});

describe("placeLegend", () => {
  it("keeps the legend in the view when the page gives no host", () => {
    const view = parent();
    expect(placeLegend("legend", undefined, view, wrap)).toBeUndefined();
    expect(view.kids).toEqual(["legend"]);
  });

  it("puts the legend into its host element and not on the canvas", () => {
    const view = parent();
    const host = parent();
    expect(placeLegend("legend", host, view, wrap)).toBe("wrapper(legend)");
    expect(view.kids).toEqual([]);
    expect(host.kids).toEqual(["wrapper(legend)"]);
  });

  it("is a feature of the build, and the camera goes around a legend of the view only", () => {
    expect(THREAD_FEATURES).toContain("legend-host");
    const mount = fs.readFileSync(new URL("./mount.ts", import.meta.url), "utf8");
    expect(mount).toContain("placeLegend<HTMLElement>(legendBox, options.legendHost, root, hosted)");
    expect(mount).toContain("if (legendWrapper !== undefined || !legendBox.open");
  });
});

describe("shapeIn", () => {
  it("keeps the shape of the area with no limits", () => {
    expect(shapeIn(0.5, undefined)).toBe(0.5);
    expect(shapeIn(1.6, {})).toBe(1.6);
  });

  it("lifts a tall phone area to the least shape, and keeps a wide area", () => {
    expect(shapeIn(0.5, { least: 0.8 })).toBe(0.8);
    expect(shapeIn(1.6, { least: 0.8 })).toBe(1.6);
  });

  it("lowers a wide area to the most shape", () => {
    expect(shapeIn(2.4, { most: 1.5 })).toBe(1.5);
    expect(shapeIn(0.5, { least: 0.8, most: 1.5 })).toBe(0.8);
  });

  it("ignores a limit that is not finite, and gives no shape for no area", () => {
    expect(shapeIn(0.5, { least: Number.NaN, most: Number.POSITIVE_INFINITY })).toBe(0.5);
    expect(shapeIn(undefined, { least: 0.8 })).toBeUndefined();
  });

  it("is a feature of the build", () => {
    expect(THREAD_FEATURES).toContain("shape");
  });
});

describe("legendOpenAt", () => {
  it("starts closed when the page asks for it, also on a wide view", () => {
    expect(legendOpenAt(false, 1280, 700)).toBe(false);
    expect(legendOpenAt(true, 390, 700)).toBe(true);
  });

  it("keeps the old start with no option: open on a wide view, closed on a narrow view", () => {
    expect(legendOpenAt(undefined, 1280, 700)).toBe(true);
    expect(legendOpenAt(undefined, 700, 700)).toBe(false);
  });
});

describe("controlsTop", () => {
  it("covers the height of a button, or the end of a row of two lines", () => {
    expect(controlsTop(2, false, 0)).toBe(52);
    expect(controlsTop(1, true, 0)).toBe(56);
    expect(controlsTop(2, true, 90)).toBe(90);
  });
});

describe("THREAD_FEATURES", () => {
  it("tells a page that the build has the start state of the legend and the hosts of the controls", () => {
    expect(THREAD_FEATURES).toContain("legend-open");
    expect(THREAD_FEATURES).toContain("hosts");
    expect(THREAD_FEATURES).toContain("no-topic");
  });

  it("tells a page that the build takes the option wheel, and the mount gives it to the stage", () => {
    expect(THREAD_FEATURES).toContain("wheel");
    // The function frame moves the camera to a group of boxes at a zoom that shows their text, for the first view of a page.
    expect(THREAD_FEATURES).toContain("frame");
    // A page that fills the screen has no scroll, so a wheel that waits for a first use does nothing. The option must reach the stage.
    const mount = fs.readFileSync(new URL("./mount.ts", import.meta.url), "utf8");
    const stage = mount.slice(mount.indexOf("createPictureStage<"), mount.indexOf("onHover:", mount.indexOf("createPictureStage<")));
    expect(stage).toContain("wheel: options.wheel,");
  });

  it("tells a page that frame takes animate, and the mount gives it to the stage", () => {
    // A first view that moves in steps shows the whole map first, then zooms in. The flag must reach setView of the stage.
    expect(THREAD_FEATURES).toContain("frame-still");
    const mount = fs.readFileSync(new URL("./mount.ts", import.meta.url), "utf8");
    const body = mount.slice(mount.indexOf("frame(groups, animate = true) {"), mount.indexOf("reveal(id, covered) {"));
    expect(body.length).toBeGreaterThan(0);
    // The cards of the picture go to the aim too, so a group at the end of a column shows its neighbors.
    expect(body).toContain("MOST_ZOOM, cover });");
    // The aim reads the places of the groups at each use, so a new picture keeps them in view.
    expect(body).toContain("stage.setView(aimLive(aimNow), animate);");
  });
});

describe("aroundLegend", () => {
  const none = { top: 0, right: 0, bottom: 0, left: 0 };

  it("takes the band that leaves the larger free area", () => {
    // A tall view has more room above the legend, and a wide view has more room beside it.
    expect(aroundLegend(none, { w: 200, h: 180 }, { w: 1200, h: 700 })).toEqual({ ...none, left: 200 });
    expect(aroundLegend(none, { w: 260, h: 90 }, { w: 800, h: 900 })).toEqual({ ...none, bottom: 90 });
  });

  it("keeps the parts that the page and the card cover", () => {
    const covers = { top: 52, right: 340, bottom: 0, left: 220 };
    expect(aroundLegend(covers, { w: 200, h: 180 }, { w: 1400, h: 800 })).toEqual(covers);
    expect(aroundLegend({ ...covers, left: 0 }, { w: 200, h: 300 }, { w: 1400, h: 800 })).toEqual({ ...covers, left: 200 });
  });

  it("changes nothing for a legend with no size, and for a view with no room around the legend", () => {
    expect(aroundLegend(none, { w: 0, h: 0 }, { w: 1200, h: 700 })).toEqual(none);
    expect(aroundLegend(none, { w: 260, h: 220 }, { w: 400, h: 400 })).toEqual(none);
    expect(LEGEND_LEAST).toBeGreaterThan(0);
  });

  it("reaches the first view of the camera, and each change of the legend", () => {
    const mount = fs.readFileSync(new URL("./mount.ts", import.meta.url), "utf8");
    // The legend has its rows before the first insets. Else the camera moves after the start.
    expect(mount.indexOf("  drawLegend();\n")).toBeGreaterThan(0);
    expect(mount.indexOf("  drawLegend();\n")).toBeLessThan(mount.indexOf("const firstInsets = insetsNow();"));
    expect(mount).toContain("observer.observe(legendBox);");
  });
});
