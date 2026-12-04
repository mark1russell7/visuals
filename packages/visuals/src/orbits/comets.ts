import { Color, Group, InstancedMesh, Matrix4, MeshBasicMaterial, SphereGeometry } from "three";
import { approach, lessMotion } from "../motion.ts";
import type { StageContent, StageFrame } from "../stage/stage.ts";
import { GROW_TIME, ORBIT_ORDER, orbitExtent, sizeOf, type OrbitTheme } from "./anchor.ts";
import { cometPath, cometReach, tailBalls, tailScale, TAIL_STEP } from "./path.ts";

/** The options of the comets of a ball. */
export interface CometOptions {
  /** The radius of the ball. The comets go on tilted circles around it. */
  readonly radius: number;
  /** The length of the tail of each comet, from 0 to 1: one comet for each value. */
  readonly tails: readonly number[];
  /** The radius of the head of a comet. The default is 0.035 times the radius of the ball. */
  readonly size?: number;
}

/** The content of a stage for the comets of a ball. A comet has no record, so it gives no pick. Start `refresh` of the stage after `setTails` and after `show`. */
export interface CometContent extends StageContent<never, OrbitTheme> {
  /** This function changes the comets: one comet for each length of a tail. */
  setTails(tails: readonly number[]): void;
  /** This function shows or hides the comets with a short grow or shrink. */
  show(on: boolean): void;
}

/** This function gives the count of the balls of each comet. It throws a `RangeError` for a tail that is not a number. */
function ballsOf(tails: readonly number[]): readonly number[] {
  return tails.map((tail, index) => {
    if (!Number.isFinite(tail)) throw new RangeError(`The tail of comet ${index} is ${tail}. It is a number from 0 to 1.`);
    return tailBalls(tail);
  });
}

/**
 * This function makes the content of a stage for the comets of a ball: each comet is a head with a tail of smaller balls.
 *
 * - The center of the ball is the origin of the stage. With the globe of the entry `/globe` in one stack, give the radius of the globe.
 * - The balls are one instanced mesh with no light. The colors of the comets are the colors `trail` of the theme, in turn.
 * - The place of a comet comes from `cometPath`. The step gives true while the comets show.
 * - For a person who asks for less motion, each comet stays at its first place with its tail.
 * - The function throws a `RangeError` for a radius, a size or a tail that has no sense.
 */
export function createComets(options: CometOptions): CometContent {
  const radius = sizeOf("radius of the ball", options.radius);
  const size = sizeOf("size of a comet", options.size ?? radius * 0.035);
  let balls = ballsOf(options.tails);

  const geometry = new SphereGeometry(1, 10, 8);
  // The material is in the pass of the clear materials, so the comets come after the clear layers of a globe. It stays opaque.
  const material = new MeshBasicMaterial({ transparent: true });
  const group = new Group();
  let mesh: InstancedMesh<SphereGeometry, MeshBasicMaterial> | undefined;
  let room = 0;

  /** The time of the content, in seconds. It does not change for a person who asks for less motion. */
  let clock = 0;
  let shown = true;
  /** The scale of all the comets, from 0 to 1. */
  let grow = 1;
  let painted: OrbitTheme | undefined;
  const matrix = new Matrix4();
  const color = new Color();

  /** This function puts each ball at its place for the time of the clock. */
  const place = (): void => {
    if (mesh === undefined) return;
    let at = 0;
    balls.forEach((count, comet) => {
      for (let ball = 0; ball < count; ball += 1) {
        const point = cometPath(comet, clock - ball * TAIL_STEP, radius);
        const wide = size * tailScale(ball, count) * grow;
        mesh?.setMatrixAt(at, matrix.makeScale(wide, wide, wide).setPosition(point.x, point.y, point.z));
        at += 1;
      }
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.visible = at > 0 && grow > 0;
  };

  /** This function gives each ball the color of its comet. */
  const recolor = (): void => {
    const theme = painted;
    if (mesh === undefined || theme === undefined) return;
    let at = 0;
    balls.forEach((count, comet) => {
      color.set(theme.trail[comet % Math.max(theme.trail.length, 1)] ?? theme.satellite);
      for (let ball = 0; ball < count; ball += 1) {
        mesh?.setColorAt(at, color);
        at += 1;
      }
    });
    if (mesh.instanceColor !== null) mesh.instanceColor.needsUpdate = true;
  };

  /** This function makes the mesh for the count of the balls. A mesh with room for them stays. */
  const build = (): void => {
    const total = balls.reduce((sum, count) => sum + count, 0);
    if (mesh === undefined || total > room) {
      if (mesh !== undefined) {
        group.remove(mesh);
        mesh.dispose();
      }
      room = Math.max(total, 1);
      mesh = new InstancedMesh(geometry, material, room);
      mesh.frustumCulled = false;
      mesh.renderOrder = ORBIT_ORDER;
      group.add(mesh);
    }
    mesh.count = total;
    recolor();
    place();
  };

  build();
  return {
    objects: [group],
    extent: orbitExtent(radius, cometReach(radius) + size),
    has: () => false,
    pick: () => undefined,
    paint(theme: OrbitTheme): void {
      painted = theme;
      recolor();
    },
    step(frame: StageFrame): boolean {
      const goal = shown ? 1 : 0;
      if (frame.settle || lessMotion()) {
        grow = goal;
      } else {
        clock += frame.seconds;
        grow = approach(grow, goal, frame.seconds, GROW_TIME, 0.004);
      }
      place();
      if (lessMotion()) return false;
      // Hidden comets do not move.
      return grow !== goal || (grow > 0 && balls.length > 0);
    },
    setTails(tails: readonly number[]): void {
      balls = ballsOf(tails);
      build();
    },
    show(on: boolean): void {
      shown = on;
    },
    dispose(): void {
      geometry.dispose();
      material.dispose();
      mesh?.dispose();
    },
  };
}
