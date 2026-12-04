import { GeoError, type LatLon, type Position, type Region } from "@mark1russell7/geo";
import { Group, Mesh, MeshBasicMaterial, PerspectiveCamera, Points, Raycaster, Vector3, type BufferAttribute, type InterleavedBufferAttribute, type Object3D } from "three";
import { LineSegments2 } from "three/addons/lines/LineSegments2.js";
import { describe, expect, it } from "vitest";
import type { Highlight } from "../highlight.ts";
import type { StageFrame } from "../stage/stage.ts";
import { createGlobe, pointRadius, type GlobeContent } from "./content.ts";
import { surfaceSag } from "./mesh.ts";
import { GLOBE_POLAR, globePoint } from "./space.ts";
import type { GlobeArea, GlobePoint, GlobeTheme } from "./types.ts";

const theme: GlobeTheme = {
  sky: "#ffffff",
  ground: "#808080",
  ball: "#0b1d2e",
  grid: "#29425a",
  shade: "#000000",
  styles: {
    land: { fill: "#336644" },
    warning: { fill: "#ff8000", opacity: 0.4, line: "#ff0000" },
    outline: { line: "#00ffcc" },
    nothing: {},
    city: { fill: "#ffffff", line: "#000000" },
    plain: { fill: "#0000ff" },
    test: { line: "#00ffcc", dash: [6, 4] },
    drill: { fill: "#ff8000", opacity: 0.2, line: "#ff0000", dash: [6, 4] },
    draft: { line: "#ffffff", dash: [2, 3] },
  },
  other: { fill: "#808080", opacity: 0.5 },
  hovered: "#ffff00",
  selected: "#ff00ff",
};

const noHighlight = (): Highlight => 0;

/** This function makes a region with four corners. */
function square(west: number, south: number, east: number, north: number): Region {
  const ring: Position[] = [
    [west, south],
    [east, south],
    [east, north],
    [west, north],
    [west, south],
  ];
  return { type: "Polygon", coordinates: [ring] };
}

const area = (record: string, kind: string, region: Region, pick?: boolean): GlobeArea<string> => ({ record, kind, region, value: `value of ${record}`, pick });
const point = (record: string, kind: string, place: LatLon, more: { readonly size?: number; readonly pick?: boolean } = {}): GlobePoint<string> => ({
  record,
  kind,
  place,
  value: `value of ${record}`,
  ...more,
});

/** This function makes the ray from a camera above `above` to a place on the Earth. The camera is 4 radii from the center. */
function rayTo(place: LatLon, above: LatLon = { lat: 0, lon: 0 }, radius: number = 1): Raycaster {
  const eye = globePoint(above, radius * 4);
  const goal = globePoint(place, radius);
  const direction = new Vector3(goal.x - eye.x, goal.y - eye.y, goal.z - eye.z).normalize();
  return new Raycaster(new Vector3(eye.x, eye.y, eye.z), direction);
}

/** This function gives the frame of a picture with a height, in CSS pixels. The camera is at a distance from the center of the stage. */
const frameOf = (height: number, distance: number = 0): StageFrame => {
  const camera = new PerspectiveCamera();
  camera.position.set(0, 0, distance);
  return { camera, seconds: 0, settle: true, height, fieldOfView: 32 };
};

/** The objects of a globe, each with its type. */
interface Parts {
  readonly ball: Mesh;
  readonly grid: LineSegments2;
  readonly fills: Mesh;
  readonly edges: LineSegments2;
  readonly dashed: Group;
  readonly shade: Mesh;
  readonly highlighted: LineSegments2;
  readonly dots: Points;
}

function meshOf(object: Object3D | undefined): Mesh {
  if (!(object instanceof Mesh)) throw new Error("The object is not a mesh.");
  return object;
}

function linesOf(object: Object3D | undefined): LineSegments2 {
  if (!(object instanceof LineSegments2)) throw new Error("The object is not a list of line segments.");
  return object;
}

function partsOf(globe: GlobeContent<string>): Parts {
  const [ball, grid, fills, edges, dashed, shade, highlighted, dots] = globe.objects;
  if (!(dashed instanceof Group)) throw new Error("The object of the edges with dashes is not a group.");
  if (!(dots instanceof Points)) throw new Error("The last object is not a list of points.");
  return { ball: meshOf(ball), grid: linesOf(grid), fills: meshOf(fills), edges: linesOf(edges), dashed, shade: meshOf(shade), highlighted: linesOf(highlighted), dots };
}

/** This function gives the objects of the edges with dashes: one object for each pattern. They have the order of the solid edges. */
const dashedOf = (globe: GlobeContent<string>): LineSegments2[] =>
  partsOf(globe)
    .dashed.children.map(linesOf)
    .filter((line) => line.renderOrder === 3);

/** This function gives the objects of the dashed edges with a highlight: one object for each pattern. They have the order of the highlight. */
const litOf = (globe: GlobeContent<string>): LineSegments2[] =>
  partsOf(globe)
    .dashed.children.map(linesOf)
    .filter((line) => line.renderOrder === 5);

/** This function gives the first object of the edges with dashes. */
function dashedLine(globe: GlobeContent<string>): LineSegments2 {
  const [line] = dashedOf(globe);
  if (line === undefined) throw new Error("The globe has no edge with dashes.");
  return line;
}

