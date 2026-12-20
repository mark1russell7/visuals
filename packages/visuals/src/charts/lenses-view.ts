import { chartElements, setAttribute as set, tabStop } from "./dom.ts";
import { checkLenses, choiceKey, chosenLens, type Lens, type LensFault } from "./lenses-model.ts";
import { omissionLog, type ChartLogger } from "./log.ts";
import { createSelection, type Selection } from "./selection.ts";
import { renderTelemetry, type ChartRenderCause, type ChartTelemetry } from "./telemetry.ts";

/** The options of a lens bar. */
export interface LensBarOptions {
  /** The name of the bar for a person who does not see it, for example "The order of the queue". */
  readonly label: string;
  /** The first lenses of the bar, in their order. */
  readonly lenses: readonly Lens[];
  /**
   * The choice that the bar shares with the other views of the page. Give one choice from `createSelection` to each bar.
   * Each bar and each view that listens to it then has the same lens. A bar with no choice has its own.
   */
  readonly choice?: Selection | undefined;
  /** This function starts after a person chooses a different lens in this bar. */
  readonly onLens?: ((id: string) => void) | undefined;
  /** The logger of the warnings about lenses with a fault. */
  readonly logger?: ChartLogger | undefined;
  /** The tracer and the meter of the renders of the bar. The entry `./charts/otel` gives them. */
  readonly telemetry?: ChartTelemetry | undefined;
}

/** The view of a lens bar in a page: a row of buttons, and the sentence of the chosen lens. */
export interface LensBarView {
  /** The element of the bar. It is in the container. */
  readonly element: HTMLElement;
  /** This function gives the key of the chosen lens. */
  lens(): string | undefined;
  /** This function chooses a lens from the page. It does not start `onLens`. A key with no lens has no effect. */
  setLens(id: string): void;
  /** This function sets new lenses. The chosen lens stays when the new lenses have its key. */
  setLenses(lenses: readonly Lens[]): void;
  /** This function gives the faults of the lenses. */
  faults(): readonly LensFault[];
  /** This function removes the bar from the page. */
  dispose(): void;
}

/**
 * This function makes a lens bar in a container of a page. The style sheet `@mark1russell7/visuals/charts.css` draws it.
 *
 * The bar is a group of radio buttons with one tab stop. The arrow keys, `Home` and `End` choose a lens.
 * The bar writes the chosen lens to the choice, so each view that shares the choice changes with it.
 */
export function createLensBar(container: HTMLElement, options: LensBarOptions): LensBarView {
  const { make } = chartElements(container.ownerDocument);
  const choice = options.choice ?? createSelection();
  const log = omissionLog("lenses", options.logger);
  const record = renderTelemetry("lenses", options.telemetry);
  let lenses = options.lenses;
  let faults = checkLenses(lenses);
  let buttons: readonly HTMLButtonElement[] = [];

  const element = make("div", "visuals-chart visuals-lenses");
  const row = make("div", "visuals-lenses-row");
  row.setAttribute("role", "radiogroup");
  row.setAttribute("aria-label", options.label);
  const say = make("p", "visuals-lenses-say");
  say.setAttribute("aria-live", "polite");
  element.append(row, say);

  const chosen = (): Lens | undefined => (faults.length > 0 ? undefined : chosenLens(lenses, choice.keys()));

  function mark(focus: boolean): void {
    const now = chosen();
    buttons.forEach((button, at) => {
      const on = lenses[at]?.id === now?.id;
      set(button, "aria-checked", String(on));
      if (on) tabStop(buttons, button, focus);
    });
    say.textContent = now?.say ?? "";
  }

  /** This function chooses the lens of a button for a person. */
  function pick(at: number, focus: boolean): void {
    const next = lenses[at];
    if (next === undefined) return;
    const before = chosen()?.id;
    choice.set([next.id]);
    mark(focus);
    if (next.id !== before) options.onLens?.(next.id);
  }

  function draw(cause: ChartRenderCause): void {
    record(cause, () => {
      faults = checkLenses(lenses);
      buttons =
        faults.length > 0
          ? []
          : lenses.map((lens, at) => {
              const button = make("button", "visuals-lenses-lens");
              button.setAttribute("type", "button");
              button.setAttribute("role", "radio");
              button.textContent = lens.name;
              button.addEventListener("click", () => {
                pick(at, false);
              });
              button.addEventListener("keydown", (event) => {
                if (event.altKey || event.ctrlKey || event.metaKey) return;
                const next = choiceKey(event.key, at, lenses.length);
                if (next === undefined) return;
                event.preventDefault();
                pick(next, true);
              });
              return button;
            });
      row.replaceChildren(...buttons);
      const state = faults.length > 0 ? "fault" : lenses.length === 0 ? "empty" : "ready";
      set(element, "data-state", state);
      // The other views of the choice then know the first lens of the bar.
      const now = chosen();
      if (now !== undefined && !choice.has(now.id)) choice.set([now.id]);
      mark(false);
      void log(options.label, faults);
      return { state, marks: buttons.length };
    });
  }

  draw("create");
  const unlisten = choice.listen(() => {
    mark(false);
  });
  container.append(element);
  let on = true;

  return {
    element,
    lens: () => chosen()?.id,
    setLens(id): void {
      if (lenses.some((lens) => lens.id === id)) choice.set([id]);
    },
    setLenses(next): void {
      lenses = next;
      draw("data");
    },
    faults: () => faults,
    dispose(): void {
      if (!on) return;
      on = false;
      unlisten();
      element.remove();
    },
  };
}
