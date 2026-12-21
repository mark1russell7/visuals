/** The models of the globe, of the still globe and of the orbits. They need no browser and no three.js. */
import { rewind, ringWinding, type LatLon, type Position, type Region } from "@mark1russell7/geo";
import { FIELD_OF_VIEW } from "../view.ts";
import type { StageView } from "../extent.ts";
import { GLOBE_DEFAULTS } from "../globe/defaults.ts";
import { globePlace, globePoint, globeView } from "../globe/space.ts";
import { drawGlobeStill, type GlobeStillPoint } from "../globe/still.ts";
import { levelRank, type Level } from "../marks/levels.ts";
import { rowFault } from "./marks-model.ts";
import { LAND, SCENE_PALETTES } from "./palette.ts";
import { amountIn, itemOf, keyIn, LEVEL_WORDS, levelIn, numberIn, placeIn, rowsBy, textIn } from "./row-values.ts";
import type { SceneFault, SceneRead, SceneRow } from "./rows.ts";
import type { SceneShape } from "./shapes.ts";
import { recordName, type SceneItem, type SceneLook, type SceneModel, type SceneProps } from "./shell.ts";

/** The props of the globe, of the still globe and of the orbits. */
export interface GlobeSceneProps extends SceneProps {
  /** The place in the middle of the picture, in degrees. The default is the middle of the records. */
  readonly center?: LatLon | undefined;
  /** This value is false for a picture with no names. The default is true. */
  readonly names?: boolean | undefined;
}

/** An area of a globe scene. */
export interface GlobeSceneArea {
  readonly record: string;
  readonly region: Region;
  readonly kind: string;
}

/** A point of a globe scene. */
export interface GlobeScenePoint {
  readonly record: string;
  readonly place: LatLon;
  readonly kind: string;
  readonly size: number;
  readonly label: string;
  /** The rank of the level. A name with a higher rank stays when two names cannot be in the picture together. */
  readonly rank: number;
}

/** The model of a globe scene. */
export interface GlobeModel {
  readonly areas: readonly GlobeSceneArea[];
  readonly points: readonly GlobeScenePoint[];
  /** The view that shows the records. */
  readonly home: StageView;
}

/** The smallest and the largest cap of the Earth in the first view, in degrees. */
const CAP = { least: 12, most: 90 } as const;

/** This function gives the view that shows a list of places: the middle of the places, and a cap that has each of them. */
export function viewOfPlaces(places: readonly LatLon[], center: LatLon | undefined): StageView {
  const units = places.map((place) => globePoint(place));
  const middle = center ?? middleOf(places);
  const at = globePoint(middle);
  const far = Math.max(0, ...units.map((unit) => Math.acos(Math.min(Math.max(unit.x * at.x + unit.y * at.y + unit.z * at.z, -1), 1)))) * (180 / Math.PI);
  return globeView(middle, Math.min(Math.max(far * 1.2, CAP.least), CAP.most));
}

/** This function closes a ring of corners. It gives `undefined` for a ring with no surface. */
function ringOf(corners: readonly SceneRow[]): Position[] | undefined {
  const ring = corners.map((row): Position => [placeIn(row).lon, placeIn(row).lat]);
  const [first] = ring;
  const last = ring[ring.length - 1];
  if (first === undefined || last === undefined) return undefined;
  if (first[0] !== last[0] || first[1] !== last[1]) ring.push(first);
  return ring.length < 4 || ringWinding(ring) === "degenerate" ? undefined : ring;
}

/** This function gives the region of an area from its corners, or `undefined` for corners with no surface. */
function regionOf(corners: readonly SceneRow[]): Region | undefined {
  const polygons = [...rowsBy(corners.map((row) => ({ ...row, values: { ...row.values, polygon: numberIn(row, "polygon"), ring: numberIn(row, "ring") } })), "polygon").values()].map((rows) => {
    const rings = [...rowsBy(rows, "ring")].sort(([a], [b]) => Number(a) - Number(b));
    return rings.map(([, own]) => ringOf(own));
  });
  const coordinates = polygons.map((rings) => rings.filter((ring) => ring !== undefined));
  if (polygons.length === 0 || polygons.some((rings, index) => rings.length !== coordinates[index]?.length)) return undefined;
  const [only] = coordinates;
  // The sequence of the corners has no meaning for a person, so each ring gets the direction of RFC 7946.
  return rewind(coordinates.length === 1 && only !== undefined ? { type: "Polygon", coordinates: only } : { type: "MultiPolygon", coordinates });
}

const placeText = ({ lat, lon }: LatLon): string => `${Math.abs(lat).toFixed(1)}° ${lat < 0 ? "S" : "N"}, ${Math.abs(lon).toFixed(1)}° ${lon < 0 ? "W" : "E"}`;

