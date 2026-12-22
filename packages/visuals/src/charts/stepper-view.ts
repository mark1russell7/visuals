import { lessMotion } from "../motion.ts";
import { chartElements, setAttribute as set } from "./dom.ts";
import { omissionLog, type ChartLogger } from "./log.ts";
import { tickBack, tickForward, tickStart, type TickPlace, type TickProcess } from "./stepper-model.ts";
import { renderTelemetry, type ChartRenderCause, type ChartTelemetry } from "./telemetry.ts";

/** The words of a tick stepper. */
export interface StepperWords {
  readonly play: string;
  readonly pause: string;
  readonly step: string;
  /** The text of the button that goes one tick back. */
  readonly back: string;
  readonly reset: string;
  /** This function gives the text of the place of the player, from the count of its ticks. `end` is true at the end. */
  readonly at: (index: number, end: boolean) => string;
  /** This function gives the text of a process that threw, from the message of its error. */
  readonly fault: (message: string) => string;
}

/** The English words of a tick stepper. */
export const STEPPER_WORDS: StepperWords = {
  play: "Play",
  pause: "Pause",
  step: "Step",
  back: "Back",
  reset: "Reset",
  at: (index, end) => (end ? `Tick ${String(index)}, the end` : `Tick ${String(index)}`),
  fault: (message) => `The player stopped: ${message}`,
};

/** The time between two ticks of a player that plays, in milliseconds. */
export const STEPPER_INTERVAL = 1000;

/** The options of a tick stepper. */
export interface StepperOptions<S> extends TickProcess<S> {
  /** The name of the player for a person who does not see it, for example "The ticks of the queue". */
  readonly label: string;
  /** This function draws one state. The page gives it. The player starts it for the start and after each change. */
  readonly draw: (state: S, index: number) => void;
  /** The time between two ticks, in milliseconds. The default is `STEPPER_INTERVAL`. */
  readonly interval?: number | undefined;
  /** With `true`, the player plays from the start. A person who asks for less motion gets a player that waits. */
  readonly autoplay?: boolean | undefined;
  /** With `true`, a player that plays starts again after the end. */
  readonly loop?: boolean | undefined;
  /** The words of the player. The default is `STEPPER_WORDS`. */
  readonly words?: Partial<StepperWords> | undefined;
  /** The logger of the error of a tick or of a drawing. */
  readonly logger?: ChartLogger | undefined;
  /** The tracer and the meter of the renders of the player. The entry `./charts/otel` gives them. */
  readonly telemetry?: ChartTelemetry | undefined;
}

/** The view of a tick stepper in a page: the buttons of the player, and the text of its place. */
export interface StepperView<S> {
  /** The element of the player. It is in the container. */
  readonly element: HTMLElement;
  /** This function gives the state of the player. */
  state(): S;
  /** This function gives the count of the ticks of the state. */
  index(): number;
  /** This function tells if the player plays. */
  playing(): boolean;
  play(): void;
  pause(): void;
  /** This function stops the player and goes one tick forward. */
  step(): void;
  /** This function stops the player and goes one tick back. At the start, the place stays. */
  back(): void;
  /** This function goes to the start of the process. A player that plays continues from there. */
  reset(): void;
  /** This function stops the player and removes it from the page. */
  dispose(): void;
}

/**
 * This function makes a player of a pure tick function in a container of a page. The style sheet `@mark1russell7/visuals/charts.css` draws it.
 *
 * The player has the buttons Play or Pause, Back, Step and Reset, and the text of its place. The page draws each state.
 * With the focus on a button, the left arrow goes back, the right arrow goes forward, and `Home` goes to the start.
 * A player out of view or on a hidden page does not tick. An error of a tick or of a drawing stops the player, and the player logs it.
 */
