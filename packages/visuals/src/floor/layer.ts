import type { Point3, Rect } from "@mark1russell7/layout-contract";
import type { StageView } from "../extent.ts";
import { leaderLine } from "../labels/leader.ts";
import { screenPoint } from "../screen.ts";
import type { StageContent, StageFrame } from "../stage/stage.ts";
import type { ViewAngles } from "../view.ts";
import { floorMatrix } from "./matrix.ts";
import { FLOOR_GAP, floorRect, isFloorFree, placeFloorPanel } from "./place.ts";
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
  /** The content of the panel: real elements of the page, with their links, inputs and listeners. */
  readonly body: Node | readonly Node[];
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
  /** This function sets if the panel stays open when a different panel opens. */
  pin(on: boolean): void;
  /** This function gives the panel a new title and new content. */
  fill(title: string, body: Node | readonly Node[]): void;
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
  readonly words?: Partial<FloorWords> | undefined;
  /** The layer starts this function after a panel opens. */
  readonly onOpen?: ((panel: FloorPanel) => void) | undefined;
  /** The layer starts this function after a panel closes. `open` is the number of the panels that are open. */
  readonly onClose?: ((panel: FloorPanel, cause: FloorCloseCause, open: number) => void) | undefined;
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
  /** This function closes each panel and removes the layer. */
  dispose(): void;
}

/** The default length of one CSS pixel of a panel, in the unit of the stage. */
export const FLOOR_UNIT = 0.03;

/** The default width of a panel, in CSS pixels. */
export const FLOOR_WIDTH = 340;

/** The default largest width of a narrow picture, in CSS pixels. */
export const FLOOR_NARROW = 600;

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

const WORDS: FloorWords = { close: "Close", pin: "Pin", opened: (title) => `${title}: the panel is open.` };

/** The number of the layers of this page. It keeps the id of each title different. */
let layers = 0;

/** This function writes a number for CSS. Ten digits are sufficient for a picture of each size. */
function css(value: number): string {
  return String(Number(value.toPrecision(10)));
}

/** This function gives the nodes of a body as a list. */
function nodesOf(body: Node | readonly Node[]): readonly Node[] {
  return "nodeType" in body ? [body] : body;
}

/**
 * This function makes a layer of panels that lie on the floor of a stage, each next to its mark. The style sheet `@mark1russell7/visuals/floor.css` draws it.
 *
 * - Use the container of the stage, and give it `position: relative`. The layer then fills the picture, above the canvas.
 * - Each panel is HTML with a CSS matrix from the camera. So a person selects its text, its links and inputs work, and a screen reader reads it.
 * - A leader line on the floor goes from the mark to its panel.
 * - `placeFloorPanel` gives each panel its place: a panel does not cover its mark or another open panel at any time.
 * - A new panel replaces the panels that are not pinned. The camera moves to the panel and its mark.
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
  layers += 1;
  const prefix = `visuals-floor-${String(layers)}`;
  let count = 0;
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
    mark: Rect;
    corners: readonly Point3[];
    /** The width that the page asked for, in CSS pixels. */
    readonly asked: number;
    readonly line: SVGElement;
    /** The element that had the focus before the panel opened. */
    before: Element | null;
    /** This value is true while the panel has no picture. A hidden element cannot take the focus. */
    off: boolean;
    /** This value is true for a panel that must take the focus when it shows for the first time. */
    wantsFocus: boolean;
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
      return;
    }
    const avoid = (options.avoid?.(panel.record) ?? []).flatMap((corners) => floorRect(corners) ?? []);
    panel.box = placeFloorPanel(panel.mark, size, { panels: others, avoid, gap }).box;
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
    if (matrix !== undefined) panel.element.style.transform = `matrix3d(${matrix.map(css).join(", ")})`;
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
    const root = panel.element.getRootNode() as Document | ShadowRoot;
    const inside = panel.element.contains(root.activeElement);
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
    const line = page.createElementNS(SVG, "path");
    line.setAttribute("class", "visuals-floor-line");
    const mark = floorRect(from.anchor.corners) ?? { x: 0, y: 0, w: 0, h: 0 };
    const panel: Open = {
      record: from.anchor.record,
      element: frame,
      body,
      pinned: false,
      box: { x: mark.x, y: mark.y, w: 0, h: 0 },
      mark,
      corners: from.anchor.corners,
      asked: from.width ?? options.width ?? FLOOR_WIDTH,
      line,
      before: (container.getRootNode() as Document | ShadowRoot).activeElement,
      off: true,
      wantsFocus: false,
      pin(on): void {
        panel.pinned = on;
        pinButton.setAttribute("aria-pressed", String(on));
        frame.classList.toggle("visuals-floor-pinned", on);
      },
      fill(text, content): void {
        title.textContent = text;
        body.replaceChildren(...nodesOf(content));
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
      const panel = old ?? make(from);
      if (old === undefined) {
        open.push(panel);
        byElement.set(panel.element, panel);
        element.append(panel.element);
        lines.append(panel.line);
      }
      for (const other of open.filter((one) => one !== panel && !one.pinned)) {
        if (other.element.contains(panel.before)) panel.before = other.before;
        close(other, "replaced");
      }
      panel.corners = from.anchor.corners;
      panel.mark = floorRect(from.anchor.corners) ?? panel.mark;
      panel.fill(from.title, from.body);
      if (old === undefined || from.pinned !== undefined) panel.pin(from.pinned ?? false);
      fit(panel);
      settle(panel, old === undefined);
      draw(panel);
      if (old === undefined) observer.observe(panel.element);
      status.textContent = words.opened(from.title);
      if (from.focus !== false) {
        panel.element.focus({ preventScroll: true });
        // A hidden panel cannot take the focus. It takes it when it shows.
        panel.wantsFocus = panel.off;
      }
      if (from.glide !== false) panel.frame();
      if (old === undefined) options.onOpen?.(panel);
      return panel;
    },
    panelOf: (record) => open.find((panel) => panel.record === record),
    closeLoose,
    dispose(): void {
      for (const panel of [...open]) close(panel, "call");
      observer.disconnect();
      frameObserver.disconnect();
      container.removeEventListener("keydown", onKey);
      element.remove();
    },
  };
}
