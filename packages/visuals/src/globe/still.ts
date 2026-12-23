import { densify, locatePoint, ringWinding, type LatLon, type Position, type Region } from "@mark1russell7/geo";
import type { Point3 } from "@mark1russell7/layout-contract";
import { cssColor } from "@mark1russell7/text/css";
import type { StageView } from "../extent.ts";
import { cameraPosition, viewAxes } from "../view.ts";
import { GLOBE_DEFAULTS, RING_WIDTH, shadeOpacity } from "./defaults.ts";
import { gridLines, regionEdges } from "./lines.ts";
import { globeExtent, globePlace, globePoint } from "./space.ts";
import type { GlobeOptions, GlobeStyle, GlobeTheme } from "./types.ts";

/** An area of a still of a globe: a region of the Earth and the name of its style in the colors. */
export interface GlobeStillArea {
  /** The region, with edges that are straight lines in longitude and latitude, as in `@mark1russell7/geo`. */
  readonly region: Region;
  /** The name of the style of the area in `styles` of the colors. */
  readonly kind: string;
}

/** A point of a still of a globe: a place on the Earth and the name of its style in the colors. */
export interface GlobeStillPoint {
  readonly place: LatLon;
  /** The name of the style of the point in `styles` of the colors. A style with no `fill` gives no point. */
  readonly kind: string;
  /** The width of the dot, in CSS pixels. The default is the default of the globe of a stage. */
  readonly size?: number | undefined;
}

/**
 * The colors of a still of a globe: the parts of the theme of a globe that a still shows.
 * A still has the colors of one theme, because a picture of a page cannot see the theme of the page. The page chooses the still of its theme.
 */
export type GlobeStillColors = Pick<GlobeTheme, "ball" | "grid" | "shade" | "styles" | "other">;

/** The options of a still of a globe. The options of the globe have the defaults of `createGlobe`, so a still agrees with the first picture of a stage. */
export interface GlobeStillOptions extends Pick<GlobeOptions<unknown>, "radius" | "grid" | "nearest" | "lineWidth" | "gridWidth" | "shade"> {
  /**
   * The largest step of a line in longitude or latitude, in degrees. The default comes from the size of the ball in the picture.
   * It is the largest step that keeps each line within 1/2000 of the height of the picture from its curve.
   */
  readonly step?: number | undefined;
  /** The vertical angle of the picture, in degrees, as the option `fieldOfView` of the stage. */
  readonly fieldOfView: number;
  /** The width of the picture divided by its height. The width of the picture is a whole number, so the still uses the nearest aspect. */
  readonly aspect: number;
  /** The height of the picture, in the units of the picture. The default is 1000. */
  readonly height?: number | undefined;
  /** The points of the still. Each point is above each area, and a point on the far side of the Earth is not in the picture. The default is no point. */
  readonly points?: readonly GlobeStillPoint[] | undefined;
  /** The id of the gradient of the shade. Give a different id to each still in one page. The default is `globe-shade`. */
  readonly id?: string | undefined;
}

/** The SVG of a still of a globe and its facts. */
export interface GlobeStill {
  readonly svg: string;
  /** The box of the picture: x, y, width and height. */
  readonly viewBox: readonly [number, number, number, number];
  /** The count of the paths of the grid, the areas, the edges and the points. */
  readonly paths: number;
}

type Point = readonly [number, number];

/** A visible part of a ring: its points in the picture. It starts where the ring comes over the horizon, and it stops where the ring goes behind it. */
interface Run {
  readonly points: Point[];
  /** The angle of the first point on the horizon, in radians, counterclockwise from the right. */
  readonly entry: number;
  /** The angle of the last point on the horizon. */
  readonly exit: number;
}

/** The count of the steps of the search for the point of a line on the horizon. Each step halves the interval. */
const CROSSING_STEPS = 40;

/** The count of the stops of the gradient of the shade. More stops follow the curve of the shade better. */
const SHADE_STOPS = 32;

/** The largest angle of one arc of the horizon in a path, in radians. A short arc has one meaning in SVG. */
const ARC_PIECE = Math.PI / 2;

/** The largest distance of the target of a view from the center of the ball, as a part of the radius. */
const ON_CENTER = 1e-9;

/** An id must not end its attribute or its reference. */
const ID = /^[A-Za-z][\w-]*$/u;

