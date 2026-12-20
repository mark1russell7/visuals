import type { Lens } from "./lenses-model.ts";
import { createLensBar, type LensBarView } from "./lenses-view.ts";
import type { ChartLogger } from "./log.ts";
import { createSelection } from "./selection.ts";

/** One row of the part `options` of the shape `options`: one lens of the bar. */
export interface LensOptionRow {
  /** The key of the lens. A number becomes its text. */
  readonly id: string | number;
  /** The text of the button of the lens. */
  readonly title: string;
  /** One sentence about the rule of the lens. */
  readonly summary?: string | null | undefined;
}

/** The data of the shape `options` that a lens bar reads. The bar does not read the parts `measures` and `recommended`. */
export interface LensRows {
  readonly options: readonly LensOptionRow[];
}

/** The props of the lens bar in a page document. Each prop is optional, and `LENSES_RECORD` has their JSON Schema. */
export interface LensBarProps {
  /** The name of the bar for a person who does not see it. */
  readonly label?: string | undefined;
  /** The key of the first chosen lens. The default is the first lens. */
  readonly lens?: string | undefined;
}

/** The payload of the event `lens` of a lens bar. */
export interface LensPicked {
  readonly id: string;
}

/** The input of `mountLensBar`: the props and the rows of a block of a page, and the function that gets the events. */
export interface LensBarMountInput {
  readonly props?: LensBarProps | null | undefined;
  /** The rows: data of the shape `options` after its check. */
  readonly rows?: LensRows | null | undefined;
  /** This function gets each event of the bar. The event `lens` comes after a person chooses a different lens. */
  readonly emit?: ((event: "lens", payload: LensPicked) => void) | undefined;
  /** The logger of the warnings about lenses with a fault. */
  readonly logger?: ChartLogger | undefined;
}

/** A lens bar that a host of components put in its page. */
export interface LensBarMount {
  /** This function shows new rows and new props. A prop that the new props do not have gets its default again. */
  update(rows: LensRows | null | undefined, props?: LensBarProps | null): void;
  /** This function removes the bar from the page. */
  destroy(): void;
}

/** The name of a bar with no prop `label`. */
const LABEL = "Lenses";

/** This function gives the lenses of the rows of the shape `options`, in the order of the rows. */
export function lensesOfOptions(rows: LensRows | null | undefined): Lens[] {
  const options = Array.isArray(rows?.options) ? rows.options : [];
  return options.map((option) => ({ id: String(option.id), name: option.title, say: option.summary ?? undefined }));
}

/**
 * This function puts a lens bar for the rows of the shape `options` in an element for a host of components.
 * `LENSES_RECORD` names this function as the live component. Each option is one lens, and its summary is the sentence of the lens.
 */
export function mountLensBar(element: HTMLElement, input: LensBarMountInput): LensBarMount {
  const { emit, logger } = input;
  // The choice stays when a new label makes a new bar.
  const choice = createSelection();
  let label = "";
  let view: LensBarView | undefined;

  function show(rows: LensRows | null | undefined, props: LensBarProps | null | undefined): void {
    const lenses = lensesOfOptions(rows);
    const next = props?.label ?? LABEL;
    if (view === undefined || next !== label) {
      view?.dispose();
      label = next;
      view = createLensBar(element, { label, lenses, choice, logger, onLens: (id) => emit?.("lens", { id }) });
    } else view.setLenses(lenses);
    if (props?.lens !== undefined) view.setLens(props.lens);
  }

  show(input.rows, input.props);
  return {
    update(rows, props): void {
      show(rows, props);
    },
    destroy(): void {
      view?.dispose();
      view = undefined;
    },
  };
}
