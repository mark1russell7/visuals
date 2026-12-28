import { Box3, BoxGeometry, BufferAttribute, BufferGeometry, Color, CylinderGeometry, DoubleSide, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, Vector3, type Raycaster } from "three";
import type { Point3 } from "@mark1russell7/layout-contract";
import type { Highlight } from "../highlight.ts";
import type { StageContent, StageFrame } from "../stage/stage.ts";
import type { StageTheme } from "../theme.ts";
import type { RunEdge, TowerScene } from "./runs.ts";
import { edgeLine, glassPoint, partsOf, runLine, TOWER_SIZE, towerCorners } from "./shape.ts";
import type { TowerColors } from "./still.ts";

/** The colors of the towers on a stage. */
export interface TowerTheme extends StageTheme, TowerColors {
  /** The window under the pointer, and the selected window. */
  readonly hover: string;
  readonly pick: string;
}

/** The options of the content of the towers. */
export interface TowerContentOptions {
  /** This function gives the record of an edge. The default is the id of the edge as a text. */
  readonly recordOf?: ((edge: RunEdge) => string) | undefined;
  /** The ids of the runs that are open at the start. With no value, each tower is closed. */
  readonly open?: ReadonlySet<string> | undefined;
}

/** The towers of a graph on a stage. */
export interface TowerContent extends StageContent<RunEdge, TowerTheme> {
  /** This function opens or closes the tower of a run. The next pictures show the motion, so the page then asks its stage for a picture. */
  setOpen(run: string, open: boolean): void;
}

/** The time of the motion of a tower that opens, in seconds. */
export const TOWER_OPEN_TIME = 0.6;

/** The part of the white light at the top of a glass. It gives the glass its shine. */
const SHINE = 0.42;

/** The distance that a window moves out of its tower, by its highlight. A person thus finds the selected window with no color. */
const LIFT: readonly [number, number, number] = [0, 1.5, 3];

/** The thickness of an open edge by its highlight, as a factor. */
const THICK: readonly [number, number, number] = [1, 2, 3];

/** This function gives the motion a slow start and a slow end. */
const eased = (part: number): number => part * part * (3 - 2 * part);

const NO_SIZE = new Matrix4().makeScale(0, 0, 0);
const UP = new Vector3(0, 1, 0);

/** This function gives the matrix that puts a box with sides of 1 between two points. */
function beam(from: Point3, to: Point3, thick: number, matrix: Matrix4): Matrix4 {
  const along = new Vector3(to.x - from.x, to.y - from.y, to.z - from.z);
  const length = along.length();
  if (length === 0 || thick === 0) return matrix.copy(NO_SIZE);
  along.divideScalar(length);
  // The three axes are right-handed. In the opposite sequence, a person sees the inner sides of the box.
  const side = new Vector3().crossVectors(along, UP);
  if (side.lengthSq() < 1e-9) side.set(0, 0, 1);
  side.normalize();
  const top = new Vector3().crossVectors(side, along);
  // Each box goes past its two ends by half of its thickness, so a corner has no gap.
  return matrix.makeBasis(along.multiplyScalar(length + thick), top.multiplyScalar(thick), side.multiplyScalar(thick)).setPosition((from.x + to.x) / 2, (from.y + to.y) / 2, (from.z + to.z) / 2);
}

/**
 * This function makes the content of a stage for the towers of a graph. It has three objects:
 * the glass of all the windows, the round parts of the towers, and the blocks with the lines. So the count of the draw calls does not grow with the data.
 *
 * - A pick gives the edge of a window. A frame, a roof, a foundation or a block in front of the window stops the pick.
 * - `setOpen` opens a tower: its windows move to a flat place, each on the line of its own edge. The same function closes it again.
 * - A person who asks for less motion sees the new state immediately.
 */
