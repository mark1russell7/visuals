import { BoxGeometry, Color, Group, InstancedMesh, Matrix4, MeshStandardMaterial, Quaternion, SphereGeometry, TetrahedronGeometry, TorusGeometry, Vector3, type BufferGeometry } from "three";
import { boundsOf3, box3Center, box3Corners, distance3, type Point3 } from "@mark1russell7/layout-contract";
import type { StageExtent } from "../extent.ts";
import type { Highlight } from "../highlight.ts";
import { levelShape, LEVELS, type Level, type LevelShape } from "../marks/levels.ts";
import { tokenPlace, tokenSpan, type TokenMark, type TokenPlace } from "../marks/tokens.ts";
import { lessMotion } from "../motion.ts";
import type { StageContent, StageFrame, StagePick } from "../stage/stage.ts";
import { FIELD_OF_VIEW } from "../view.ts";
import type { ArcsTheme } from "./arcs.ts";

/** The colors of the tokens of a stage. The theme of `createMarkers` and of `createArcs` has each field, so one theme is sufficient. */
export type TokensTheme = ArcsTheme;

/** The options of the tokens of a stage. */
export interface TokensOptions {
  /** The radius of a token, in the unit of the space. The default is a part of the size of the ways. */
  readonly radius?: number | undefined;
  /** The smallest radius of a token in the picture, in CSS pixels. The default is 5. */
  readonly leastPixels?: number | undefined;
  /**
   * This function gives the time of each picture, in the unit of the tokens. The page chooses the clock, for example the clock of a replay.
   * With no clock, the tokens stay at the time of `setTime`.
   */
  readonly clock?: (() => number) | undefined;
}

/** The content of a stage that draws tokens. The value of a pick is the token. Start `refresh` of the stage after each of its functions. */
export interface TokensContent extends StageContent<TokenMark, TokensTheme> {
  /** This function changes the tokens. The camera of the stage stays. */
  setTokens(tokens: readonly TokenMark[]): void;
  /** This function sets the time of a content with no clock. A clock replaces this time at the next picture. */
  setTime(time: number): void;
}

/** The size of a token for each highlight, as a multiple of its radius. */
const HIGHLIGHT_SIZE: readonly [number, number, number] = [1, 1.4, 1.7];

/** The distance around a token where the pointer finds it, in CSS pixels. */
const PICK_MARGIN = 4;

/** The solid of the sign of each level: its form tells the level with no color. */
const solidOf = (shape: LevelShape): BufferGeometry => {
  switch (shape) {
    case "disc":
      return new SphereGeometry(1, 20, 14);
    case "triangle":
      return new TetrahedronGeometry(1.4);
    case "square":
      return new BoxGeometry(1.6, 1.6, 1.6);
    case "ring":
      return new TorusGeometry(0.8, 0.28, 8, 24);
  }
};

const AHEAD = new Vector3(0, 0, 1);

/**
 * This function makes the content of a stage that draws tokens: things that move along links, for example packets.
 *
 * - The place of each token is the place of `tokenPlace` at the time of the content. So a scrubber replays the tokens, and a flat picture shows the same instant.
 * - A token is a ball for `ok`, a pyramid for `near`, a cube for `over` and a ring for `unknown`. So its form tells its level.
 * - With a clock, the step gives true while a token has a hop to go. For a person who asks for less motion, the tokens move only with `setTime`.
 * - Put the links below the tokens with `createArcs`, and make the ways of the tokens with `tokenLink`.
 */