/** This function gives the numbers of one item of an attribute. */
function itemOf(attribute: BufferAttribute | InterleavedBufferAttribute, index: number): number[] {
  const values = [attribute.getX(index), attribute.getY(index), attribute.getZ(index)];
  return attribute.itemSize > 3 ? [...values, attribute.getW(index)] : values;
}

/** This function gives the color of a material as text, for example `0b1d2e`. */
function colorOf(mesh: Mesh): string {
  const { material } = mesh;
  if (!(material instanceof MeshBasicMaterial)) throw new Error("The material has no color.");
  return material.color.getHexString();
}

/** The numbers of a CSS hex color in a buffer of three.js. */
function linear(hex: string): number[] {
  const material = new MeshBasicMaterial({ color: hex });
  return [material.color.r, material.color.g, material.color.b];
}

const close = (values: readonly number[]): unknown[] => values.map((value) => expect.closeTo(value, 6));

describe("createGlobe", () => {
  it("gives the objects in the sequence of the picture", () => {
    const globe = createGlobe<string>();
    expect(globe.objects).toHaveLength(8);
    // The group of the edges with dashes has no order of its own. Each of its objects has the order of the solid edges.
    expect(globe.objects.map((object) => object.renderOrder)).toEqual([0, 1, 2, 3, 0, 4, 5, 6]);
    partsOf(globe);
  });

  it("gives the extent of a ball, with the nearest camera above the surface", () => {
    expect(createGlobe<string>().extent).toEqual({ center: { x: 0, y: 0, z: 0 }, corners: [], surface: 1, minDistance: 1.005 });
    const large = createGlobe<string>({ radius: 3, nearest: 0.1 }).extent;
    expect(large.surface).toBe(3);
    expect(large.minDistance).toBeCloseTo(3.3, 12);
    expect(createGlobe<string>({ nearest: -1 }).extent.minDistance).toBeGreaterThan(1);
  });

  it("asks for a camera that goes around the ball and does not pan", () => {
    expect(createGlobe<string>().camera).toEqual({ polar: GLOBE_POLAR, pan: false });
  });

  it("has each record of its areas and its points", () => {
    const globe = createGlobe({ areas: [area("land", "land", square(0, 0, 10, 10))], points: [point("city", "city", { lat: 5, lon: 5 })] });
    expect(globe.has("land")).toBe(true);
    expect(globe.has("city")).toBe(true);
    expect(globe.has("sea")).toBe(false);
  });

  it("shows only the ball, the shade and the grid for a globe with no data", () => {
    const globe = createGlobe<string>();
    globe.paint(theme, noHighlight);
    const { grid, fills, edges, highlighted, dots } = partsOf(globe);
    expect(grid.visible).toBe(true);
    expect(fills.visible).toBe(false);
    expect(edges.visible).toBe(false);
    expect(dashedOf(globe)).toHaveLength(0);
    expect(highlighted.visible).toBe(false);
    expect(dots.visible).toBe(false);
    expect(globe.pick(rayTo({ lat: 5, lon: 5 }))).toBeUndefined();
  });

  it("has no grid for the spacing 0", () => {
    expect(partsOf(createGlobe<string>({ grid: 0 })).grid.visible).toBe(false);
    expect(partsOf(createGlobe<string>({ grid: 30 })).grid.geometry.instanceCount).toBeGreaterThan(0);
  });

  it("puts the layer of the areas above the ball, and nearer for a smaller step", () => {
    const heightOf = (step: number): number => {
      const { fills } = partsOf(createGlobe({ areas: [area("land", "land", square(0, 0, 10, 10))], step }));
      const [x = 0, y = 0, z = 0] = itemOf(fills.geometry.getAttribute("position"), 0);
      return Math.hypot(x, y, z) - 1;
    };
    expect(heightOf(1)).toBeCloseTo(0.0005, 6);
    expect(heightOf(5)).toBeGreaterThan(heightOf(1));
    // The layer is at two times the largest height of a flat triangle below the ball.
    expect(heightOf(5)).toBeCloseTo(surfaceSag(5) * 2, 6);
  });

  it("throws an error with the name of the record for an area that is not correct", () => {
    const bad = area("storm-7", "warning", square(0, 80, 10, 95));
    expect(() => createGlobe({ areas: [area("land", "land", square(0, 0, 10, 10)), bad] })).toThrow(/^The area of the record storm-7 is not correct: /);
    try {
      createGlobe({ areas: [bad] });
      expect("no error").toBe("an error");
    } catch (error) {
      expect(error).toBeInstanceOf(Error);
      if (error instanceof Error) expect(error.cause).toBeInstanceOf(GeoError);
    }
  });
});