export function towerContent(scene: TowerScene, options: TowerContentOptions = {}): TowerContent {
  const { places, runs } = scene;
  const recordOf = options.recordOf ?? (({ id }: RunEdge): string => String(id));

  /** The state of each run: its goal, and the state of its last picture. */
  const states = runs.map(({ id }) => ({ goal: options.open?.has(id) === true ? 1 : 0, now: options.open?.has(id) === true ? 1 : 0 }));
  const panes: { readonly run: number; readonly edge: RunEdge; readonly record: string; readonly first: number; readonly parts: number; level: Highlight }[] = [];
  const owner: number[] = [];
  const index: number[] = [];
  let corners = 0;
  runs.forEach(({ edges }, run) => {
    for (const edge of edges) {
      const parts = partsOf(edge.window);
      for (let part = 0; part < parts; part += 1) {
        const at = corners + part * 2;
        index.push(at, at + 2, at + 3, at, at + 3, at + 1);
        owner.push(panes.length, panes.length);
      }
      panes.push({ run, edge, record: recordOf(edge), first: corners, parts, level: 0 });
      corners += (parts + 1) * 2;
    }
  });
  const records = new Set(panes.map(({ record }) => record));

  const glass = new BufferGeometry();
  const position = new BufferAttribute(new Float32Array(corners * 3), 3);
  const normal = new BufferAttribute(new Float32Array(corners * 3), 3);
  const tint = new BufferAttribute(new Float32Array(corners * 3), 3);
  glass.setAttribute("position", position).setAttribute("normal", normal).setAttribute("color", tint).setIndex(index);
  const shiny = new MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 0.1, side: DoubleSide });
  const windows = new Mesh(glass, shiny);

  const matt = new MeshStandardMaterial({ roughness: 0.85, metalness: 0 });
  const round = new CylinderGeometry(1, 1, 1, 48);
  /** The round parts of each run: the frame behind the glass, the roof and the foundation. */
  const rounds = new InstancedMesh(round, matt, runs.length * 3);
  const box = new BoxGeometry(1, 1, 1);
  // The boxes: the blocks of the places, then the line of each run, then the line of each edge.
  let boxes = places.length;
  const runBoxes = runs.map((run) => {
    const first = boxes;
    boxes += Math.max(runLine(run).length - 1, 0);
    return first;
  });
  const lineBoxes = panes.map(({ run }) => {
    const first = boxes;
    boxes += Math.max(runLine(runs[run]!).length - 1, 0);
    return first;
  });
  const solids = new InstancedMesh(box, matt, boxes);
  // The parts move, so a test of the old space hides a part that is in the picture.
  for (const object of [windows, rounds, solids]) object.frustumCulled = false;
  const matrix = new Matrix4();
  places.forEach(({ x, z, width, depth, height }, at) => void solids.setMatrixAt(at, matrix.makeScale(width, height, depth).setPosition(x, height / 2, z)));

  /** This function puts one window and its line at their places. */
  const putPane = (at: number): void => {
    const { run: of, edge, first, parts, level } = panes[at]!;
    const run = runs[of]!;
    const now = eased(states[of]!.now);
    for (let part = 0; part <= parts; part += 1) {
      const along = part / parts;
      const angle = edge.window.from + (edge.window.to - edge.window.from) * along;
      for (const up of [0, 1]) {
        const point = glassPoint(run, edge.window, along, up, now, LIFT[level]);
        position.setXYZ(first + part * 2 + up, point.x, point.y, point.z);
        const [x, z] = [Math.sin(angle) * (1 - now), Math.cos(angle) * (1 - now) + now];
        const length = Math.hypot(x, z) || 1;
        normal.setXYZ(first + part * 2 + up, x / length, 0, z / length);
      }
    }
    const line = edgeLine(run, places, edge.window, now);
    for (let part = 1; part < line.length; part += 1) solids.setMatrixAt(lineBoxes[at]! + part - 1, now === 0 ? NO_SIZE : beam(line[part - 1]!, line[part]!, TOWER_SIZE.line * THICK[level], matrix));
  };
  /** This function puts the frame, the roof and the line of a run at their places. */
  const putRun = (at: number): void => {
    const run = runs[at]!;
    const { radius, height } = run.tower;
    const closed = 1 - eased(states[at]!.now);
    const disc = (part: number, wide: number, tall: number, y: number): void => void rounds.setMatrixAt(at * 3 + part, tall === 0 ? NO_SIZE : matrix.makeScale(wide, tall, wide).setPosition(run.x, y, run.z));
    disc(0, radius - 0.7, height * closed, (height * closed) / 2);
    disc(1, (radius + 1.2) * Math.sqrt(closed), TOWER_SIZE.roof * closed, height * closed);
    disc(2, radius + 3, TOWER_SIZE.base, TOWER_SIZE.base / 2);
    const line = runLine(run);
    for (let part = 1; part < line.length; part += 1) solids.setMatrixAt(runBoxes[at]! + part - 1, beam(line[part - 1]!, line[part]!, TOWER_SIZE.run * closed, matrix));
  };
  const changed = (): void => {
    position.needsUpdate = true;
    normal.needsUpdate = true;
    solids.instanceMatrix.needsUpdate = true;
    rounds.instanceMatrix.needsUpdate = true;
    // A pick makes the space of the glass again.
    glass.boundingSphere = null;
    rounds.boundingSphere = null;
  };
  runs.forEach((_, at) => putRun(at));
  panes.forEach((_, at) => putPane(at));
  changed();

  const color = new Color();
  const shine = new Color();
  const white = new Color("#ffffff");
  const corner = new Vector3();
  const block = new Box3();
  const farCorners = towerCorners(scene);
  const middle = (axis: "x" | "y" | "z"): number => (farCorners.length === 0 ? 0 : (Math.min(...farCorners.map((one) => one[axis])) + Math.max(...farCorners.map((one) => one[axis]))) / 2);

  return {
    objects: [windows, rounds, solids],
    extent: { corners: farCorners, center: { x: middle("x"), y: middle("y"), z: middle("z") } },
    has: (record) => records.has(record),
    pick(ray: Raycaster) {
      const hit = ray.intersectObject(windows)[0];
      if (hit?.faceIndex === undefined || hit.faceIndex === null) return undefined;
      const pane = panes[owner[hit.faceIndex]!]!;
      // The ray goes through a closed tower only between two windows. The glass on the far side is then behind the frame.
      if (states[pane.run]!.now < 0.5 && hit.face !== null && hit.face !== undefined && hit.face.normal.dot(ray.ray.direction) > 0) return undefined;
      const frame = ray.intersectObject(rounds)[0];
      if (frame !== undefined && frame.distance < hit.distance) return undefined;
      const covered = places.some(({ x, z, width, depth, height }) => {
        block.min.set(x - width / 2, 0, z - depth / 2);
        block.max.set(x + width / 2, height, z + depth / 2);
        const near = ray.ray.intersectBox(block, corner);
        return near !== null && near.distanceTo(ray.ray.origin) < hit.distance;
      });
      return covered ? undefined : { record: pane.record, value: pane.edge, distance: hit.distance };
    },
    paint(theme: TowerTheme, highlight: (record: string) => Highlight) {
      places.forEach((_, at) => void solids.setColorAt(at, color.set(theme.place)));
      runs.forEach((run, at) => {
        for (const part of [0, 1, 2]) rounds.setColorAt(at * 3 + part, color.set(theme.frame));
        for (let part = 1; part < runLine(run).length; part += 1) solids.setColorAt(runBoxes[at]! + part - 1, color.set(theme.run));
      });
      let moved = false;
      panes.forEach((pane, at) => {
        const level = highlight(pane.record);
        color.set(level === 2 ? theme.pick : level === 1 ? theme.hover : (pane.edge.color ?? theme.glass));
        shine.copy(color).lerp(white, SHINE);
        for (let part = 0; part <= pane.parts; part += 1) {
          tint.setXYZ(pane.first + part * 2, color.r, color.g, color.b);
          tint.setXYZ(pane.first + part * 2 + 1, shine.r, shine.g, shine.b);
        }
        const line = runLine(runs[pane.run]!).length - 1;
        for (let part = 0; part < line; part += 1) solids.setColorAt(lineBoxes[at]! + part, color);
        if (level === pane.level) return;
        pane.level = level;
        putPane(at);
        moved = true;
      });
      if (moved) changed();
      tint.needsUpdate = true;
      for (const { instanceColor } of [rounds, solids]) if (instanceColor !== null) instanceColor.needsUpdate = true;
    },
    step({ seconds, settle }: StageFrame) {
      const moving = states.flatMap(({ goal, now }, at) => (goal === now ? [] : [at]));
      if (moving.length === 0) return false;
      for (const at of moving) {
        const state = states[at]!;
        const next = state.now + Math.sign(state.goal - state.now) * (seconds / TOWER_OPEN_TIME);
        state.now = settle || (state.goal - next) * (state.goal - state.now) <= 0 ? state.goal : next;
        putRun(at);
      }
      const active = new Set(moving);
      panes.forEach(({ run }, at) => {
        if (active.has(run)) putPane(at);
      });
      changed();
      return states.some(({ goal, now }) => goal !== now);
    },
    setOpen(run, open) {
      const at = runs.findIndex(({ id }) => id === run);
      if (at >= 0) states[at]!.goal = open ? 1 : 0;
    },
    dispose() {
      glass.dispose();
      shiny.dispose();
      matt.dispose();
      round.dispose();
      rounds.dispose();
      box.dispose();
      solids.dispose();
    },
  };
}
