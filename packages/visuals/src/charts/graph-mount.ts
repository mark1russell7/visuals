import type { GraphData, GraphDirection, GraphInput, GraphLayoutOptions, TreeData } from "./graph-model.ts";
import { createGraph, type GraphLook, type GraphRow } from "./graph-view.ts";
import type { ChartLogger } from "./log.ts";
import type { ChartSelection } from "./selection.ts";
import type { ChartTelemetry } from "./telemetry.ts";

/** The props of the graph view in a page document. Each prop is optional, and `GRAPH_RECORD` and `TREE_RECORD` have their JSON Schema. */
export interface GraphProps {
  /** The name of the chart for a person who does not see it. */
  readonly label?: string | undefined;
  /** The direction of the edges: down, or to the right. */
  readonly direction?: GraphDirection | undefined;
}

/** The payload of the event `pick` of the graph view: the id of the chosen node as text, or `null`. */
export interface GraphPicked {
  readonly id: string | null;
}

/** The input of `mountGraph` and `mountTree`: the props and the rows of a block of a page, and the function that gets the events. */
export interface GraphMountInput<Rows> {
  readonly props?: GraphProps | null | undefined;
  /** The rows: data of the shape after its check. */
  readonly rows?: Rows | null | undefined;
  /** This function gets the event `pick` when a person chooses a node. */
  readonly emit?: ((event: "pick", payload: GraphPicked) => void) | undefined;
  /** The logger of the warnings of the chart. With no logger, the warnings go to otel-ts in Node, and nowhere in a browser. */
  readonly logger?: ChartLogger | undefined;
  /** The router of the edges. A page with a bundler gives `graphRoutes()` of `./charts/graph-routes`. With no router, the edges get the router `avoid` of `ireko`. */
  readonly router?: GraphLayoutOptions["router"];
  /** The tracer and the meter of the page, for a span and the metrics of each render. With no telemetry, a render records nothing. */
  readonly telemetry?: ChartTelemetry | undefined;
  /** The selection that the chart shares with other viewers of the page. A row of it is a node. */
  readonly selection?: ChartSelection<GraphRow> | undefined;
}

/** A graph view that a host of components put in its page. */
export interface GraphMount<Rows> {
  /** This function shows new rows and new props. A prop that the new props do not have gets its default again. */
  update(rows: Rows | null | undefined, props?: GraphProps | null): void;
  /** This function removes the chart from the page. */
  destroy(): void;
}

const NO_GRAPH: GraphData = { nodes: [], edges: [] };
const NO_TREE: TreeData = { nodes: [] };

/** This function gives the full look of a set of props, so an absent prop replaces the prop before it. */
const lookOf = (props: GraphProps | null | undefined, label: string): GraphLook & { readonly label: string } => ({
  label: props?.label ?? label,
  direction: props?.direction ?? "down",
});

/** This function gives the text of the id of the chosen node. */
const idOf = (rows: readonly { readonly id: unknown }[], index: number | undefined): string | null => (index === undefined ? null : String(rows[index]?.id ?? ""));

/** This function puts the view of one shape in an element. `inputOf` names the shape of the rows, and `none` is the data of a host that gives no rows. */
function mountShape<Rows extends GraphData | TreeData>(element: HTMLElement, input: GraphMountInput<Rows>, none: Rows, label: string, inputOf: (data: Rows) => GraphInput): GraphMount<Rows> {
  let rows = input.rows ?? none;
  const view = createGraph(element, {
    ...lookOf(input.props, label),
    input: inputOf(rows),
    logger: input.logger,
    router: input.router,
    telemetry: input.telemetry,
    selection: input.selection,
    onNode: (index) => {
      input.emit?.("pick", { id: idOf(rows.nodes, index) });
    },
  });
  return {
    update(next, props): void {
      rows = next ?? none;
      view.setInput(inputOf(rows), lookOf(props, label));
    },
    destroy(): void {
      view.dispose();
    },
  };
}

/**
 * This function puts a graph view in an element for a host of components. `GRAPH_RECORD` names this function as the live component.
 * The host gives the data of the shape `graph` and the props, and it gets the event `pick`.
 */
export function mountGraph(element: HTMLElement, input: GraphMountInput<GraphData>): GraphMount<GraphData> {
  return mountShape(element, input, NO_GRAPH, "Nodes and edges", (data) => ({ shape: "graph", data }));
}

/**
 * This function puts a tree view in an element for a host of components. `TREE_RECORD` names this function as the live component.
 * The host gives the data of the shape `tree` and the props, and it gets the event `pick`.
 */
export function mountTree(element: HTMLElement, input: GraphMountInput<TreeData>): GraphMount<TreeData> {
  return mountShape(element, input, NO_TREE, "A tree of nodes", (data) => ({ shape: "tree", data }));
}
