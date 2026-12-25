import { BoxGeometry, BufferAttribute, BufferGeometry, Color, DoubleSide, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, type Raycaster } from "three";
import type { Highlight } from "../highlight.ts";
import type { StageContent } from "../stage/stage.ts";
import type { StageTheme } from "../theme.ts";
import { routeShapes, workCorners, type FloorPoint, type WorkBlock, type WorkGraph } from "./blocks.ts";
import type { WorkGraphColors } from "./still.ts";

/** The colors of a work graph on a stage. */
export interface WorkGraphTheme extends StageTheme, WorkGraphColors {
  /** The color of a task that waits for the selected task or for the task under the pointer, and of the links between them. */
  readonly waiting: string;
  readonly hover: string;
  readonly pick: string;
}

/** The options of the content of a work graph. */
export interface WorkGraphContentOptions {
  /** This function gives the record of a task. The default is the id of the task as a text. */
  readonly recordOf?: ((block: WorkBlock) => string) | undefined;
}

/** The height of the links above the floor. */
const LIFT = 0.5;

/**
 * This function makes the content of a stage for a work graph. It has one mesh of blocks, and one flat mesh of the links.
 *
 * - A pick gives the block of a task.
 * - The tasks that wait for a selected task get the color `waiting`. The links on the way get it too.
 *   The task under the pointer shows the same when no task is selected.
 */
export function workGraphContent(graph: WorkGraph, options: WorkGraphContentOptions = {}): StageContent<WorkBlock, WorkGraphTheme> {
  const { blocks, routes, width, depth } = graph;
  const records = blocks.map((block) => options.recordOf?.(block) ?? String(block.id));
  const known = new Set(records);
  const box = new BoxGeometry(1, 1, 1);
  const material = new MeshStandardMaterial({ roughness: 0.85, metalness: 0 });
  const mesh = new InstancedMesh(box, material, blocks.length);
  const matrix = new Matrix4();
  blocks.forEach(({ x, z, w, d, h }, at) => void mesh.setMatrixAt(at, matrix.makeScale(w, h, d).setPosition(x + w / 2, h / 2, z + d / 2)));

  // Each shape is convex, so its triangles start at its first point.
  const corners: number[] = [];
  const ends: number[] = [];
  const put = ({ x, z }: FloorPoint): void => void corners.push(x, LIFT, z);
  for (const { points } of routes) {
    for (const [first, ...rest] of routeShapes(points)) rest.slice(1).forEach((point, at) => [first!, rest[at]!, point].forEach(put));
    ends.push(corners.length / 3);
  }
  const floor = new BufferGeometry();
  floor.setAttribute("position", new BufferAttribute(new Float32Array(corners), 3));
  const paint = new BufferAttribute(new Float32Array(corners.length), 3);
  floor.setAttribute("color", paint);
  const ink = new MeshBasicMaterial({ vertexColors: true, side: DoubleSide });
  const color = new Color();

  return {
    objects: [mesh, new Mesh(floor, ink)],
    extent: { corners: workCorners(graph), center: { x: width / 2, y: 0, z: depth / 2 } },
    has: (record) => known.has(record),
    pick(ray: Raycaster) {
      const hit = ray.intersectObject(mesh)[0];
      return hit?.instanceId === undefined ? undefined : { record: records[hit.instanceId]!, value: blocks[hit.instanceId]!, distance: hit.distance };
    },
    paint(theme: WorkGraphTheme, highlight: (record: string) => Highlight) {
      const levels = records.map(highlight);
      const chosen = levels.includes(2) ? levels.indexOf(2) : levels.indexOf(1);
      const waiting = new Set(blocks[chosen]?.waiting);
      blocks.forEach((_, at) => void mesh.setColorAt(at, color.set(levels[at] === 2 ? theme.pick : levels[at] === 1 ? theme.hover : waiting.has(at) ? theme.waiting : theme.block)));
      if (mesh.instanceColor !== null) mesh.instanceColor.needsUpdate = true;
      let vertex = 0;
      routes.forEach(({ source, target }, at) => {
        // A link is on the way when its task waits, and the task before it is the chosen one or waits too.
        color.set(waiting.has(target) && (source === chosen || waiting.has(source)) ? theme.waiting : theme.route);
        for (; vertex < ends[at]!; vertex += 1) paint.setXYZ(vertex, color.r, color.g, color.b);
      });
      paint.needsUpdate = true;
    },
    dispose() {
      box.dispose();
      material.dispose();
      mesh.dispose();
      floor.dispose();
      ink.dispose();
    },
  };
}
