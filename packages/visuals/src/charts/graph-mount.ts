import type { GraphData, GraphDirection, GraphLayoutOptions, TreeData } from "./graph-model.ts";
import { createGraph, type GraphLook } from "./graph-view.ts";
import type { ChartLogger } from "./log.ts";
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

/**
 * This function puts a graph view in an element for a host of components. `GRAPH_RECORD` names this function as the live component.
 * The host gives the data of the shape `graph` and the props, and it gets the event `pick`.
 */
export function mountGraph(element: HTMLElement, input: GraphMountInput<GraphData>): GraphMount<GraphData> {
  let rows = input.rows ?? NO_GRAPH;
  const view = createGraph(element, {
    ...lookOf(input.props, "Nodes and edges"),
    input: { shape: "graph", data: rows },
    logger: input.logger,
    router: input.router,
    telemetry: input.telemetry,
    onNode: (index) => {
      input.emit?.("pick", { id: idOf(rows.nodes, index) });
    },
  });
  return {
    update(next, props): void {
      rows = next ?? NO_GRAPH;
      view.setInput({ shape: "graph", data: rows }, lookOf(props, "Nodes and edges"));
    },
    destroy(): void {
      view.dispose();
    },
  };
}

/**
 * This function puts a tree view in an element for a host of components. `TREE_RECORD` names this function as the live component.
 * The host gives the data of the shape `tree` and the props, and it gets the event `pick`.
 */
export function mountTree(element: HTMLElement, input: GraphMountInput<TreeData>): GraphMount<TreeData> {
  let rows = input.rows ?? NO_TREE;
  const view = createGraph(element, {
    ...lookOf(input.props, "A tree of nodes"),
    input: { shape: "tree", data: rows },
    logger: input.logger,
    router: input.router,
    telemetry: input.telemetry,
    onNode: (index) => {
      input.emit?.("pick", { id: idOf(rows.nodes, index) });
    },
  });
  return {
    update(next, props): void {
      rows = next ?? NO_TREE;
      view.setInput({ shape: "tree", data: rows }, lookOf(props, "A tree of nodes"));
    },
    destroy(): void {
      view.dispose();
    },
  };
}