describe("paint", () => {
  const land = area("land", "land", square(0, 0, 10, 10));
  const storm = area("storm", "warning", square(20, 0, 30, 10));

  it("gives the ball, the grid and the shade the colors of the theme", () => {
    const globe = createGlobe<string>();
    globe.paint(theme, noHighlight);
    const { ball, grid } = partsOf(globe);
    expect(colorOf(ball)).toBe("0b1d2e");
    expect(grid.material.color.getHexString()).toBe("29425a");
    globe.paint({ ...theme, ball: "#ffffff", grid: "#101010" }, noHighlight);
    expect(colorOf(ball)).toBe("ffffff");
    expect(grid.material.color.getHexString()).toBe("101010");
  });

  it("gives each corner of an area the color and the opacity of its kind", () => {
    const globe = createGlobe({ areas: [land, storm] });
    globe.paint(theme, noHighlight);
    const { fills } = partsOf(globe);
    const colors = fills.geometry.getAttribute("color");
    const count = colors.count;
    expect(itemOf(colors, 0)).toEqual(close([...linear("#336644"), 1]));
    expect(itemOf(colors, count - 1)).toEqual(close([...linear("#ff8000"), 0.4]));
    expect(fills.visible).toBe(true);
    expect(fills.geometry.drawRange.count).toBe(fills.geometry.getIndex()?.count);
  });

  it("uses the style for other kinds for a kind that the theme does not have", () => {
    const globe = createGlobe({ areas: [area("new", "a new kind", square(0, 0, 10, 10))] });
    globe.paint(theme, noHighlight);
    expect(itemOf(partsOf(globe).fills.geometry.getAttribute("color"), 0)).toEqual(close([...linear("#808080"), 0.5]));
  });

  it("draws the surface of an area only for a kind with a color, and its edge only for a kind with a line color", () => {
    const outline = createGlobe({ areas: [area("zone", "outline", square(0, 0, 10, 10))] });
    outline.paint(theme, noHighlight);
    expect(partsOf(outline).fills.visible).toBe(false);
    expect(partsOf(outline).fills.geometry.drawRange.count).toBe(0);
    expect(partsOf(outline).edges.visible).toBe(true);
    // A square of 10 degrees has 40 segments at a step of 1 degree.
    expect(partsOf(outline).edges.geometry.instanceCount).toBe(40);
    expect(itemOf(partsOf(outline).edges.geometry.getAttribute("instanceColorStart"), 0)).toEqual(close(linear("#00ffcc")));

    const filled = createGlobe({ areas: [land] });
    filled.paint(theme, noHighlight);
    expect(partsOf(filled).fills.visible).toBe(true);
    expect(partsOf(filled).edges.visible).toBe(false);
    expect(partsOf(filled).edges.geometry.instanceCount).toBe(0);

    const nothing = createGlobe({ areas: [area("zone", "nothing", square(0, 0, 10, 10))] });
    nothing.paint(theme, noHighlight);
    expect(partsOf(nothing).fills.visible).toBe(false);
    expect(partsOf(nothing).edges.visible).toBe(false);
  });

  it("draws the edge of a record with a highlight in the color of the highlight, and adds opacity to its surface", () => {
    const globe = createGlobe({ areas: [land, storm] });
    const { fills, highlighted } = partsOf(globe);
    const last = fills.geometry.getAttribute("color").count - 1;
    globe.paint(theme, (record) => (record === "storm" ? 1 : 0));
    expect(highlighted.visible).toBe(true);
    expect(highlighted.geometry.instanceCount).toBe(40);
    expect(itemOf(highlighted.geometry.getAttribute("instanceColorStart"), 0)).toEqual(close(linear("#ffff00")));
    expect(itemOf(fills.geometry.getAttribute("color"), last)[3]).toBeCloseTo(0.56, 6);

    globe.paint(theme, (record) => (record === "storm" ? 2 : 0));
    expect(itemOf(highlighted.geometry.getAttribute("instanceColorStart"), 0)).toEqual(close(linear("#ff00ff")));

    // An area with no line color gets an edge when it has a highlight.
    globe.paint(theme, (record) => (record === "land" ? 1 : 0));
    expect(highlighted.geometry.instanceCount).toBe(40);
    expect(itemOf(fills.geometry.getAttribute("color"), last)[3]).toBeCloseTo(0.4, 6);
    expect(itemOf(fills.geometry.getAttribute("color"), 0)[3]).toBe(1);

    globe.paint(theme, noHighlight);
    expect(highlighted.visible).toBe(false);
  });

  it("gives each area the colors of a new theme", () => {
    const globe = createGlobe({ areas: [land] });
    globe.paint(theme, noHighlight);
    globe.paint({ ...theme, styles: { land: { fill: "#ff0000", opacity: 0.25, line: "#0000ff" } } }, noHighlight);
    const { fills, edges } = partsOf(globe);
    expect(itemOf(fills.geometry.getAttribute("color"), 0)).toEqual(close([1, 0, 0, 0.25]));
    expect(edges.geometry.instanceCount).toBe(40);
    expect(itemOf(edges.geometry.getAttribute("instanceColorStart"), 0)).toEqual(close([0, 0, 1]));
  });

  it("gives each point its size, its color and its ring", () => {
    const globe = createGlobe({
      points: [
        point("city", "city", { lat: 5, lon: 5 }),
        point("town", "plain", { lat: 5, lon: 15 }, { size: 4 }),
        point("ghost", "nothing", { lat: 5, lon: 25 }),
        point("camp", "city", { lat: 5, lon: 35 }),
      ],
    });
    const { dots } = partsOf(globe);
    expect(dots.visible).toBe(true);
    globe.paint(theme, (record) => (record === "camp" ? 2 : 0));
    const sizes = dots.geometry.getAttribute("size");
    expect(sizes.getX(0)).toBe(9);
    expect(sizes.getX(1)).toBe(4);
    // A point of a kind with no color is not in the picture.
    expect(sizes.getX(2)).toBe(0);
    expect(sizes.getX(3)).toBeCloseTo(9 * 1.35, 5);
    expect(itemOf(dots.geometry.getAttribute("fill"), 0)).toEqual(close([1, 1, 1]));
    expect(itemOf(dots.geometry.getAttribute("ring"), 0)).toEqual(close([0, 0, 0]));
    // A point with no line color has a ring of its own color. A point with a highlight has a ring of the color of the highlight.
    expect(itemOf(dots.geometry.getAttribute("ring"), 1)).toEqual(close([0, 0, 1]));
    expect(itemOf(dots.geometry.getAttribute("ring"), 3)).toEqual(close(linear("#ff00ff")));
  });

  it("uses the size of the option for a point with no size", () => {
    const globe = createGlobe({ points: [point("city", "city", { lat: 5, lon: 5 })], pointSize: 14 });
    globe.paint(theme, noHighlight);
    expect(partsOf(globe).dots.geometry.getAttribute("size").getX(0)).toBe(14);
  });
});

