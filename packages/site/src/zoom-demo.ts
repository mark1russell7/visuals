import { h } from "@mark1russell7/site-pages/chrome";
import { fitView } from "@mark1russell7/visuals";
import { capacityAnchor, capacityView } from "@mark1russell7/visuals/capacity";
import { aimRects, createPictureStage } from "@mark1russell7/visuals/graph";
import { createLabels } from "@mark1russell7/visuals/labels";
import { createStage, stackContents } from "@mark1russell7/visuals/three";
import { createZoomPicture, zoomPath, zoomRect, type ZoomPick } from "@mark1russell7/visuals/zoom";
import { createZoomNest, zoomMark } from "@mark1russell7/visuals/zoom-stage";
import { onThemeChange, zoomTheme, type ZoomDemoTheme } from "./colors.ts";
import { ZOOM_BOXES, ZOOM_BY_RECORD, ZOOM_STOPS, zoomItem } from "./zoom-sample.ts";

/** The elements of the page that the zoom demo uses. */
export interface ZoomElements {
  /** The box of the picture in space. */
  readonly picture: HTMLElement;
  /** The box of the flat picture. */
  readonly flat: HTMLElement;
  /** The line of the names from all computers to the chosen box. Each name goes back to its box. */
  readonly path: HTMLElement;
  /** The box of the buttons: one for each stop of the sample. */
  readonly stops: HTMLElement;
  /** The line that names the box under the pointer. */
  readonly readout: HTMLElement;
  readonly hint: HTMLElement;
}

/** The angles of the camera of the picture in space. */
const ANGLES = { polar: 0.85, azimuth: 0.3 };
/** The limits of the flat zoom: from all computers to one job. */
const LIMITS = { min: 5, max: 2000 };

/** This function gives one line of text for a box: the names of its way, and its second line. */
function lineOf(pick: ZoomPick | undefined): string {
  if (pick === undefined) return "";
  const { text } = zoomItem(pick.record);
  return `${pick.path.map((record) => zoomItem(record).label).join(", ")}${text === undefined ? "" : `: ${text}`}.`;
}

/**
 * This function starts the zoom demo: the same computers as a flat picture and on a stage. Each box opens when it is large on the screen.
 * A button or a name of the line moves the two cameras to one box. A browser with no WebGL 2 gets the flat picture only.
 */
export function startZoom(elements: ZoomElements): void {
  let theme = zoomTheme();
  let chosen: string | undefined;
  const boxes = [...ZOOM_BY_RECORD.values()];
  const labels = createLabels(elements.picture, {
    labels: boxes.map((box) => ({ record: box.record, at: capacityAnchor(zoomMark({ box, open: 0 }, zoomItem)), text: zoomItem(box.record).label, kind: "zoom", rank: box.depth })),
    edge: 2,
  });
  /** A box has a name on the stage if its parent is open and the box is closed. An open box shows the names of its parts. */
  const showNames = (open: ReadonlySet<string>): void => {
    labels.show(({ record }) => {
      const parent = ZOOM_BY_RECORD.get(record)?.parent;
      return !open.has(record) && (parent === undefined || open.has(parent));
    });
  };
  showNames(new Set());
  const readOut = (pick: ZoomPick | undefined): void => {
    elements.readout.textContent = lineOf(pick);
  };
  const content = stackContents<ZoomPick, ZoomDemoTheme>([createZoomNest(ZOOM_BOXES, { item: zoomItem, onOpen: showNames }), labels]);
  const all = fitView(ANGLES);
  const stage = createStage<ZoomPick, ZoomDemoTheme>(elements.picture, {
    content,
    theme,
    label: "Three computers in space, with their machines, network cards, jobs and queues",
    views: { all },
    home: "all",
    onHover: readOut,
    onSelect: (pick) => {
      go(pick?.record);
    },
  });
  if (stage === undefined) {
    content.dispose();
    elements.picture.hidden = true;
    elements.hint.textContent = "This browser has no WebGL 2, so the page shows no picture in space. The flat picture has the same computers.";
  }
  const flat = createPictureStage<ZoomPick, ZoomDemoTheme>(elements.flat, {
    content: createZoomPicture(ZOOM_BOXES, { item: zoomItem }),
    theme,
    label: "The same three computers as a flat picture",
    limits: LIMITS,
    onHover: readOut,
    onSelect: (pick) => {
      go(pick?.record);
    },
  });

  const stops = ["", ...ZOOM_STOPS].map((record) => {
    const way = zoomPath(ZOOM_BOXES, record).map((box) => zoomItem(box.record).label);
    const button = h("button", { type: "button", "data-box": record }, record === "" ? "All computers" : way.join(", "));
    button.addEventListener("click", () => {
      go(record === "" ? undefined : record);
    });
    elements.stops.append(button);
    return button;
  });

  /** This function moves the two cameras to a box, or to all computers. A second choice of the same box goes to it again. */
  function go(record: string | undefined): void {
    chosen = record;
    const box = record === undefined ? undefined : ZOOM_BY_RECORD.get(record);
    if (box === undefined) {
      stage?.setView(all);
      flat?.setView("all");
    } else {
      stage?.setView(capacityView([zoomMark({ box, open: 0 }, zoomItem)], ANGLES));
      flat?.setView(aimRects([zoomRect(box)], { least: LIMITS.min }));
    }
    stage?.select(record);
    flat?.select(record);
    paint();
  }

  /** This function writes the line of the names, and marks the button of the chosen box. */
  function paint(): void {
    for (const button of stops) button.setAttribute("aria-pressed", String(button.dataset["box"] === (chosen ?? "")));
    const way = chosen === undefined ? [] : zoomPath(ZOOM_BOXES, chosen).map(({ record }) => record);
    const names = [undefined, ...way].map((record) => {
      const text = record === undefined ? "All computers" : zoomItem(record).label;
      if (record === chosen) return h("li", {}, h("span", { "aria-current": "location" }, text));
      const button = h("button", { type: "button" }, text);
      button.addEventListener("click", () => {
        go(record);
        // The new line does not have the button, so the focus goes to the button of the first name, or to the picture.
        (elements.path.querySelector("button") ?? flat?.canvas)?.focus({ preventScroll: true });
      });
      return h("li", {}, button);
    });
    elements.path.replaceChildren(...names);
  }

  onThemeChange(() => {
    theme = zoomTheme();
    stage?.setTheme(theme);
    flat?.setTheme(theme);
  });
  paint();
}
