import type { Point3, Rect } from "@mark1russell7/layout-contract";
import type { StageView } from "../extent.ts";
import { leaderLine, type LeaderSide } from "../labels/leader.ts";
import { screenPoint } from "../screen.ts";
import type { StageContent, StageFrame } from "../stage/stage.ts";
import type { ViewAngles } from "../view.ts";
import { FLOOR_FAR, isFloorFar } from "./far.ts";
import { floorMatrix } from "./matrix.ts";
import { FLOOR_GAP, floorRect, floorSide, isFloorFree, placeFloorPanel } from "./place.ts";
import { bodyNodes, firstValue, type FloorBody, type FloorToneWords } from "./sheet.ts";
import { readFloorState, type FloorPanelState } from "./state.ts";
import { floorView, type FloorInsets } from "./view.ts";

/** The mark of a panel: the name of its record, and the points that give its space, for example the corners of its box. */
export interface FloorAnchor {
  readonly record: string;
  readonly corners: readonly Point3[];
}

/** The input of `open`. */
export interface FloorPanelOptions {
  readonly anchor: FloorAnchor;
  /** The title of the panel. A screen reader uses it as the name of the panel. */
  readonly title: string;
  /** The content of the panel: real elements of the page, with their links, inputs and listeners, or sheets of rows as data. */
  readonly body: FloorBody;
  /** The one value that the panel shows next to its title when the camera is far. The default is the value of the first row of a sheet. */
  readonly far?: string | undefined;
  /** The width of the panel, in CSS pixels of its own text. The default comes from the options of the layer. A narrow picture gives each panel its own width. */
  readonly width?: number | undefined;
  /** This value is true for a panel that stays open when a different panel opens. The default is false. */
  readonly pinned?: boolean | undefined;
  /** This value is false for a panel that opens with no move of the focus, for example at the start of a page. The default is true. */
  readonly focus?: boolean | undefined;
  /** This value is false for a panel that opens with no move of the camera. The default is true. */
  readonly glide?: boolean | undefined;
}

/**
 * The cause of a closed panel: its button, the key Escape, a different panel that opened, or a call of the page.
 * A page uses it for its telemetry.
 */
export type FloorCloseCause = "button" | "escape" | "replaced" | "call";

/** An open panel on the floor of a stage. */
export interface FloorPanel {
  readonly record: string;
  /** The element of the panel. */
  readonly element: HTMLElement;
  /** The element that holds the content. A page can change the content while the panel is open. */
  readonly body: HTMLElement;
  readonly pinned: boolean;
  /** The rectangle of the panel on the floor. */
  readonly box: Rect;
  /** The side of the mark that the panel is on. */
  readonly side: LeaderSide;
  /** This value is true while the camera is too far to read the panel. The panel then shows its title and one value. */
  readonly far: boolean;
  /** This function sets if the panel stays open when a different panel opens. */
  pin(on: boolean): void;
  /** This function gives the panel a new title, new content and a new value for the far line. With no `far`, the line has the value of the first row of a sheet. */
  fill(title: string, body: FloorBody, far?: string): void;
  /** This function gives the panel the new space of its mark. The panel moves only if its place is not free. */
  anchor(corners: readonly Point3[]): void;
  /** This function moves the camera to the panel and its mark. */
  frame(): void;
  close(cause?: FloorCloseCause): void;
}

/** The words of the panels. The default is English. */
export interface FloorWords {
  readonly close: string;
  readonly pin: string;
  /** This function gives the sentence that a screen reader says for a new panel. */
  readonly opened: (title: string) => string;
  /** This function gives the sentence that a screen reader says when the limit of the pins closes a panel. */
  readonly unpinned: (title: string) => string;
  /** The text of the button that brings the camera to a far panel. The page shows it as the tooltip of the button. */
  readonly read: string;
  readonly tones: FloorToneWords;
}

