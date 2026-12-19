import { seedOf } from "@mark1russell7/rigor-generators";
import { uniformDouble } from "@mark1russell7/rigor-testkit/arbitrary";
import fc from "fast-check";
import { PerspectiveCamera } from "three";
import { describe, expect, it } from "vitest";
import { screenPoint } from "../screen.ts";
import { FLOOR_FAR, isFloorFar } from "./far.ts";
import { floorMatrix } from "./matrix.ts";

const RUNS = { seed: seedOf("floor/far"), numRuns: 300 } as const;
const UNIT = 0.03;
const PICTURE = { width: 1280, height: 720 } as const;

/** A panel with its center at the origin, and a camera that looks at it from a distance with a tilt. */
interface Scene {
  readonly width: number;
  readonly height: number;
  readonly tilt: number;
  readonly turn: number;
}

/** This function gives the scale of the panel in the picture, and the matrix of the panel. */
function look({ width, height, tilt, turn }: Scene, distance: number) {
  const camera = new PerspectiveCamera(32, PICTURE.width / PICTURE.height, 0.1, 5000);
  camera.position.set(Math.sin(tilt) * Math.sin(turn) * distance, Math.cos(tilt) * distance, Math.sin(tilt) * Math.cos(turn) * distance);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  const view = camera.matrixWorldInverse.elements;
  const projection = camera.projectionMatrix.elements;
  const box = { x: (-width / 2) * UNIT, y: (-height / 2) * UNIT, w: width * UNIT, h: height * UNIT };
  const matrix = floorMatrix(box, 0, UNIT, view, projection, PICTURE.width, PICTURE.height)!;
  const [top, bottom] = [box.y, box.y + box.h].map((z) => screenPoint({ x: 0, y: 0, z }, view, projection, PICTURE.width, PICTURE.height)!);
  return { matrix, seen: Math.hypot(bottom!.x - top!.x, bottom!.y - top!.y) };
}

const scene = fc.record({ width: fc.integer({ min: 100, max: 600 }), height: fc.integer({ min: 40, max: 600 }), tilt: uniformDouble({ min: 0.05, max: 1.2 }), turn: uniformDouble({ min: -1.1, max: 1.1 }) });
const distance = uniformDouble({ min: 30, max: 900 });

describe("isFloorFar", () => {
  it("compares the height of the panel in the picture with the limit, for each camera", () => {
    fc.assert(
      fc.property(scene, distance, fc.integer({ min: 0, max: 400 }), (one, away, least) => {
        const { matrix, seen } = look(one, away);
        fc.pre(Math.abs(seen - least) > 1e-6 && Math.abs(seen - one.height * 0.6) > 1e-6);
        expect(isFloorFar(matrix, one.width, one.height, least)).toBe(seen < least && seen < one.height * 0.6);
      }),
      RUNS,
    );
  });

  it("does not show the content again when the camera goes farther", () => {
    fc.assert(
      fc.property(scene, distance, uniformDouble({ min: 1, max: 5 }), (one, away, more) => {
        const far = (at: number): boolean => isFloorFar(look(one, at).matrix, one.width, one.height, FLOOR_FAR);
        if (far(away)) expect(far(away * more)).toBe(true);
      }),
      RUNS,
    );
  });

  it("keeps the content of a short panel that has readable text", () => {
    const short = { width: 340, height: 60, tilt: 0.05, turn: 0 };
    const { matrix, seen } = look(short, 40);
    expect(seen).toBeLessThan(FLOOR_FAR);
    expect(isFloorFar(matrix, 340, 60, FLOOR_FAR)).toBe(false);
  });

  it("has no far panel with the limit 0", () => {
    expect(isFloorFar(look({ width: 340, height: 200, tilt: 0.5, turn: 0 }, 900).matrix, 340, 200, 0)).toBe(false);
  });
});
