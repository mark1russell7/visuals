/**
 * The shell of the mounts of the scenes. It has the element, the walk through the records, the table of the data and the fallback.
 * It also has the logs and the telemetry.
 * A scene gives its model and its picture, and the shell does the rest. This module imports no three.js.
 */
import { chartElements, setAttribute as set } from "../charts/dom.ts";
import { logOmissions, omissionLog, type ChartLogger } from "../charts/log.ts";
import type { ChartMount, ChartMountInput } from "../charts/mount-parts.ts";
import { SHAPE_TABLES, tableOf, type ShapeTableKind, type ShapeTable, type ShapeTableSpec } from "../charts/shape-table-model.ts";
import { createShapeTable, type ShapeTableView } from "../charts/shape-table-view.ts";
import type { ChartRenderCause } from "../charts/telemetry.ts";
import { adoptStyle, compactStyle } from "../adopt-style.ts";
import SCENES_CSS from "../../styles/scenes.css?raw";
import type { SceneScheme } from "./palette.ts";
import { readScene, type SceneFault, type SceneRead } from "./rows.ts";
import type { SceneShape } from "./shapes/fields.ts";
import { sceneTelemetry, type SceneRenderFacts } from "./telemetry.ts";

/** The body of the warning about a row that a scene does not draw. The attributes have the field and the reason. */
export const SCENE_ROW_MESSAGE = "The scene does not draw a row of its data.";

/** The body of the error record of a scene with no 3D picture. The scene then shows a still, or the table of its data. */
export const SCENE_FALLBACK_MESSAGE = "The scene cannot draw its picture, and it shows a still or the table of its data.";

/** The largest count of the rows of one part that the table of a scene shows. */
export const SCENE_TABLE_ROWS = 1000;

/** The largest count of the log records of the faults of one render. */
export const SCENE_FAULT_LOGS = 20;

/** The logger of a scene. The record of a fallback goes to `error`. A logger with no `error` gets it as a warning. */
export interface SceneLogger extends ChartLogger {
  error?(message: string, attributes: Readonly<Record<string, string>>): void;
}

/** The theme that a host gives: a color scheme, or a record with one. With no theme, the scene follows `color-scheme` of its page. */
export type SceneTheme = SceneScheme | { readonly scheme?: SceneScheme | undefined };

/** The props that each scene has. */
export interface SceneProps {
  /** The name of the scene for a person who does not see it. */
  readonly label?: string | undefined;
}

/** The payload of the event `pick`: the id of the chosen row, or `null` after a person chose no row. */
export interface ScenePicked {
  readonly id: string | number | null;
}

/**
 * The input of the mount of a scene. It is the input of a chart, with the theme and the logger of a scene.
 * `P` is the type of the props, and `E` is the type of the function that gets the events.
 * The rows are data of a shape of the scene. The scene does not draw a row with a fault, and it logs the fault.
 */
export interface SceneMountInput<P extends SceneProps = SceneProps, E = (event: "pick", payload: ScenePicked) => void> extends Omit<ChartMountInput<P, unknown, E>, "theme" | "logger"> {
  readonly theme?: SceneTheme | undefined;
  /** The logger of the rows with a fault and of the fallback. With no logger, the records go to otel-ts in Node, and nowhere in a browser. */
  readonly logger?: SceneLogger | undefined;
}

/** A scene that a host of components put in its page. `destroy` also stops its loop and releases the memory of the graphics card. */
export interface SceneMount<P extends SceneProps = SceneProps> extends ChartMount<unknown, P> {
  /** This function shows new rows and new props. A prop that the new props do not have gets its default again. A call with no theme keeps the theme. */
  update(rows: unknown, props?: P | null, theme?: SceneTheme): void;
}

/** A record of a scene: a thing that a person can choose. */
export interface SceneItem {
  /** The name of the record in the picture. It is unique in the scene. */
  readonly record: string;
  /** The id of the row, for the event `pick`. */
  readonly id: string | number;
  /** One line with the name and the values of the record. The scene shows it, and a screen reader says it. */
  readonly text: string;
}

