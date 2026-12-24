import { PICTURE_SCHEMA, pathOf, type LayoutPicture, type PictureBox, type PictureLabel } from "@mark1russell7/layout-contract";
import type { PictureBeats } from "@mark1russell7/visuals/graph/rhythm";

/** One node of the sample graph. */
interface BeatNode {
  readonly id: string;
  readonly name: string;
  /** The count of its beats in one loop. */
  readonly beats: number;
  readonly x: number;
  readonly y: number;
}

/** The nodes of the sample. The light and the pump have 3 and 4 beats, so they meet only at the start of the loop. */
const NODES: readonly BeatNode[] = [
  { id: "light", name: "Light", beats: 3, x: 0, y: 0 },
  { id: "pump", name: "Pump", beats: 4, x: 340, y: 0 },
  { id: "fan", name: "Fan", beats: 6, x: 170, y: 210 },
];

const SIZE = { w: 200, h: 100 };

const boxes: readonly PictureBox[] = NODES.map(({ id, x, y }) => ({ id, x, y, ...SIZE }));

const labels: readonly PictureLabel[] = NODES.map(({ id, name, beats, x, y }) => ({
  id: `${id}-name`,
  box: id,
  x: x + 10,
  y: y + 22,
  w: SIZE.w - 20,
  h: 24,
  lines: [`${name}, ${String(beats)} beats`],
  lineHeight: 24,
  font: "600 18px sans-serif",
  align: "center",
}));

/** The picture of the sample: three nodes, each with a route to the two others. */
export const BEATS_PICTURE: LayoutPicture = {
  schema: PICTURE_SCHEMA,
  boxes,
  routes: [
    { id: "light-pump", source: "light", target: "pump", path: pathOf([{ x: 200, y: 50 }, { x: 340, y: 50 }]) },
    { id: "pump-fan", source: "pump", target: "fan", path: pathOf([{ x: 440, y: 100 }, { x: 440, y: 260 }, { x: 370, y: 260 }]) },
    { id: "light-fan", source: "light", target: "fan", path: pathOf([{ x: 100, y: 100 }, { x: 100, y: 260 }, { x: 170, y: 260 }]) },
  ],
  labels,
};

/** The beats of each node in one loop. */
export const BEATS: PictureBeats = Object.fromEntries(NODES.map(({ id, beats }) => [id, beats]));

/** This function gives the name of a node for a person. */
export const beatName = (id: string): string => NODES.find((node) => node.id === id)?.name ?? id;

/** The ids of the nodes, in the order of the buttons. */
export const BEAT_NODES: readonly string[] = NODES.map(({ id }) => id);
