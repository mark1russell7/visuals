import { densify, locatePoint, type LatLon, type Polygon } from "@mark1russell7/geo";
import type { Point3 } from "@mark1russell7/layout-contract";
import fc from "fast-check";
import { PerspectiveCamera, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import type { StageView } from "../extent.ts";
import { cameraPosition, viewAxes } from "../view.ts";
import { shadeOpacity } from "./defaults.ts";
import { globeExtent, globePoint, globeView } from "./space.ts";
import { drawGlobeStill, type GlobeStillColors, type GlobeStillOptions } from "./still.ts";

const colors: GlobeStillColors = {
  ball: "#ecece8",
  grid: "#e2e2dd",
  shade: "#b9b9b2",
  styles: { land: { fill: "#dcdcd6", line: "#e2e2dd" }, sea: { fill: "#c9c9c2", opacity: 0.5 }, dashed: { line: "#52524c", dash: [4, 2] } },
  other: { fill: "#b6b6ae" },
};

/** The options of the globe of the site: a narrow angle, a wide picture and no grid, so a test sees only its areas. */
const base: GlobeStillOptions = { fieldOfView: 18, aspect: 2.3, grid: 0 };

/** This function makes a region with four corners, and a hole when `hole` is given. */
const box = (west: number, south: number, east: number, north: number, hole?: readonly [number, number, number, number]): Polygon => {
  const ring = (w: number, s: number, e: number, n: number): [number, number][] => [
    [w, s],
    [e, s],
    [e, n],
    [w, n],
    [w, s],
  ];
  // A hole goes clockwise, as the GeoJSON rule says.
  const rings = hole === undefined ? [ring(west, south, east, north)] : [ring(west, south, east, north), ring(...hole).reverse()];
  return { type: "Polygon", coordinates: rings };
};

/** The camera of a stage for a view: the same camera that `createStage` makes. */
const stageCamera = (view: StageView, options: GlobeStillOptions, width: number, height: number) => {
  const place = view({ extent: globeExtent(), fieldOfView: options.fieldOfView, aspect: width / height });
  const camera = new PerspectiveCamera(options.fieldOfView, width / height, 0.05, 1000);
  const eye = cameraPosition(place.target, place, place.distance);
  camera.position.set(eye.x, eye.y, eye.z);
  camera.lookAt(new Vector3(place.target.x, place.target.y, place.target.z));
  camera.updateMatrixWorld();
  const project = (point: Point3): [number, number] => {
    const ndc = new Vector3(point.x, point.y, point.z).project(camera);
    return [((ndc.x + 1) / 2) * width, ((1 - ndc.y) / 2) * height];
  };
  return { place, project, back: viewAxes(place).back, horizon: 1 / place.distance };
};

/** This function gives the `d` of each path of a class of a still. */
const pathsOf = (svg: string, name: string): string[] => [...svg.matchAll(new RegExp(`<path class="${name}" d="([^"]*)"`, "gu"))].map((match) => match[1] ?? "");

/** The circle of the ball in a still: its middle and its radius. */
const circleOf = (svg: string): { readonly cx: number; readonly cy: number; readonly r: number } => {
  const match = /<circle class="b" cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)"/u.exec(svg);
  return { cx: Number(match?.[1]), cy: Number(match?.[2]), r: Number(match?.[3]) };
};

/**
 * This function reads the closed paths of the `d` of a still.
 * A still writes the commands `M`, `L`, `Z` and `A` on the circle of the ball.
 * Each arc becomes 16 points, so a test can locate a point against the path.
 */
const loopsOf = (d: string, circle: { readonly cx: number; readonly cy: number; readonly r: number }): [number, number][][] => {
  const loops: [number, number][][] = [];
  let loop: [number, number][] = [];
  const angle = ([x, y]: readonly [number, number]): number => Math.atan2(circle.cy - y, x - circle.cx);
  for (const [, command = "", rest = ""] of d.matchAll(/([MLAZ])([^MLAZ]*)/gu)) {
    const numbers = rest.trim() === "" ? [] : rest.trim().split(" ").map(Number);
    if (command === "M") {
      loop = [[numbers[0] ?? 0, numbers[1] ?? 0]];
      loops.push(loop);
    } else if (command === "L") {
      loop.push([numbers[0] ?? 0, numbers[1] ?? 0]);
    } else if (command === "A") {
      const from = loop[loop.length - 1] ?? [0, 0];
      const to: [number, number] = [numbers[5] ?? 0, numbers[6] ?? 0];
      // The sweep 0 is counterclockwise on the screen, so the angle goes up.
      const turn = numbers[4] === 0 ? 1 : -1;
      let sweep = (turn * (angle(to) - angle(from))) % (2 * Math.PI);
      if (sweep < 0) sweep += 2 * Math.PI;
      expect(sweep).toBeLessThanOrEqual(Math.PI / 2 + 1e-3);
      for (let part = 1; part <= 16; part++) {
        const at = angle(from) + (turn * sweep * part) / 16;
        loop.push([circle.cx + circle.r * Math.cos(at), circle.cy - circle.r * Math.sin(at)]);
      }
    }
  }
  return loops;
};

