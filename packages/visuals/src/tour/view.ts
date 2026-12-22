import { chartElements } from "../charts/dom.ts";
import type { ChartLogger } from "../charts/log.ts";
import { createStepper } from "../charts/stepper-view.ts";
import type { ChartTelemetry } from "../charts/telemetry.ts";
import { checkTour, type TourStop } from "./model.ts";

/** The words of the controls of a tour. */
export interface TourWords {
  readonly play: string;
  readonly pause: string;
  readonly next: string;
  readonly back: string;
  /** The text of the button that goes to the first stop. */
  readonly restart: string;
  readonly close: string;
  /** This function gives the text of the place in the tour. `number` starts at 1. */
  readonly at: (number: number, count: number) => string;
  /** This function gives the text of a tour that cannot continue, from the message of its error. */
  readonly fault: (message: string) => string;
}

/** The English words of a tour. */
export const TOUR_WORDS: TourWords = {
  play: "Play",
  pause: "Pause",
  next: "Next",
  back: "Back",
  restart: "Start again",
  close: "Close the tour",
  at: (number, count) => `${String(number)} of ${String(count)}`,
  fault: (message) => `The tour stopped: ${message}`,
};

/** The time at each stop of a tour that plays, in milliseconds. */
export const TOUR_INTERVAL = 8000;

/** The options of a tour. `T` is a stop with the fields of the page. */
export interface TourOptions<T extends TourStop> {
  /** The name of the tour for a person who does not see it, for example "A tour of the cluster". */
  readonly label: string;
  readonly stops: readonly T[];
  /**
   * This function moves the picture to a stop: the camera, the selection and the time. The page gives it.
   * The tour starts it for the first stop and after each change. An error of it stops the tour, and the tour shows and logs it.
   */
  readonly onStop: (stop: T, index: number) => void;
  /** This function runs after the reader closes the tour. With no function, the tour has no button to close it. */
  readonly onClose?: (() => void) | undefined;
  /** The time at each stop, in milliseconds. The default is `TOUR_INTERVAL`. */
  readonly interval?: number | undefined;
  /** With `true`, the tour plays from the start. A person who asks for less motion gets a tour that waits. */
  readonly autoplay?: boolean | undefined;
  /** The words of the controls. The default is `TOUR_WORDS`. */
  readonly words?: Partial<TourWords> | undefined;
  /** The logger of a fault of the stops or of an error of `onStop`. */
  readonly logger?: ChartLogger | undefined;
  /** The tracer and the meter of the tour. Each stop is one render of the kind `stepper`. The entry `./charts/otel` gives them. */
  readonly telemetry?: ChartTelemetry | undefined;
}

/** The view of a tour in a page. */
export interface TourView<T extends TourStop> {
  /** The element of the tour. It is in the container. */
  readonly element: HTMLElement;
  /** This function gives the stop of the tour, or `undefined` for a tour with no stop. */
  stop(): T | undefined;
  /** This function tells if the tour plays. */
  playing(): boolean;
  play(): void;
  pause(): void;
  /** This function goes to the next stop. At the end, the tour stays. */
  next(): void;
  /** This function goes to the stop before. At the start, the tour stays. */
  back(): void;
  /** This function goes to the first stop. */
  restart(): void;
  /** This function stops the tour and removes it from the page. It does not start `onClose`. */
  dispose(): void;
}

/**
 * This function makes a guided tour in a container of a page. The style sheets `charts.css` and `tour.css` draw it.
 *
 * The tour is a card with the title and the text of a stop, and the controls below it. The page moves its picture in `onStop`.
 * The controls are a tick stepper. While a button has the focus, the arrow keys go to the stop before or after, and `Home` goes to the first.
 * `Escape` closes a tour that has `onClose`. A screen reader says each stop.
 */
export function createTour<T extends TourStop>(container: HTMLElement, options: TourOptions<T>): TourView<T> {
  const { make } = chartElements(container.ownerDocument);
  const words: TourWords = { ...TOUR_WORDS, ...options.words };
  const { stops, onClose } = options;
  const [fault] = checkTour(stops);

  const element = make("div", "visuals-chart visuals-tour");
  const card = make("div", "visuals-tour-card");
  // The title and the text are one message, so a screen reader says both after each change.
  card.setAttribute("aria-live", "polite");
  card.setAttribute("aria-atomic", "true");
  const title = make("p", "visuals-tour-title");
  const text = make("p", "visuals-tour-text");
  card.append(title, text);
  element.append(card);
  container.append(element);

  const stepper = createStepper<number>(element, {
    label: options.label,
    start: 0,
    tick: (at) => (at + 1 < stops.length ? at + 1 : undefined),
    draw: (at) => {
      if (fault !== undefined) throw new Error(fault.message);
      const stop = stops[at]!;
      title.textContent = stop.title;
      text.textContent = stop.text;
      options.onStop(stop, at);
    },
    interval: options.interval ?? TOUR_INTERVAL,
    autoplay: options.autoplay,
    words: { play: words.play, pause: words.pause, step: words.next, back: words.back, reset: words.restart, at: (at) => words.at(at + 1, stops.length), fault: words.fault },
    logger: options.logger,
    telemetry: options.telemetry,
  });

  function dispose(): void {
    stepper.dispose();
    element.remove();
  }
  if (onClose !== undefined) {
    const close = (): void => {
      dispose();
      onClose();
    };
    const button = make("button", "visuals-tour-close");
    button.setAttribute("type", "button");
    button.setAttribute("aria-keyshortcuts", "Escape");
    button.textContent = words.close;
    button.addEventListener("click", close);
    stepper.element.append(button);
    element.addEventListener("keydown", (event) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      close();
    });
  }

  return { element, stop: () => (fault === undefined ? stops[stepper.state()] : undefined), playing: stepper.playing, play: stepper.play, pause: stepper.pause, next: stepper.step, back: stepper.back, restart: stepper.reset, dispose };
}
