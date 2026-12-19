import { seedOf } from "@mark1russell7/rigor-generators";
import { uniformDouble } from "@mark1russell7/rigor-testkit/arbitrary";
import { PerspectiveCamera } from "three";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { screenPoint } from "../screen.ts";
import { cameraPosition, FIELD_OF_VIEW, type Place } from "../view.ts";
import type { Point3, Rect } from "@mark1russell7/layout-contract";
import { floorMatrix } from "./matrix.ts";
import { placeFloorPanel } from "./place.ts";
import { floorCorners, floorView } from "./view.ts";

const RUNS = { seed: seedOf("floor/view"), numRuns: 200 } as const;
const UNIT = 0.03;

/** The matrices of a three.js camera at a place. */
function cameraAt(place: Place, aspect: number): { readonly view: readonly number[]; readonly projection: readonly number[] } {
  const camera = new PerspectiveCamera(FIELD_OF_VIEW, aspect, 0.1, 5000);
  const eye = cameraPosition(place.target, place, place.distance);
  camera.position.set(eye.x, eye.y, eye.z);
  camera.lookAt(place.target.x, place.target.y, place.target.z);
  camera.updateMatrixWorld();
  return { view: camera.matrixWorldInverse.elements, projection: camera.projectionMatrix.elements };
}

/** The point of the picture that a CSS matrix gives for a point of an element. */
function cssPoint(m: readonly number[], x: number, y: number): { readonly x: number; readonly y: number } {
  const at = (row: number): number => (m[row] ?? 0) * x + (m[4 + row] ?? 0) * y + (m[12 + row] ?? 0);
  return { x: at(0) / at(3), y: at(1) / at(3) };
}

const scene = fc.record({
  mark: fc.record({ x: uniformDouble({ min: -40, max: 40 }), y: uniformDouble({ min: -40, max: 40 }), w: uniformDouble({ min: 0.5, max: 12 }), h: uniformDouble({ min: 0.5, max: 12 }) }),
  tall: uniformDouble({ min: 0, max: 8 }),
  width: uniformDouble({ min: 240, max: 400 }),
  height: uniformDouble({ min: 80, max: 460 }),
  screen: fc.constantFrom({ width: 1280, height: 720, polar: 0.5, scale: 0.95 }, { width: 390, height: 640, polar: 0.18, scale: 1 }, { width: 800, height: 700, polar: 0.5, scale: 0.95 }),
  insets: fc.record({ top: fc.integer({ min: 0, max: 60 }), bottom: fc.integer({ min: 0, max: 110 }) }),
});

/** The corners of the mark: the rectangle on the floor, and the same rectangle at the height of the mark. */
const cornersOf = (mark: Rect, tall: number): Point3[] => [...floorCorners(mark, 0), ...floorCorners(mark, tall)];