/** The options of `createFloorPanels`. */
export interface FloorPanelsOptions {
  /** This function moves the camera to a view. Use `(view) => stage.setView(view)`. With no function, the camera does not move. */
  readonly glide?: ((view: StageView) => void) | undefined;
  /** This function gives the corners of each other mark. A new panel keeps off them if it can. */
  readonly avoid?: ((record: string) => readonly (readonly Point3[])[]) | undefined;
  /** The length of one CSS pixel of a panel, in the unit of the stage. The default is `FLOOR_UNIT`. */
  readonly unit?: number | undefined;
  /** The height of the floor: the value of the axis y. The default is 0. */
  readonly level?: number | undefined;
  /** The default width of a panel, in CSS pixels. The default is `FLOOR_WIDTH`. */
  readonly width?: number | undefined;
  /** The distance between a panel and its mark, and between two panels, in the unit of the stage. The default is `FLOOR_GAP`. */
  readonly gap?: number | undefined;
  /** A picture with this width or less, in CSS pixels, is narrow. A panel then has the width of the picture, and the camera looks down to it. The default is `FLOOR_NARROW`. */
  readonly narrow?: number | undefined;
  /** This function gives the space of the picture that controls of the page cover. The camera keeps a panel off it. */
  readonly insets?: (() => FloorInsets) | undefined;
  /** A panel with less than this height in the picture, in CSS pixels, shows its title and one value in place of its content. The default is `FLOOR_FAR`. With 0, each panel keeps its content. */
  readonly farHeight?: number | undefined;
  /** The largest number of pinned panels. One more pin closes the panel with the oldest pin. The default is `FLOOR_PINS`, and the smallest value is 1. */
  readonly maxPinned?: number | undefined;
  /** This function gives the input of the panel of a record, for `restore`. A record with no mark gives `undefined`. The layer does not use `pinned`, `focus` and `glide` of the result. */
  readonly details?: ((record: string) => FloorPanelOptions | undefined) | undefined;
  readonly words?: Partial<FloorWords> | undefined;
  /** The layer starts this function after a panel opens. */
  readonly onOpen?: ((panel: FloorPanel) => void) | undefined;
  /** The layer starts this function after a panel closes. `open` is the number of the panels that are open. */
  readonly onClose?: ((panel: FloorPanel, cause: FloorCloseCause, open: number) => void) | undefined;
  /** The layer starts this function after an open panel gets a pin or loses it. */
  readonly onPin?: ((panel: FloorPanel) => void) | undefined;
  /**
   * The layer starts this function after the limit of the pins closes a panel. `closed` is the panel with the oldest pin, and `by` is the panel with the new pin.
   * `onClose` starts first, with the cause `replaced`.
   */
  readonly onPinLimit?: ((closed: FloorPanel, by: FloorPanel) => void) | undefined;
}

/** The panels on the floor of a stage. */
export interface FloorPanels {
  /** The element of the layer. It is in the container. */
  readonly element: HTMLElement;
  /** The content for the stage. Put it in `stackContents` after the content that the panels belong to. Each new stack can use it again. */
  readonly content: StageContent<never>;
  /** The open panels, in the sequence of their start. */
  readonly panels: readonly FloorPanel[];
  /** This function opens the panel of a mark. A mark has one panel: a second call gives the open panel the new content. */
  open(options: FloorPanelOptions): FloorPanel;
  /** This function gives the open panel of a record, or `undefined`. */
  panelOf(record: string): FloorPanel | undefined;
  /** This function closes each panel that is not pinned. */
  closeLoose(cause?: FloorCloseCause): void;
  /** This function gives the open panels as plain JSON: first the pinned panels from the oldest pin, and then the other panels. */
  state(): readonly FloorPanelState[];
  /**
   * This function opens the panels of a value of `state`, and it closes each other panel. The option `details` gives the content of each panel.
   *
   * - The value can come from outside. A value that is not a list changes nothing.
   * - The function ignores an `id` that has no mark. With too many pins, the newest pins stay.
   * - The focus and the camera do not move. An open panel keeps its element and its content.
   */
  restore(value: unknown): void;
  /** This function closes each panel and removes the layer. */
  dispose(): void;
}

/** The default length of one CSS pixel of a panel, in the unit of the stage. */
export const FLOOR_UNIT = 0.03;

/** The default width of a panel, in CSS pixels. */
export const FLOOR_WIDTH = 340;

