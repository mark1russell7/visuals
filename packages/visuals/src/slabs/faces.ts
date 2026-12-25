import { viewAxes, type ViewAngles } from "../view.ts";

/** A point of a flat picture. The y axis goes down. */
export type FlatPoint = readonly [number, number];

/** The three faces of a solid that the camera of a still sees. */
export interface FlatFaces {
  readonly top: readonly FlatPoint[];
  readonly south: readonly FlatPoint[];
  readonly side: readonly FlatPoint[];
}

/** The camera of a still: an orthographic camera above the ground, on the south side of the scene. */
export interface FlatCamera {
  /** This value is true for a camera on the east side. The faces `side` are then the east faces, or else the west faces. */
  readonly east: boolean;
  /** This function gives the point on the picture of a point of the scene: x to the east, y up and z to the south. */
  project(x: number, y: number, z: number): FlatPoint;
  /** This function gives the nearness of a point to the camera, for the order of the paint. */
  near(x: number, y: number, z: number): number;
  /** This function gives the faces of an upright solid: its corner on the ground, its width, its depth and its two heights. */
  faces(x: number, z: number, w: number, d: number, y0: number, y1: number): FlatFaces;
}

/** This function gives the camera of a still at `angles`. It is the one home of the projection of the stills of upright solids. */
export function flatCamera(angles: ViewAngles): FlatCamera {
  const { right, up, back } = viewAxes(angles);
  const project = (x: number, y: number, z: number): FlatPoint => [x * right.x + y * right.y + z * right.z, -(x * up.x + y * up.y + z * up.z)];
  const east = back.x >= 0;
  return {
    east,
    project,
    near: (x, y, z) => x * back.x + y * back.y + z * back.z,
    faces(x, z, w, d, y0, y1) {
      const sx = east ? x + w : x;
      return {
        top: [project(x, y1, z), project(x + w, y1, z), project(x + w, y1, z + d), project(x, y1, z + d)],
        south: [project(x, y1, z + d), project(x + w, y1, z + d), project(x + w, y0, z + d), project(x, y0, z + d)],
        side: [project(sx, y1, z), project(sx, y1, z + d), project(sx, y0, z + d), project(sx, y0, z)],
      };
    },
  };
}
