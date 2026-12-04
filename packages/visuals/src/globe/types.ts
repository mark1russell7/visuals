import type { LatLon, Region } from "@mark1russell7/geo";
import type { StageTheme } from "../theme.ts";

// The plain types of a globe: its looks, its areas, its points and its options. This module imports no three.js,
// so a still of a globe uses the same types as the globe of a stage.

/** The look of the areas and the points of one kind. Each color is a CSS hex color. */
export interface GlobeStyle {
  /** The color of the surface of an area, or of a point. An area with no color has no surface, and a point with no color is not in the picture. */
  readonly fill?: string | undefined;
  /** The part of the light that the surface of an area stops, from 0 to 1. The default is 1. */
  readonly opacity?: number | undefined;
  /** The color of the edge of an area, or of the ring around a point. An area with no color has no edge. */
  readonly line?: string | undefined;
  /**
   * The lengths of a dash and of a gap of the edge of an area, in CSS pixels. An edge with no `dash` is a solid line.
   * The lengths are correct on the surface below the camera, at each distance of the camera. Near the rim of the Earth, a dash is shorter in the picture.
   * A length that is not more than 0 gives a solid line.
   * The edge of a record with a highlight keeps the dash, and the ring of a point has no dash.
   */
  readonly dash?: readonly [dash: number, gap: number] | undefined;
}

/** The colors of a globe. Each color is a CSS hex color. */
export interface GlobeTheme extends StageTheme {
  /** The color of the Earth where it has no area, for example the sea. */
  readonly ball: string;
  /** The color of the meridians and the parallels. */
  readonly grid: string;
  /** The color of the shade at the rim of the Earth. */
  readonly shade: string;
  /** The style of each kind of area or point, by the name of the kind. */
  readonly styles: Readonly<Record<string, GlobeStyle>>;
  /** The style of a kind that `styles` does not have. */
  readonly other: GlobeStyle;
  /** The color of the edge of a record under the pointer, or in the highlighted list. */
  readonly hovered: string;
  /** The color of the edge of the selected record. */
  readonly selected: string;
}

/** An area of a globe: a region of the Earth that belongs to a record. */
export interface GlobeArea<P> {
  /** The name of the record. Two parts with one name are one record: the stage highlights them together. */
  readonly record: string;
  /** The region, with edges that are straight lines in longitude and latitude, as in `@mark1russell7/geo`. */
  readonly region: Region;
  /** The name of the style of the area in the theme. */
  readonly kind: string;
  /** The value that a pick of the area gives to the page. */
  readonly value: P;
  /** This value is false for an area that the pointer does not find. The default is true. */
  readonly pick?: boolean | undefined;
}

/** A point of a globe: a place on the Earth that belongs to a record. The picture shows it as a dot of a constant size. */
export interface GlobePoint<P> {
  /** The name of the record. Two parts with one name are one record: the stage highlights them together. */
  readonly record: string;
  readonly place: LatLon;
  /** The name of the style of the point in the theme. */
  readonly kind: string;
  /** The value that a pick of the point gives to the page. */
  readonly value: P;
  /** The width of the dot, in CSS pixels. The default is the option `pointSize` of the globe. */
  readonly size?: number | undefined;
  /** This value is false for a point that the pointer does not find. The default is true. */
  readonly pick?: boolean | undefined;
}

/** The options of a globe. Each width is in CSS pixels. */
export interface GlobeOptions<P> {
  /** The areas, in the sequence of the picture: a later area is above an earlier area, and the pointer finds it first. */
  readonly areas?: readonly GlobeArea<P>[] | undefined;
  /** The points. Each point is above each area. */
  readonly points?: readonly GlobePoint<P>[] | undefined;
  /** The radius of the globe, in the units of the stage. The default is 1. */
  readonly radius?: number | undefined;
  /** The largest step of an edge in longitude or latitude, in degrees. A smaller step follows the curve of the Earth better. The default is 1. */
  readonly step?: number | undefined;
  /** The angle between two lines of the grid, in degrees. The value 0 gives no grid. The default is 15. */
  readonly grid?: number | undefined;
  /** The smallest height of the camera above the surface, as a part of the radius. The default is 0.005. */
  readonly nearest?: number | undefined;
  /** The width of the edge of an area. The default is 1.25. */
  readonly lineWidth?: number | undefined;
  /** The width of the edge of a record with a highlight. The default is 2.5. */
  readonly highlightWidth?: number | undefined;
  /** The width of a line of the grid. The default is 1. */
  readonly gridWidth?: number | undefined;
  /** The width of the dot of a point. The default is 9. */
  readonly pointSize?: number | undefined;
  /** The strength of the shade at the rim of the Earth, from 0 to 1. The default is 0.4. */
  readonly shade?: number | undefined;
}
