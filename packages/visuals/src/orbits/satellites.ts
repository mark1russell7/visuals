import type { Point3 } from "@mark1russell7/layout-contract";
import { BoxGeometry, Color, DoubleSide, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, Quaternion, RingGeometry, Vector3, type Raycaster } from "three";
import type { Highlight } from "../highlight.ts";
import { approach, lessMotion } from "../motion.ts";
import type { StageContent, StageFrame, StagePick } from "../stage/stage.ts";
import { anchorFrame, countOf, GROW_TIME, ORBIT_ORDER, orbitExtent, sizeOf, type AnchorFrame, type OrbitAnchor, type OrbitTheme } from "./anchor.ts";
import { nearestMark, ORBIT_PICK_RADIUS, pixelAngleOf } from "./pick.ts";
import { flashAt, LAND_END, PER_RING, satellitePlace, satelliteReach, satelliteSeat, type SatelliteSeat, type SatelliteSizes } from "./ring.ts";

/** The options of the satellites of a ball. */
export interface SatelliteOptions<P> {
  readonly anchors: readonly OrbitAnchor<P>[];
  /** The radius of the ball. The satellites circle above its surface. */
  readonly radius: number;
  /** The edge of a satellite cube, in the units of the stage. The default is 0.035 times the radius. */
  readonly size?: number;
  /** The count of satellites on one ring above an anchor. The default is 7. Each next ring is higher and wider. */
  readonly perRing?: number;
}

/** The content of a stage for the satellites of a ball. Start `refresh` of the stage after `land` and after `show`. */
export interface SatelliteContent<P> extends StageContent<P, OrbitTheme> {
  /** This function brings 1 satellite of the record down to its anchor, with a flash ring. It gives false when the record has no satellite in orbit. */
  land(record: string): boolean;
  /** This function shows or hides the satellites with a short grow or shrink. Hidden satellites give no pick. */
  show(on: boolean): void;
}

/** A satellite: its anchor, its seat, its land and its last place. */
interface Satellite<P> {
  readonly anchor: OrbitAnchor<P>;
  /** The index of the anchor in the list of the options. */
  readonly slot: number;
  readonly frame: AnchorFrame;
  readonly seat: SatelliteSeat;
  readonly up: Vector3;
  /** The turn that puts the axis `y` of the cube on the direction `up` of the anchor. */
  readonly base: Quaternion;
  /** The time of the start of the land on the clock of the content, or `undefined` for a satellite in orbit. */
  landAt: number | undefined;
  /** The count of satellites that landed on the anchor before this satellite. */
  order: number;
  center: Point3;
  /** The pick radius. It is 0 for a satellite that does not show. */
  radius: number;
}

/**
 * This function makes the content of a stage for the satellites of a ball: small cubes that circle above the anchors.
 *
 * - The center of the ball is the origin of the stage. With the globe of the entry `/globe` in one stack, give the radius of the globe.
 * - The cubes are one instanced mesh. The record of a satellite is the record of its anchor, and a pick gives the value of the anchor.
 * - A pick has a distance, so a stack finds the nearest record. The ball hides the satellites behind it: they give no pick.
 * - The step gives true while a satellite moves. For a person who asks for less motion, the satellites stay at their first places.
 * - The function throws a `RangeError` for a radius, a size or a count that has no sense.
 */