describe("floorView", () => {
  it("shows all of the panel in the free part of the picture, with a large text", () => {
    fc.assert(
      fc.property(scene, ({ mark, tall, width, height, screen, insets }) => {
        const wide = screen.width === 390 ? 366 : width;
        const { box } = placeFloorPanel(mark, { width: wide * UNIT, height: height * UNIT });
        const aspect = screen.width / screen.height;
        const view = floorView({ mark: cornersOf(mark, tall), box, level: 0, unit: UNIT, height: screen.height, angles: { polar: screen.polar, azimuth: 0 }, scale: screen.scale, insets });
        const place = view({ extent: { center: { x: 0, y: 0, z: 0 }, corners: [] }, fieldOfView: FIELD_OF_VIEW, aspect });
        const { view: to, projection } = cameraAt(place, aspect);
        const corners = floorCorners(box, 0).map((corner) => screenPoint(corner, to, projection, screen.width, screen.height)!);
        for (const point of corners) {
          expect(point.x).toBeGreaterThanOrEqual(-0.01);
          expect(point.x).toBeLessThanOrEqual(screen.width + 0.01);
          expect(point.y).toBeGreaterThanOrEqual(insets.top - 0.01);
          expect(point.y).toBeLessThanOrEqual(screen.height - insets.bottom + 0.01);
        }
        // The width of the front edge in the picture, against its width in CSS pixels.
        expect((corners[2]!.x - corners[3]!.x) / wide).toBeGreaterThan(0.75);
      }),
      RUNS,
    );
  });

  it("gives a panel the width of a narrow picture", () => {
    const { box } = placeFloorPanel({ x: 0, y: 0, w: 10, h: 10 }, { width: 366 * UNIT, height: 300 * UNIT });
    const view = floorView({ mark: cornersOf({ x: 0, y: 0, w: 10, h: 10 }, 2), box, level: 0, unit: UNIT, height: 640, angles: { polar: 0.18, azimuth: 0 }, scale: 1 });
    const place = view({ extent: { center: { x: 0, y: 0, z: 0 }, corners: [] }, fieldOfView: FIELD_OF_VIEW, aspect: 390 / 640 });
    const { view: to, projection } = cameraAt(place, 390 / 640);
    const [left, right] = floorCorners(box, 0).map((corner) => screenPoint(corner, to, projection, 390, 640)!);
    expect((right!.x - left!.x) / 390).toBeGreaterThan(0.85);
    expect((right!.x - left!.x) / 390).toBeLessThanOrEqual(1);
  });

  it("shows the mark and its panel together when the text stays large", () => {
    const mark = { x: 0, y: 0, w: 4, h: 3 };
    const { box } = placeFloorPanel(mark, { width: 300 * UNIT, height: 160 * UNIT });
    const view = floorView({ mark: cornersOf(mark, 1), box, level: 0, unit: UNIT, height: 720, angles: { polar: 0.5, azimuth: 0 }, scale: 0.95 });
    const place = view({ extent: { center: { x: 0, y: 0, z: 0 }, corners: [] }, fieldOfView: FIELD_OF_VIEW, aspect: 16 / 9 });
    const { view: to, projection } = cameraAt(place, 16 / 9);
    for (const corner of cornersOf(mark, 1)) {
      const point = screenPoint(corner, to, projection, 1280, 720)!;
      expect(point.y).toBeGreaterThanOrEqual(0);
      expect(point.y).toBeLessThanOrEqual(720);
    }
  });
});

describe("floorMatrix", () => {
  it("draws each point of the element where the camera sees that point of the floor", () => {
    fc.assert(
      fc.property(scene, uniformDouble({ min: 0, max: 1 }), uniformDouble({ min: 0, max: 1 }), uniformDouble({ min: 0.05, max: 1.3 }), uniformDouble({ min: -3, max: 3 }), uniformDouble({ min: -2, max: 2 }), ({ mark, width, height, screen }, u, v, polar, azimuth, level) => {
        const box = { x: mark.x, y: mark.y, w: width * UNIT, h: height * UNIT };
        const aspect = screen.width / screen.height;
        const { view, projection } = cameraAt({ target: { x: mark.x, y: level, z: mark.y }, polar, azimuth, distance: 60 }, aspect);
        const matrix = floorMatrix(box, level, UNIT, view, projection, screen.width, screen.height)!;
        const want = screenPoint({ x: box.x + u * box.w, y: level, z: box.y + v * box.h }, view, projection, screen.width, screen.height)!;
        const got = cssPoint(matrix, u * width, v * height);
        expect(got.x).toBeCloseTo(want.x, 4);
        expect(got.y).toBeCloseTo(want.y, 4);
      }),
      RUNS,
    );
  });

  it("gives no matrix for a panel with a corner behind the camera", () => {
    const { view, projection } = cameraAt({ target: { x: 0, y: 0, z: 0 }, polar: 1.4, azimuth: 0, distance: 10 }, 1);
    expect(floorMatrix({ x: -1, y: 0, w: 2, h: 30 }, 0, UNIT, view, projection, 400, 400)).toBeUndefined();
  });

  it("gives no matrix for a panel in front of the camera but nearer than the near plane", () => {
    // The eye is 0.05 above the floor and the near plane is 0.1 away: each corner has a positive depth, and no corner is in view.
    const { view, projection } = cameraAt({ target: { x: 0, y: 0, z: 0 }, polar: 0.05, azimuth: 0, distance: 0.05 }, 1);
    expect(floorMatrix({ x: -0.1, y: -0.1, w: 0.2, h: 0.2 }, 0, UNIT, view, projection, 400, 400)).toBeUndefined();
    // The same panel at a distance of 10 gets a matrix.
    const far = cameraAt({ target: { x: 0, y: 0, z: 0 }, polar: 0.05, azimuth: 0, distance: 10 }, 1);
    expect(floorMatrix({ x: -0.1, y: -0.1, w: 0.2, h: 0.2 }, 0, UNIT, far.view, far.projection, 400, 400)).toBeDefined();
  });
});