/** The model of a scene: what its picture shows. */
export interface SceneModel<M> {
  readonly model: M;
  readonly items: readonly SceneItem[];
  /** The count of the marks of the picture. The scene of a count of 0 shows that it has no data. */
  readonly marks: number;
  /** The faults that the shape does not find, for example an area with two corners. */
  readonly faults?: readonly SceneFault[] | undefined;
}

/** What a picture shows. */
export interface SceneLook<M, P extends SceneProps> {
  readonly model: M;
  readonly items: readonly SceneItem[];
  readonly props: P;
  readonly label: string;
  readonly scheme: SceneScheme;
}

/** A live picture of a scene. */
export interface SceneLive<M, P extends SceneProps> {
  /** The canvas of a WebGL picture. The shell listens to the loss of its context. */
  readonly canvas?: HTMLCanvasElement | undefined;
  show(look: SceneLook<M, P>): void;
  /** This function selects a record. `reveal` is true when the camera must bring the record into view. */
  select(record: string | undefined, reveal: boolean): void;
  dispose(): void;
}

/** The parts of one kind of scene. */
export interface SceneSpec<M, P extends SceneProps> {
  /** The id of the record of the scene, for example `scene.globe`. The telemetry and the logs have it as the kind. */
  readonly kind: string;
  /** The default name for a person who does not see the scene. */
  readonly label: string;
  /** The shapes of the data. The first shape is the default. */
  readonly shapes: readonly SceneShape[];
  /** With `true`, the scene is a control: it has its own keys and texts, so it has no walk and no table. */
  readonly control?: boolean | undefined;
  model(parts: SceneRead["parts"], props: P, shape: SceneShape): SceneModel<M>;
  /** This function makes the live picture in a box. It gives `undefined` for a browser with no WebGL 2. A scene with no `open` is a still. */
  open?(box: HTMLElement, look: () => SceneLook<M, P>, pick: (record: string | undefined) => void): SceneLive<M, P> | undefined;
  /** This function gives the stills of the scene as SVG. A scene with no `still` shows the table of its data. */
  still?(look: SceneLook<M, P>, size: { readonly width: number; readonly height: number }): readonly string[];
}

/** The words of a scene. */
const WORDS = {
  walk: "Go through the records",
  none: "No record",
  table: "Table of the data",
  empty: "No data",
  faults: (count: number, first: SceneFault): string => `The data has ${count === 1 ? "1 fault" : `${String(count)} faults`}, and the picture leaves out each row with a fault. ${first.part}: ${first.message}.`,
  noWebgl: "This browser gives no WebGL 2, so the scene has no 3D picture.",
  lost: "The browser stopped the 3D picture. It comes back when the browser gives the context again.",
  error: "The scene cannot draw its picture.",
  cut: (rows: number, all: number, name: string): string => `The table shows the first ${rows.toLocaleString("en-US")} of ${all.toLocaleString("en-US")} rows of ${name}.`,
} as const;

/** The style sheet of the scenes as text. A mount gives it to its document or to its shadow root. */
const SCENE_STYLE = compactStyle(SCENES_CSS);

const TABLE_KINDS: Readonly<Record<string, ShapeTableKind>> = { number: "number", text: "text", key: "key", time: "time", point: "point" };

const titled = (name: string): string => name.charAt(0).toUpperCase() + name.slice(1);

/** This function gives the tables of a shape of a scene: one table for each part, and one column for each field. */
export function sceneTableSpec(shape: SceneShape): ShapeTableSpec {
  return (
    SHAPE_TABLES[shape.id] ?? {
      title: shape.title,
      parts: shape.parts.map((part) => ({
        name: part.name,
        title: titled(part.name),
        ...(part.optional === true ? { optional: true } : {}),
        columns: part.fields.map((field) => ({ field: field.name, name: titled(field.name), kind: TABLE_KINDS[field.kind] ?? "value", ...(field.optional === true ? { optional: true } : {}) })),
      })),
    }
  );
}

