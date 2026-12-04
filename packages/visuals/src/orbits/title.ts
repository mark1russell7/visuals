import {
  CanvasTexture,
  CylinderGeometry,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  Scene as World,
  SphereGeometry,
  SRGBColorSpace,
  TorusGeometry,
  WebGLRenderer,
} from "three";
import { lessMotion } from "../motion.ts";
import { watchRolls } from "./gestures.ts";
import { rollSteps, tubeAngle, tubeBack, tubeFace, tubeMoves, tubeOf, tubePosition, tubeRest, tubeRoll, tubeSay, type Tube } from "./roll.ts";
import { CAP_REACH, titleLayout, titlePicture, WORD_SIZE, wordScale } from "./tube.ts";

/** The colors of a rolling title. Each color is a CSS hex color. */
export interface TitleTheme {
  /** The color of the tube. */
  readonly face: string;
  /** The color of the word. */
  readonly ink: string;
  /** The color of the rings at the two ends. */
  readonly rim: string;
  /** The color of the two round ends. */
  readonly cap: string;
}

/** The options of a rolling title. */
export interface TitleOptions {
  /** One word for each face. The first word is in front at the start. At least 1 word. */
  readonly words: readonly string[];
  readonly theme: TitleTheme;
  /** The CSS font family of the words. The default is the system UI font. */
  readonly font?: string;
  /** The element whose vertical drag and wheel roll the tube by 1 word for each step. The default is the canvas. */
  readonly surface?: HTMLElement;
  /** The page gets the index of the word in front after a roll by a drag or the wheel. `roll()` does not start it. */
  readonly onRoll?: (index: number) => void;
}

/** A rolling title in a page: a tube along x that shows 1 word in front, in its own canvas with a fixed camera. */
export interface Title {
  /** The canvas of the title. It fills the container. A screen reader does not get it, and the keyboard does not go to it. */
  readonly canvas: HTMLCanvasElement;
  /** The index of the word in front, or of the word that the tube rolls to. */
  readonly index: number;
  /** This function rolls the tube to the word `index`. With `animate` false, or with reduced motion, the word is in front at once. */
  roll(index: number, animate?: boolean): void;
  /**
   * This function shows a word that is not in the list for a short time. The tube rolls to the word, stops, and rolls back to the word in front.
   * The index does not change. A second call during the stop starts the stop again with the new word.
   */
  say(word: string): void;
  /** This function changes the colors. */
  setTheme(theme: TitleTheme): void;
  /** This function removes the canvas and the listeners, and releases the memory of the graphics card. */
  dispose(): void;
}

/** The default font of the words: the font of the system. */
const SYSTEM_FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

/** The space between two letters of a word, as a part of the size of the letters. */
const LETTER_GAP = 0.2;

/**
 * This function starts a rolling title in `container`. It gives undefined, and adds nothing, when the browser has no WebGL 2.
 *
 * - The tube fills the width of the container, and the canvas follows the size of the container. Give the container a size.
 * - The title makes a picture only while the tube moves, and after a change of the size or of the colors.
 * - Each roll is a half turn the short way: the far half of the tube gets the new word, and comes to the front.
 * - A vertical drag or a turn of the wheel on the surface rolls the tube by 1 word. A drag that rolled stops the click of the same gesture.
 * - For a person who asks for less motion, a new word is in front immediately.
 * - The function throws a `RangeError` for a list with no word, before it changes the page.
 */