export function createSatellites<P>(options: SatelliteOptions<P>): SatelliteContent<P> {
  const radius = sizeOf("radius of the ball", options.radius);
  const sizes: SatelliteSizes = {
    radius,
    size: sizeOf("size of a satellite", options.size ?? radius * 0.035),
    perRing: countOf("count of satellites on one ring", options.perRing ?? PER_RING, 1),
  };
  const satellites: Satellite<P>[] = [];
  const records = new Set<string>();
  /** The count of satellites that landed on each anchor. */
  const landed: number[] = [];
  let reach = radius;
  const axis = new Vector3(0, 1, 0);
  options.anchors.forEach((anchor, slot) => {
    const count = countOf(`count of the anchor ${anchor.record}`, anchor.count);
    const frame = anchorFrame(anchor.at);
    landed.push(0);
    if (count === 0) return;
    records.add(anchor.record);
    reach = Math.max(reach, satelliteReach(count, sizes));
    const up = new Vector3(frame.up.x, frame.up.y, frame.up.z);
    const base = new Quaternion().setFromUnitVectors(axis, up);
    for (let index = 0; index < count; index += 1) {
      satellites.push({ anchor, slot, frame, seat: satelliteSeat(index, sizes.perRing), up, base, landAt: undefined, order: 0, center: frame.up, radius: 0 });
    }
  });

  const geometry = new BoxGeometry(1, 1, 1);
  // The material is in the pass of the clear materials, so the cubes come after the clear layers of a globe. It stays opaque.
  const material = new MeshStandardMaterial({ roughness: 0.4, metalness: 0, transparent: true });
  const mesh = new InstancedMesh(geometry, material, Math.max(satellites.length, 1));
  mesh.count = satellites.length;
  mesh.frustumCulled = false;
  mesh.renderOrder = ORBIT_ORDER;
  const flashGeometry = new RingGeometry(radius * 0.054, radius * 0.076, 32);
  const flashMaterial = new MeshBasicMaterial({ transparent: true, opacity: 0, side: DoubleSide, depthWrite: false });
  const flash = new Mesh(flashGeometry, flashMaterial);
  flash.visible = false;
  flash.renderOrder = ORBIT_ORDER + 1;

  /** The time of the content, in seconds. It does not change for a person who asks for less motion. */
  let clock = 0;
  let shown = true;
  /** The scale of all the satellites, from 0 to 1. */
  let grow = 1;
  /** The satellite of the newest land. Its flash ring shows. */
  let newest: Satellite<P> | undefined;
  let painted: OrbitTheme | undefined;
  let levels: readonly Highlight[] = [];
  let pixelAngle = 0;

  const matrix = new Matrix4();
  const position = new Vector3();
  const scale = new Vector3();
  const turn = new Quaternion();
  const front = new Vector3(0, 0, 1);
  const color = new Color();

  /** This function puts each satellite and the flash ring at its place for the time of the clock. */
  const place = (): void => {
    satellites.forEach((satellite, index) => {
      const land = satellite.landAt === undefined ? undefined : { since: clock - satellite.landAt, order: satellite.order };
      const at = satellitePlace(satellite.frame, satellite.seat, clock, sizes, land);
      const edge = sizes.size * at.scale * grow;
      satellite.center = at.center;
      // The radius of the ball around a cube is 0.87 times its edge.
      satellite.radius = edge * 0.87;
      turn.setFromAxisAngle(satellite.up, at.angle).multiply(satellite.base);
      mesh.setMatrixAt(index, matrix.compose(position.set(at.center.x, at.center.y, at.center.z), turn, scale.set(edge, edge, edge)));
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.visible = satellites.length > 0 && grow > 0;
    const lit = newest?.landAt === undefined ? undefined : flashAt(clock - newest.landAt);
    flash.visible = lit !== undefined && newest !== undefined && grow > 0;
    if (lit === undefined || newest === undefined) return;
    flash.position.copy(newest.up).multiplyScalar(radius * 1.054);
    flash.quaternion.setFromUnitVectors(front, newest.up);
    flash.scale.setScalar(lit.scale * grow);
    flashMaterial.opacity = lit.opacity;
  };

  /** This function gives each satellite its color, from the theme, the highlight of its record and its land. */
  const recolor = (): void => {
    const theme = painted;
    if (theme === undefined) return;
    satellites.forEach((satellite, index) => {
      const level = levels[satellite.slot] ?? 0;
      const rest = satellite.landAt === undefined ? theme.satellite : theme.landed;
      mesh.setColorAt(index, color.set(level === 2 ? theme.selected : level === 1 ? theme.hovered : rest));
    });
    if (mesh.instanceColor !== null) mesh.instanceColor.needsUpdate = true;
    flashMaterial.color.set(theme.landed);
  };

  place();
  return {
    objects: [mesh, flash],
    extent: orbitExtent(radius, reach),
    has: (record) => records.has(record),
    pick(ray: Raycaster): StagePick<P> | undefined {
      if (!shown) return undefined;
      const found = nearestMark(ray.ray.origin, ray.ray.direction, satellites, ORBIT_PICK_RADIUS * pixelAngle, radius);
      const anchor = found === undefined ? undefined : satellites[found.index]?.anchor;
      return found === undefined || anchor === undefined ? undefined : { record: anchor.record, value: anchor.value, distance: found.distance };
    },
    paint(theme: OrbitTheme, highlight: (record: string) => Highlight): void {
      painted = theme;
      levels = options.anchors.map((anchor) => highlight(anchor.record));
      recolor();
    },
    step(frame: StageFrame): boolean {
      pixelAngle = pixelAngleOf(frame.fieldOfView, frame.height);
      const goal = shown ? 1 : 0;
      if (frame.settle || lessMotion()) {
        // Each change has no time: the satellites have their full size, and each land is at its end.
        grow = goal;
        for (const satellite of satellites) if (satellite.landAt !== undefined) satellite.landAt = Math.min(satellite.landAt, clock - LAND_END);
      } else {
        clock += frame.seconds;
        grow = approach(grow, goal, frame.seconds, GROW_TIME, 0.004);
      }
      place();
      if (lessMotion()) return false;
      if (grow !== goal) return true;
      // Hidden satellites do not move. Shown satellites move while one of them is in orbit, or while a land continues.
      return grow > 0 && satellites.some((satellite) => satellite.landAt === undefined || clock - satellite.landAt < LAND_END);
    },
    land(record: string): boolean {
      // The last satellite of the record that is in orbit lands: it is on the highest ring.
      for (let index = satellites.length - 1; index >= 0; index -= 1) {
        const satellite = satellites[index];
        if (satellite === undefined || satellite.anchor.record !== record || satellite.landAt !== undefined) continue;
        satellite.landAt = clock;
        satellite.order = landed[satellite.slot] ?? 0;
        landed[satellite.slot] = satellite.order + 1;
        newest = satellite;
        recolor();
        return true;
      }
      return false;
    },
    show(on: boolean): void {
      shown = on;
    },
    dispose(): void {
      geometry.dispose();
      material.dispose();
      mesh.dispose();
      flashGeometry.dispose();
      flashMaterial.dispose();
    },
  };
}
