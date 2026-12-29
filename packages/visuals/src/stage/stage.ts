import { DirectionalLight, HemisphereLight, PerspectiveCamera, Raycaster, Scene as World, Vector2, WebGLRenderer, type Object3D } from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { nearDepth, stageLimits, surfaceOf, type StageExtent, type StageLimits, type StageView, type ViewFrame } from "../extent.ts";
import { keyAction } from "../keys.ts";
import { isClick, highlightOf, NO_HIGHLIGHTS, type Highlight, type Highlights } from "../highlight.ts";
import { lessMotion, moveAt, MOVE_TIME, type Move, type MovePath } from "../motion.ts";
import type { StageTheme } from "../theme.ts";
import { cameraPosition, clampPlace, FIELD_OF_VIEW, speedAt, turnAcross, viewOf, type Place } from "../view.ts";
import { frameBudget, STAGE_BUDGET, type StageBudget } from "./frame-budget.ts";
import { frameLoop, watchOnScreen } from "./loop.ts";
import { watchStage, type StageTelemetry } from "./telemetry.ts";

export { FIELD_OF_VIEW };

/** The record under the pointer: its name, and the value that the content gives for it. */
export interface StagePick<P> {
  /** The name of the record. The highlights of the stage use this name. */
  readonly record: string;
  /** The value of the record for the page, for example its kind and its source. */
  readonly value: P;
  /**
   * The distance from the start of the ray to the record, in the unit of the space.
   * A stack of contents uses it to find the nearest record. A pick with no distance is above each other record.
   */
  readonly distance?: number | undefined;
}

/** One picture of a stage, for the step of its content. */
export interface StageFrame {
  readonly camera: PerspectiveCamera;
  /** The time since the last picture, in seconds. */
  readonly seconds: number;
  /**
   * This value is true for the first picture of a content, and for a person who asks for less motion.
   * Each change then has no time: the content sets each value to its goal immediately.
   */
  readonly settle: boolean;
  /** The height of the picture, in CSS pixels. */
  readonly height: number;
  /** The vertical angle of the picture, in degrees. */
  readonly fieldOfView: number;
}

/** The polar limits of a camera, in radians. A limit that is not set keeps the default. */
export interface StagePolar {
  readonly min?: number | undefined;
  readonly max?: number | undefined;
}

/**
 * The camera that a content asks for. An example is a globe: the camera goes around the ball and does not pan.
 * The options `polar` and `pan` of the stage replace these values.
 */
export interface StageCamera {
  /** The smallest and the largest polar angle of the camera, in radians. */
  readonly polar?: StagePolar | undefined;
  /** This value is true if a person can move the target with a drag of the second button. */
  readonly pan?: boolean | undefined;
}

/**
 * The content of a stage: the three.js objects of one scene, and what the stage asks of them.
 * `P` is the type of the value of a pick, and `T` is the type of the theme.
 */
export interface StageContent<P, T extends StageTheme = StageTheme> {
  /** The three.js objects of the content. The stage adds them to its world, and removes them. */
  readonly objects: readonly Object3D[];
  /** The space that the content fills. */
  readonly extent: StageExtent;
  /** The camera that the content asks for. With no value, the stage uses its options and its defaults. */
  readonly camera?: StageCamera | undefined;
  /** This function tells if the content has a record with a name. */
  has(record: string): boolean;
  /** This function gives the record that a ray from the camera finds first, or `undefined` for no record. */
  pick(ray: Raycaster): StagePick<P> | undefined;
  /** This function gives each part its colors, from the theme and the highlight of its record. */
  paint(theme: T, highlight: (record: string) => Highlight): void;
  /**
   * This function changes the parts that depend on the camera or on the time, before each picture.
   * It gives true while a part continues to change. The stage then makes the next picture.
   */
  step?(frame: StageFrame): boolean;
  /** This function releases the memory of the graphics card that the content uses. */
  dispose(): void;
}

/** The lights of a stage. A content with materials that use no light ignores them. */
export interface StageLights {
  /** The strength of the light from above and below. */
  readonly sky: number;
  /** The strength of the light from one direction. */
  readonly sun: number;
  /** The position that the light from one direction comes from. */
  readonly from: { readonly x: number; readonly y: number; readonly z: number };
}

