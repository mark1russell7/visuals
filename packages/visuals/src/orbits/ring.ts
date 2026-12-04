import type { Point3 } from "@mark1russell7/layout-contract";
import { easeInOut } from "../motion.ts";
import type { AnchorFrame } from "./anchor.ts";

/** The default count of satellites on one ring. */
export const PER_RING = 7;

/** The time that a satellite takes to land, in seconds. */
export const LAND_TIME = 1.1;

/** The time from the start of a land to the start of its flash ring, in seconds. */
export const FLASH_START = 0.9;

/** The time that a flash ring shows, in seconds. */
export const FLASH_TIME = 0.9;

/** The time from the start of a land to the end of its flash ring, in seconds. After it, the land has no motion. */
export const LAND_END: number = FLASH_START + FLASH_TIME;

/** The scale of a satellite that landed. A satellite in orbit has the scale 1. */
export const LANDED_SCALE = 1.3;

/** The seat of a satellite above its anchor: its ring, and its angle on the ring at the time 0, in radians. */
export interface SatelliteSeat {
  /** The ring of the satellite. Ring 0 is the lowest ring. */
  readonly ring: number;
  readonly phase: number;
}

/** The sizes of the satellites of a ball: the radius of the ball, the edge of a satellite and the count on one ring. */
export interface SatelliteSizes {
  readonly radius: number;
  readonly size: number;
  readonly perRing: number;
}

/** The land of a satellite: the time since its start in seconds, and the count of satellites that landed on the anchor before it. */
export interface SatelliteLand {
  readonly since: number;
  readonly order: number;
}

/** The place of a satellite at one time. */
export interface SatellitePlace {
  readonly center: Point3;
  /** The turn of the satellite about the direction `up` of its anchor, in radians. */
  readonly angle: number;
  readonly scale: number;
}

/**
 * This function gives the seat of satellite `index` of an anchor. The satellites of one ring have equal angles between them.
 * Each next ring starts at a different angle, so the rings do not make lines.
 */
export function satelliteSeat(index: number, perRing: number = PER_RING): SatelliteSeat {
  const ring = Math.floor(index / perRing);
  return { ring, phase: ((index % perRing) / perRing) * 2 * Math.PI + ring * 0.45 };
}

/** This function gives the height of a ring above the surface of a ball of `radius`. Each next ring is higher. */
export function ringHeight(ring: number, radius: number): number {
  return radius * (0.162 + 0.046 * ring);
}

/**
 * This function gives the radius of a ring: the distance of its satellites from the line through the center of the ball and the anchor.
 * Each next ring is wider. The lowest ring has room for each of its satellites.
 */
export function ringReach(ring: number, sizes: SatelliteSizes): number {
  const room = (sizes.perRing * sizes.size * 1.6) / (2 * Math.PI);
  return Math.max(sizes.radius * 0.081, room) + sizes.radius * 0.027 * ring;
}

/** This function gives the speed of a ring, in radians for each second. A higher ring is slower, and each next ring turns the other way. */
export function ringSpeed(ring: number): number {
  return Math.max(0.2, 1 - 0.13 * ring) * (ring % 2 === 0 ? 1 : -1);
}

/** This function gives the height of the center of a satellite that landed. The satellites that land on one anchor make a stack. */
export function landedHeight(order: number, sizes: SatelliteSizes): number {
  return sizes.radius * 0.004 + sizes.size * LANDED_SCALE * (order + 0.5);
}

/** This function gives the highest point of the satellites of an anchor with `count` satellites, as a distance from the center of the ball. */
export function satelliteReach(count: number, sizes: SatelliteSizes): number {
  const rings = Math.ceil(count / sizes.perRing);
  const orbit = rings > 0 ? Math.hypot(sizes.radius + ringHeight(rings - 1, sizes.radius), ringReach(rings - 1, sizes)) : sizes.radius;
  return Math.max(orbit, sizes.radius + landedHeight(Math.max(count - 1, 0), sizes)) + sizes.size * LANDED_SCALE;
}

/**
 * This function gives the place of a satellite at the time `seconds`.
 *
 * A satellite in orbit goes around the line through the center of the ball and its anchor, on the ring of its seat.
 * A satellite with a `land` goes down to its anchor in `LAND_TIME`. It grows to `LANDED_SCALE`, and it stops its turn at the end.
 */
export function satellitePlace(frame: AnchorFrame, seat: SatelliteSeat, seconds: number, sizes: SatelliteSizes, land?: SatelliteLand): SatellitePlace {
  const part = land === undefined ? 0 : easeInOut(land.since / LAND_TIME);
  // A satellite that landed keeps the angle of the end of its land.
  const time = land === undefined ? seconds : seconds - Math.max(land.since - LAND_TIME, 0);
  const angle = seat.phase + time * ringSpeed(seat.ring);
  const orbit = ringHeight(seat.ring, sizes.radius);
  const height = land === undefined ? orbit : orbit + (landedHeight(land.order, sizes) - orbit) * part;
  const reach = ringReach(seat.ring, sizes) * (1 - part);
  const out = sizes.radius + height;
  const east = Math.cos(angle) * reach;
  const north = Math.sin(angle) * reach;
  return {
    center: {
      x: frame.up.x * out + frame.east.x * east + frame.north.x * north,
      y: frame.up.y * out + frame.east.y * east + frame.north.y * north,
      z: frame.up.z * out + frame.east.z * east + frame.north.z * north,
    },
    angle,
    scale: 1 + (LANDED_SCALE - 1) * part,
  };
}

/**
 * This function gives the flash ring of a land at the time `since` after its start, in seconds.
 * The ring grows and becomes clear. The function gives `undefined` before the flash and after it.
 */
export function flashAt(since: number): { readonly scale: number; readonly opacity: number } | undefined {
  const part = (since - FLASH_START) / FLASH_TIME;
  if (!(part > 0 && part < 1)) return undefined;
  return { scale: 1 + 4 * FLASH_TIME * part, opacity: 1 - part };
}