/** The default largest width of a narrow picture, in CSS pixels. */
export const FLOOR_NARROW = 600;

/** The default largest number of pinned panels. */
export const FLOOR_PINS = 4;

/** The space at the left and at the right of a panel in a narrow picture, in CSS pixels. */
const NARROW_EDGE = 12;

/** The direction of the camera for a panel: from the front, so a line of text is horizontal in the picture. A narrow picture has a camera that is almost above. */
const WIDE_ANGLES: ViewAngles = { polar: 0.5, azimuth: 0 };
const NARROW_ANGLES: ViewAngles = { polar: 0.18, azimuth: 0 };

/** The smallest scale of the text of a panel, in a wide picture and in a narrow picture. */
const WIDE_SCALE = 0.95;
const NARROW_SCALE = 1;

/** The largest part of the height of the picture that a panel fills before its content gets a scroll bar. */
const TALLEST = 0.62;

const SVG = "http://www.w3.org/2000/svg";

const WORDS: FloorWords = {
  close: "Close",
  pin: "Pin",
  opened: (title) => `${title}: the panel is open.`,
  unpinned: (title) => `${title}: the panel is closed, because a different panel has its pin.`,
  read: "Read this panel",
  tones: { ok: "OK", warn: "Warning", bad: "Problem" },
};

/** The number of the layers of this page. It keeps the id of each title different. */
let layers = 0;

/** This function writes a number for CSS. Ten digits are sufficient for a picture of each size. */
function css(value: number): string {
  return String(Number(value.toPrecision(10)));
}

/**
 * This function makes a layer of panels that lie on the floor of a stage, each next to its mark. The style sheet `@mark1russell7/visuals/floor.css` draws it.
 *
 * - Use the container of the stage, and give it `position: relative`. The layer then fills the picture, above the canvas.
 * - Each panel is HTML with a CSS matrix from the camera. So a person selects its text, its links and inputs work, and a screen reader reads it.
 * - A leader line on the floor goes from the mark to its panel.
 * - `placeFloorPanel` gives each panel its place: a panel does not cover its mark or another open panel at any time.
 * - A new panel replaces the panels that are not pinned. The camera moves to the panel and its mark.
 * - The layer keeps `maxPinned` pinned panels. One more pin closes the panel with the oldest pin, and `onPinLimit` tells which one.
 * - A panel that is too far to read shows its title and one value. A click on it brings the camera to the panel.
 * - The key Escape closes the panel with the focus, or the last panel that is not pinned. The focus goes back to the element that had it.
 * - For a click on the empty floor, use `closeLoose` in `onSelect` of the stage.
 * - The content stays after a stage disposes it, so a page can give the stage a new stack. `dispose` of the layer removes it.
 * - The layer writes no inline style attribute, so a strict content security policy permits it.
 */