export function createStepper<S>(container: HTMLElement, options: StepperOptions<S>): StepperView<S> {
  const page = container.ownerDocument;
  const view = page.defaultView;
  const { make } = chartElements(page);
  const words: StepperWords = { ...STEPPER_WORDS, ...options.words };
  const interval = options.interval ?? STEPPER_INTERVAL;
  const log = omissionLog("stepper", options.logger);
  const record = renderTelemetry("stepper", options.telemetry);
  let place: TickPlace<S> = { state: options.start, index: 0, next: undefined };
  let timer: number | undefined;
  let playing = false;
  let visible = true;
  let fault: string | undefined;
  let on = true;

  const element = make("div", "visuals-chart visuals-stepper");
  element.setAttribute("role", "group");
  element.setAttribute("aria-label", options.label);
  const button = (name: string, text: string, press: () => void, key?: string): HTMLButtonElement => {
    const made = make("button", `visuals-stepper-${name}`);
    made.setAttribute("type", "button");
    made.textContent = text;
    if (key !== undefined) made.setAttribute("aria-keyshortcuts", key);
    made.addEventListener("click", press);
    return made;
  };
  const toggle = button("play", words.play, () => {
    if (playing) pause();
    else play();
  });
  const backward = button("back", words.back, back, "ArrowLeft");
  const forward = button("step", words.step, step, "ArrowRight");
  const first = button("reset", words.reset, reset, "Home");
  const keys: Readonly<Record<string, () => void>> = { ArrowLeft: back, ArrowRight: step, Home: reset };
  element.addEventListener("keydown", (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || !Object.hasOwn(keys, event.key)) return;
    event.preventDefault();
    keys[event.key]?.();
  });
  const status = make("span", "visuals-stepper-status");
  element.append(toggle, backward, forward, first, status);

  function show(): void {
    const end = place.next === undefined;
    set(element, "data-state", fault !== undefined ? "fault" : "ready");
    set(element, "data-playing", String(playing));
    toggle.textContent = playing ? words.pause : words.play;
    forward.disabled = end || fault !== undefined;
    backward.disabled = place.index === 0 || fault !== undefined;
    status.textContent = fault === undefined ? words.at(place.index, end) : words.fault(fault);
    // A screen reader then says each tick of a person, and it does not say each tick of a player that plays.
    set(status, "aria-live", playing ? "off" : "polite");
  }

  /** This function goes to a new place and draws it. An error stops the player. */
  function go(cause: ChartRenderCause, next: () => TickPlace<S>): void {
    try {
      record(cause, () => {
        place = next();
        fault = undefined;
        options.draw(place.state, place.index);
        return { state: "ready", marks: place.index };
      });
    } catch (error) {
      fault = error instanceof Error ? error.message : String(error);
      stop();
      void log(options.label, [{ part: `tick ${String(place.index)}`, message: fault }]);
    }
    show();
  }

  function stop(): void {
    playing = false;
    if (timer !== undefined) view?.clearTimeout(timer);
    timer = undefined;
  }

  function wait(): void {
    if (view === null || timer !== undefined) return;
    timer = view.setTimeout(() => {
      timer = undefined;
      if (!playing) return;
      if (visible && page.visibilityState !== "hidden") {
        if (place.next !== undefined) go("data", () => tickForward(options, place));
        else if (options.loop === true) go("data", () => tickStart(options));
        if (place.next === undefined && options.loop !== true) {
          stop();
          show();
        }
      }
      if (playing) wait();
    }, interval);
  }

  function play(): void {
    if (!on || playing || view === null) return;
    // A player at its end starts again.
    if (place.next === undefined) go("data", () => tickStart(options));
    if (fault !== undefined || place.next === undefined) return;
    playing = true;
    show();
    wait();
  }

  function pause(): void {
    stop();
    show();
  }

  function step(): void {
    stop();
    if (fault !== undefined) return;
    go("data", () => tickForward(options, place));
  }

  function back(): void {
    stop();
    if (fault !== undefined || place.index === 0) {
      show();
      return;
    }
    go("data", () => tickBack(options, place));
  }

  function reset(): void {
    go("data", () => tickStart(options));
  }

  container.append(element);
  go("create", () => tickStart(options));
  const watch =
    typeof view?.IntersectionObserver === "function"
      ? new view.IntersectionObserver((entries) => {
          visible = entries.at(-1)?.isIntersecting ?? visible;
        })
      : undefined;
  watch?.observe(element);
  if (options.autoplay === true && !lessMotion()) play();

  return {
    element,
    state: () => place.state,
    index: () => place.index,
    playing: () => playing,
    play,
    pause,
    step,
    back,
    reset,
    dispose(): void {
      if (!on) return;
      on = false;
      stop();
      watch?.disconnect();
      element.remove();
    },
  };
}
