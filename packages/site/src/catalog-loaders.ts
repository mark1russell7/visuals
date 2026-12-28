// The modules of the examples of the catalog. A bundler needs the text of each import, so the list is written here. A test compares it with the records.

/** What a page can do with a mounted example. */
export interface MountedExample {
  destroy(): void;
}

/** The mount function of a record. */
export type MountExample = (element: HTMLElement, input: { readonly props: unknown; readonly rows: unknown }) => MountedExample;

/** The module of each entry that has an example. The page loads a module when its example comes near the screen. */
export const LOADERS: Readonly<Record<string, () => Promise<object>>> = {
  "./charts/bars": () => import("@mark1russell7/visuals/charts/bars"),
  "./charts/chips": () => import("@mark1russell7/visuals/charts/chips"),
  "./charts/dag": () => import("@mark1russell7/visuals/charts/dag"),
  "./charts/dots": () => import("@mark1russell7/visuals/charts/dots"),
  "./charts/fan": () => import("@mark1russell7/visuals/charts/fan"),
  "./charts/flow": () => import("@mark1russell7/visuals/charts/flow"),
  "./charts/graph": () => import("@mark1russell7/visuals/charts/graph"),
  "./charts/heat": () => import("@mark1russell7/visuals/charts/heat"),
  "./charts/held": () => import("@mark1russell7/visuals/charts/held"),
  "./charts/lanes": () => import("@mark1russell7/visuals/charts/lanes"),
  "./charts/lenses": () => import("@mark1russell7/visuals/charts/lenses"),
  "./charts/line": () => import("@mark1russell7/visuals/charts/line"),
  "./charts/queue": () => import("@mark1russell7/visuals/charts/queue"),
  "./charts/ranges": () => import("@mark1russell7/visuals/charts/ranges"),
  "./charts/rhythm": () => import("@mark1russell7/visuals/charts/rhythm"),
  "./charts/rollout": () => import("@mark1russell7/visuals/charts/rollout"),
  "./charts/stepper": () => import("@mark1russell7/visuals/charts/stepper"),
  "./charts/table": () => import("@mark1russell7/visuals/charts/table"),
  "./charts/timeline": () => import("@mark1russell7/visuals/charts/timeline"),
  "./charts/waves": () => import("@mark1russell7/visuals/charts/waves"),
  "./scenes/capacity": () => import("@mark1russell7/visuals/scenes/capacity"),
  "./scenes/edge-tower": () => import("@mark1russell7/visuals/scenes/edge-tower"),
  "./scenes/floor": () => import("@mark1russell7/visuals/scenes/floor"),
  "./scenes/globe": () => import("@mark1russell7/visuals/scenes/globe"),
  "./scenes/globe-still": () => import("@mark1russell7/visuals/scenes/globe-still"),
  "./scenes/graph": () => import("@mark1russell7/visuals/scenes/graph"),
  "./scenes/lens": () => import("@mark1russell7/visuals/scenes/lens"),
  "./scenes/lens-lanes": () => import("@mark1russell7/visuals/scenes/lens-lanes"),
  "./scenes/orbits": () => import("@mark1russell7/visuals/scenes/orbits"),
  "./scenes/scrubber": () => import("@mark1russell7/visuals/scenes/scrubber"),
  "./scenes/slabs": () => import("@mark1russell7/visuals/scenes/slabs"),
  "./scenes/stage": () => import("@mark1russell7/visuals/scenes/stage"),
  "./scenes/terrain": () => import("@mark1russell7/visuals/scenes/terrain"),
  "./scenes/work-graph": () => import("@mark1russell7/visuals/scenes/work-graph"),
};

/** This function gives the mount function of a record: a function of the module of its entry. */
export async function loadMount(entry: string, name: string): Promise<MountExample> {
  const found = (await LOADERS[entry]?.()) as Readonly<Record<string, unknown>> | undefined;
  const mount = found?.[name];
  if (typeof mount !== "function") throw new Error(`The entry ${entry} has no function ${name}.`);
  return mount as MountExample;
}
