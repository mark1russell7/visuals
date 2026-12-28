import type { TowerData, TowerEdge } from "@mark1russell7/visuals/edge-tower";

/** The parts of a small shop, each with the services in it. */
const PARTS: Readonly<Record<string, readonly string[]>> = {
  Shop: ["cart", "search", "account"],
  Orders: ["checkout", "prices", "returns"],
  Store: ["stock", "items"],
  Mail: ["letters"],
};

/** The calls between two parts, each with its count. A person who counts them sees the number on the tower. */
const CALLS: readonly { readonly from: string; readonly to: string; readonly count: number; readonly color: string }[] = [
  { from: "Shop", to: "Orders", count: 48, color: "#1f5fa8" },
  { from: "Shop", to: "Store", count: 12, color: "#1f7f68" },
  { from: "Orders", to: "Store", count: 120, color: "#1f7f68" },
  { from: "Orders", to: "Mail", count: 6, color: "#c9730a" },
];

/** This function gives the calls between two parts. Each call goes from one service to the next service of the other part. */
const callsOf = ({ from, to, count, color }: (typeof CALLS)[number]): readonly TowerEdge[] => {
  const [sources, targets] = [PARTS[from] ?? [], PARTS[to] ?? []];
  return Array.from({ length: count }, (_, at) => ({
    id: `${from} ${to} ${String(at + 1)}`,
    label: `Call ${String(at + 1)}`,
    source: sources[at % sources.length]!,
    target: targets[Math.floor(at / sources.length) % targets.length]!,
    color,
  }));
};

/** The calls of a small shop: a graph with many edges between the same two groups. */
export const TOWER_SAMPLE: TowerData = {
  nodes: Object.entries(PARTS).flatMap(([group, services]) => services.map((id) => ({ id, label: `${id[0]!.toUpperCase()}${id.slice(1)}`, group }))),
  edges: CALLS.flatMap(callsOf),
};