export function createTokens(tokens: readonly TokenMark[], options: TokensOptions = {}): TokensContent {
  const group = new Group();
  const material = new MeshStandardMaterial({ roughness: 0.45, metalness: 0 });
  const solids = new Map<Level, BufferGeometry>(LEVELS.map((level) => [level, solidOf(levelShape(level))]));
  let meshes = new Map<Level, InstancedMesh>();
  let all: readonly TokenMark[] = [];
  let records = new Set<string>();
  let extent: StageExtent = { center: { x: 0, y: 0, z: 0 }, corners: [] };
  let radius = 0;
  let end = -Infinity;
  let time = options.clock?.() ?? 0;
  let theme: TokensTheme | undefined;
  let lit: (record: string) => Highlight = () => 0;
  let pixelAngle = (2 * Math.tan((FIELD_OF_VIEW * Math.PI) / 360)) / 720;
  const eye = new Vector3(Number.NaN, 0, 0);

  /** The tokens of the picture, with the radius that each of them has in it. */
  let live: readonly { readonly token: TokenMark; readonly place: TokenPlace; readonly size: number }[] = [];
  const sizeAt = (at: Point3): number => Math.max(radius, Number.isNaN(eye.x) ? 0 : distance3(eye, at) * pixelAngle * (options.leastPixels ?? 5));

  const matrix = new Matrix4();
  const middle = new Vector3();
  const turn = new Quaternion();
  const scale = new Vector3();
  const color = new Color();
  const write = (): void => {
    live = all.flatMap((token) => {
      const place = tokenPlace(token, time);
      return place === undefined ? [] : [{ token, place, size: sizeAt(place.at) }];
    });
    for (const [level, mesh] of meshes) {
      const own = live.filter(({ token }) => token.level === level);
      own.forEach(({ token, place: { at, ahead }, size }, index) => {
        const highlight = lit(token.record);
        turn.identity();
        if (ahead.x !== 0 || ahead.y !== 0 || ahead.z !== 0) turn.setFromUnitVectors(AHEAD, scale.set(ahead.x, ahead.y, ahead.z));
        mesh.setMatrixAt(index, matrix.compose(middle.set(at.x, at.y, at.z), turn, scale.setScalar(size * HIGHLIGHT_SIZE[highlight])));
        if (theme !== undefined) mesh.setColorAt(index, color.set(highlight === 0 ? (theme.kinds?.[token.kind] ?? theme.levels[level]) : theme.accent));
      });
      mesh.count = own.length;
      mesh.visible = own.length > 0;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor !== null) mesh.instanceColor.needsUpdate = true;
    }
  };

  const clear = (): void => {
    for (const mesh of meshes.values()) {
      group.remove(mesh);
      mesh.dispose();
    }
    meshes = new Map();
  };
  const setTokens = (next: readonly TokenMark[]): void => {
    clear();
    all = next;
    records = new Set(next.map((token) => token.record));
    end = tokenSpan(next)?.to ?? -Infinity;
    const points = next.flatMap((token) => token.hops.flatMap((hop) => hop.points));
    const box = boundsOf3(points);
    if (box !== undefined) {
      const corners = box3Corners(box);
      extent = { center: box3Center(box), corners };
      const [low, high] = [corners.at(0), corners.at(-1)];
      radius = Math.max(options.radius ?? (low === undefined || high === undefined ? 0 : distance3(low, high) / 90), 0);
    }
    for (const [level, geometry] of solids) {
      const room = next.filter((token) => token.level === level).length;
      if (room === 0) continue;
      const mesh = new InstancedMesh(geometry, material, room);
      mesh.name = `tokens-${level}`;
      // The bounds of one solid tell nothing about the instances.
      mesh.frustumCulled = false;
      meshes.set(level, mesh);
      group.add(mesh);
    }
    write();
  };
  setTokens(tokens);

  return {
    objects: [group],
    get extent() {
      return extent;
    },
    has: (record) => records.has(record),
    pick(ray): StagePick<TokenMark> | undefined {
      let found: TokenMark | undefined;
      let nearest = Infinity;
      for (const { token, place, size } of live) {
        middle.set(place.at.x, place.at.y, place.at.z);
        const along = middle.distanceTo(ray.ray.origin);
        const reach = size * HIGHLIGHT_SIZE[lit(token.record)] + PICK_MARGIN * pixelAngle * along;
        const distance = Math.max(along - reach, 0);
        if (ray.ray.distanceToPoint(middle) > reach || distance >= nearest) continue;
        found = token;
        nearest = distance;
      }
      return found === undefined ? undefined : { record: found.record, value: found, distance: nearest };
    },
    paint(next, highlight): void {
      theme = next;
      lit = highlight;
      write();
    },
    step(frame: StageFrame): boolean {
      const angle = (2 * Math.tan((frame.fieldOfView * Math.PI) / 360)) / Math.max(frame.height, 1);
      const now = lessMotion() ? time : (options.clock?.() ?? time);
      if (angle !== pixelAngle || now !== time || !eye.equals(frame.camera.position)) {
        pixelAngle = angle;
        time = now;
        eye.copy(frame.camera.position);
        write();
      }
      return options.clock !== undefined && !lessMotion() && time < end;
    },
    setTokens,
    setTime(next: number): void {
      time = next;
      write();
    },
    dispose(): void {
      clear();
      for (const geometry of solids.values()) geometry.dispose();
      material.dispose();
    },
  };
}
