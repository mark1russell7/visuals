import type { Point, Point3, Rect } from "@mark1russell7/layout-contract";
import { screenPoint } from "../screen.ts";
import type { StageContent, StageFrame } from "../stage/stage.ts";

/** The number of one run. */
export interface TowerNumber {
  /** The id of the run. */
  readonly run: string;
  /** The text of the button, for example `68`. */
  readonly text: string;
  /** The name of the button for a screen reader, for example `68 edges between Store and Server`. It starts with the text. */
  readonly name: string;
  readonly at: Point3;
}

/** The options of the numbers of the towers. */
export interface TowerNumbersOptions {
  readonly numbers: readonly TowerNumber[];
  /** This function tells if the tower of a run is open. */
  readonly isOpen: (run: string) => boolean;
  /** This function starts when a person uses the number with a pointer or with the keyboard. */
  readonly onPress: (run: string) => void;
  /** This function starts when the keyboard goes to a number that is out of the picture. The page then moves the camera to the tower. */
  readonly onSeek?: ((run: string) => void) | undefined;
  /** The run whose number gets the focus of the keyboard at the start. A person who uses the keyboard thus keeps the place when new data makes new numbers. */
  readonly focused?: string | undefined;
}

/** The numbers of the towers: a content of a stage with no three.js object. Use `stackContents` to show it with the towers. */
export interface TowerNumbersContent extends StageContent<never> {
  /** The element of the layer. It is in the container. */
  readonly element: HTMLElement;
  /** This function shows the state of each tower on its button. */
  refresh(): void;
  /** This function gives the run whose number has the focus of the keyboard. The page gives it to the numbers of new data. */
  focused(): string | undefined;
  /** This function gives the boxes of the numbers of the last picture, in CSS pixels. The names of a stage stay off them. */
  boxes(): readonly Rect[];
}

/** The space between two numbers, in pixels. */
const GAP = 4;

/** The box of a number in the picture. The point is its middle. */
interface NumberBox {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/**
 * This function gives a box a place on which it covers no box of `placed`. The box moves up to the nearest free place.
 * With no free place above it in the picture, the box moves down. Thus no box goes out of the picture at the top.
 */
function free(box: NumberBox, placed: readonly NumberBox[]): NumberBox {
  const column = placed
    .filter(({ x, width }) => Math.abs(x - box.x) < (width + box.width) / 2 + GAP)
    .map(({ y, height }) => ({ y, apart: (height + box.height) / 2 + GAP }));
  const top = box.height / 2;
  const wanted = Math.max(box.y, top);
  // The nearest free place is at the wanted place, or it touches a box of the column.
  const places = [wanted, ...column.flatMap(({ y, apart }) => [y - apart, y + apart])].filter((y) => y >= top && column.every((other) => Math.abs(y - other.y) > other.apart - 1e-6));
  const above = places.filter((y) => y <= wanted);
  return { ...box, y: above.length > 0 ? Math.max(...above) : Math.min(...places) };
}

/**
 * This function makes the numbers of the towers in a container of a page. The style sheet `@mark1russell7/visuals/edge-tower.css` draws them.
 *
 * - Use the container of the stage, and give it `position: relative`. The layer then fills the picture, above the canvas.
 * - Each number is a button, so the keyboard reaches it. A screen reader says its name and tells if the tower is open.
 * - No number covers a different number. The number of the nearer tower keeps its place, and the number behind it moves up. At the top of the picture it moves down.
 * - The first press opens the tower, and the second press closes it. `onPress` makes the change.
 */
export function createTowerNumbers(container: HTMLElement, options: TowerNumbersOptions): TowerNumbersContent {
  const page = container.ownerDocument;
  const element = page.createElement("div");
  element.className = "visuals-towers";
  const listeners = new AbortController();
  const { signal } = listeners;
  const parts = options.numbers.map((number) => {
    const button = page.createElement("button");
    button.type = "button";
    button.className = "visuals-tower";
    button.textContent = number.text;
    button.setAttribute("aria-label", number.name);
    const part = { number, button, off: false, width: 0, height: 0, left: Number.NaN, top: Number.NaN };
    button.addEventListener("click", () => options.onPress(number.run), { signal });
    button.addEventListener(
      "focus",
      () => {
        if (part.off) options.onSeek?.(number.run);
      },
      { signal },
    );
    element.append(button);
    return part;
  });
  const refresh = (): void => {
    for (const { number, button } of parts) button.setAttribute("aria-expanded", String(options.isOpen(number.run)));
  };
  refresh();
  container.append(element);
  parts.find(({ number }) => number.run === options.focused)?.button.focus({ preventScroll: true });
  let placed: readonly NumberBox[] = [];
  const corners = options.numbers.map(({ at }) => at);

  return {
    element,
    objects: [],
    extent: { corners, center: corners[0] ?? { x: 0, y: 0, z: 0 } },
    has: () => false,
    pick: () => undefined,
    paint: () => undefined,
    step({ camera, height }: StageFrame) {
      // The stage moves the camera before the step, and three.js sets the matrices of the camera only when it makes the picture.
      camera.updateMatrixWorld();
      const width = height * camera.aspect;
      const shown: { readonly part: (typeof parts)[number]; readonly point: Point; readonly far: number }[] = [];
      for (const part of parts) {
        const { at } = part.number;
        const point: Point | undefined = screenPoint(at, camera.matrixWorldInverse.elements, camera.projectionMatrix.elements, width, height);
        const off = point === undefined || point.x < 0 || point.x > width || point.y < 0 || point.y > height;
        if (off !== part.off) part.button.classList.toggle("visuals-tower-off", off);
        part.off = off;
        if (!off) shown.push({ part, point, far: Math.hypot(at.x - camera.position.x, at.y - camera.position.y, at.z - camera.position.z) });
      }
      const boxes: NumberBox[] = [];
      for (const { part, point } of shown.sort((a, b) => a.far - b.far)) {
        // The size of a number does not change, so the page measures it one time.
        if (part.width === 0) [part.width, part.height] = [part.button.offsetWidth, part.button.offsetHeight];
        const box = free({ x: point.x, y: point.y, width: part.width, height: part.height }, boxes);
        boxes.push(box);
        const [left, top] = [Math.round(box.x), Math.round(box.y)];
        if (left === part.left && top === part.top) continue;
        part.left = left;
        part.top = top;
        part.button.style.transform = `translate(${String(left)}px, ${String(top)}px) translate(-50%, -50%)`;
      }
      placed = boxes;
      return false;
    },
    refresh,
    focused() {
      const { activeElement } = element.getRootNode() as Document | ShadowRoot;
      return parts.find(({ button }) => button === activeElement)?.number.run;
    },
    boxes: () => placed.map((box) => ({ x: box.x - box.width / 2, y: box.y - box.height / 2, w: box.width, h: box.height })),
    dispose() {
      listeners.abort();
      element.remove();
    },
  };
}