export function startTitle(container: HTMLElement, options: TitleOptions): Title | undefined {
  const words = [...options.words];
  const first = words[0];
  if (first === undefined) throw new RangeError("The list of the words of a title is empty. It has 1 word or more.");
  const page = container.ownerDocument;
  const canvas = page.createElement("canvas");
  const context = canvas.getContext("webgl2", { alpha: true, antialias: true, depth: true, stencil: false, premultipliedAlpha: true, powerPreference: "default" });
  if (context === null) return undefined;
  // The words are a picture on a second canvas, which is not in the page. The tube shows the picture on its surface.
  const picture = page.createElement("canvas");
  const pen = picture.getContext("2d");
  if (pen === null) return undefined;
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  } catch {
    return undefined;
  }
  renderer.setClearColor(0x000000, 0);

  canvas.style.display = "block";
  canvas.style.width = "100%";
  canvas.style.height = "100%";
  canvas.setAttribute("aria-hidden", "true");
  container.append(canvas);

  const world = new World();
  const sky = new HemisphereLight("#ffffff", "#9a9a9a", 2.2);
  const sun = new DirectionalLight("#ffffff", 2);
  sun.position.set(3, 6, 5);
  world.add(sky, sun);
  const camera = new PerspectiveCamera(10, 1, 1, 10);

  // Each geometry has the radius 1. The size of the container gives the scale of each part.
  const bodyGeometry = new CylinderGeometry(1, 1, 1, 72, 1, true);
  const capGeometry = new SphereGeometry(1, 40, 20);
  const rimGeometry = new TorusGeometry(1.03, 0.08, 12, 56);
  const bodyMaterial = new MeshStandardMaterial({ roughness: 0.35 });
  const capMaterial = new MeshStandardMaterial({ roughness: 0.4 });
  const rimMaterial = new MeshStandardMaterial({ roughness: 0.3, metalness: 0.3 });
  // The tube and its round ends turn. The rings do not.
  const spin = new Group();
  const body = new Mesh(bodyGeometry, bodyMaterial);
  body.rotation.z = -Math.PI / 2;
  spin.add(body);
  const ends = [-1, 1].map((side) => {
    const cap = new Mesh(capGeometry, capMaterial);
    const rim = new Mesh(rimGeometry, rimMaterial);
    rim.rotation.y = Math.PI / 2;
    spin.add(cap);
    world.add(rim);
    return { side, cap, rim };
  });
  world.add(spin);

  const font = options.font ?? SYSTEM_FONT;
  let theme = options.theme;
  let index = 0;
  let tube: Tube = tubeOf(first);
  let texture: CanvasTexture | undefined;
  let frame = 0;
  /** The timer of the stop of a said word. */
  let hold: ReturnType<typeof setTimeout> | undefined;
  let disposed = false;

  /** This function paints the word of one half of the tube. The word reads along the tube. */
  const paintHalf = (half: 0 | 1): void => {
    const word = tube.words[half];
    const wide = picture.width / 2;
    const long = picture.height;
    pen.setTransform(1, 0, 0, 1, 0, 0);
    pen.fillStyle = theme.face;
    pen.fillRect(half * wide, 0, wide, long);
    if (word !== "") {
      const size = picture.width * WORD_SIZE;
      // A font that the browser does not know leaves the font of the line before.
      pen.font = `700 ${size}px sans-serif`;
      pen.font = `700 ${size}px ${font}`;
      pen.textBaseline = "middle";
      pen.textAlign = "left";
      const spaced = "letterSpacing" in pen;
      const gap = spaced ? size * LETTER_GAP : 0;
      if (spaced) pen.letterSpacing = `${gap}px`;
      // The space after the last letter is not a part of the word.
      const full = pen.measureText(word).width - gap;
      const fit = wordScale(full, long);
      pen.save();
      pen.translate((half + 0.5) * wide, long / 2);
      pen.rotate(-Math.PI / 2);
      pen.scale(fit, fit);
      pen.fillStyle = theme.ink;
      pen.fillText(word, -full / 2, size * 0.04);
      pen.restore();
    }
    if (texture !== undefined) texture.needsUpdate = true;
  };
  const paintWords = (): void => {
    paintHalf(0);
    paintHalf(1);
  };

  const draw = (now: number): void => {
    spin.rotation.x = tubeAngle(tubePosition(tube, now));
    renderer.render(world, camera);
  };

  /** This function rolls the tube from a said word to the word in front, at the end of the stop. */
  const back = (): void => {
    hold = undefined;
    if (disposed || tube.leave === undefined) return;
    turn(tubeBack(tube, words[index] ?? first, performance.now(), !lessMotion()));
  };

  function tick(now: number): void {
    frame = 0;
    if (disposed) return;
    draw(now);
    if (tubeMoves(tube, now)) {
      frame = requestAnimationFrame(tick);
      return;
    }
    // The tube is at rest: the title makes no picture until the next change.
    tube = tubeRest(tube);
    if (tube.leave !== undefined && hold === undefined) hold = setTimeout(back, Math.max(tube.leave - performance.now(), 0));
  }
  const invalidate = (): void => {
    if (frame === 0 && !disposed) frame = requestAnimationFrame(tick);
  };

  /** This function starts a move of the tube. The half that comes to the front gets its word. */
  function turn(next: Tube): void {
    clearTimeout(hold);
    hold = undefined;
    tube = next;
    paintHalf(tubeFace(tube.to));
    invalidate();
  }

  /** This function sets the size of the picture and of each part from the size of the container. It gives false for a container with no size. */
  const setSize = (): boolean => {
    const width = container.clientWidth;
    const tall = container.clientHeight;
    if (width === 0 || tall === 0) return false;
    const ratio = Math.min(globalThis.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, tall, false);
    const layout = titleLayout(width, tall);
    camera.fov = layout.fieldOfView;
    camera.aspect = width / tall;
    camera.near = Math.max(layout.distance - layout.radius * 4, 1);
    camera.far = layout.distance + layout.radius * 4;
    camera.position.set(0, 0, layout.distance);
    camera.updateProjectionMatrix();
    body.scale.set(layout.radius, layout.length, layout.radius);
    for (const { side, cap, rim } of ends) {
      cap.scale.set(layout.radius * CAP_REACH, layout.radius * 0.985, layout.radius * 0.985);
      cap.position.x = (side * layout.length) / 2;
      rim.scale.setScalar(layout.radius);
      rim.position.x = side * (layout.length / 2 - layout.radius * 0.02);
    }
    const size = titlePicture(layout, ratio);
    if (texture === undefined || size.around !== picture.width || size.along !== picture.height) {
      // A texture keeps its first size. A new size of the picture needs a new texture.
      picture.width = size.around;
      picture.height = size.along;
      texture?.dispose();
      texture = new CanvasTexture(picture);
      texture.colorSpace = SRGBColorSpace;
      texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      bodyMaterial.map = texture;
      bodyMaterial.needsUpdate = true;
      paintWords();
    }
    return true;
  };

  const applyTheme = (): void => {
    capMaterial.color.set(theme.cap);
    rimMaterial.color.set(theme.rim);
    paintWords();
    invalidate();
  };

  const listeners = new AbortController();
  const signal = listeners.signal;
  canvas.addEventListener("webglcontextlost", (event) => event.preventDefault(), { signal });
  canvas.addEventListener(
    "webglcontextrestored",
    () => {
      if (texture !== undefined) texture.needsUpdate = true;
      invalidate();
    },
    { signal },
  );

  /** This function makes the picture for a new size immediately. Thus the canvas is not empty for one picture of the page. */
  const resize = (): void => {
    if (disposed || !setSize()) return;
    draw(performance.now());
  };
  const observer = new ResizeObserver(resize);

  // The count of device pixels in a CSS pixel changes when a person moves the window to a different screen, or changes the zoom.
  let ratioWatch: MediaQueryList | undefined;
  const watchRatio = (): void => {
    if (typeof matchMedia !== "function") return;
    ratioWatch?.removeEventListener("change", onRatio);
    ratioWatch = matchMedia(`(resolution: ${globalThis.devicePixelRatio || 1}dppx)`);
    ratioWatch.addEventListener("change", onRatio, { signal });
  };
  function onRatio(): void {
    watchRatio();
    resize();
  }

  /** This function rolls the tube by 1 word for a drag or for the wheel. The page gets the new index immediately. */
  const stepBy = (step: 1 | -1): void => {
    index = (index + step + words.length) % words.length;
    turn(tubeRoll(tube, words[index] ?? first, step, performance.now(), !lessMotion()));
    options.onRoll?.(index);
  };
  // A title with 1 word has no roll, so it does not change the surface.
  const stopRolls = words.length > 1 ? watchRolls(options.surface ?? canvas, stepBy) : undefined;

  setSize();
  applyTheme();
  observer.observe(container);
  watchRatio();
  // A font that loads later changes the widths of the letters. The words then get a new picture.
  try {
    void page.fonts?.load(`700 16px ${font}`).then(
      () => {
        if (disposed) return;
        paintWords();
        invalidate();
      },
      () => undefined,
    );
  } catch {
    // The browser does not know the font. The words keep the font of the system.
  }

  return {
    canvas,
    get index(): number {
      return index;
    },
    roll(next: number, animate: boolean = true): void {
      if (!Number.isInteger(next) || next < 0 || next >= words.length) throw new RangeError(`The index of the word is ${next}. It is a whole number from 0 to ${words.length - 1}.`);
      if (disposed) return;
      // A said word goes away also when the index stays.
      if (next === index && tube.leave === undefined) return;
      const steps = rollSteps(index, next, words.length);
      index = next;
      turn(tubeRoll(tube, words[index] ?? first, steps < 0 ? -1 : 1, performance.now(), animate && !lessMotion()));
    },
    say(word: string): void {
      if (disposed) return;
      turn(tubeSay(tube, word, performance.now(), !lessMotion()));
    },
    setTheme(next: TitleTheme): void {
      if (disposed) return;
      theme = next;
      applyTheme();
    },
    dispose(): void {
      if (disposed) return;
      disposed = true;
      cancelAnimationFrame(frame);
      clearTimeout(hold);
      observer.disconnect();
      listeners.abort();
      stopRolls?.();
      bodyGeometry.dispose();
      capGeometry.dispose();
      rimGeometry.dispose();
      bodyMaterial.dispose();
      capMaterial.dispose();
      rimMaterial.dispose();
      texture?.dispose();
      renderer.dispose();
      // The browser has a limit for the count of WebGL contexts. The title gives its context back immediately.
      renderer.forceContextLoss();
      canvas.remove();
      picture.width = 0;
      picture.height = 0;
    },
  };
}
