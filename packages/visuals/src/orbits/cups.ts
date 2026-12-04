import type { Point3 } from "@mark1russell7/layout-contract";
import { Color, Group, InstancedMesh, LatheGeometry, Matrix4, MeshStandardMaterial, Quaternion, Vector2, Vector3, type Raycaster } from "three";
import type { Highlight } from "../highlight.ts";
import { approach } from "../motion.ts";
import type { StageContent, StageFrame, StagePick } from "../stage/stage.ts";
import { anchorFrame, countOf, GROW_TIME, ORBIT_ORDER, orbitExtent, sizeOf, type OrbitAnchor, type OrbitTheme } from "./anchor.ts";
import { nearestMark, ORBIT_PICK_RADIUS, pixelAngleOf } from "./pick.ts";
import { cupDrop, cupSeats, DROP_HEIGHT, dropEnd, seatDirection } from "./seats.ts";

/** The options of the cups of a ball. */
export interface CupOptions<P> {
  /** The anchors. The count of an anchor is the count of the cups that stand on it, in small rings. */
  readonly anchors: readonly OrbitAnchor<P>[];
  /** The radius of the ball. The cups stand on its surface. */
  readonly radius: number;
  /** The height of a cup, in the units of the stage. The default is 0.08 times the radius. */
  readonly size?: number;
}

/** The content of a stage for the cups of a ball. Start `refresh` of the stage after `setAnchors` and after `show`. */
export interface CupContent<P> extends StageContent<P, OrbitTheme> {
  /** This function changes the anchors. The new cups stand on the ball immediately. */
  setAnchors(anchors: readonly OrbitAnchor<P>[]): void;
  /** This function shows or hides the cups. Shown cups drop onto the ball one after the other, and hidden cups shrink. Hidden cups give no pick. */
  show(on: boolean): void;
}

/** The outline of a cup, from the middle of the foot to the middle of the bowl. Each point has its distance from the axis and its height. */
const CUP_OUTLINE: readonly (readonly [number, number])[] = [
  [0, 0],
  [0.28, 0],
  [0.28, 0.06],
  [0.08, 0.1],
  [0.06, 0.34],
  [0.12, 0.42],
  [0.3, 0.62],
  [0.36, 0.96],
  [0.31, 0.96],
  [0.25, 0.66],
  [0, 0.56],
];

/** The height of the outline of a cup. The geometry of a cup is 1 unit high. */
const CUP_OUTLINE_HEIGHT = 0.96;

/** A cup: its anchor, its direction from the center of the ball and its last place. */
interface Cup<P> {
  readonly anchor: OrbitAnchor<P>;
  readonly direction: Vector3;
  /** The turn that puts the axis `y` of the cup on its direction. */
  readonly base: Quaternion;
  center: Point3;
  /** The pick radius. It is 0 for a cup that does not show. */
  radius: number;
}

/**
 * This function makes the content of a stage for the cups of a ball: a small cup for each count of each anchor.
 *
 * - The center of the ball is the origin of the stage. With the globe of the entry `/globe` in one stack, give the radius of the globe.
 * - The cups are one instanced mesh. The record of a cup is the record of its anchor, and a pick gives the value of the anchor.
 * - A pick has a distance, so a stack finds the nearest record. The ball hides the cups behind it: they give no pick.
 * - The step gives true only while the cups drop or shrink. Cups at rest make no new picture.
 * - The function throws a `RangeError` for a radius, a size or a count that has no sense.
 */
