import { BoxGeometry, Color, InstancedMesh, Matrix4, MeshBasicMaterial, Quaternion, Vector3 } from "three";
import type { Highlight } from "../highlight.ts";
import { arcBeams, type ArcBeam, type ArcOptions, type ArcStyle } from "../marks/arcs.ts";
import type { Level } from "../marks/levels.ts";
import type { LinkMark } from "../marks/mark.ts";
import type { StageContent, StageFrame, StagePick } from "../stage/stage.ts";
import type { StageTheme } from "../theme.ts";
import { FIELD_OF_VIEW } from "../view.ts";

/** The colors of the arcs of a stage. Each color is a CSS hex color. The theme of `createMarkers` has each field, so one theme is sufficient. */
export interface ArcsTheme extends StageTheme {
  /** The color of the arcs of each level. */
  readonly levels: Readonly<Record<Level, string>>;
  /** The color of an arc whose record, or the record of one of its ends, has a highlight. */
  readonly accent: string;
  /** The color of the arcs of a kind. A kind with no entry has the color of its level. */
  readonly kinds?: Readonly<Record<string, string>> | undefined;
}

/** The options of the arcs of a stage. */
export interface ArcsContentOptions extends ArcOptions {
  /** The width of an arc, in the unit of the space. The default is 1/300 of the size of the space of the arcs. */
  readonly width?: number | undefined;
  /** This function gives the line style of a link, for example from its kind. The default is `solid`. */
  readonly style?: ((link: LinkMark) => ArcStyle) | undefined;
}

/** The content of a stage that draws links as arcs. The value of a pick is the link. */
export interface ArcsContent extends StageContent<LinkMark, ArcsTheme> {
  /** This function shows only the links that a test accepts. A link that the picture does not show gets no pick. Start `refresh` of the stage after it. */
  show(test: (link: LinkMark) => boolean): void;
}

/** The width of an arc for each highlight, as a multiple of its width. */
const HIGHLIGHT_WIDTH: readonly [number, number, number] = [1, 1.6, 2.2];

/** The part of the color of the ground in the start of an arc. The end has none of it, so the picture tells the direction. */
const PALE = 0.65;

/** The distance around an arc where the pointer finds it, in CSS pixels. */
const PICK_MARGIN = 4;

/** The smallest length of a piece. A matrix with no size has no inverse. */
const LEAST_LENGTH = 1e-6;

const vector = ({ x, y, z }: { readonly x: number; readonly y: number; readonly z: number }): Vector3 => new Vector3(x, y, z);

/**
 * This function makes the content of a stage that draws each link as an arc. `createMarkers` draws a link only for a highlight, and this content always draws it.
 *
 * - An arc is pale at its start and strong at its end, so the picture tells its direction.
 * - The line style can tell the type of a link, so a reader does not need the color.
 * - A pick gives the arc below the pointer. With no arc there, it gives the nearest arc at 4 pixels or less.
 */