describe("dash", () => {
  const drill = area("drill", "drill", square(0, 0, 10, 10));
  const test = area("test", "test", square(20, 0, 30, 10));
  const draft = area("draft", "draft", square(40, 0, 50, 10));

  it("draws the edge of a kind with a dash as a dashed line, and not as a solid line", () => {
    const globe = createGlobe({ areas: [test] });
    globe.paint(theme, noHighlight);
    expect(partsOf(globe).edges.visible).toBe(false);
    expect(partsOf(globe).edges.geometry.instanceCount).toBe(0);
    expect(dashedOf(globe)).toHaveLength(1);
    const line = dashedLine(globe);
    expect(line.renderOrder).toBe(3);
    // A square of 10 degrees has 40 segments at a step of 1 degree.
    expect(line.geometry.instanceCount).toBe(40);
    expect(line.material.dashed).toBe(true);
    expect([line.material.dashSize, line.material.gapSize, line.material.linewidth]).toEqual([6, 4, 1.25]);
    expect(itemOf(line.geometry.getAttribute("instanceColorStart"), 0)).toEqual(close(linear("#00ffcc")));
    // The pointer finds an area with only a dashed edge.
    expect(globe.pick(rayTo({ lat: 5, lon: 25 }))?.record).toBe("test");
  });

  it("gives each segment the length of its line to its start and to its end, and starts each line at 0", () => {
    const outer = square(0, 0, 10, 10);
    const hole = square(2, 2, 8, 8);
    const ring: Region = { type: "Polygon", coordinates: [...(outer.type === "Polygon" ? outer.coordinates : []), ...(hole.type === "Polygon" ? hole.coordinates : [])] };
    const globe = createGlobe({ areas: [area("ring", "test", ring)] });
    globe.paint(theme, noHighlight);
    const { geometry } = dashedLine(globe);
    const from = geometry.getAttribute("instanceStart");
    const to = geometry.getAttribute("instanceEnd");
    const starts = geometry.getAttribute("instanceDistanceStart");
    const ends = geometry.getAttribute("instanceDistanceEnd");
    // The outer line has 40 segments, and the line of the hole has 24 segments.
    expect(geometry.instanceCount).toBe(64);
    let sum = 0;
    for (let index = 0; index < 64; index++) {
      if (index === 40) sum = 0;
      expect(starts.getX(index)).toBeCloseTo(sum, 4);
      const [x = 0, y = 0, z = 0] = itemOf(from, index);
      const [nextX = 0, nextY = 0, nextZ = 0] = itemOf(to, index);
      sum += Math.hypot(nextX - x, nextY - y, nextZ - z);
      expect(ends.getX(index)).toBeCloseTo(sum, 4);
    }
    expect(starts.getX(40)).toBe(0);
    // The four sides of the outer line are approximately 0.7 units long: 40 degrees of a ball with the radius 1.
    expect(ends.getX(39)).toBeCloseTo(0.695, 2);
  });

  it("gives each pattern one object, with the edge of each area of that pattern", () => {
    const globe = createGlobe({ areas: [drill, test, draft, area("zone", "outline", square(60, 0, 70, 10))] });
    globe.paint(theme, noHighlight);
    const [first, second, ...more] = dashedOf(globe);
    if (first === undefined || second === undefined) throw new Error("The globe has less than two edges with dashes.");
    expect(more).toHaveLength(0);
    expect([first.material.dashSize, first.material.gapSize, first.geometry.instanceCount]).toEqual([6, 4, 80]);
    expect([second.material.dashSize, second.material.gapSize, second.geometry.instanceCount]).toEqual([2, 3, 40]);
    expect(itemOf(first.geometry.getAttribute("instanceColorStart"), 0)).toEqual(close(linear("#ff0000")));
    expect(itemOf(first.geometry.getAttribute("instanceColorStart"), 40)).toEqual(close(linear("#00ffcc")));
    expect(itemOf(second.geometry.getAttribute("instanceColorStart"), 0)).toEqual(close(linear("#ffffff")));
    // The length of a line starts at 0 for each area.
    expect(first.geometry.getAttribute("instanceDistanceStart").getX(40)).toBe(0);
    // The area with a solid edge stays in the list of the solid edges, and a kind with a color and a dash keeps its surface.
    expect(partsOf(globe).edges.geometry.instanceCount).toBe(40);
    expect(partsOf(globe).fills.visible).toBe(true);
  });

  it("keeps the lengths of a dash in the pixels of the picture at each distance of the camera", () => {
    const globe = createGlobe({ areas: [test] });
    globe.paint(theme, noHighlight);
    const scale = (): number => dashedLine(globe).material.dashScale;
    // This is the angle of one pixel of a picture with a height of 600 pixels and an angle of 32 degrees, in radians.
    const pixel = (2 * Math.tan((16 * Math.PI) / 180)) / 600;
    // The camera is 3 units above the surface. Thus one unit of the surface below it has this count of pixels.
    globe.step?.(frameOf(600, 4));
    expect(scale()).toBeCloseTo(1 / (pixel * 3), 6);
    globe.step?.(frameOf(600, 7));
    expect(scale()).toBeCloseTo(1 / (pixel * 6), 6);
    globe.step?.(frameOf(300, 7));
    expect(scale()).toBeCloseTo(1 / (pixel * 12), 6);
    // An object that the globe makes after a picture has the scale of that picture.
    globe.paint({ ...theme, styles: { test: { line: "#123456", dash: [1, 1] } } }, noHighlight);
    expect(dashedLine(globe).material.dashSize).toBe(1);
    expect(scale()).toBeCloseTo(1 / (pixel * 12), 6);
    // A camera on the surface gives a scale that is a number.
    globe.step?.(frameOf(600, 1));
    expect(Number.isFinite(scale())).toBe(true);
    expect(scale()).toBeGreaterThan(0);
  });

  it("makes the objects of the dashed edges again only for a change of these edges", () => {
    const globe = createGlobe({ areas: [test, draft] });
    globe.paint(theme, noHighlight);
    const first = dashedOf(globe);
    const released: string[] = [];
    first.forEach((line, index) => {
      line.geometry.addEventListener("dispose", () => void released.push(`geometry ${String(index)}`));
      line.material.addEventListener("dispose", () => void released.push(`material ${String(index)}`));
    });
    const same = (): boolean => {
      const lines = dashedOf(globe);
      return lines.length === first.length && lines.every((line, index) => line === first[index]);
    };

    // A highlight changes no dashed edge. The edge of the highlight is one more object, above the dashed edge.
    globe.paint(theme, (record) => (record === "test" ? 2 : 0));
    expect(same()).toBe(true);
    expect(released).toEqual([]);
    expect(litOf(globe)).toHaveLength(1);
    expect(partsOf(globe).dashed.children).toHaveLength(3);

    // A new color makes the objects again, and the globe releases the old objects.
    globe.paint({ ...theme, styles: { ...theme.styles, test: { line: "#123456", dash: [6, 4] } } }, noHighlight);
    expect(same()).toBe(false);
    expect(released.sort()).toEqual(["geometry 0", "geometry 1", "material 0", "material 1"]);
    expect(itemOf(dashedLine(globe).geometry.getAttribute("instanceColorStart"), 0)).toEqual(close(linear("#123456")));

    // The test of the shown parts hides a dashed edge, and shows it again.
    globe.show((part) => part.record === "draft");
    expect(dashedOf(globe).map((line) => line.material.gapSize)).toEqual([3]);
    globe.show(() => false);
    expect(dashedOf(globe)).toHaveLength(0);
    globe.show(() => true);
    expect(dashedOf(globe).map((line) => line.geometry.instanceCount)).toEqual([40, 40]);
  });

  it("keeps the dash of an area in the edge of its highlight", () => {
    const globe = createGlobe({ areas: [test, draft, drill, area("zone", "outline", square(60, 0, 70, 10))], highlightWidth: 3 });
    globe.paint(theme, noHighlight);
    expect(litOf(globe)).toHaveLength(0);
    const thin = dashedOf(globe);

    // The test is selected. The drill and the zone are below the pointer. The test and the drill have one pattern.
    globe.paint(theme, (record) => (record === "test" ? 2 : record === "draft" ? 0 : 1));
    const [lit, ...more] = litOf(globe);
    if (lit === undefined) throw new Error("The globe has no dashed edge with a highlight.");
    expect(more).toHaveLength(0);
    expect([lit.material.dashed, lit.material.dashSize, lit.material.gapSize, lit.material.linewidth, lit.renderOrder]).toEqual([true, 6, 4, 3, 5]);
    expect(lit.geometry.instanceCount).toBe(80);
    expect(itemOf(lit.geometry.getAttribute("instanceColorStart"), 0)).toEqual(close(linear("#ff00ff")));
    expect(itemOf(lit.geometry.getAttribute("instanceColorEnd"), 39)).toEqual(close(linear("#ff00ff")));
    expect(itemOf(lit.geometry.getAttribute("instanceColorStart"), 40)).toEqual(close(linear("#ffff00")));
    // The wide dashes are on the thin dashes: the two edges have the same points and the same lengths.
    const under = dashedLine(globe).geometry;
    for (const name of ["instanceStart", "instanceEnd", "instanceDistanceStart", "instanceDistanceEnd"]) {
      for (const index of [0, 39, 40, 79]) expect(itemOf(lit.geometry.getAttribute(name), index)).toEqual(itemOf(under.getAttribute(name), index));
    }
    // The thin edges stay, with their own colors.
    expect(dashedOf(globe).every((line, index) => line === thin[index])).toBe(true);
    expect(itemOf(under.getAttribute("instanceColorStart"), 0)).toEqual(close(linear("#00ffcc")));
    // The area with a solid edge keeps the solid edge of the highlight. No area with a dash is in that list.
    const { highlighted } = partsOf(globe);
    expect(highlighted.visible).toBe(true);
    expect(highlighted.geometry.instanceCount).toBe(40);
    expect(highlighted.material.dashed).toBe(false);

    // The scale of the pattern follows the camera, as the scale of the thin edge.
    globe.step?.(frameOf(600, 4));
    expect(lit.material.dashScale).toBe(dashedLine(globe).material.dashScale);
    expect(lit.material.dashScale).not.toBe(1);

    // A different highlight makes a new object, and the globe releases the old object. The new object has the scale of the last picture.
    const released: string[] = [];
    lit.geometry.addEventListener("dispose", () => void released.push("geometry"));
    lit.material.addEventListener("dispose", () => void released.push("material"));
    globe.paint(theme, (record) => (record === "draft" ? 1 : 0));
    expect(released.sort()).toEqual(["geometry", "material"]);
    const [next] = litOf(globe);
    expect(litOf(globe)).toHaveLength(1);
    expect([next?.material.dashSize, next?.material.gapSize, next?.geometry.instanceCount]).toEqual([2, 3, 40]);
    expect(next?.material.dashScale).toBe(dashedLine(globe).material.dashScale);
    expect(partsOf(globe).highlighted.visible).toBe(false);

    // The test of the shown parts hides the edge of a highlight with its area.
    globe.show((part) => part.record !== "draft");
    expect(litOf(globe)).toHaveLength(0);
    globe.show(() => true);
    expect(litOf(globe)).toHaveLength(1);

    // The end of the highlight removes its edge and changes no thin edge. The filter made the thin edges again.
    const shown = dashedOf(globe);
    expect(shown).toHaveLength(2);
    globe.paint(theme, noHighlight);
    expect(litOf(globe)).toHaveLength(0);
    expect(dashedOf(globe).every((line, index) => line === shown[index])).toBe(true);
  });

  it("gives a dashed edge to the highlight of an area with a dash and no line color", () => {
    const globe = createGlobe({ areas: [test] });
    const bare: GlobeTheme = { ...theme, styles: { test: { fill: "#336644", dash: [6, 4] } } };
    globe.paint(bare, noHighlight);
    expect(partsOf(globe).dashed.children).toHaveLength(0);
    globe.paint(bare, () => 1);
    expect(dashedOf(globe)).toHaveLength(0);
    expect(litOf(globe).map((line) => [line.material.dashSize, line.material.gapSize, line.material.linewidth])).toEqual([[6, 4, 2.5]]);
    expect(partsOf(globe).highlighted.visible).toBe(false);
  });

  it("draws a solid edge for a dash that is not correct", () => {
    const wrong = [
      [0, 4],
      [6, 0],
      [-2, 4],
      [Number.NaN, 4],
      [6, Number.POSITIVE_INFINITY],
    ] as const;
    for (const dash of wrong) {
      const globe = createGlobe({ areas: [test] });
      globe.paint({ ...theme, styles: { test: { line: "#00ffcc", dash } } }, noHighlight);
      expect(dashedOf(globe)).toHaveLength(0);
      expect(partsOf(globe).edges.geometry.instanceCount).toBe(40);
    }
  });

  it("releases the objects of the dashed edges one time", () => {
    const globe = createGlobe({ areas: [test, draft] });
    // The test has a highlight, so the globe has two thin edges and one edge of a highlight.
    globe.paint(theme, (record) => (record === "test" ? 1 : 0));
    const released: string[] = [];
    [...dashedOf(globe), ...litOf(globe)].forEach((line, index) => {
      line.geometry.addEventListener("dispose", () => void released.push(`geometry ${String(index)}`));
      line.material.addEventListener("dispose", () => void released.push(`material ${String(index)}`));
    });
    globe.dispose();
    expect(released.sort()).toEqual(["geometry 0", "geometry 1", "geometry 2", "material 0", "material 1", "material 2"]);
    expect(partsOf(globe).dashed.children).toHaveLength(0);
  });
});