export function createCups<P>(options: CupOptions<P>): CupContent<P> {
  const radius = sizeOf("radius of the ball", options.radius);
  const size = sizeOf("size of a cup", options.size ?? radius * 0.08);
  const geometry = new LatheGeometry(
    CUP_OUTLINE.map(([wide, high]) => new Vector2(wide, high / CUP_OUTLINE_HEIGHT)),
    24,
  );
  // The material is in the pass of the clear materials, so the cups come after the clear layers of a globe. It stays opaque.
  const material = new MeshStandardMaterial({ roughness: 0.3, metalness: 0.25, transparent: true });
  const group = new Group();
  let mesh: InstancedMesh<LatheGeometry, MeshStandardMaterial> | undefined;
  let room = 0;
  let cups: Cup<P>[] = [];
  let records: ReadonlySet<string> = new Set();

  let shown = true;
  /** The scale of all the cups, from 0 to 1. */
  let grow = 1;
  /** The time since the start of the drops, in seconds. Cups at rest have a time with no end. */
  let since = Infinity;
  /** This value is true when the places of the cups are not current. */
  let stale = false;
  let painted: OrbitTheme | undefined;
  let lit: ((record: string) => Highlight) | undefined;
  let pixelAngle = 0;

  const axis = new Vector3(0, 1, 0);
  const matrix = new Matrix4();
  const position = new Vector3();
  const scale = new Vector3();
  const color = new Color();

  /** This function puts each cup at its place for the time of the drops. */
  const place = (): void => {
    if (mesh === undefined) return;
    cups.forEach((cup, index) => {
      const drop = cupDrop(since, index, cups.length);
      const high = size * drop.scale * grow;
      const out = radius * (1 + drop.lift * DROP_HEIGHT);
      cup.radius = high / 2;
      cup.center = { x: cup.direction.x * (out + high / 2), y: cup.direction.y * (out + high / 2), z: cup.direction.z * (out + high / 2) };
      mesh?.setMatrixAt(index, matrix.compose(position.copy(cup.direction).multiplyScalar(out), cup.base, scale.set(high, high, high)));
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.visible = cups.length > 0 && grow > 0;
  };

  /** This function gives each cup its color, from the theme and the highlight of its record. */
  const recolor = (): void => {
    const theme = painted;
    if (mesh === undefined || theme === undefined) return;
    cups.forEach((cup, index) => {
      const level = lit?.(cup.anchor.record) ?? 0;
      mesh?.setColorAt(index, color.set(level === 2 ? theme.selected : level === 1 ? theme.hovered : theme.cup));
    });
    if (mesh.instanceColor !== null) mesh.instanceColor.needsUpdate = true;
  };

  /** This function makes the cups of a list of anchors. It throws before it changes the content. */
  const setAnchors = (anchors: readonly OrbitAnchor<P>[]): void => {
    const made: Cup<P>[] = [];
    const names = new Set<string>();
    for (const anchor of anchors) {
      const count = countOf(`count of the anchor ${anchor.record}`, anchor.count);
      const frame = anchorFrame(anchor.at);
      if (count === 0) continue;
      names.add(anchor.record);
      for (const seat of cupSeats(count, size)) {
        const toward = seatDirection(frame, seat, radius);
        const direction = new Vector3(toward.x, toward.y, toward.z);
        made.push({ anchor, direction, base: new Quaternion().setFromUnitVectors(axis, direction), center: toward, radius: 0 });
      }
    }
    cups = made;
    records = names;
    if (mesh === undefined || cups.length > room) {
      if (mesh !== undefined) {
        group.remove(mesh);
        mesh.dispose();
      }
      room = Math.max(cups.length, 1);
      mesh = new InstancedMesh(geometry, material, room);
      mesh.frustumCulled = false;
      mesh.renderOrder = ORBIT_ORDER;
      group.add(mesh);
    }
    mesh.count = cups.length;
    recolor();
    place();
  };

  setAnchors(options.anchors);
  return {
    objects: [group],
    extent: orbitExtent(radius, radius + size),
    has: (record) => records.has(record),
    pick(ray: Raycaster): StagePick<P> | undefined {
      if (!shown) return undefined;
      const found = nearestMark(ray.ray.origin, ray.ray.direction, cups, ORBIT_PICK_RADIUS * pixelAngle, radius);
      const anchor = found === undefined ? undefined : cups[found.index]?.anchor;
      return found === undefined || anchor === undefined ? undefined : { record: anchor.record, value: anchor.value, distance: found.distance };
    },
    paint(theme: OrbitTheme, highlight: (record: string) => Highlight): void {
      painted = theme;
      lit = highlight;
      recolor();
    },
    step(frame: StageFrame): boolean {
      pixelAngle = pixelAngleOf(frame.fieldOfView, frame.height);
      const goal = shown ? 1 : 0;
      if (frame.settle) {
        // Each change has no time: the cups have their full size, and they stand on the ball.
        grow = goal;
        since = Infinity;
        stale = true;
      } else {
        grow = approach(grow, goal, frame.seconds, GROW_TIME, 0.004);
        since += frame.seconds;
      }
      const moving = grow !== goal || (shown && since < dropEnd(cups.length));
      if (moving || stale) place();
      stale = moving;
      return moving;
    },
    setAnchors,
    show(on: boolean): void {
      if (on && !shown) {
        // The cups come back with a drop, not with a grow.
        since = 0;
        grow = 1;
      }
      shown = on;
      stale = true;
    },
    dispose(): void {
      geometry.dispose();
      material.dispose();
      mesh?.dispose();
    },
  };
}
