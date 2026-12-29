import { LinearFilter, MathUtils, PerspectiveCamera, RGBAFormat, SRGBColorSpace, UnsignedByteType, WebGLRenderTarget, type Scene as World, type Texture, type WebGLRenderer } from "three";
import type { Point3 } from "@mark1russell7/layout-contract";
import { innerPoint, type BubbleSpace } from "./fit.ts";
import { GLASS_MARGIN } from "./glass.ts";

/** The largest side of the picture of one bubble, and of the texture with all the pictures, in pixels. */
const TILE = 256;
const SHEET = 2048;

/** The camera that takes the picture of a bubble: it is at the eye of a person, and the outline of the ball fills its picture. */
export function setPictureCamera(camera: PerspectiveCamera, space: BubbleSpace, eye: Point3): void {
  const from = innerPoint(space, eye);
  const away = Math.hypot(from.x - space.inner.x, from.y - space.inner.y, from.z - space.inner.z);
  camera.position.set(from.x, from.y, from.z);
  camera.up.set(0, 1, 0);
  camera.lookAt(space.inner.x, space.inner.y, space.inner.z);
  // The tangent of the half angle of the ball. The picture has the margin of the glass around it.
  const tangent = space.radius / Math.sqrt(Math.max(away * away - space.radius * space.radius, 1e-12));
  camera.fov = 2 * MathUtils.radToDeg(Math.atan(tangent * GLASS_MARGIN));
  camera.aspect = 1;
  camera.near = Math.max((away - space.radius) * 0.9, away * 1e-4);
  camera.far = away + space.radius * 1.5;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}

/** One texture with a picture for each far bubble. */
export interface Pictures {
  /** The texture, or null before the first picture. */
  texture(): Texture | null;
  /** This function gives the part of the texture for the bubble with an index. */
  tile(index: number): readonly [x: number, y: number, width: number, height: number];
  /** This function makes the picture of the bubble with an index. The renderer has its earlier state after the call. */
  take(renderer: WebGLRenderer, index: number, world: World, camera: PerspectiveCamera): void;
  dispose(): void;
}

/** This function makes the texture for a count of bubbles. It uses no memory of the graphics card before the first picture. */
export function createPictures(count: number): Pictures {
  const columns = Math.max(Math.ceil(Math.sqrt(count)), 1);
  const rows = Math.max(Math.ceil(count / columns), 1);
  const side = Math.min(TILE, Math.floor(SHEET / columns));
  let target: WebGLRenderTarget | undefined;
  const make = (): WebGLRenderTarget => {
    const made = new WebGLRenderTarget(columns * side, rows * side, { format: RGBAFormat, type: UnsignedByteType, colorSpace: SRGBColorSpace, magFilter: LinearFilter, minFilter: LinearFilter, generateMipmaps: false, depthBuffer: true, stencilBuffer: false });
    made.scissorTest = true;
    return made;
  };
  return {
    texture: () => target?.texture ?? null,
    tile: (index) => [(index % columns) / columns, Math.floor(index / columns) / rows, 1 / columns, 1 / rows],
    take(renderer, index, world, camera): void {
      target ??= make();
      const left = (index % columns) * side;
      const low = Math.floor(index / columns) * side;
      target.viewport.set(left, low, side, side);
      target.scissor.set(left, low, side, side);
      const [before, clears] = [renderer.getRenderTarget(), renderer.autoClear];
      try {
        renderer.setRenderTarget(target);
        renderer.autoClear = true;
        renderer.render(world, camera);
      } finally {
        renderer.autoClear = clears;
        renderer.setRenderTarget(before);
      }
    },
    dispose(): void {
      target?.dispose();
      target = undefined;
    },
  };
}