describe("pick", () => {
  const land = area("land", "land", square(0, 0, 10, 10));

  it("finds the area under the pointer", () => {
    const globe = createGlobe({ areas: [land] });
    globe.paint(theme, noHighlight);
    expect(globe.pick(rayTo({ lat: 5, lon: 5 }))).toEqual({ record: "land", value: "value of land" });
    expect(globe.pick(rayTo({ lat: 9.5, lon: 0.5 }))).toEqual({ record: "land", value: "value of land" });
    expect(globe.pick(rayTo({ lat: 5, lon: 12 }))).toBeUndefined();
    expect(globe.pick(rayTo({ lat: -1, lon: 5 }))).toBeUndefined();
  });

  it("finds an area on a globe of each radius", () => {
    const globe = createGlobe({ areas: [land], radius: 40 });
    globe.paint(theme, noHighlight);
    expect(globe.pick(rayTo({ lat: 5, lon: 5 }, { lat: 20, lon: -20 }, 40))?.record).toBe("land");
    expect(globe.pick(rayTo({ lat: 5, lon: 12 }, { lat: 20, lon: -20 }, 40))).toBeUndefined();
  });

  it("finds no area for a ray that does not find the Earth", () => {
    const globe = createGlobe({ areas: [land] });
    globe.paint(theme, noHighlight);
    expect(globe.pick(new Raycaster(new Vector3(0, 0, 4), new Vector3(0, 1, 0)))).toBeUndefined();
    expect(globe.pick(new Raycaster(new Vector3(0, 3, 4), new Vector3(0, 0, -1)))).toBeUndefined();
  });

  it("finds only the side of the Earth that the camera sees", () => {
    const globe = createGlobe({ areas: [area("far", "land", square(170, -10, 179, 10))] });
    globe.paint(theme, noHighlight);
    // This ray goes through the Earth to the area on the far side.
    expect(globe.pick(rayTo({ lat: 0, lon: 175 }))).toBeUndefined();
    expect(globe.pick(rayTo({ lat: 0, lon: 175 }, { lat: 0, lon: 150 }))?.record).toBe("far");
  });

  it("finds the last area of the list first", () => {
    const storm = area("storm", "warning", square(5, 5, 15, 15));
    const globe = createGlobe({ areas: [land, storm] });
    globe.paint(theme, noHighlight);
    expect(globe.pick(rayTo({ lat: 7, lon: 7 }))?.record).toBe("storm");
    expect(globe.pick(rayTo({ lat: 2, lon: 2 }))?.record).toBe("land");
    expect(globe.pick(rayTo({ lat: 12, lon: 12 }))?.record).toBe("storm");
  });

  it("finds the area below an area that the pointer does not find", () => {
    const globe = createGlobe({ areas: [land, area("shade", "warning", square(5, 5, 15, 15), false)] });
    globe.paint(theme, noHighlight);
    expect(globe.pick(rayTo({ lat: 7, lon: 7 }))?.record).toBe("land");
    expect(globe.pick(rayTo({ lat: 12, lon: 12 }))).toBeUndefined();
  });

  it("finds an area with only an edge, and no area of a kind with no color", () => {
    const globe = createGlobe({ areas: [area("zone", "outline", square(0, 0, 10, 10)), area("ghost", "nothing", square(20, 0, 30, 10))] });
    globe.paint(theme, noHighlight);
    expect(globe.pick(rayTo({ lat: 5, lon: 5 }))?.record).toBe("zone");
    expect(globe.pick(rayTo({ lat: 5, lon: 25 }))).toBeUndefined();
  });

  it("finds a hole of an area as no area", () => {
    const outer = square(0, 0, 12, 12);
    const hole = square(4, 4, 8, 8);
    const ring: Region = { type: "Polygon", coordinates: [...(outer.type === "Polygon" ? outer.coordinates : []), ...(hole.type === "Polygon" ? hole.coordinates : [])] };
    const globe = createGlobe({ areas: [area("ring", "land", ring)] });
    globe.paint(theme, noHighlight);
    expect(globe.pick(rayTo({ lat: 2, lon: 2 }))?.record).toBe("ring");
    expect(globe.pick(rayTo({ lat: 6, lon: 6 }))).toBeUndefined();
  });

  it("finds a point before an area, and the point nearest to the pointer", () => {
    const globe = createGlobe({ areas: [land], points: [point("south", "city", { lat: 5, lon: 5 }), point("north", "city", { lat: 6, lon: 5 })] });
    globe.paint(theme, noHighlight);
    globe.step?.(frameOf(600));
    expect(globe.pick(rayTo({ lat: 5.3, lon: 5 }))).toEqual({ record: "south", value: "value of south" });
    expect(globe.pick(rayTo({ lat: 5.7, lon: 5 }))?.record).toBe("north");
    // This place is 3 degrees from the nearest point: 18 pixels in a picture of 600 pixels. So the pointer finds the area.
    expect(globe.pick(rayTo({ lat: 9, lon: 5 }))?.record).toBe("land");
  });

  it("finds a point in the distance of its size, in the pixels of the picture", () => {
    const globe = createGlobe({ points: [point("city", "city", { lat: 0, lon: 0 }, { size: 20 })] });
    globe.paint(theme, noHighlight);
    // One degree at the middle of this picture is 6 pixels in a picture of 600 pixels, and 1.2 pixels in a picture of 120 pixels.
    // The pointer finds this point at 14 pixels or less: a half of its size, and a margin of 4 pixels.
    const beside = rayTo({ lat: 0, lon: 3 });
    expect(globe.step?.(frameOf(600))).toBe(false);
    expect(globe.pick(beside)).toBeUndefined();
    expect(globe.pick(rayTo({ lat: 0, lon: 1 }))?.record).toBe("city");
    globe.step?.(frameOf(120));
    expect(globe.pick(beside)?.record).toBe("city");
  });

  it("finds no point on the far side of the Earth, no point of a kind with no color, and no point that the pointer does not find", () => {
    const globe = createGlobe({
      areas: [land],
      points: [point("far", "city", { lat: 5, lon: 175 }), point("ghost", "nothing", { lat: 5, lon: 5 }), point("label", "city", { lat: 5, lon: 5 }, { pick: false })],
    });
    globe.paint(theme, noHighlight);
    globe.step?.(frameOf(600));
    expect(globe.pick(rayTo({ lat: 5, lon: 5 }))?.record).toBe("land");
    // The ray to the point on the far side finds the near side of the Earth first, at 3 degrees north and 3 degrees east.
    expect(globe.pick(rayTo({ lat: 5, lon: 175 }))?.record).toBe("land");
    expect(globe.pick(rayTo({ lat: 5, lon: 175 }, { lat: 0, lon: 150 }))?.record).toBe("far");
  });
});