/** The options of a stage. */
export interface StageOptions<P, T extends StageTheme = StageTheme> {
  /** The first content. The stage disposes each content that it gets. */
  readonly content: StageContent<P, T>;
  readonly theme: T;
  /** The name of the picture for a screen reader. */
  readonly label: string;
  /** The views of the stage, each with a name. */
  readonly views: Readonly<Record<string, StageView>>;
  /** The name of the first view. The keys `Home` and `0` show it. */
  readonly home: string;
  /** The name of the view of a key, for example `{ t: "top" }`. A letter has no case. */
  readonly keys?: Readonly<Record<string, string>> | undefined;
  /** The vertical angle of the picture, in degrees. A small angle gives the look of a drawing. The default is 32. */
  readonly fieldOfView?: number | undefined;
  /**
   * The smallest and the largest polar angle of the camera, in radians, for each content.
   * With no value, the stage uses the camera of each content. The default keeps the camera above the plane of the target.
   * Leave it out for a stage that shows contents of different shapes, for example a globe and a flat map.
   */
  readonly polar?: StagePolar | undefined;
  /**
   * This value is true if a person can move the target with a drag of the second button, for each content.
   * With no value, the stage uses the camera of each content. The default is true.
   */
  readonly pan?: boolean | undefined;
  readonly lights?: StageLights | undefined;
  /**
   * The budget of the time of one picture while a part moves. On a slow graphics card, the pictures of a motion then have fewer pixels.
   * The picture is sharp again a short time after the motion. With no value, each picture has all its pixels.
   */
  readonly budget?: StageBudget | undefined;
  /**
   * The tracer, the meter and the logger of the page, for the time of each picture and for the faults. With no value, the stage records nothing.
   * `stageTelemetry` of the entry `/charts/otel` gives them.
   */
  readonly telemetry?: StageTelemetry | undefined;
  /** The stage starts this function when the pointer goes to a different record, or to no record. */
  readonly onHover?: ((pick: P | undefined) => void) | undefined;
  /** The stage starts this function when a person selects a record with the pointer, or selects no record. */
  readonly onSelect?: ((pick: P | undefined) => void) | undefined;
}

/** A flight of the camera of a stage to a view. */
export interface StageFlight {
  /** The time of the flight, in milliseconds. The default is the time of a move between two views. */
  readonly time?: number | undefined;
  /** The way of the camera. The default is the way of a move between two views. */
  readonly path?: MovePath | undefined;
  /**
   * The stage starts this function at the end of the flight, before the picture of the last place. It can start `setContent`.
   * A new size of the container during the flight puts the camera at the end of the flight.
   */
  readonly onEnd?: (() => void) | undefined;
  /** The stage starts this function when a drag, a key or a different view ends the flight early. Then it does not start `onEnd`. */
  readonly onStop?: (() => void) | undefined;
}

/** A stage in a page: one canvas with a camera that a person moves, and one content. */
export interface Stage<P, T extends StageTheme = StageTheme> {
  /** The canvas of the stage. It is in the container. */
  readonly canvas: HTMLCanvasElement;
  /**
   * This function shows a different content, and disposes the old content.
   * The view stays if a person moved it and the new content asks for the same camera.
   */
  setContent(content: StageContent<P, T>): void;
  /** This function changes the colors. */
  setTheme(theme: T): void;
  /** This function moves the camera to a view: a name of the options, or a view function. `animate` has the default true. */
  setView(view: string | StageView, animate?: boolean): void;
  /** This function gives the place of the camera. */
  place(): Place;
  /** This function highlights records by their names, as the pointer does. An empty list removes the highlights. */
  highlight(records: readonly string[]): void;
  /** This function selects one record by its name, or no record. It does not start `onSelect`. */
  select(record: string | undefined): void;
  /** This function paints the content again and makes a new picture. Use it after a change of the content. */
  refresh(): void;
  /** This function removes the canvas and releases the WebGL context with its memory of the graphics card. It disposes the content. */
  dispose(): void;
}

/** A stage whose camera can also fly to a view. `createStage` gives it. */
export interface FlyingStage<P, T extends StageTheme = StageTheme> extends Stage<P, T> {
  /** This function moves the camera to a view on a way of its own. For a person who asks for less motion, the camera is there immediately. */
  flyTo(view: StageView, flight?: StageFlight): void;
}

/** The default lights: a strong light from above and below, and a light from the front left. */
export const STAGE_LIGHTS: StageLights = { sky: 2.2, sun: 1.5, from: { x: -10, y: 24, z: 15 } };