const TURN = 2 * Math.PI;

/** The largest distance of a line of a still from its curve, as a part of the height of the picture. */
const STEP_ERROR = 1 / 2000;

/** The largest default step of a line, in degrees. */
const MAX_STEP = 10;

/**
 * The largest curvature of a line that is straight in longitude and latitude, on a ball with a radius of 1.
 * Take a step of 1 in each angle. The second derivative of a point of the ball is then at most cos φ + 2 sin φ + 1, so 1 + √5.
 */
const LINE_CURVE = 1 + Math.sqrt(5);

/**
 * This function gives the default step of the lines of a still, in degrees.
 * `near` is the length of one radian of the ball in the picture, at the point nearest to the camera. One degree is longest there.
 * The chord of a step s is at most near · LINE_CURVE · s² / 8 from its line, in the units of the picture.
 */
function stillStep(near: number, height: number): number {
  const step = Math.sqrt((8 * STEP_ERROR * height) / (near * LINE_CURVE));
  return Math.min(MAX_STEP, (step * 180) / Math.PI);
}

/** This function gives the text of a coordinate of the picture, with one decimal and with no zeros at its end. */
function fmt(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return (Object.is(rounded, -0) ? 0 : rounded).toString();
}

function dot(a: Point3, b: Point3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

function unit(point: Point3): Point3 {
  const length = Math.hypot(point.x, point.y, point.z);
  return { x: point.x / length, y: point.y / length, z: point.z / length };
}

/** This function gives the angle from `from` to `to` in the direction `turn`, from 0 to one full turn. */
function angleBetween(from: number, to: number, turn: 1 | -1): number {
  const angle = (turn * (to - from)) % TURN;
  return angle < 0 ? angle + TURN : angle;
}

/** This function gives the points of the lines, as unit vectors of the ball. Each line is a list of longitudes and latitudes, two numbers for each point. */
function unitsOf(line: Float64Array | readonly Position[]): Point3[] {
  const units: Point3[] = [];
  if (line instanceof Float64Array) {
    for (let index = 0; index + 1 < line.length; index += 2) units.push(globePoint({ lon: line[index] ?? 0, lat: line[index + 1] ?? 0 }));
  } else {
    for (const position of line) units.push(globePoint({ lon: position[0], lat: position[1] }));
  }
  return units;
}

/**
 * This function draws a still of a globe with no browser.
 * The still is an SVG picture of the ball, its grid, its areas and the shade at its rim.
 *
 * The camera is the camera of a stage. `view` gives its place for the extent of a globe, the angle `fieldOfView` and the shape `aspect`.
 * So a box with the shape of the still shows the first picture of a stage with this view and with no motion.
 * Each width is in CSS pixels at each size of the picture.
 * The function throws a `RangeError` for a view that does not look at the center of the ball.
 * It also throws it for a camera in the ball and for a color that is not safe in CSS.
 */
export function drawGlobeStill(areas: readonly GlobeStillArea[], view: StageView, colors: GlobeStillColors, options: GlobeStillOptions): GlobeStill {
  const height = options.height ?? 1000;
  const fieldOfView = options.fieldOfView;
  if (!(height > 0) || !Number.isFinite(height)) throw new RangeError(`The height of a still must be a positive number, not ${height}.`);
  if (!(fieldOfView > 0 && fieldOfView < 180)) throw new RangeError(`The angle of a still must be between 0 and 180 degrees, not ${fieldOfView}.`);
  if (!(options.aspect > 0) || !Number.isFinite(options.aspect)) throw new RangeError(`The aspect of a still must be a positive number, not ${options.aspect}.`);
  const id = options.id ?? "globe-shade";
  if (!ID.test(id)) throw new RangeError(`The id "${id}" must start with a letter and have only letters, digits, "_" and "-".`);
  const width = Math.max(Math.round(height * options.aspect), 1);
  const aspect = width / height;
  const radius = options.radius ?? GLOBE_DEFAULTS.radius;
  const place = view({ extent: globeExtent(radius, options.nearest), fieldOfView, aspect });
  const { target } = place;
  if (Math.hypot(target.x, target.y, target.z) > radius * ON_CENTER) throw new RangeError("The view of a still of a globe must look at the center of the ball.");
  if (!(place.distance > radius) || !Number.isFinite(place.distance)) throw new RangeError("The camera of a still of a globe must be out of the ball.");

  const { back, right, up } = viewAxes(place);
  const eye = cameraPosition(target, place, place.distance);
  // A point of the ball is in sight when the cosine of its angle from the point below the camera is more than this value.
  const horizon = radius / place.distance;
  const scale = height / 2 / Math.tan((fieldOfView * Math.PI) / 360);
  const cx = width / 2;
  const cy = height / 2;
  // The outline of the ball is a circle around the middle of the picture. Each line to the camera that touches the ball has the angle asin(horizon) to the axis.
  const rim = (horizon / Math.sqrt(1 - horizon * horizon)) * scale;
  // The point of the ball nearest to the camera is at the distance `place.distance - radius`.
  const step = options.step ?? stillStep((radius * scale) / (place.distance - radius), height);

  /** This function gives the point of the picture of a point of the stage. The y of the picture goes down. */
  const project = (point: Point3): Point => {
    const x = point.x - eye.x;
    const y = point.y - eye.y;
    const z = point.z - eye.z;
    const depth = -(x * back.x + y * back.y + z * back.z);
    return [cx + ((x * right.x + y * right.y + z * right.z) / depth) * scale, cy - ((x * up.x + y * up.y + z * up.z) / depth) * scale];
  };
  const inSight = (u: Point3): boolean => dot(u, back) > horizon;
  const onBall = (u: Point3): Point => project({ x: u.x * radius, y: u.y * radius, z: u.z * radius });
  /** This function gives the angle of a point of the picture around the middle, counterclockwise from the right. */
  const angleOf = (point: Point): number => Math.atan2(cy - point[1], point[0] - cx);
  const onRim = (angle: number): Point => [cx + rim * Math.cos(angle), cy - rim * Math.sin(angle)];
  /** This function gives the point of the horizon between a point in sight and a point out of sight, on the line between them. */
  const crossing = (a: Point3, b: Point3): number => {
    const seen = inSight(a);
    let low = 0;
    let high = 1;
    for (let index = 0; index < CROSSING_STEPS; index++) {
      const middle = (low + high) / 2;
      const point = unit({ x: a.x + (b.x - a.x) * middle, y: a.y + (b.y - a.y) * middle, z: a.z + (b.z - a.z) * middle });
      if (inSight(point) === seen) low = middle;
      else high = middle;
    }
    const point = unit({ x: a.x + (b.x - a.x) * high, y: a.y + (b.y - a.y) * high, z: a.z + (b.z - a.z) * high });
    return angleOf(onBall(point));
  };
  const line = (points: readonly Point[]): string => "M" + points.map(([x, y]) => `${fmt(x)} ${fmt(y)}`).join("L");
  /** This function gives the arcs of the horizon from the angle `from`, for the angle `angle` in the direction `turn`. */
  const arcs = (from: number, angle: number, turn: 1 | -1): string => {
    const pieces = Math.max(Math.ceil(angle / ARC_PIECE), 1);
    let path = "";
    // In SVG the y goes down, so a counterclockwise arc has the sweep 0.
    for (let piece = 1; piece <= pieces; piece++) {
      const [x, y] = onRim(from + (turn * angle * piece) / pieces);
      path += `A${fmt(rim)} ${fmt(rim)} 0 0 ${turn > 0 ? 0 : 1} ${fmt(x)} ${fmt(y)}`;
    }
    return path;
  };
  const disc = (): string => {
    const [x, y] = onRim(0);
    return `M${fmt(x)} ${fmt(y)}${arcs(0, TURN, 1)}Z`;
  };

  /** This function gives the parts of a line that are in sight, each from its first point to its last point. */
  const visibleLines = (units: readonly Point3[]): Point[][] => {
    const parts: Point[][] = [];
    let part: Point[] | undefined;
    units.forEach((u, index) => {
      const before = units[index - 1];
      const seen = inSight(u);
      if (seen && part === undefined) {
        part = before === undefined ? [] : [onRim(crossing(before, u))];
        parts.push(part);
      }
      if (seen) part?.push(onBall(u));
      else if (part !== undefined && before !== undefined) {
        part.push(onRim(crossing(before, u)));
        part = undefined;
      }
    });
    return parts.filter((points) => points.length > 1);
  };

  /** This function gives the closed paths of the part of a ring that is in sight. A path goes along the horizon where the ring is behind it. */
  const visibleRing = (ring: readonly Position[], placeBelow: { readonly lat: number; readonly lon: number }): string => {
    const winding = ringWinding(ring);
    if (winding === "degenerate") return "";
    const dense = densify({ type: "LineString", coordinates: [...ring] }, step).coordinates;
    const units = unitsOf(dense.slice(0, -1));
    const count = units.length;
    const first = units.findIndex((u) => !inSight(u));
    if (first < 0) return line(units.map(onBall)) + "Z";
    if (units.every((u) => !inSight(u))) {
      // The ring is behind the horizon. The part in sight is all of the cap, or none of it.
      return locatePoint(placeBelow, { type: "Polygon", coordinates: [[...ring]] }) === "inside" ? disc() : "";
    }
    // The walk starts after a point out of sight and goes one time around the ring. So each run is complete.
    const runs: Run[] = [];
    let points: Point[] | undefined;
    let entry = 0;
    for (let steps = 1; steps <= count; steps++) {
      const u = units[(first + steps) % count];
      const before = units[(first + steps - 1) % count];
      if (u === undefined || before === undefined) continue;
      if (inSight(u)) {
        if (points === undefined) {
          entry = crossing(before, u);
          points = [onRim(entry)];
        }
        points.push(onBall(u));
      } else if (points !== undefined) {
        const exit = crossing(before, u);
        points.push(onRim(exit));
        runs.push({ points, entry, exit });
        points = undefined;
      }
    }
    // The inside of a ring is on its left when it is counterclockwise. The horizon keeps the inside on the same side.
    const turn = winding === "counterclockwise" ? 1 : -1;
    const next = (run: Run): number => {
      let best = 0;
      let nearest = Infinity;
      runs.forEach((other, index) => {
        const angle = angleBetween(run.exit, other.entry, turn);
        if (angle < nearest) {
          nearest = angle;
          best = index;
        }
      });
      return best;
    };
    const used = new Set<number>();
    let path = "";
    runs.forEach((start, index) => {
      if (used.has(index)) return;
      let at = index;
      let run = start;
      path += line(run.points);
      for (let guard = 0; guard <= runs.length; guard++) {
        used.add(at);
        const following = next(run);
        const after = runs[following];
        if (after === undefined) break;
        const angle = angleBetween(run.exit, after.entry, turn);
        if (angle > 0) path += arcs(run.exit, angle, turn);
        if (following === index || used.has(following)) break;
        path += "L" + after.points.slice(1).map(([x, y]) => `${fmt(x)} ${fmt(y)}`).join("L");
        at = following;
        run = after;
      }
      path += "Z";
    });
    return path;
  };

  const styleOf = (kind: string): GlobeStyle => colors.styles[kind] ?? colors.other;
  const placeBelow = globePlace(back) ?? { lat: 0, lon: 0 };
  const rules: string[] = [`.b{fill:${cssColor(colors.ball)}}`, `.h{stop-color:${cssColor(colors.shade)}}`];
  const parts: string[] = [];
  const stroke = (width: number): string => `fill:none;stroke-width:${width};stroke-linejoin:round;stroke-linecap:round;vector-effect:non-scaling-stroke`;

  // The grid is below the areas, as in the globe of a stage.
  const gridWidth = options.gridWidth ?? GLOBE_DEFAULTS.gridWidth;
  const grid = gridWidth > 0 ? gridLines(options.grid ?? GLOBE_DEFAULTS.grid, step).flatMap((lineOf) => visibleLines(unitsOf(lineOf))) : [];
  if (grid.length > 0) {
    rules.push(`.g{stroke:${cssColor(colors.grid)};${stroke(gridWidth)}}`);
    parts.push(`<path class="g" d="${grid.map(line).join("")}"/>`);
  }

  // One class for each look of an area, in the sequence of the areas.
  const fills = new Map<string, string>();
  const edges = new Map<string, string>();
  const lineWidth = options.lineWidth ?? GLOBE_DEFAULTS.lineWidth;
  const edgeRuns: { readonly name: string; readonly lines: Point[][] }[] = [];
  for (const area of areas) {
    const style = styleOf(area.kind);
    if (style.fill !== undefined) {
      const opacity = Math.min(Math.max(style.opacity ?? 1, 0), 1);
      const rule = `fill:${cssColor(style.fill)};fill-opacity:${opacity};fill-rule:evenodd`;
      let name = fills.get(rule);
      if (name === undefined) {
        name = `f${fills.size}`;
        fills.set(rule, name);
        rules.push(`.${name}{${rule}}`);
      }
      const polygons = area.region.type === "Polygon" ? [area.region.coordinates] : area.region.coordinates;
      const d = polygons.flatMap((polygon) => polygon.map((ring) => visibleRing(ring, placeBelow))).join("");
      if (d !== "") parts.push(`<path class="${name}" d="${d}"/>`);
    }
    if (style.line !== undefined && lineWidth > 0) {
      const [dash = 0, gap = 0] = style.dash ?? [];
      const dashed = Number.isFinite(dash) && Number.isFinite(gap) && dash > 0 && gap > 0 ? `;stroke-dasharray:${dash} ${gap}` : "";
      const rule = `stroke:${cssColor(style.line)};${stroke(lineWidth)}${dashed}`;
      let name = edges.get(rule);
      if (name === undefined) {
        name = `e${edges.size}`;
        edges.set(rule, name);
        rules.push(`.${name}{${rule}}`);
      }
      const lines = regionEdges(area.region, step).flatMap((edge) => visibleLines(unitsOf(edge)));
      const last = edgeRuns[edgeRuns.length - 1];
      // The edges are above each area. Areas in sequence with one look share one path.
      if (last !== undefined && last.name === name) last.lines.push(...lines);
      else edgeRuns.push({ name, lines });
    }
  }
  for (const run of edgeRuns) if (run.lines.length > 0) parts.push(`<path class="${run.name}" d="${run.lines.map(line).join("")}"/>`);

  // A point is a line with no length and with round ends, so its width is in CSS pixels at each size of the picture.
  const dots = new Map<string, string>();
  for (const point of options.points ?? []) {
    const style = styleOf(point.kind);
    const at = globePoint(point.place);
    if (style.fill === undefined || !inSight(at)) continue;
    const size = point.size ?? GLOBE_DEFAULTS.pointSize;
    const [x, y] = onBall(at);
    const layers = [...(style.line === undefined ? [] : [{ color: style.line, wide: size + 2 * RING_WIDTH }]), { color: style.fill, wide: size }];
    for (const { color, wide } of layers) {
      const rule = `stroke:${cssColor(color)};${stroke(wide)}`;
      let name = dots.get(rule);
      if (name === undefined) {
        name = `p${dots.size}`;
        dots.set(rule, name);
        rules.push(`.${name}{${rule}}`);
      }
      parts.push(`<path class="${name}" d="M${fmt(x)} ${fmt(y)}h0"/>`);
    }
  }

  // The shade at the rim. A line of sight at the part `offset` of the radius of the circle makes the angle theta with the axis.
  // The cosine of the angle between the surface and the line to the camera there comes from the law of sines.
  const strength = options.shade ?? GLOBE_DEFAULTS.shade;
  const tanRim = rim / scale;
  const stops: string[] = [];
  for (let index = 0; index <= SHADE_STOPS; index++) {
    const offset = 1 - ((SHADE_STOPS - index) / SHADE_STOPS) ** 2;
    const theta = Math.atan(offset * tanRim);
    const sine = Math.min(Math.sin(theta) / horizon, 1);
    const opacity = shadeOpacity(strength, Math.sqrt(1 - sine * sine));
    stops.push(`<stop class="h" offset="${Math.round(offset * 1e4) / 1e4}" stop-opacity="${Math.round(opacity * 1e4) / 1e4}"/>`);
  }
  const circle = `cx="${fmt(cx)}" cy="${fmt(cy)}" r="${fmt(rim)}"`;
  const shade =
    strength > 0
      ? `<defs><radialGradient id="${id}" gradientUnits="userSpaceOnUse" ${circle}>${stops.join("")}</radialGradient></defs><circle ${circle} fill="url(#${id})"/>`
      : "";
  const viewBox = [0, 0, width, height] as const;
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox.join(" ")}" width="${width}" height="${height}">` +
    `<style>${rules.join("")}</style><circle class="b" ${circle}/>${parts.join("")}${shade}</svg>`;
  return { svg, viewBox, paths: parts.length };
}