/** This function makes the model of a globe from the shape `scene-globe` or from the shape `places` of splay. */
export function globeModel(parts: SceneRead["parts"], props: GlobeSceneProps, shape: SceneShape): SceneModel<GlobeModel> {
  const faults: SceneFault[] = [];
  const areas: GlobeSceneArea[] = [];
  const items: SceneItem[] = [];
  const cornersOf = rowsBy(parts["corners"] ?? [], "area");
  const corners: LatLon[] = [];
  // A place of splay has no id, so its index in the data is its id.
  const points = shape.id === "places" ? (parts["places"] ?? []).map((row): SceneRow => ({ index: row.index, values: { ...row.values, id: row.index, label: textIn(row, "label") || placeText(placeIn(row)) } })) : (parts["points"] ?? []);
  const marks = points.map((row): GlobeScenePoint => {
    const level = levelIn(row);
    items.push(itemOf("points", row, amountIn(row), row.values["level"] === undefined ? "" : LEVEL_WORDS[level]));
    return { record: recordName("points", keyIn(row)), place: placeIn(row), kind: level, size: numberIn(row, "size", GLOBE_DEFAULTS.pointSize), label: textIn(row, "label"), rank: levelRank(level) };
  });
  for (const row of parts["areas"] ?? []) {
    const own = cornersOf.get(keyIn(row)) ?? [];
    const region = regionOf(own);
    if (region === undefined) {
      faults.push(rowFault("areas", row, "the corners of the area have no surface: each ring needs 3 corners or more"));
      continue;
    }
    const level = row.values["level"] as Level | undefined;
    areas.push({ record: recordName("areas", keyIn(row)), region, kind: level === undefined ? LAND : `area-${level}` });
    corners.push(...own.map(placeIn));
    items.push(itemOf("areas", row, level === undefined ? "" : LEVEL_WORDS[level]));
  }
  const places = marks.length > 0 ? marks.map(({ place }) => place) : corners;
  return { model: { areas, points: marks, home: viewOfPlaces(places, props.center) }, items, marks: marks.length + areas.length, faults };
}

let stills = 0;

/** This function draws the still of a globe scene with its points. */
export function globeStill(look: SceneLook<Pick<GlobeModel, "areas" | "points" | "home">, GlobeSceneProps>, size: { readonly width: number; readonly height: number }): readonly string[] {
  stills += 1;
  const { model } = look;
  const points = model.points.map(({ place, kind, size: width }): GlobeStillPoint => ({ place, kind, size: width }));
  return [drawGlobeStill(model.areas, model.home, SCENE_PALETTES[look.scheme].globe, { fieldOfView: FIELD_OF_VIEW, aspect: size.width / size.height, points, id: `visuals-globe-${String(stills)}` }).svg];
}

/** The model of the orbits: a globe with counts and comets. */
export interface OrbitsModel extends GlobeModel {
  readonly anchors: readonly { readonly record: string; readonly place: LatLon; readonly count: number; readonly landed: number }[];
  readonly tails: readonly number[];
}

/** This function makes the model of the orbits from its rows. */
export function orbitsModel(parts: SceneRead["parts"], props: GlobeSceneProps): SceneModel<OrbitsModel> {
  const { anchors = [], comets = [] } = parts;
  const points = anchors.map((row): GlobeScenePoint => ({ record: recordName("anchors", keyIn(row)), place: placeIn(row), kind: "ok", size: GLOBE_DEFAULTS.pointSize, label: textIn(row, "label"), rank: numberIn(row, "count") }));
  return {
    model: {
      areas: [],
      points,
      // The marks circle above the ball, so the picture shows a half of the Earth.
      home: globeView(props.center ?? middleOf(points.map(({ place }) => place)), 90, 1.35),
      anchors: anchors.map((row) => ({ record: recordName("anchors", keyIn(row)), place: placeIn(row), count: numberIn(row, "count"), landed: numberIn(row, "landed") })),
      tails: comets.map((row) => numberIn(row, "tail")),
    },
    items: anchors.map((row) => itemOf("anchors", row, `${String(numberIn(row, "count"))} in orbit`, numberIn(row, "landed") > 0 ? `${String(numberIn(row, "landed"))} at the place` : "")),
    marks: anchors.length + comets.length,
  };
}

/** This function gives the middle of a list of places. Places on opposite sides of the Earth have no middle, so they give the first place. */
function middleOf(places: readonly LatLon[]): LatLon {
  const sum = places.map((place) => globePoint(place)).reduce((to, at) => ({ x: to.x + at.x, y: to.y + at.y, z: to.z + at.z }), { x: 0, y: 0, z: 0 });
  return (Math.hypot(sum.x, sum.y, sum.z) > 1e-6 ? globePlace(sum) : undefined) ?? places[0] ?? { lat: 20, lon: 0 };
}