/**
 * The largest turn of the camera for a drag across the height of the picture, as a part of a full turn.
 * A camera far from a ball, or with no ball, turns by this part.
 */
const TURN_SPEED = 0.9;

/** The smallest polar angle. At 0, the azimuth of a camera has no meaning. */
const SMALLEST_POLAR = 0.0005;

/** The default largest polar angle: the camera stays above the plane of the target. */
const LARGEST_POLAR = Math.PI / 2 - 0.05;

/** The camera of a stage for one content: its polar limits and the pan. */
export interface CameraLimits {
  readonly polar: { readonly min: number; readonly max: number };
  readonly pan: boolean;
}

/**
 * This function gives the camera of a stage for a content. Each value comes from the options of the stage first,
 * then from the camera of the content, then from the default.
 */
export function cameraLimits(options: StageCamera, content: StageCamera | undefined): CameraLimits {
  return {
    polar: {
      min: options.polar?.min ?? content?.polar?.min ?? SMALLEST_POLAR,
      max: options.polar?.max ?? content?.polar?.max ?? LARGEST_POLAR,
    },
    pan: options.pan ?? content?.pan ?? true,
  };
}

/** This function tells if two cameras have the same limits. */
function sameLimits(a: CameraLimits, b: CameraLimits): boolean {
  return a.pan === b.pan && a.polar.min === b.polar.min && a.polar.max === b.polar.max;
}

/**
 * This function makes a stage in a container of a page. The stage fills the container, so give the container a size.
 *
 * A person turns the content with a drag, and moves nearer with the wheel after a click in the picture.
 * A click selects the record under the pointer. With the keyboard, the arrow keys turn the content, `+` and `-` change the distance,
 * and `Home` shows the first view. The stage makes a picture only after a change.
 * While the container is off the screen, the stage makes no picture, also for a content that continues to move.
 *
 * The function gives `undefined` when the browser has no WebGL 2. It does not throw, and it writes no error to the console.
 * The page then shows a different picture of the same data.
 */