export function createFloorPanels(container: HTMLElement, options: FloorPanelsOptions = {}): FloorPanels {
  const page = container.ownerDocument;
  const unit = options.unit ?? FLOOR_UNIT;
  const level = options.level ?? 0;
  const gap = options.gap ?? FLOOR_GAP;
  const words: FloorWords = { ...WORDS, ...options.words };
  const farHeight = options.farHeight ?? FLOOR_FAR;
  const maxPinned = Math.max(1, Math.floor(options.maxPinned ?? FLOOR_PINS));
  layers += 1;
  const prefix = `visuals-floor-${String(layers)}`;
  let count = 0;
  let pins = 0;
  let camera: { readonly view: ArrayLike<number>; readonly projection: ArrayLike<number>; readonly width: number; readonly height: number } | undefined;

  const element = page.createElement("div");
  element.className = "visuals-floor";
  const lines = page.createElementNS(SVG, "svg");
  lines.setAttribute("class", "visuals-floor-lines");
  lines.setAttribute("aria-hidden", "true");
  const status = page.createElement("p");
  status.className = "visuals-floor-status";
  status.setAttribute("role", "status");
  element.append(lines, status);

  interface Open extends FloorPanel {
    pinned: boolean;
    box: Rect;
    side: LeaderSide;
    far: boolean;
    title: string;
    /** The number of the pin: a newer pin has a larger number. */
    pinNumber: number;
    mark: Rect;
    corners: readonly Point3[];
    /** The width that the page asked for, in CSS pixels. */
    readonly asked: number;
    readonly line: SVGElement;
    /** The button that covers a far panel. It has the title and one value. */
    readonly farLine: HTMLElement;
    readonly pinButton: HTMLElement;
    /** The element that had the focus before the panel opened. */
    before: Element | null;
    /** This value is true while the panel has no picture. A hidden element cannot take the focus. */
    off: boolean;
    /** This value is true for a panel that must take the focus when it shows for the first time. */
    wantsFocus: boolean;
    /** The side and the scroll of a restored panel. They wait until the panel has a size. */
    wantsSide: LeaderSide | undefined;
    wantsScroll: number | undefined;
  }
  const open: Open[] = [];
  const byElement = new Map<Element, Open>();

  const isNarrow = (): boolean => container.clientWidth <= (options.narrow ?? FLOOR_NARROW);
  const insets = (): FloorInsets => options.insets?.() ?? {};

  /** This function sets the width and the largest height of a panel from the size of the picture. It gives the width. */
  const fit = (panel: { readonly element: HTMLElement; readonly asked: number }): number => {
    const width = isNarrow() ? Math.max(container.clientWidth - 2 * NARROW_EDGE, 1) : panel.asked;
    panel.element.style.width = `${css(width)}px`;
    panel.element.style.maxHeight = `${css(Math.max(container.clientHeight * TALLEST, 1))}px`;
    return width;
  };

  /** This function gives a panel the size of its element. The panel keeps its corner while that place is free. */
  const settle = (panel: Open, fresh: boolean): void => {
    const size = { width: panel.element.offsetWidth * unit, height: panel.element.offsetHeight * unit };
    if (!(size.width > 0 && size.height > 0)) return;
    const others = open.filter((other) => other !== panel).map((other) => other.box);
    const box = { x: panel.box.x, y: panel.box.y, w: size.width, h: size.height };
    if (!fresh && isFloorFree(box, panel.mark, others, gap)) {
      panel.box = box;
      panel.side = floorSide(panel.mark, box, panel.side);
      return;
    }
    const avoid = (options.avoid?.(panel.record) ?? []).flatMap((corners) => floorRect(corners) ?? []);
    const place = placeFloorPanel(panel.mark, size, { panels: others, avoid, gap, sides: panel.wantsSide === undefined ? undefined : [panel.wantsSide] });
    panel.box = place.box;
    panel.side = place.side;
    panel.wantsSide = undefined;
    if (panel.wantsScroll !== undefined) panel.body.scrollTop = panel.wantsScroll;
    panel.wantsScroll = undefined;
  };

  /** This function gives the element of the page that has the focus. */
  const focused = (): Element | null => (container.getRootNode() as Document | ShadowRoot).activeElement;

  /**
   * This function changes a panel between its content and its far line. The content keeps its size below the far line, so the panel does not move.
   * The focus cannot stay on a hidden control, so it goes to the panel.
   */
  const setFar = (panel: Open, far: boolean): void => {
    if (far === panel.far) return;
    const at = focused();
    if (at !== panel.element && panel.element.contains(at)) panel.element.focus({ preventScroll: true });
    panel.far = far;
    panel.farLine.hidden = !far;
    panel.element.classList.toggle("visuals-floor-far", far);
  };

  /** This function draws one panel and its line for the camera of the last picture. */
  const draw = (panel: Open): void => {
    // Before the first picture the panel has no place: it stays hidden, not flat at the top left.
    if (camera === undefined) {
      panel.off = true;
      panel.element.classList.add("visuals-floor-off");
      return;
    }
    const { view, projection, width, height } = camera;
    const matrix = floorMatrix(panel.box, level, unit, view, projection, width, height);
    const [from, to] = leaderLine(panel.mark, panel.box).map((end) => screenPoint({ x: end.x, y: level, z: end.y }, view, projection, width, height));
    // A panel behind the camera has no picture. It keeps its focus and its content.
    panel.off = matrix === undefined;
    panel.element.classList.toggle("visuals-floor-off", panel.off);
    if (!panel.off && panel.wantsFocus) {
      panel.wantsFocus = false;
      panel.element.focus({ preventScroll: true });
    }
    if (matrix !== undefined) {
      panel.element.style.transform = `matrix3d(${matrix.map(css).join(", ")})`;
      setFar(panel, isFloorFar(matrix, panel.box.w / unit, panel.box.h / unit, farHeight));
    }
    panel.line.setAttribute("d", from === undefined || to === undefined ? "" : `M${css(from.x)} ${css(from.y)}L${css(to.x)} ${css(to.y)}`);
  };
  const drawAll = (): void => open.forEach(draw);

  const viewOfPanel = (panel: Open): StageView => (frame) => {
    // The stage asks for the view again at a new size of the picture, before the observers of the layer report that size.
    if (open.includes(panel)) {
      fit(panel);
      settle(panel, false);
    }
    const narrow = isNarrow();
    return floorView({
      mark: panel.corners,
      box: panel.box,
      level,
      unit,
      height: container.clientHeight,
      angles: narrow ? NARROW_ANGLES : WIDE_ANGLES,
      scale: narrow ? NARROW_SCALE : WIDE_SCALE,
      insets: insets(),
    })(frame);
  };

  const close = (panel: Open, cause: FloorCloseCause): void => {
    const at = open.indexOf(panel);
    if (at < 0) return;
    const inside = panel.element.contains(focused());
    open.splice(at, 1);
    byElement.delete(panel.element);
    observer.unobserve(panel.element);
    panel.element.remove();
    panel.line.remove();
    // The focus does not stay on a removed element. A panel that a different panel replaced gives its focus to that panel.
    const { before } = panel;
    if (inside && cause !== "replaced" && before?.isConnected === true && "focus" in before) (before as HTMLElement).focus({ preventScroll: true });
    options.onClose?.(panel, cause, open.length);
  };

  const closeLoose = (cause: FloorCloseCause = "call"): void => {
    for (const panel of open.filter((one) => !one.pinned)) close(panel, cause);
  };

  const byPin = (a: Open, b: Open): number => a.pinNumber - b.pinNumber;

  /** This function closes the panels with the oldest pins while there are too many pins. `by` is the panel with the new pin. It gives the sentences for a screen reader. */
  const keepLimit = (by: Open): string => {
    const pinned = open.filter((panel) => panel.pinned).sort(byPin);
    return pinned
      .slice(0, Math.max(pinned.length - maxPinned, 0))
      .map((old) => {
        // The focus does not stay on a removed element, and it does not go back to one.
        if (old.element.contains(focused())) {
          by.element.focus({ preventScroll: true });
          by.wantsFocus = by.off;
        }
        for (const panel of open) if (old.element.contains(panel.before)) panel.before = old.before;
        close(old, "replaced");
        options.onPinLimit?.(old, by);
        return words.unpinned(old.title);
      })
      .join(" ");
  };

  /** This function gives a panel a pin or removes it. A second pin of a panel does not make its pin newer. It tells if the panel changed. */
  const setPin = (panel: Open, on: boolean): boolean => {
    const changed = panel.pinned !== on;
    if (changed && on) pins += 1;
    if (changed) panel.pinNumber = on ? pins : 0;
    panel.pinned = on;
    panel.pinButton.setAttribute("aria-pressed", String(on));
    panel.element.classList.toggle("visuals-floor-pinned", on);
    return changed;
  };

  // A panel gets a new height when its content or the size of the picture changes.
  const observer = new ResizeObserver((entries) => {
    for (const entry of entries) {
      const panel = byElement.get(entry.target);
      if (panel !== undefined) settle(panel, false);
    }
    drawAll();
  });
  const frameObserver = new ResizeObserver(() => {
    for (const panel of open) fit(panel);
  });
  frameObserver.observe(container);

  const onKey = (event: KeyboardEvent): void => {
    if (event.key !== "Escape" || event.defaultPrevented || open.length === 0) return;
    const inside = open.find((panel) => panel.element.contains(event.target as Node | null));
    const panel = inside ?? open.findLast((one) => !one.pinned);
    if (panel === undefined) return;
    event.preventDefault();
    close(panel, "escape");
  };
  container.addEventListener("keydown", onKey);
  container.append(element);

  /** This function makes a button of the head of a panel. */
  const button = (name: string, label: string): HTMLButtonElement => {
    const made = page.createElement("button");
    made.setAttribute("type", "button");
    made.className = `visuals-floor-button visuals-floor-${name}`;
    made.textContent = label;
    return made;
  };

  const make = (from: FloorPanelOptions): Open => {
    count += 1;
    const id = `${prefix}-title-${String(count)}`;
    const title = page.createElement("h2");
    title.className = "visuals-floor-title";
    title.id = id;
    const body = page.createElement("div");
    body.className = "visuals-floor-body";
    const pinButton = button("pin", words.pin);
    const closeButton = button("close", words.close);
    const head = page.createElement("div");
    head.className = "visuals-floor-head";
    head.append(title, pinButton, closeButton);
    const frame = page.createElement("section");
    frame.className = "visuals-floor-panel visuals-floor-off";
    frame.setAttribute("role", "dialog");
    frame.setAttribute("aria-labelledby", id);
    frame.setAttribute("tabindex", "-1");
    frame.dataset["record"] = from.anchor.record;
    frame.append(head, body);
    const farLine = button("read", "");
    const farTitle = page.createElement("span");
    farTitle.className = "visuals-floor-read-title";
    const farValue = page.createElement("span");
    farValue.className = "visuals-floor-read-value";
    farLine.append(farTitle, " ", farValue);
    farLine.setAttribute("title", words.read);
    farLine.hidden = true;
    frame.append(farLine);
    const line = page.createElementNS(SVG, "path");
    line.setAttribute("class", "visuals-floor-line");
    const mark = floorRect(from.anchor.corners) ?? { x: 0, y: 0, w: 0, h: 0 };
    const panel: Open = {
      record: from.anchor.record,
      element: frame,
      body,
      pinned: false,
      box: { x: mark.x, y: mark.y, w: 0, h: 0 },
      side: "below",
      far: false,
      title: from.title,
      pinNumber: 0,
      mark,
      corners: from.anchor.corners,
      asked: from.width ?? options.width ?? FLOOR_WIDTH,
      line,
      farLine,
      pinButton,
      before: focused(),
      off: true,
      wantsFocus: false,
      wantsSide: undefined,
      wantsScroll: undefined,
      pin(on): void {
        // A page can keep the handle of a closed panel. Its pin does not count.
        if (!open.includes(panel) || !setPin(panel, on)) return;
        const sentence = on ? keepLimit(panel) : "";
        if (sentence !== "") status.textContent = sentence;
        options.onPin?.(panel);
      },
      fill(text, content, far = firstValue(content)): void {
        panel.title = text;
        title.textContent = text;
        farTitle.textContent = text;
        farValue.textContent = far ?? "";
        body.replaceChildren(...bodyNodes(page, content, words.tones));
      },
      anchor(corners): void {
        panel.corners = corners;
        panel.mark = floorRect(corners) ?? panel.mark;
        settle(panel, false);
        draw(panel);
      },
      frame: () => options.glide?.(viewOfPanel(panel)),
      close: (cause = "call") => close(panel, cause),
    };
    pinButton.addEventListener("click", () => panel.pin(!panel.pinned));
    closeButton.addEventListener("click", () => close(panel, "button"));
    farLine.addEventListener("click", () => panel.frame());
    return panel;
  };

  /** This function makes a panel and puts it in the layer. */
  const add = (from: FloorPanelOptions): Open => {
    const panel = make(from);
    open.push(panel);
    byElement.set(panel.element, panel);
    element.append(panel.element);
    lines.append(panel.line);
    return panel;
  };

  return {
    element,
    panels: open,
    content: {
      objects: [],
      extent: { center: { x: 0, y: level, z: 0 }, corners: [] },
      has: () => false,
      pick: () => undefined,
      paint: () => undefined,
      step(frame: StageFrame): boolean {
        // The stage moves the camera before the step, and three.js sets the matrices of the camera only when it makes the picture.
        frame.camera.updateMatrixWorld();
        camera = {
          view: [...frame.camera.matrixWorldInverse.elements],
          projection: [...frame.camera.projectionMatrix.elements],
          width: frame.height * frame.camera.aspect,
          height: frame.height,
        };
        drawAll();
        return false;
      },
      dispose: () => undefined,
    },
    open(from): FloorPanel {
      const old = open.find((panel) => panel.record === from.anchor.record);
      const panel = old ?? add(from);
      for (const other of open.filter((one) => one !== panel && !one.pinned)) {
        if (other.element.contains(panel.before)) panel.before = other.before;
        close(other, "replaced");
      }
      panel.corners = from.anchor.corners;
      panel.mark = floorRect(from.anchor.corners) ?? panel.mark;
      panel.fill(from.title, from.body, from.far);
      let pinned = false;
      let sentence = "";
      if (old === undefined || from.pinned !== undefined) {
        pinned = setPin(panel, from.pinned ?? false);
        sentence = keepLimit(panel);
      }
      fit(panel);
      settle(panel, old === undefined);
      draw(panel);
      if (old === undefined) observer.observe(panel.element);
      status.textContent = `${sentence} ${words.opened(from.title)}`.trim();
      if (from.focus !== false) {
        panel.element.focus({ preventScroll: true });
        // A hidden panel cannot take the focus. It takes it when it shows.
        panel.wantsFocus = panel.off;
      }
      if (from.glide !== false) panel.frame();
      if (old === undefined) options.onOpen?.(panel);
      else if (pinned) options.onPin?.(panel);
      return panel;
    },
    panelOf: (record) => open.find((panel) => panel.record === record),
    closeLoose,
    state: () =>
      [...open.filter((panel) => panel.pinned).sort(byPin), ...open.filter((panel) => !panel.pinned)].map((panel) => ({
        id: panel.record,
        side: panel.wantsSide ?? panel.side,
        pinned: panel.pinned,
        scroll: panel.wantsScroll ?? Math.round(panel.body.scrollTop),
      })),
    restore(value): void {
      const wishes = readFloorState(value);
      if (wishes === undefined) return;
      const known = wishes.flatMap((wish) => {
        const old = open.find((panel) => panel.record === wish.id);
        const from = old === undefined ? options.details?.(wish.id) : undefined;
        return old === undefined && (from === undefined || floorRect(from.anchor.corners) === undefined) ? [] : [{ wish, old, from }];
      });
      const newest = new Set(known.filter(({ wish }) => wish.pinned).slice(-maxPinned));
      const kept = known.filter((one) => !one.wish.pinned || newest.has(one));
      for (const panel of open.filter((one) => !kept.some(({ old }) => old === one))) close(panel, "call");

      const told: (() => void)[] = [];
      const restored = kept.flatMap(({ wish, old, from }) => {
        const panel = old ?? (from === undefined ? undefined : add({ ...from, anchor: { ...from.anchor, record: wish.id } }));
        if (panel === undefined) return [];
        const had = panel.pinned;
        // Each pin gets a new number, so the sequence of the pins is the sequence of the value.
        setPin(panel, false);
        setPin(panel, wish.pinned);
        if (from !== undefined) {
          panel.fill(from.title, from.body, from.far);
          fit(panel);
          told.push(() => options.onOpen?.(panel));
        } else if (had !== wish.pinned) told.push(() => options.onPin?.(panel));
        if (from !== undefined || (wish.side !== undefined && wish.side !== panel.side)) {
          panel.wantsSide = wish.side;
          panel.wantsScroll = wish.scroll;
          settle(panel, true);
        } else panel.body.scrollTop = wish.scroll;
        draw(panel);
        if (from !== undefined) observer.observe(panel.element);
        return [panel];
      });
      open.splice(0, open.length, ...restored);
      for (const tell of told) tell();
    },
    dispose(): void {
      for (const panel of [...open]) close(panel, "call");
      observer.disconnect();
      frameObserver.disconnect();
      container.removeEventListener("keydown", onKey);
      element.remove();
    },
  };
}