describe("show", () => {
  const land = area("land", "land", square(0, 0, 10, 10));
  const storm = area("storm", "warning", square(5, 5, 15, 15));
  const city = point("city", "city", { lat: 2, lon: 2 });

  it("shows only the parts that the test accepts, and the pointer finds only them", () => {
    const globe = createGlobe({ areas: [land, storm], points: [city] });
    globe.paint(theme, noHighlight);
    globe.step?.(frameOf(600));
    const { fills, edges, dots } = partsOf(globe);
    const all = fills.geometry.drawRange.count;
    expect(edges.geometry.instanceCount).toBe(40);

    globe.show((part) => part.kind === "land");
    expect(fills.geometry.drawRange.count).toBeGreaterThan(0);
    expect(fills.geometry.drawRange.count).toBeLessThan(all);
    expect(edges.visible).toBe(false);
    expect(dots.geometry.getAttribute("size").getX(0)).toBe(0);
    expect(globe.pick(rayTo({ lat: 7, lon: 7 }))?.record).toBe("land");
    expect(globe.pick(rayTo({ lat: 12, lon: 12 }))).toBeUndefined();
    expect(globe.pick(rayTo({ lat: 2, lon: 2 }))?.record).toBe("land");

    globe.show(() => true);
    expect(fills.geometry.drawRange.count).toBe(all);
    expect(edges.geometry.instanceCount).toBe(40);
    expect(dots.geometry.getAttribute("size").getX(0)).toBe(9);
    expect(globe.pick(rayTo({ lat: 7, lon: 7 }))?.record).toBe("storm");
    expect(globe.pick(rayTo({ lat: 2, lon: 2 }))?.record).toBe("city");
  });

  it("draws the triangles of the shown areas only", () => {
    const globe = createGlobe({ areas: [land, storm] });
    globe.paint(theme, noHighlight);
    const { fills } = partsOf(globe);
    const index = fills.geometry.getIndex();
    const corners = fills.geometry.getAttribute("position").count;
    globe.show((part) => part.record === "storm");
    // The corners of the second area are after the corners of the first area. The two squares have the same count of corners.
    for (let at = 0; at < fills.geometry.drawRange.count; at++) expect(index?.getX(at)).toBeGreaterThanOrEqual(corners / 2);
    expect(fills.geometry.drawRange.count).toBe((index?.count ?? 0) / 2);
  });

  it("hides the edge of a record with a highlight that the test refuses", () => {
    const globe = createGlobe({ areas: [land, storm] });
    globe.paint(theme, () => 1);
    const { highlighted } = partsOf(globe);
    expect(highlighted.geometry.instanceCount).toBe(80);
    globe.show((part) => part.record === "land");
    expect(highlighted.geometry.instanceCount).toBe(40);
    globe.show(() => false);
    expect(highlighted.visible).toBe(false);
  });

  it("keeps the test for the first paint", () => {
    const globe = createGlobe({ areas: [land, storm] });
    globe.show((part) => part.record === "land");
    globe.paint(theme, noHighlight);
    expect(globe.pick(rayTo({ lat: 12, lon: 12 }))).toBeUndefined();
    expect(globe.pick(rayTo({ lat: 7, lon: 7 }))?.record).toBe("land");
  });
});