/** This function tells if a point of the picture is in the paths, with the even-odd rule. An affine map keeps the answer, so the plane test of geo locates it. */
const inPaths = (loops: readonly (readonly [number, number])[][], point: readonly [number, number], size: number): boolean => {
  const toPlace = ([x, y]: readonly [number, number]): [number, number] => [(x / size) * 100 - 50, 50 - (y / size) * 100];
  const [lon, lat] = toPlace(point);
  let inside = false;
  for (const loop of loops) {
    const ring = [...loop.map(toPlace), toPlace(loop[0] ?? [0, 0])];
    const polygon: Polygon = { type: "Polygon", coordinates: [ring] };
    if (locatePoint({ lat, lon }, polygon) === "inside") inside = !inside;
  }
  return inside;
};

describe("drawGlobeStill", () => {
  it("draws the ball where the camera of a stage sees it", () => {
    const view = globeView({ lat: 22, lon: 0 }, 90, 1.5);
    const still = drawGlobeStill([], view, colors, base);
    const [, , width, height] = still.viewBox;
    const { project, back, horizon } = stageCamera(view, base, width, height);
    const circle = circleOf(still.svg);
    expect(circle.cx).toBeCloseTo(width / 2, 1);
    expect(circle.cy).toBeCloseTo(height / 2, 1);
    // A point of the horizon: its cosine from the point below the camera is the horizon.
    const side = viewAxes({ polar: Math.acos(back.y), azimuth: Math.atan2(back.x, back.z) }).right;
    const sine = Math.sqrt(1 - horizon * horizon);
    const [x, y] = project({ x: back.x * horizon + side.x * sine, y: back.y * horizon + side.y * sine, z: back.z * horizon + side.z * sine });
    expect(Math.hypot(x - circle.cx, y - circle.cy)).toBeCloseTo(circle.r, 1);
  });

  it("draws each corner of an area in sight where the camera of a stage sees it", () => {
    const view = globeView({ lat: 22, lon: 30 }, 90, 1.5);
    const region = box(10, 0, 50, 30);
    const options = { ...base, step: 1 };
    const still = drawGlobeStill([{ region, kind: "land" }], view, colors, options);
    const [, , width, height] = still.viewBox;
    const { project } = stageCamera(view, options, width, height);
    const [d = ""] = pathsOf(still.svg, "f0");
    const [first] = loopsOf(d, circleOf(still.svg));
    // The ring has its corners and the points of `densify` with a step of 1 degree, in the sequence of the ring.
    expect(first).toHaveLength(2 * 40 + 2 * 30);
    for (const [index, [lon, lat]] of [
      [0, [10, 0]],
      [40, [50, 0]],
      [70, [50, 30]],
      [110, [10, 30]],
    ] as const) {
      const [x, y] = project(globePoint({ lat, lon }));
      expect(first?.[index]?.[0]).toBeCloseTo(x, 1);
      expect(first?.[index]?.[1]).toBeCloseTo(y, 1);
    }
    expect(d).not.toContain("A");
  });

  it("draws no area on the far side of the ball", () => {
    const still = drawGlobeStill([{ region: box(160, -10, 179, 10), kind: "land" }], globeView({ lat: 0, lon: 0 }), colors, base);
    expect(pathsOf(still.svg, "f0")).toEqual([]);
    expect(still.paths).toBe(0);
  });

  it("fills all of the ball for a ring behind the horizon around the point below the camera", () => {
    const still = drawGlobeStill([{ region: box(-179, -89, 179, 89), kind: "sea" }], globeView({ lat: 0, lon: 0 }, 90, 1.5), colors, base);
    const [d = ""] = pathsOf(still.svg, "f0");
    expect(d.match(/A/gu)).toHaveLength(4);
    expect(d).not.toContain("L");
    expect(still.svg).toContain("fill-opacity:0.5");
  });

  it("cuts an area at the horizon and closes it along the outline of the ball", () => {
    const view = globeView({ lat: 0, lon: 0 }, 90, 1.5);
    const region = box(60, -10, 120, 10);
    const still = drawGlobeStill([{ region, kind: "land" }], view, colors, { ...base, step: 1 });
    const [d = ""] = pathsOf(still.svg, "f0");
    const circle = circleOf(still.svg);
    expect(d).toContain("A");
    for (const loop of loopsOf(d, circle)) for (const [x, y] of loop) expect(Math.hypot(x - circle.cx, y - circle.cy)).toBeLessThanOrEqual(circle.r + 0.1);
    // Each point of the path inside the rim is a point of the ring in sight, and each point of the ring in sight is in the path.
    const [, , width, height] = still.viewBox;
    const { project, back, horizon } = stageCamera(view, base, width, height);
    const inner = ([x, y]: readonly [number, number]): boolean => circle.r - Math.hypot(x - circle.cx, y - circle.cy) > 0.3;
    const drawn = [...d.matchAll(/[ML]([\d.]+) ([\d.]+)/gu)].map((match): [number, number] => [Number(match[1]), Number(match[2])]).filter(inner);
    const ring = densify({ type: "LineString", coordinates: region.coordinates[0] ?? [] }, 1).coordinates.slice(0, -1);
    const seen = ring
      .map(([lon = 0, lat = 0]) => globePoint({ lat, lon }))
      .filter((u) => u.x * back.x + u.y * back.y + u.z * back.z > horizon)
      .map(project)
      .filter(inner);
    expect(seen.length).toBeGreaterThan(20);
    expect(drawn).toHaveLength(seen.length);
    for (const [x, y] of seen) expect(drawn.some(([px, py]) => Math.hypot(px - x, py - y) < 0.15)).toBe(true);
  });

  it("fills a polygon with a hole by the even-odd rule", () => {
    const still = drawGlobeStill([{ region: box(-20, -20, 20, 20, [-5, -5, 5, 5]), kind: "land" }], globeView({ lat: 0, lon: 0 }), colors, base);
    const [d = ""] = pathsOf(still.svg, "f0");
    expect(d.match(/Z/gu)).toHaveLength(2);
    expect(still.svg).toContain("fill-rule:evenodd");
  });

  it("fills each place of an area in sight, and no place out of the area, as the camera of a stage sees it", () => {
    const anyCase = fc.record({
      lat: fc.double({ min: -40, max: 40, noNaN: true }),
      lon: fc.double({ min: -180, max: 180, noNaN: true }),
      west: fc.double({ min: -175, max: 40, noNaN: true }),
      south: fc.double({ min: -75, max: 30, noNaN: true }),
      wide: fc.double({ min: 6, max: 130, noNaN: true }),
      tall: fc.double({ min: 6, max: 44, noNaN: true }),
      hole: fc.boolean(),
      aspect: fc.double({ min: 0.5, max: 2.5, noNaN: true }),
      seed: fc.integer({ min: 0, max: 1_000_000 }),
    });
    fc.assert(
      fc.property(anyCase, ({ lat, lon, west, south, wide, tall, hole, aspect, seed }) => {
        const east = west + wide;
        const north = south + tall;
        const inner = [west + wide / 3, south + tall / 3, east - wide / 3, north - tall / 3] as const;
        const region = box(west, south, east, north, hole ? inner : undefined);
        const options = { ...base, aspect };
        const view = globeView({ lat, lon }, 90, 1.5);
        const still = drawGlobeStill([{ region, kind: "land" }], view, colors, options);
        const [, , width, height] = still.viewBox;
        const { project, back, horizon } = stageCamera(view, options, width, height);
        const loops = loopsOf(pathsOf(still.svg, "f0")[0] ?? "", circleOf(still.svg));
        const edges = hole ? [west, east, inner[0], inner[2]] : [west, east];
        const parallels = hole ? [south, north, inner[1], inner[3]] : [south, north];
        let random = seed;
        const next = (): number => {
          random = (random * 1_103_515_245 + 12_345) % 2_147_483_648;
          return random / 2_147_483_648;
        };
        for (let sample = 0; sample < 60; sample++) {
          const place: LatLon = { lat: south - 5 + next() * (tall + 10), lon: west - 5 + next() * (wide + 10) };
          const u = globePoint(place);
          // A place near an edge or near the horizon depends on the rounding of the picture, so the test skips it.
          if (u.x * back.x + u.y * back.y + u.z * back.z < horizon + 0.05) continue;
          if (edges.some((edge) => Math.abs(place.lon - edge) < 1) || parallels.some((edge) => Math.abs(place.lat - edge) < 1)) continue;
          const expected = locatePoint(place, region) === "inside";
          expect(inPaths(loops, project(u), Math.max(width, height)), `${place.lat} ${place.lon}`).toBe(expected);
        }
      }),
      { numRuns: 60 },
    );
  });

  it("keeps each line of the default step within 1/2000 of the height from the line of a fine step", () => {
    /** This function gives the points of each line of the grid and of the edges. These lines have no arcs. */
    const linesOf = (svg: string): [number, number][][] =>
      [...svg.matchAll(/<path class="(?:g|e\d+)" d="([^"]*)"/gu)].flatMap((match) =>
        (match[1] ?? "")
          .split("M")
          .filter((line) => line !== "")
          .map((line) => line.split("L").map((point): [number, number] => {
            const [x = 0, y = 0] = point.split(" ").map(Number);
            return [x, y];
          })),
      );
    const toSegment = ([px, py]: readonly [number, number], [ax, ay]: readonly [number, number], [bx, by]: readonly [number, number]): number => {
      const dx = bx - ax;
      const dy = by - ay;
      const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
      return Math.hypot(px - ax - t * dx, py - ay - t * dy);
    };
    const corner = fc.tuple(fc.double({ min: -50, max: 50, noNaN: true }), fc.double({ min: -50, max: 50, noNaN: true }));
    fc.assert(
      fc.property(
        fc.record({
          lat: fc.double({ min: -60, max: 60, noNaN: true }),
          lon: fc.double({ min: -180, max: 180, noNaN: true }),
          cap: fc.double({ min: 30, max: 90, noNaN: true }),
          margin: fc.double({ min: 1.1, max: 2, noNaN: true }),
          aspect: fc.double({ min: 0.5, max: 2.5, noNaN: true }),
          corners: fc.tuple(corner, corner, corner),
        }),
        ({ lat, lon, cap, margin, aspect, corners }) => {
          // A triangle has slanted edges. They bend more on the ball than the edges of a box.
          const ring = [...corners, corners[0]].map(([east, north]): [number, number] => [lon + east, Math.max(-85, Math.min(85, lat + north))]);
          const areas = [{ region: { type: "Polygon", coordinates: [ring] } as Polygon, kind: "land" }];
          const view = globeView({ lat, lon }, cap, margin);
          const options = { ...base, aspect, grid: 30 };
          const fine = linesOf(drawGlobeStill(areas, view, colors, { ...options, step: 0.5 }).svg);
          const still = drawGlobeStill(areas, view, colors, options);
          const segments = linesOf(still.svg).flatMap((line) => line.slice(1).map((point, index) => [line[index] ?? point, point] as const));
          const circle = circleOf(still.svg);
          let worst = 0;
          for (const line of fine) {
            for (const point of line) {
              // A line can come over the horizon between two points of the default step. That part hugs the rim, so the test skips the last half unit at the rim.
              if (Math.hypot(point[0] - circle.cx, point[1] - circle.cy) > circle.r - 0.5) continue;
              let nearest = Number.POSITIVE_INFINITY;
              for (const [a, b] of segments) nearest = Math.min(nearest, toSegment(point, a, b));
              worst = Math.max(worst, nearest);
            }
          }
          // Each coordinate has one decimal, so each of the two pictures adds up to 0.07 to the distance.
          expect(worst).toBeLessThanOrEqual(still.viewBox[3] / 2000 + 0.15);
        },
      ),
      { numRuns: 25, seed: 124 },
    );
  });

  it("draws a lighter picture with the default step than with a step of 1 degree", () => {
    const view = globeView({ lat: 22, lon: 0 }, 90, 1.5);
    const areas = [10, 20, 30, 40].map((east) => ({ region: box(east, 0, east + 8, 30), kind: "land" }));
    const options = { ...base, grid: 15 };
    const light = drawGlobeStill(areas, view, colors, options);
    const fine = drawGlobeStill(areas, view, colors, { ...options, step: 1 });
    expect(light.paths).toBe(fine.paths);
    expect(light.svg.length).toBeLessThan(fine.svg.length / 2);
  });

  it("draws the grid below the areas and the edges above them, each line in sight", () => {
    const view = globeView({ lat: 22, lon: 0 });
    const areas = [
      { region: box(-30, 0, 30, 30), kind: "land" },
      { region: box(-20, 5, 20, 25), kind: "dashed" },
    ];
    const still = drawGlobeStill(areas, view, colors, { ...base, grid: 30 });
    const order = [...still.svg.matchAll(/<path class="(\w+)"/gu)].map((match) => match[1]);
    expect(order).toEqual(["g", "f0", "e0", "e1"]);
    expect(still.paths).toBe(4);
    expect(still.svg).toContain(".e1{stroke:#52524c;fill:none;stroke-width:1.25");
    expect(still.svg).toContain("stroke-dasharray:4 2");
    expect(still.svg).toContain("vector-effect:non-scaling-stroke");
    const circle = circleOf(still.svg);
    for (const loop of loopsOf(pathsOf(still.svg, "g")[0] ?? "", circle)) {
      for (const [x, y] of loop) expect(Math.hypot(x - circle.cx, y - circle.cy)).toBeLessThanOrEqual(circle.r + 0.1);
    }
  });

  it("puts the shade of the globe of a stage at the rim: none at the middle and all of its strength at the outline", () => {
    const still = drawGlobeStill([], globeView({ lat: 0, lon: 0 }), colors, base);
    const stops = [...still.svg.matchAll(/offset="([\d.]+)" stop-opacity="([\d.]+)"/gu)].map((match) => [Number(match[1]), Number(match[2])]);
    expect(stops[0]).toEqual([0, 0]);
    expect(stops[stops.length - 1]).toEqual([1, shadeOpacity(0.4, 0)]);
    for (let index = 1; index < stops.length; index++) expect(stops[index]?.[1]).toBeGreaterThanOrEqual(stops[index - 1]?.[1] ?? 0);
    expect(drawGlobeStill([], globeView({ lat: 0, lon: 0 }), colors, { ...base, shade: 0 }).svg).not.toContain("radialGradient");
  });

  it("keeps the colors of the theme in its style only, and refuses a color that is not safe in CSS", () => {
    const still = drawGlobeStill([{ region: box(-30, 0, 30, 30), kind: "land" }], globeView({ lat: 22, lon: 0 }), colors, base);
    expect(still.svg).toContain(".b{fill:#ecece8}");
    expect(still.svg).toContain(".h{stop-color:#b9b9b2}");
    expect(still.svg).not.toContain("prefers-color-scheme");
    // Only the style element holds a color. The shade circle names its gradient with url(#id), and that is not a color.
    expect(still.svg.replace(/<style>.*<\/style>/u, "")).not.toMatch(/#[\da-f]{3,8}(?![\w-])/iu);
    expect(() => drawGlobeStill([], globeView({ lat: 0, lon: 0 }), { ...colors, ball: "red}</style>" }, base)).toThrow(RangeError);
    expect(() => drawGlobeStill([], globeView({ lat: 0, lon: 0 }), { ...colors, shade: "a&b" }, base)).toThrow(RangeError);
    expect(() => drawGlobeStill([], globeView({ lat: 0, lon: 0 }), { ...colors, ball: "red/*" }, base)).toThrow(RangeError);
  });

  it("gives a picture with a whole width and the height of the options", () => {
    expect(drawGlobeStill([], globeView({ lat: 0, lon: 0 }), colors, base).viewBox).toEqual([0, 0, 2300, 1000]);
    expect(drawGlobeStill([], globeView({ lat: 0, lon: 0 }), colors, { ...base, aspect: 1 / 3, height: 600 }).viewBox).toEqual([0, 0, 200, 600]);
  });

  it("refuses options that make no picture, a view that does not look at the center and a camera in the ball", () => {
    const view = globeView({ lat: 0, lon: 0 });
    expect(() => drawGlobeStill([], view, colors, { ...base, height: 0 })).toThrow(RangeError);
    expect(() => drawGlobeStill([], view, colors, { ...base, fieldOfView: 180 })).toThrow(RangeError);
    expect(() => drawGlobeStill([], view, colors, { ...base, aspect: Number.NaN })).toThrow(RangeError);
    expect(() => drawGlobeStill([], view, colors, { ...base, id: "a b" })).toThrow(RangeError);
    expect(() => drawGlobeStill([], () => ({ target: { x: 1, y: 0, z: 0 }, polar: 1, azimuth: 0, distance: 5 }), colors, base)).toThrow(RangeError);
    expect(() => drawGlobeStill([], () => ({ target: { x: 0, y: 0, z: 0 }, polar: 1, azimuth: 0, distance: 0.5 }), colors, base)).toThrow(RangeError);
  });
});
