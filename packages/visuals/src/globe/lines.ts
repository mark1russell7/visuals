import { densify, type Position, type Region } from "@mark1russell7/geo";

/**
 * The lines of a globe: the edges of a region and the grid of meridians and parallels. Each line is a list of longitudes and latitudes.
 * This module imports no three.js, so a still of a globe uses it.
 */

/** The largest distance of a longitude from 180 degrees, or of a latitude from 90 degrees, that is on the antimeridian or on a pole. */
const ON_LINE = 1e-9;

/** A range of latitudes of an edge on the antimeridian. */
interface Cut {
  readonly low: number;
  readonly high: number;
}

/** This function gives 1 for a longitude of 180 degrees east, -1 for 180 degrees west, and 0 for each other longitude. */
function sideOf(position: Position): number {
  if (Math.abs(position[0] - 180) <= ON_LINE) return 1;
  return Math.abs(position[0] + 180) <= ON_LINE ? -1 : 0;
}

/** This function gives 1 for the north pole, -1 for the south pole, and 0 for each other latitude. */
function poleOf(position: Position): number {
  if (position[1] >= 90 - ON_LINE) return 1;
  return position[1] <= -90 + ON_LINE ? -1 : 0;
}

/**
 * This function gives the edges of a region as lines, for the outline that a person sees. Each line is a list of longitudes and latitudes, in degrees:
 * two numbers for each point.
 *
 * `step` is the largest step of a line in longitude or latitude, in degrees. The points are the points of `densify`, so they are corners of `regionSurface`.
 * An edge that is only a cut gets no line. A cut is an edge along a pole, or an edge on the antimeridian with an edge of the region on its other side.
 */
export function regionEdges(region: Region, step: number): Float64Array[] {
  const polygons = region.type === "Polygon" ? [region.coordinates] : region.coordinates;
  const east: Cut[] = [];
  const west: Cut[] = [];
  for (const polygon of polygons) {
    for (const ring of polygon) {
      for (let index = 0; index + 1 < ring.length; index++) {
        const from = ring[index];
        const to = ring[index + 1];
        if (from === undefined || to === undefined) continue;
        const side = sideOf(from);
        if (side === 0 || side !== sideOf(to)) continue;
        (side > 0 ? east : west).push({ low: Math.min(from[1], to[1]), high: Math.max(from[1], to[1]) });
      }
    }
  }
  const isCut = (from: Position, to: Position): boolean => {
    const pole = poleOf(from);
    if (pole !== 0 && pole === poleOf(to)) return true;
    const side = sideOf(from);
    if (side === 0 || side !== sideOf(to)) return false;
    const low = Math.min(from[1], to[1]);
    const high = Math.max(from[1], to[1]);
    return (side > 0 ? west : east).some((cut) => Math.min(cut.high, high) > Math.max(cut.low, low));
  };
  const lines: Float64Array[] = [];
  const add = (run: readonly Position[]): void => {
    if (run.length < 2) return;
    const dense = densify({ type: "LineString", coordinates: [...run] }, step).coordinates;
    const line = new Float64Array(dense.length * 2);
    dense.forEach((position, index) => {
      line[index * 2] = position[0];
      line[index * 2 + 1] = position[1];
    });
    lines.push(line);
  };
  for (const polygon of polygons) {
    for (const ring of polygon) {
      const count = ring.length - 1;
      if (count < 1) continue;
      const cut: boolean[] = [];
      for (let index = 0; index < count; index++) {
        const from = ring[index];
        const to = ring[index + 1];
        cut.push(from === undefined || to === undefined || isCut(from, to));
      }
      const first = cut.indexOf(true);
      if (first < 0) {
        add(ring);
        continue;
      }
      // The walk starts after a cut and goes one time around the ring. So it ends at that cut, and each run of edges is complete.
      let run: Position[] = [];
      for (let steps = 1; steps <= count; steps++) {
        const edge = (first + steps) % count;
        const from = ring[edge];
        const to = ring[edge + 1];
        if (cut[edge] === true || from === undefined || to === undefined) {
          add(run);
          run = [];
          continue;
        }
        if (run.length === 0) run.push(from);
        run.push(to);
      }
    }
  }
  return lines;
}

/**
 * This function gives the lines of a grid of meridians and parallels. Each line is a list of longitudes and latitudes, in degrees: two numbers for each point.
 *
 * `spacing` is the angle between two lines, in degrees, and `step` is the largest step of a line. A spacing of 0 or less gives no lines.
 * The meridians at each 90 degrees go to the poles. The other meridians stop one spacing before each pole, so the poles stay clear.
 */
export function gridLines(spacing: number, step: number): Float64Array[] {
  if (!(spacing > 0) || !(step > 0) || !Number.isFinite(spacing)) return [];
  const lines: Float64Array[] = [];
  const add = (fromLon: number, fromLat: number, toLon: number, toLat: number): void => {
    const parts = Math.max(Math.ceil(Math.max(Math.abs(toLon - fromLon), Math.abs(toLat - fromLat)) / step), 1);
    const line = new Float64Array((parts + 1) * 2);
    for (let part = 0; part <= parts; part++) {
      line[part * 2] = fromLon + ((toLon - fromLon) * part) / parts;
      line[part * 2 + 1] = fromLat + ((toLat - fromLat) * part) / parts;
    }
    lines.push(line);
  };
  const top = (Math.ceil(90 / spacing) - 1) * spacing;
  for (let index = 0; index * spacing < 360 - ON_LINE; index++) {
    const lon = -180 + index * spacing;
    const quarter = Math.abs(lon / 90 - Math.round(lon / 90)) <= ON_LINE;
    const end = quarter ? 90 : top;
    if (end > 0) add(lon, -end, lon, end);
  }
  for (let lat = -top; lat <= top + ON_LINE; lat += spacing) add(-180, lat, 180, lat);
  return lines;
}