export function createStage<P, T extends StageTheme = StageTheme>(container: HTMLElement, options: StageOptions<P, T>): FlyingStage<P, T> | undefined {
  const canvas = container.ownerDocument.createElement("canvas");
  const context = canvas.getContext("webgl2", { alpha: true, antialias: true, depth: true, stencil: false, premultipliedAlpha: true, powerPreference: "default" });
  if (context === null) return undefined;
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  } catch {
    return undefined;
  }
  renderer.setClearColor(0x000000, 0);
  const watch = watchStage(options.telemetry);

  canvas.style.display = "block";
  canvas.style.width = "100%";
  canvas.style.height = "100%";
  canvas.style.cursor = "grab";
  canvas.style.touchAction = "none";
  canvas.tabIndex = 0;
  canvas.setAttribute("role", "application");
  canvas.setAttribute("aria-label", options.label);
  container.append(canvas);

  const fieldOfView = options.fieldOfView ?? FIELD_OF_VIEW;
  const lights = options.lights ?? STAGE_LIGHTS;
  const world = new World();
  const sky = new HemisphereLight("#ffffff", "#ffffff", lights.sky);
  const sun = new DirectionalLight("#ffffff", lights.sun);
  sun.position.set(lights.from.x, lights.from.y, lights.from.z);
  world.add(sky, sun);
  const camera = new PerspectiveCamera(fieldOfView, 1, 0.05, 1000);

  let content = options.content;
  let theme = options.theme;
  for (const object of content.objects) world.add(object);
  /** The polar limits and the pan of the camera for the content. */
  let reach = cameraLimits(options, content.camera);

  let highlights: Highlights = NO_HIGHLIGHTS;
  let view: string | StageView = options.home;
  let move: (Move & Pick<StageFlight, "onEnd" | "onStop">) | undefined;
  /** This value is true after a person moved the view. Then a new size of the container does not move the camera. */
  let moved = false;
  /** This value is true until the content had a step with no time. */
  let settle = true;
  /** The height of the picture, in CSS pixels. */
  let height = 1;
  let disposed = false;

  /** The full count of pixels for each CSS pixel, and the count of the last picture. */
  let full = Math.min(globalThis.devicePixelRatio, 2);
  let shown = full;
  const budget = options.budget === undefined ? undefined : frameBudget(full, options.budget);
  /** This value is true while each picture asks for the next picture. */
  let moving = false;
  /** This value is true when the next picture is the sharp picture after a motion. */
  let sharp = false;
  let rest: ReturnType<typeof setTimeout> | undefined;

  const loop = frameLoop((now, seconds) => watch.frame(() => draw(now, seconds)));
  const invalidate = loop.invalidate;

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = !lessMotion();
  controls.dampingFactor = 0.14;
  controls.rotateSpeed = TURN_SPEED;
  controls.screenSpacePanning = true;
  // The wheel moves the page until a person uses the picture. Thus the picture does not stop a person who reads down the page.
  controls.enableZoom = false;
  /** This function gives the controls the polar limits and the pan of the content. */
  const setReach = (): void => {
    controls.minPolarAngle = reach.polar.min;
    controls.maxPolarAngle = reach.polar.max;
    controls.enablePan = reach.pan;
  };
  setReach();

  const viewFrame = (): ViewFrame => ({ extent: content.extent, fieldOfView, aspect: camera.aspect });
  let limits: StageLimits = stageLimits(viewFrame(), Object.values(options.views), reach.polar);

  const paint = (): void => {
    const now = highlights;
    content.paint(theme, (record) => highlightOf(now, record));
    invalidate();
  };

  /**
   * This function sets the turn speed and the zoom speed from the height of the camera above the surface.
   * The surface of a ball at the middle of the picture follows the pointer in a drag.
   */
  const setSpeed = (): void => {
    const distance = camera.position.distanceTo(controls.target);
    const surface = surfaceOf(content.extent);
    // The controls turn the camera by a full turn times the speed for a drag across the height of the picture.
    controls.rotateSpeed = Math.min(TURN_SPEED, turnAcross(distance, surface, fieldOfView) / (2 * Math.PI));
    controls.zoomSpeed = speedAt(distance, surface);
  };
  const placeNow = (): Place => {
    const target = { x: controls.target.x, y: controls.target.y, z: controls.target.z };
    return { target, ...viewOf(camera.position, target) };
  };
  const put = (to: Place): void => {
    const next = clampPlace(to, limits);
    const eye = cameraPosition(next.target, next, next.distance);
    controls.target.set(next.target.x, next.target.y, next.target.z);
    camera.position.set(eye.x, eye.y, eye.z);
    camera.lookAt(controls.target);
    setSpeed();
  };
  /** This function gives the view function of a view, or `undefined` for a name that the options do not have. */
  const viewFunction = (of: string | StageView): StageView | undefined => (typeof of === "string" ? options.views[of] : of);

  /**
   * This function sets the nearest depth that the camera draws, from the distance of the camera to the content.
   * A camera far from the content then has small steps of depth at the content, so a layer near a surface stays above it.
   */
  const setDepth = (): void => {
    const { center } = content.extent;
    const distance = Math.hypot(camera.position.x - center.x, camera.position.y - center.y, camera.position.z - center.z);
    const near = nearDepth(limits, content.extent, distance);
    if (near === camera.near && limits.far === camera.far) return;
    camera.near = near;
    camera.far = limits.far;
    camera.updateProjectionMatrix();
  };
  /** This function sets the limits of the camera from the content and the shape of the picture. */
  const setLimits = (): void => {
    limits = stageLimits(viewFrame(), Object.values(options.views), reach.polar);
    controls.minDistance = limits.minDistance;
    controls.maxDistance = limits.maxDistance;
    setDepth();
  };
  /**
   * This function stops the turn that continues after a drag. The camera stays where it is.
   * Without it, the camera continues to turn after a move to a view, and the view is not exact.
   */
  const stopDrift = (): void => {
    if (!controls.enableDamping) return;
    const now = placeNow();
    // With no damping, an update of the controls uses all of the turn that remains. The camera then goes back.
    controls.enableDamping = false;
    controls.update();
    controls.enableDamping = true;
    put(now);
  };
  /** This function puts the camera at the end of a move, and then tells the owner of the move. */
  const endMove = ({ to, onEnd }: NonNullable<typeof move>): void => {
    put(to);
    move = undefined;
    onEnd?.();
  };
  /** This function ends a move where the camera is, and then tells the owner of the move. */
  const dropMove = (): void => {
    const dropped = move;
    move = undefined;
    dropped?.onStop?.();
  };
  /**
   * This function gives the controls the choice of the person for less motion. The person can change it while the page is open.
   * With less motion, a move between two views goes to its end, and the turn after a drag stops where it is.
   */
  const followMotion = (): void => {
    const damped = !lessMotion();
    if (!damped && move !== undefined) endMove(move);
    if (controls.enableDamping === damped) return;
    stopDrift();
    controls.enableDamping = damped;
  };
  const goTo = (next: string | StageView, animate: boolean, { time = MOVE_TIME, path, onEnd, onStop }: StageFlight = {}): void => {
    const found = viewFunction(next);
    if (found === undefined) return;
    dropMove();
    view = next;
    moved = false;
    stopDrift();
    const to = found(viewFrame());
    if (animate && !lessMotion()) {
      move = { from: placeNow(), to, start: performance.now(), duration: time, path, onEnd, onStop };
    } else {
      endMove({ from: to, to, start: 0, duration: 0, onEnd });
    }
    invalidate();
  };

  /** This function sets the size of the picture from the size of the container. It gives false for a container with no size. */
  const setSize = (): boolean => {
    const width = container.clientWidth;
    const tall = container.clientHeight;
    if (width === 0 || tall === 0) return false;
    height = tall;
    full = Math.min(globalThis.devicePixelRatio, 2);
    shown = full;
    budget?.reset(full);
    renderer.setPixelRatio(full);
    renderer.setSize(width, tall, false);
    camera.aspect = width / tall;
    camera.updateProjectionMatrix();
    return true;
  };

  /** This function moves the camera one step of a move between two views. It gives true while the move continues. */
  const stepMove = (now: number): boolean => {
    if (move === undefined) return false;
    const step = moveAt(move, now, surfaceOf(content.extent));
    if (step.done) endMove(move);
    else put(step.place);
    return true;
  };

  /**
   * This function sets the count of pixels of the next picture from the budget.
   * One picture with no motion around it, for example for a highlight, keeps the count of the picture before.
   */
  const setQuality = (seconds: number): void => {
    if (budget === undefined) return;
    clearTimeout(rest);
    const change = moving && !sharp ? budget.motion(seconds * 1000) : budget.pause();
    if (change !== undefined) watch.quality(change);
    const next = sharp ? full : moving ? budget.ratio() : shown;
    sharp = false;
    if (next === shown) return;
    shown = next;
    renderer.setPixelRatio(next);
  };
  /** This function asks for the sharp picture a short time after the last picture of a motion. A new motion before this time cancels it. */
  const restAfter = (active: boolean): void => {
    moving = active;
    if (active || budget === undefined || shown === full) return;
    rest = setTimeout(() => {
      sharp = true;
      invalidate();
    }, STAGE_BUDGET.rest);
  };

  /** This function makes one picture. It gives true while the camera or the content continues to change. */
  function draw(now: number, seconds: number): boolean {
    followMotion();
    let active = stepMove(now);
    setSpeed();
    active = controls.update() || active;
    setDepth();
    const stepped = content.step?.({ camera, seconds, settle: settle || lessMotion(), height, fieldOfView }) ?? false;
    settle = false;
    setQuality(seconds);
    renderer.render(world, camera);
    restAfter(stepped || active);
    return stepped || active;
  }

  const raycaster = new Raycaster();
  const pointer = new Vector2();
  /** This function gives the record under a pointer. */
  const pickAt = (event: PointerEvent): StagePick<P> | undefined => {
    const box = canvas.getBoundingClientRect();
    if (box.width === 0 || box.height === 0) return undefined;
    pointer.set(((event.clientX - box.left) / box.width) * 2 - 1, 1 - ((event.clientY - box.top) / box.height) * 2);
    raycaster.setFromCamera(pointer, camera);
    return content.pick(raycaster);
  };

  const setHover = (pick: StagePick<P> | undefined): void => {
    const record = pick?.record;
    if (record === highlights.hovered) return;
    highlights = { ...highlights, hovered: record };
    canvas.style.cursor = record === undefined ? "grab" : "pointer";
    paint();
    options.onHover?.(pick?.value);
  };

  const listeners = new AbortController();
  const signal = listeners.signal;
  let down: { readonly id: number; readonly x: number; readonly y: number } | undefined;
  const setInUse = (inUse: boolean): void => {
    controls.enableZoom = inUse;
  };
  canvas.addEventListener(
    "pointerdown",
    (event) => {
      setInUse(true);
      canvas.focus({ preventScroll: true });
      down = { id: event.pointerId, x: event.clientX, y: event.clientY };
    },
    { signal },
  );
  canvas.addEventListener(
    "pointermove",
    (event) => {
      if (event.buttons === 0 && event.pointerType !== "touch") setHover(pickAt(event));
    },
    { signal },
  );
  canvas.addEventListener(
    "pointerup",
    (event) => {
      const start = down;
      down = undefined;
      if (start === undefined || start.id !== event.pointerId) return;
      if (!isClick(start, { x: event.clientX, y: event.clientY })) return;
      const pick = pickAt(event);
      highlights = { ...highlights, selected: pick?.record };
      paint();
      options.onSelect?.(pick?.value);
    },
    { signal },
  );
  canvas.addEventListener(
    "pointercancel",
    () => {
      down = undefined;
    },
    { signal },
  );
  canvas.addEventListener(
    "pointerleave",
    (event) => {
      setHover(undefined);
      if (event.pointerType === "mouse") setInUse(false);
    },
    { signal },
  );
  canvas.addEventListener("blur", () => setInUse(false), { signal });
  canvas.addEventListener(
    "keydown",
    (event) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const action = keyAction(event.key, placeNow(), { home: options.home, views: options.keys, surface: surfaceOf(content.extent), fieldOfView });
      if (action === undefined) return;
      event.preventDefault();
      setInUse(true);
      if (action.type === "view") {
        goTo(action.view, true);
        return;
      }
      moved = true;
      dropMove();
      stopDrift();
      put(action.place);
      invalidate();
    },
    { signal },
  );
  canvas.addEventListener(
    "webglcontextlost",
    (event) => {
      event.preventDefault();
      watch.contextLost();
    },
    { signal },
  );
  canvas.addEventListener("webglcontextrestored", invalidate, { signal });

  controls.addEventListener("start", () => {
    moved = true;
    dropMove();
    // The first turn of a drag comes before the next picture.
    followMotion();
    canvas.style.cursor = "grabbing";
    invalidate();
  });
  controls.addEventListener("end", () => {
    canvas.style.cursor = highlights.hovered === undefined ? "grab" : "pointer";
  });
  controls.addEventListener("change", invalidate);

  const applyTheme = (): void => {
    sky.color.set(theme.sky);
    sky.groundColor.set(theme.ground);
    paint();
  };

  const observer = new ResizeObserver(() => {
    if (disposed || !setSize()) return;
    setLimits();
    if (!moved) {
      const onEnd = move?.onEnd;
      move = undefined;
      goTo(view, false, { onEnd });
    }
    invalidate();
  });

  setSize();
  setLimits();
  goTo(options.home, false);
  applyTheme();
  observer.observe(container);
  // The first picture comes before the first report, so a stage that starts off the screen is not empty when it comes into view.
  const stopWatch = watchOnScreen(container, loop.setOnScreen);

  return {
    canvas,
    setContent(next: StageContent<P, T>): void {
      if (disposed || next === content) return;
      for (const object of content.objects) world.remove(object);
      content.dispose();
      content = next;
      for (const object of content.objects) world.add(object);
      const selected = highlights.selected !== undefined && content.has(highlights.selected) ? highlights.selected : undefined;
      highlights = { ...highlights, hovered: undefined, selected };
      settle = true;
      budget?.reset(full);
      const before = reach;
      reach = cameraLimits(options, content.camera);
      setReach();
      setLimits();
      // A place of the camera in different limits has no meaning for the new content, so the camera goes back to the view.
      if (!moved || !sameLimits(before, reach)) goTo(view, false);
      paint();
    },
    setTheme(next: T): void {
      theme = next;
      applyTheme();
    },
    setView(next: string | StageView, animate: boolean = true): void {
      goTo(next, animate);
    },
    flyTo(next: StageView, flight?: StageFlight): void {
      goTo(next, true, flight);
    },
    place: placeNow,
    highlight(records: readonly string[]): void {
      highlights = { ...highlights, highlighted: new Set(records) };
      paint();
    },
    select(record: string | undefined): void {
      highlights = { ...highlights, selected: record };
      paint();
    },
    refresh: paint,
    dispose(): void {
      if (disposed) return;
      disposed = true;
      clearTimeout(rest);
      loop.dispose();
      watch.end();
      stopWatch();
      observer.disconnect();
      listeners.abort();
      controls.dispose();
      for (const object of content.objects) world.remove(object);
      content.dispose();
      renderer.dispose();
      // A browser permits a small number of contexts. A canvas keeps its context until the garbage collection, so the stage gives it back now.
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