export function createArcs(links: readonly LinkMark[], options: ArcsContentOptions = {}): ArcsContent {
  const arcs = links.map((mark) => {
    const beams = arcBeams(mark, options.style?.(mark) ?? "solid", options).map((beam: ArcBeam) => {
      const [from, to] = [vector(beam.from), vector(beam.to)];
      const length = from.distanceTo(to);
      const turn = new Quaternion();
      if (length > 0) turn.setFromUnitVectors(new Vector3(0, 0, 1), to.clone().sub(from).divideScalar(length));
      return { from, to, length, turn, middle: from.clone().add(to).multiplyScalar(0.5), part: beam.part };
    });
    return { mark, beams, shown: true, highlight: 0 as Highlight };
  });
  const names = new Set(links.flatMap((link) => [link.record, link.from.record, link.to.record]));
  const low = new Vector3(Infinity, Infinity, Infinity);
  const high = new Vector3(-Infinity, -Infinity, -Infinity);
  for (const { beams } of arcs) {
    for (const { from, to } of beams) {
      low.min(from).min(to);
      high.max(from).max(to);
    }
  }
  const some = links.length > 0;
  const center = some ? low.clone().add(high).multiplyScalar(0.5) : new Vector3();
  const width = Math.max(options.width ?? (some ? high.distanceTo(low) / 300 : 0), 0);
  const corners = some ? [0, 1, 2, 3, 4, 5, 6, 7].map((at) => ({ x: at & 1 ? high.x : low.x, y: at & 2 ? high.y : low.y, z: at & 4 ? high.z : low.z })) : [];

  const geometry = new BoxGeometry(1, 1, 1);
  const material = new MeshBasicMaterial();
  const mesh = new InstancedMesh(
    geometry,
    material,
    arcs.reduce((sum, arc) => sum + arc.beams.length, 0),
  );
  // The bounds of one box tell nothing about the instances.
  mesh.frustumCulled = false;
  const pixelAngle = { value: (2 * Math.tan((FIELD_OF_VIEW * Math.PI) / 360)) / 720 };
  const matrix = new Matrix4();
  const size = new Vector3();
  const color = new Color();
  const ground = new Color();

  /** This function writes the place of each piece. A hidden arc has pieces with no size. */
  const place = (): void => {
    let index = 0;
    for (const arc of arcs) {
      const wide = arc.shown ? width * HIGHLIGHT_WIDTH[arc.highlight] : 0;
      for (const beam of arc.beams) {
        size.set(wide, wide, arc.shown ? Math.max(beam.length, LEAST_LENGTH) : 0);
        mesh.setMatrixAt(index, matrix.compose(beam.middle, beam.turn, size));
        index += 1;
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
  };
  place();

  const onRay = new Vector3();
  const onLine = new Vector3();
  return {
    objects: [mesh],
    extent: { center: { x: center.x, y: center.y, z: center.z }, corners },
    has: (record) => names.has(record),
    pick(ray): StagePick<LinkMark> | undefined {
      let found: LinkMark | undefined;
      let distance = Infinity;
      let nearest = Infinity;
      for (const { mark, beams, shown, highlight } of arcs) {
        if (!shown) continue;
        const half = (width * HIGHLIGHT_WIDTH[highlight]) / 2;
        for (const { from, to } of beams) {
          const gap = Math.sqrt(ray.ray.distanceSqToSegment(from, to, onRay, onLine));
          const along = onRay.distanceTo(ray.ray.origin);
          // An arc below the pointer has the gap 0, so the arc in front gets the pick.
          const away = Math.max(gap - half, 0) / Math.max(along * pixelAngle.value, 1e-12);
          if (away > PICK_MARGIN || away > nearest || (away === nearest && along >= distance)) continue;
          found = mark;
          nearest = away;
          distance = along;
        }
      }
      return found === undefined ? undefined : { record: found.record, value: found, distance };
    },
    paint(theme, highlight): void {
      ground.set(theme.ground);
      let index = 0;
      for (const arc of arcs) {
        const { mark } = arc;
        arc.highlight = [mark.from.record, mark.to.record].reduce<Highlight>((most, record) => (highlight(record) > most ? highlight(record) : most), highlight(mark.record));
        const own = arc.highlight === 0 ? (theme.kinds?.[mark.kind] ?? theme.levels[mark.level]) : theme.accent;
        for (const beam of arc.beams) {
          mesh.setColorAt(index, color.set(own).lerp(ground, PALE * (1 - beam.part)));
          index += 1;
        }
      }
      if (mesh.instanceColor !== null) mesh.instanceColor.needsUpdate = true;
      place();
    },
    step(frame: StageFrame): boolean {
      pixelAngle.value = (2 * Math.tan((frame.fieldOfView * Math.PI) / 360)) / Math.max(frame.height, 1);
      return false;
    },
    show(test): void {
      for (const arc of arcs) arc.shown = test(arc.mark);
      place();
    },
    dispose(): void {
      mesh.dispose();
      geometry.dispose();
      material.dispose();
    },
  };
}
