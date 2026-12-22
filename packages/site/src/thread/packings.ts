import { guillotine } from "@mark1russell7/packing/guillotine";
import { maxrects } from "@mark1russell7/packing/maxrects";
import { shelf } from "@mark1russell7/packing/shelf";
import { createContext, skyline, type PackInput, type PackOutput, type Strategy as PackStrategy } from "@mark1russell7/packing/skyline";
import { defineStrategy, type ArrangeInput, type Arrangement, type Strategy } from "ireko";

/** The options of a packer as a layout of a group. */
export interface PackingOptions {
  /** The target shape of the packed boxes: the width divided by the height. The value 1 is a square. */
  readonly shape: number;
  /** In the linked mode, the distance between the node and its children. The value 0 means 1.5 times the gap. */
  readonly distance: number;
}

/** A packer of `packing`, with the name that it has in the strategy catalog. */
interface Packer {
  readonly id: string;
  readonly description: string;
  readonly pack: (input: PackInput) => PackOutput;
}

/** The seed of each packer. These packers use no random number, so the seed has no effect on the places. */
const SEED = 1;

/** This function gives the packer of a strategy of `packing`, with the default options of the strategy. */
function packerOf<O>(strategy: PackStrategy<O>, description: string): Packer {
  return { id: strategy.id, description, pack: (input) => strategy.pack(input, strategy.defaults, createContext(SEED)) };
}

/** The packers that a group can name as its layout. Each one has its own entry in `packing`, so the build gets no other packer. */
const PACKERS: readonly Packer[] = [
  packerOf(skyline, "The skyline packer puts each box in the lowest place where it fits."),
  packerOf(maxrects, "The maxrects packer keeps each largest free rectangle, and puts a box in the one with the best fit."),
  packerOf(guillotine, "The guillotine packer cuts the free space in two parts after each box."),
  packerOf(shelf, "The shelf packer puts the boxes on shelves. Each shelf is as high as its highest box."),
];

/**
 * This function gives the places of the children of a node from a packer.
 *
 * - The packer picks the width that gives a shape near `options.shape`. The gap between two boxes is the gap of the node.
 * - A child with a subtree is as large as its extent.
 * - A child that the packer does not place is an error, because a box with no place is not visible.
 */
function arrange(packer: Packer, input: ArrangeInput<PackingOptions>): Arrangement {
  const { children, gap, mode, options, self } = input;
  // The items get the index as their id, so the order of the output of the packer has no effect.
  const items = children.map((child, index) => ({ id: String(index), w: child.extent.width, h: child.extent.height }));
  const { placements } = packer.pack({ container: { fixed: "none", aspect: options.shape }, items, gap });
  const corners = new Map(placements.map((place) => [place.id, place]));
  const width = Math.max(0, ...placements.map((place) => place.x + (items[Number(place.id)]?.w ?? 0)));
  const down = self.height + (options.distance > 0 ? options.distance : 1.5 * gap);
  const start = mode === "nested" ? { x: 0, y: 0 } : { x: (self.width - width) / 2, y: down };
  const offsets = children.map((child, index) => {
    const corner = corners.get(String(index));
    if (corner === undefined) throw new Error(`The packer ${packer.id} gives no place to the box ${child.id}.`);
    return { x: start.x + corner.x - child.extent.x, y: start.y + corner.y - child.extent.y };
  });
  return mode === "nested" ? { offsets } : { offsets, direction: "down" };
}

/**
 * The packers of `packing` as strategies of the layout engine. The name of each strategy is its id in the strategy catalog.
 * A group with `data.layout: "skyline"` gets its boxes packed. The option `shape` is the target shape, as in the strategy `columns`.
 */
export const packingStrategies: readonly Strategy<PackingOptions>[] = PACKERS.map((packer) =>
  defineStrategy<PackingOptions>({
    type: packer.id,
    description: packer.description,
    options: {
      shape: { type: "number", default: 1, min: 0.01, max: 100, description: "The target shape of the packed boxes: the width over the height. The value 1 is a square." },
      distance: { type: "number", default: 0, min: 0, description: "In the linked mode, the distance between the node and its children. The value 0 means 1.5 times the gap." },
    },
    arrange: (input) => arrange(packer, input),
  }),
);
