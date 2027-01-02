import { bboxCenter, bboxOfGeoJson, type LatLon } from "@mark1russell7/geo";
import type { StageView } from "@mark1russell7/visuals";
import { globePoint, globeView, pointRadius } from "@mark1russell7/visuals/globe";
import type { LabelSide, StageLabel } from "@mark1russell7/visuals/labels";
import { LEVELS, type QuakeRecord, type Version } from "./sample.ts";

/** The width of the dot of an earthquake of magnitude 4.5, in CSS pixels. */
const QUAKE_SIZE = 7;

/** The width that one unit of magnitude adds to the dot of an earthquake, in CSS pixels. */
const QUAKE_GROWTH = 4;

/**
 * The sides of the name of an area, in the sequence of the tries. The name is on the middle of its area when that place is free.
 * On a phone, the areas of Europe are near each other. Then a name goes next to the middle of its area.
 */
const AREA_SIDES: readonly LabelSide[] = ["center", "above", "below", "right", "left"];

/** The views of the globe, by the name of their button. Together they show the name of each area of the present. */
export const GLOBE_VIEWS = {
  atlantic: globeView({ lat: 30, lon: -38 }),
  indian: globeView({ lat: 8, lon: 92 }, 62),
  pacific: globeView({ lat: 6, lon: 158 }, 78),
} as const satisfies Readonly<Record<string, StageView>>;

/** This function gives the width of the dot of an earthquake, in CSS pixels. A larger earthquake has a larger dot. */
export function quakeSize(quake: QuakeRecord): number {
  return QUAKE_SIZE + Math.max(quake.magnitude - 4.5, 0) * QUAKE_GROWTH;
}

/** This function gives the place of the name of a version: the earthquake, or the middle of the box of the area. */
function placeOf(version: Version): LatLon | undefined {
  if (version.record.type === "quake") return version.record.at;
  const box = version.region === undefined ? undefined : bboxOfGeoJson(version.region);
  return box === undefined ? undefined : bboxCenter(box);
}

/**
 * This function gives the names on the globe: one label for each version of a record, with the version that it names.
 *
 * - The name of an earthquake is next to its dot. The name of a warning area is on its area, and it moves with the area of a storm.
 * - When two names have one place, an earthquake is before an area. Then the larger earthquake or the higher level is first.
 */
export function namesOf(versions: readonly Version[]): ReadonlyMap<StageLabel, Version> {
  const names = new Map<StageLabel, Version>();
  for (const version of versions) {
    const { record, kind } = version;
    const place = placeOf(version);
    if (place === undefined) continue;
    const name = { record: record.record, at: globePoint(place), text: record.place, kind };
    if (record.type === "quake") names.set({ ...name, rank: LEVELS.length + record.magnitude, clear: pointRadius(quakeSize(record)), sides: record.sides }, version);
    else names.set({ ...name, rank: LEVELS.findIndex((level) => level === kind), sides: AREA_SIDES }, version);
  }
  return names;
}