describe("placeAt", () => {
  it("gives the place on the Earth under the pointer", () => {
    const globe = createGlobe<string>({ radius: 2 });
    const place = globe.placeAt(rayTo({ lat: 37.5, lon: -122.25 }, { lat: 30, lon: -100 }, 2));
    expect(place?.lat).toBeCloseTo(37.5, 8);
    expect(place?.lon).toBeCloseTo(-122.25, 8);
  });

  it("gives undefined for a ray that does not find the Earth", () => {
    expect(createGlobe<string>().placeAt(new Raycaster(new Vector3(0, 3, 4), new Vector3(0, 0, -1)))).toBeUndefined();
  });
});

describe("dispose", () => {
  it("releases each geometry and each material one time", () => {
    const globe = createGlobe({ areas: [area("land", "land", square(0, 0, 10, 10))], points: [point("city", "city", { lat: 5, lon: 5 })] });
    globe.paint(theme, () => 1);
    const { ball, grid, fills, edges, shade, highlighted, dots } = partsOf(globe);
    const released: string[] = [];
    const watch = (name: string, object: Mesh | LineSegments2 | Points): void => {
      object.geometry.addEventListener("dispose", () => void released.push(`${name} geometry`));
      const { material } = object;
      if (!Array.isArray(material)) material.addEventListener("dispose", () => void released.push(`${name} material`));
    };
    watch("ball", ball);
    watch("grid", grid);
    watch("fills", fills);
    watch("edges", edges);
    watch("highlighted", highlighted);
    watch("dots", dots);
    // The shade uses the geometry of the ball.
    const shadeMaterial = shade.material;
    if (!Array.isArray(shadeMaterial)) shadeMaterial.addEventListener("dispose", () => void released.push("shade material"));
    globe.dispose();
    expect(released.sort()).toEqual(
      [
        "ball geometry",
        "ball material",
        "dots geometry",
        "dots material",
        "edges geometry",
        "edges material",
        "fills geometry",
        "fills material",
        "grid geometry",
        "grid material",
        "highlighted geometry",
        "highlighted material",
        "shade material",
      ].sort(),
    );
  });
});

describe("pointRadius", () => {
  it("gives a half of the dot and the ring around it", () => {
    // The ring is 1.5 pixels wide on each side of the dot.
    expect(pointRadius(8)).toBe(5.5);
    expect(pointRadius(0)).toBe(1.5);
  });
});