/** This function gives the name of the record of a row in the picture. Two parts can have the same id, so the name has the part. */
export const recordName = (part: string, id: unknown): string => `${part}:${typeof id}:${String(id)}`;

/** This function puts an SVG picture in an element with its own shadow root, so its ids and its classes stay in it. It gives `false` when the browser cannot read it. */
function putStill(host: HTMLElement, svg: string): boolean {
  const page = host.ownerDocument;
  const Parser = page.defaultView?.DOMParser;
  if (typeof Parser !== "function" || typeof host.attachShadow !== "function") return false;
  const root = new Parser().parseFromString(svg, "image/svg+xml").documentElement;
  const shadow = host.attachShadow({ mode: "open" });
  // A page with a strict policy refuses a `style` element, so its text goes to a constructed style sheet.
  const styles = [...root.querySelectorAll("style")].map((style) => {
    style.remove();
    return style.textContent;
  });
  root.setAttribute("focusable", "false");
  shadow.append(page.importNode(root, true));
  adoptStyle(shadow, `svg{display:block;width:100%;height:100%}${styles.join("")}`);
  return true;
}

/** This function gives the color scheme of a page at an element. The style sheet of the scenes gives the element a black or a white outline color that no person sees. */
function schemeOf(element: HTMLElement, theme: SceneTheme | undefined): SceneScheme {
  const given = typeof theme === "object" ? theme.scheme : theme;
  if (given === "light" || given === "dark") return given;
  const view = element.ownerDocument.defaultView;
  const probe = typeof view?.getComputedStyle === "function" ? view.getComputedStyle(element).outlineColor : "";
  if (probe === "rgb(255, 255, 255)") return "dark";
  if (probe === "rgb(0, 0, 0)") return "light";
  return typeof view?.matchMedia === "function" && view.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

/** Why a scene shows no live picture. `cause` is the error of the telemetry and of the error record. */
interface Trouble {
  readonly part: "webgl" | "context" | "picture";
  readonly note: string;
  readonly cause: Error;
}

/**
 * This function puts a scene in an element of a page.
 *
 * - The scene fills the width of the element. A page sets the height with the property `--scene-height`.
 * - A person goes through the records with a slider, with the keys or with a finger. The scene shows the name and the values of the record as text.
 * - The table of the data is below the picture. It opens by itself when the scene has no live picture and no still.
 * - A browser with no WebGL 2, a lost context and an error of the picture give the fallback and one error record.
 */
export function mountScene<M, P extends SceneProps>(spec: SceneSpec<M, P>, element: HTMLElement, input: SceneMountInput<P, unknown>, tell: (item: SceneItem | undefined) => void): SceneMount<P> {
  const page = element.ownerDocument;
  const { make } = chartElements(page);
  const render = sceneTelemetry(spec.kind, input.telemetry);
  const { logger } = input;
  const logRows = omissionLog(spec.kind, logger, SCENE_ROW_MESSAGE);
  const failLogger: ChartLogger | undefined = logger === undefined ? undefined : { warn: (message, attributes) => (logger.error === undefined ? logger.warn(message, attributes) : logger.error(message, attributes)) };

  const root = make("div", spec.control === true ? "visuals-scene visuals-scene-control" : "visuals-scene");
  root.setAttribute("role", "group");
  root.setAttribute("data-kind", spec.kind);
  const box = make("div", "visuals-scene-box");
  const live = make("div", "visuals-scene-live");
  const still = make("div", "visuals-scene-still");
  still.setAttribute("role", "img");
  still.hidden = true;
  box.append(live, still);
  const note = make("p", "visuals-scene-note");
  note.hidden = true;
  const walk = make("div", "visuals-scene-walk");
  const range = make("input", "visuals-scene-range");
  range.type = "range";
  range.min = "0";
  range.step = "1";
  range.value = "0";
  range.setAttribute("aria-label", WORDS.walk);
  const readout = make("span", "visuals-scene-readout");
  readout.setAttribute("aria-hidden", "true");
  walk.append(range, readout);
  const data = make("details", "visuals-scene-data");
  const summary = make("summary", "visuals-scene-summary");
  summary.textContent = WORDS.table;
  const sheet = make("div", "visuals-scene-sheet");
  const cut = make("p", "visuals-scene-note");
  cut.hidden = true;
  data.append(summary, cut, sheet);
  root.append(box, note, ...(spec.control === true ? [] : [walk, data]));

  let given = input.props;
  let props = (given ?? {}) as P;
  let rows = input.rows;
  let theme = input.theme;
  let shape = spec.shapes[0]!;
  let look: SceneLook<M, P> | undefined;
  let picture: SceneLive<M, P> | undefined;
  let selected: string | undefined;
  /** This value is true after the browser gave no WebGL 2. The scene does not ask again. */
  let blind = false;
  /** This value is true while the context of the picture is lost. */
  let lost = false;
  let table: ShapeTableView | undefined;
  /** This value is true while the table is open because the scene has no picture. */
  let opened = false;
  /** This value is true when a person had the table open before the scene opened it. */
  let before = false;
  let destroyed = false;
  /** The newest model, and the faults of its rows. */
  let made: SceneModel<M> | undefined;
  let faults: readonly SceneFault[] = [];
  let lastTrouble = "";

  /** This function gives the shape of the rows: the shape whose first part is in the rows. */
  const shapeOfRows = (): SceneShape => {
    const has = (one: SceneShape): boolean => typeof rows === "object" && rows !== null && (one.parts[0]?.name ?? "") in rows;
    return spec.shapes.find(has) ?? spec.shapes[0]!;
  };

  /** This function gives the rows for the table: a part with very many rows is cut, and a note tells it. */
  const tableRows = (): unknown => {
    cut.hidden = true;
    if (typeof rows !== "object" || rows === null) return rows ?? Object.fromEntries(shape.parts.map((part) => [part.name, []]));
    const notes: string[] = [];
    const short = Object.fromEntries(
      Object.entries(rows).map(([name, list]: [string, unknown]) => {
        if (!Array.isArray(list) || list.length <= SCENE_TABLE_ROWS) return [name, list];
        notes.push(WORDS.cut(SCENE_TABLE_ROWS, list.length, name));
        return [name, (list as readonly unknown[]).slice(0, SCENE_TABLE_ROWS)];
      }),
    );
    cut.textContent = notes.join(" ");
    cut.hidden = notes.length === 0;
    return short;
  };

  const labelOf = (): string => (typeof props.label === "string" && props.label !== "" ? props.label : spec.label);

  /** This function reads the rows of a shape of the scene as tables. */
  const readTable = (id: string, list: unknown): ShapeTable => {
    const one = spec.shapes.find((item) => item.id === id);
    return tableOf(id, list, one && sceneTableSpec(one));
  };

  /** This function makes or changes the table while it is open. A closed table has no element. */
  const drawTable = (): void => {
    if (spec.control === true || destroyed) return;
    if (!data.open) {
      table?.dispose();
      table = undefined;
      return;
    }
    const at = { shape: shape.id, label: labelOf() };
    if (table === undefined) table = createShapeTable(sheet, { ...at, data: tableRows(), read: readTable, telemetry: input.telemetry });
    else table.setData(tableRows(), at);
  };

  const itemOf = (record: string | undefined): SceneItem | undefined => (record === undefined ? undefined : look?.items.find((item) => item.record === record));

  /** This function shows the selected record in the slider and in the text next to it. */
  const showWalk = (): void => {
    const items = look?.items ?? [];
    const at = items.findIndex((item) => item.record === selected);
    walk.hidden = items.length === 0;
    set(range, "max", String(items.length));
    if (range.value !== String(at + 1)) range.value = String(at + 1);
    const text = items[at]?.text ?? WORDS.none;
    set(range, "aria-valuetext", text);
    if (readout.textContent !== text) readout.textContent = text;
  };

  /** This function selects a record. `from` tells who chose it: the picture, or the slider. */
  const choose = (record: string | undefined, from: "picture" | "walk"): void => {
    if (destroyed || record === selected) return;
    selected = record;
    showWalk();
    try {
      picture?.select(record, from === "walk");
    } catch (error) {
      quit(error);
    }
    tell(itemOf(record));
  };

  const dropPicture = (): void => {
    const old = picture;
    picture = undefined;
    lost = false;
    if (old?.canvas !== undefined) {
      old.canvas.removeEventListener("webglcontextlost", onLost);
      old.canvas.removeEventListener("webglcontextrestored", onRestored);
    }
    try {
      old?.dispose();
    } catch {
      // The picture has an error already. The box below loses each of its elements.
    }
    live.replaceChildren();
  };

  /** This function shows the live picture, and it gives the trouble of a scene that has none. */
  const drawLive = (now: SceneLook<M, P>): Trouble | undefined => {
    if (blind) return { part: "webgl", note: WORDS.noWebgl, cause: new Error("The browser gives no WebGL 2.") };
    try {
      if (picture === undefined) {
        live.hidden = false;
        picture = spec.open?.(live, () => look ?? now, (record) => choose(record, "picture"));
        if (picture === undefined) {
          blind = true;
          live.replaceChildren();
          return drawLive(now);
        }
        picture.canvas?.addEventListener("webglcontextlost", onLost);
        picture.canvas?.addEventListener("webglcontextrestored", onRestored);
      } else picture.show(now);
      picture.select(selected, false);
    } catch (error) {
      dropPicture();
      return { part: "picture", note: WORDS.error, cause: error instanceof Error ? error : new Error(String(error)) };
    }
    return lost ? { part: "context", note: WORDS.lost, cause: new Error("The browser stopped the WebGL context.") } : undefined;
  };

  /** This function shows the stills of the scene. It gives `false` for a scene with none. */
  const drawStills = (now: SceneLook<M, P>): boolean => {
    if (spec.still === undefined) return false;
    const pictures = spec.still(now, { width: box.clientWidth || 640, height: box.clientHeight || 400 });
    const hosts = pictures.map((svg) => {
      const host = make("div", "visuals-scene-picture");
      return putStill(host, svg) ? host : undefined;
    });
    const made = hosts.filter((host) => host !== undefined);
    still.replaceChildren(...made);
    set(still, "data-count", String(made.length));
    set(still, "aria-label", now.label);
    return made.length > 0;
  };

  /** This function draws the scene, and it gives the facts of the render. It does not throw. */
  const draw = (cause: ChartRenderCause): SceneRenderFacts => {
    shape = shapeOfRows();
    const label = labelOf();
    let trouble: Trouble | undefined;
    try {
      // A new color scheme and a new context keep the model, so the picture keeps its parts and its camera.
      if (made === undefined || (cause !== "theme" && cause !== "context")) {
        made = undefined;
        const read = readScene(shape, rows);
        faults = read.faults;
        made = spec.model(read.parts, props, shape);
        faults = [...read.faults, ...(made.faults ?? [])];
      }
    } catch (error) {
      trouble = { part: "picture", note: WORDS.error, cause: error instanceof Error ? error : new Error(String(error)) };
    }
    look = made === undefined ? undefined : { model: made.model, items: made.items, props, label, scheme: schemeOf(root, theme) };
    if (itemOf(selected) === undefined && selected !== undefined) {
      selected = undefined;
      tell(undefined);
    }
    set(root, "aria-label", label);
    let drawn = false;
    // A box that is not in view has no size, and a picture needs one.
    box.hidden = false;
    if (look !== undefined && made !== undefined && made.marks > 0) {
      if (spec.open !== undefined) {
        trouble = drawLive(look);
        drawn = trouble === undefined;
      }
      if (!drawn) {
        try {
          still.hidden = !drawStills(look);
          drawn = !still.hidden;
        } catch (error) {
          still.hidden = true;
          trouble ??= { part: "picture", note: WORDS.error, cause: error instanceof Error ? error : new Error(String(error)) };
        }
      } else still.hidden = true;
      if (still.hidden) still.replaceChildren();
    } else {
      dropPicture();
      still.replaceChildren();
      still.hidden = true;
    }
    live.hidden = picture === undefined || trouble !== undefined;
    const state = trouble !== undefined ? "fallback" : (made?.marks ?? 0) === 0 ? "empty" : "ready";
    box.hidden = trouble !== undefined && still.hidden;
    set(root, "data-state", state);
    set(root, "data-scheme", look?.scheme ?? schemeOf(root, theme));

    const notes = [...(trouble === undefined ? (state === "empty" ? [WORDS.empty] : []) : [trouble.note]), ...(faults[0] === undefined ? [] : [WORDS.faults(faults.length, faults[0])])];
    note.textContent = notes.join(" ");
    note.hidden = notes.length === 0;
    showWalk();
    // The table opens for a scene with no picture, and it closes again when the picture comes back.
    const needed = box.hidden;
    if (needed !== opened) {
      if (needed) before = data.open;
      data.open = needed || before;
      opened = needed;
    }
    drawTable();

    const more = faults.length - SCENE_FAULT_LOGS;
    void logRows(label, [...faults.slice(0, SCENE_FAULT_LOGS).map(({ part, message }) => ({ part, message })), ...(more > 0 ? [{ part: "rows", message: `${String(more)} more rows have a fault` }] : [])]);
    const key = trouble === undefined ? "" : `${trouble.part} ${trouble.cause.message}`;
    if (trouble !== undefined && key !== lastTrouble) void logOmissions(spec.kind, label, [{ part: trouble.part, message: trouble.cause.message }], failLogger, SCENE_FALLBACK_MESSAGE);
    lastTrouble = key;
    return { state, marks: made?.marks ?? 0, ...(trouble === undefined ? {} : { error: trouble.cause }) };
  };

  const redraw = (cause: ChartRenderCause): void => {
    if (!destroyed) render(cause, () => draw(cause));
  };
  /** This function ends a picture that threw an error, and it draws the scene again. */
  const quit = (error: unknown): void => {
    const cause = error instanceof Error ? error : new Error(String(error));
    void logOmissions(spec.kind, labelOf(), [{ part: "picture", message: cause.message }], failLogger, SCENE_FALLBACK_MESSAGE);
    dropPicture();
    redraw("data");
  };

  function onLost(): void {
    lost = true;
    redraw("context");
  }
  function onRestored(): void {
    lost = false;
    redraw("context");
  }
  const onRange = (): void => choose(look?.items[Number(range.value) - 1]?.record, "walk");
  const onToggle = (): void => {
    // The browser sends the event also after the scene opens the table by itself, and then the table is there.
    if (data.open !== (table !== undefined)) drawTable();
  };
  const onScheme = (event: TransitionEvent): void => {
    if (event.target === root && event.propertyName === "outline-color" && look !== undefined && schemeOf(root, theme) !== look.scheme) redraw("theme");
  };
  range.addEventListener("input", onRange);
  data.addEventListener("toggle", onToggle);
  root.addEventListener("transitionend", onScheme);

  element.append(root);
  const home = root.getRootNode() as Document | ShadowRoot;
  adoptStyle(home, SCENE_STYLE);
  redraw("create");

  return {
    update(nextRows, nextProps, nextTheme): void {
      const same = nextRows === rows && nextProps === given && nextTheme !== undefined;
      rows = nextRows;
      given = nextProps;
      props = (nextProps ?? {}) as P;
      theme = nextTheme ?? theme;
      redraw(same ? "theme" : "data");
    },
    destroy(): void {
      if (destroyed) return;
      destroyed = true;
      range.removeEventListener("input", onRange);
      data.removeEventListener("toggle", onToggle);
      root.removeEventListener("transitionend", onScheme);
      dropPicture();
      table?.dispose();
      table = undefined;
      root.remove();
    },
  };
}
