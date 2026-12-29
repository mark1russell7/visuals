import { BufferAttribute, BufferGeometry, Frustum, HemisphereLight, Matrix4, Mesh, MeshBasicMaterial, PerspectiveCamera, Raycaster, Scene as World, Sphere, Vector3, type Light, type WebGLRenderer } from "three";
import { box3Center, boundsOf3, type Point3 } from "@mark1russell7/layout-contract";
import { fitView, reachOf, surfaceOf, type StageExtent, type StageView } from "../extent.ts";
import type { Highlight } from "../highlight.ts";
import type { StageContent, StageFrame, StagePick } from "../stage/stage.ts";
import type { StageTheme } from "../theme.ts";
import { zoomFactor } from "../zoom/levels.ts";
import { bubbleSpace, innerPoint, type BubbleSpace } from "./fit.ts";
import { CONTENT_ORDER, GLASS_MARGIN, createGlass, type BubbleColors, type GlassBall } from "./glass.ts";
import { BUBBLE_LEAST, BUBBLE_THRESHOLDS, bubbleSize, liveBubbles, type LiveLimits } from "./level.ts";
import { findScene, type SceneBubble, type BubbleFault, type BubbleRef, type BubbleSources } from "./model.ts";
import { createPictures, setPictureCamera } from "./pictures.ts";
import { readTrail, trailText, type BubbleTrail } from "./trail.ts";

/** The colors of a stage with bubbles. The theme of the contents adds its own colors. */
export interface BubbleTheme extends StageTheme {
  readonly bubble: BubbleColors;
}

/** A scene for a stage with bubbles: one content, and the bubbles in its space. */
export interface BubbleScene<P, T extends BubbleTheme = BubbleTheme> {
  /** The content of the scene. Each scene has a content of its own, and the owner of the scene disposes it. */
  readonly content: StageContent<P, T>;
  /** The bubbles of the scene. A bubble can hold a scene that has bubbles. */
  readonly bubbles?: readonly SceneBubble[] | undefined;
  /** The view that a person gets after the flight into the scene. The default is `BUBBLE_HOME`. */
  readonly home?: StageView | undefined;
}

/** The default view of a scene: all of it, from the front and above. */
export const BUBBLE_HOME: StageView = fitView({ polar: 1.05, azimuth: 0.55 });

/** What a pointer finds in a scene with bubbles: a record of a content, or a bubble. */
export type BubblePick<P> =
  | {
      readonly type: "record";
      /** The value of the record. It is the value that the content gives on a stage of its own. */
      readonly value: P;
      /** The names of the bubbles around the record, from the outside to the inside. */
      readonly trail: BubbleTrail;
    }
  | {
      readonly type: "bubble";
      readonly bubble: SceneBubble;
      /** The names of the bubbles around this bubble, from the outside to the inside. */
      readonly trail: BubbleTrail;
    };

/** The options of a scene with bubbles. */
export interface BubbleContentOptions<P, T extends BubbleTheme = BubbleTheme> extends LiveLimits {
  /** The source of the scenes of each kind. */
  readonly sources: BubbleSources<BubbleScene<P, T>>;
  /** The content starts this function one time for each bubble that has no scene. The bubble then shows its glass and its floor. */
  readonly onFault?: ((fault: BubbleFault, bubble: SceneBubble) => void) | undefined;
  /** The content starts this function when a source tells of a change. Give the reference to `refresh`, and then refresh the stage. */
  readonly onChange?: ((ref: BubbleRef) => void) | undefined;
}

/** The scene in a bubble. */
export interface InnerScene<P, T extends BubbleTheme = BubbleTheme> {
  readonly content: BubbleContent<P, T>;
  /** The way from the space of the scene in the bubble to the space around it. */
  readonly space: BubbleSpace;
}

/** The content of a stage for a scene with bubbles. */
export interface BubbleContent<P, T extends BubbleTheme = BubbleTheme> extends StageContent<BubblePick<P>, T> {
  readonly scene: BubbleScene<P, T>;
  /** This function gives the scene in a bubble, and makes it if necessary. A bubble with a fault gives `undefined`. */
  inner(record: string): InnerScene<P, T> | undefined;
  /**
   * This function asks the sources again for the scene of a reference, in each bubble at each level. With no reference, it asks for each scene.
   * A source that gives the same scene again changes nothing. Start `refresh` of the stage after it.
   */
  refresh(ref?: BubbleRef): void;
  /** This function gives the name of the bubble that is nearest to the middle of the last picture, or `undefined`. */
  middle(): string | undefined;
}

/** The largest count of scenes and of pictures that one picture of the stage makes. The next pictures make the others. */
const MAKES = 2;
const TAKES = 4;

/** The turn of the sight line after which a bubble gets a new picture, in radians, and the change of the distance as a factor. */
const TURN = 0.02;
const NEARER = 1.12;

const sameRef = (a: BubbleRef, b: BubbleRef): boolean => a.kind === b.kind && a.id === b.id;

/** The points of a ball with the radius 1 that a view shows: six on its axes, and eight between them. */
const BALL_POINTS: readonly Point3[] = [-1, 1].flatMap((way) => [
  { x: way, y: 0, z: 0 },
  { x: 0, y: way, z: 0 },
  { x: 0, y: 0, z: way },
  ...[-1, 1].flatMap((up) => [-1, 1].map((front) => ({ x: way / Math.sqrt(3), y: up / Math.sqrt(3), z: front / Math.sqrt(3) }))),
]);

/**
 * This function gives the extent of a scene with its bubbles. Its center is the middle of the records and the bubbles, so a view shows them in the middle.
 * A camera can come so near that the smallest bubble fills the picture.
 */
export function bubbleExtent(extent: StageExtent, bubbles: readonly SceneBubble[]): StageExtent {
  if (bubbles.length === 0) return extent;
  const corners = [...extent.corners, ...bubbles.flatMap(({ center, radius }) => BALL_POINTS.map(({ x, y, z }) => ({ x: center.x + x * radius, y: center.y + y * radius, z: center.z + z * radius })))];
  const whole = { ...extent, corners };
  // A camera stays out of the ball of a globe, so a bubble does not change that limit.
  if (surfaceOf(extent) > 0) return whole;
  const center = box3Center(boundsOf3(corners)!);
  const usual = extent.minDistance ?? reachOf({ ...whole, center }) * 0.12;
  return { ...whole, center, minDistance: Math.min(usual, ...bubbles.map(({ radius }) => radius)) };
}

/** One bubble of a scene, with its state. */
interface Part<P, T extends BubbleTheme> {
  readonly bubble: SceneBubble;
  readonly index: number;
  readonly sphere: Sphere;
  content: OwnedContent<P, T> | undefined;
  space: BubbleSpace | undefined;
  fault: BubbleFault | undefined;
  stop: (() => void) | undefined;
  /** The world of the content for a picture in the glass. Each world has its own lights. */
  readonly world: World;
  readonly lights: Light[];
  readonly camera: PerspectiveCamera;
  /** This value is true if the last picture had the live content. */
  drawn: boolean;
  /** This value is true if the texture has a picture of the content with its last change. */
  pictured: boolean;
  /** This value is true if bubbles in the picture in the texture wait for their own scenes and pictures. */
  partial: boolean;
  /** The unit vector from the camera to the bubble, and the distance, for the picture in the texture. */
  readonly sight: Vector3;
  away: number;
  /** The size in the last picture of the stage, in CSS pixels. */
  size: number;
}

interface OwnedContent<P, T extends BubbleTheme> extends BubbleContent<P, T> {
  /** This function takes the scenes of an older content for the bubbles that hold the same reference. */
  adopt(from: OwnedContent<P, T>): void;
  /** This function gives the scene of a bubble away. */
  give(bubble: SceneBubble): OwnedContent<P, T> | undefined;
  /** This function tells if a bubble waits for its scene or for its picture. */
  waits(): boolean;
}

/**
 * This function makes the content of a stage for a scene with bubbles. A bubble is clear glass with a flat floor, and it has a scene of its own.
 *
 * - A bubble that is large in the picture has its live content. A small bubble has a picture of it. `BUBBLE_THRESHOLDS` has the two sizes.
 * - A pick in a live bubble gives the record of the scene in it, with the same value as on a stage of its own. The glass and the floor give the bubble.
 *   A bubble with a picture gives the bubble.
 * - The name of a record in a bubble is the text of its trail, for example `/orders/check`. The highlights of the stage use this name.
 * - The content makes a scene when its bubble comes into the picture, and not before.
 *
 * `createBubbleStage` puts it on a stage with the flight into a bubble. `before` is an older content of the same scene.
 * The new content takes the scenes of its bubbles, if the bubbles hold the same references. Dispose the older content after the call.
 */
export function createBubbles<P, T extends BubbleTheme = BubbleTheme>(scene: BubbleScene<P, T>, options: BubbleContentOptions<P, T>, before?: BubbleContent<P, T>): BubbleContent<P, T> {
  const made = ownedContent(scene, options);
  if (before !== undefined) made.adopt(before as OwnedContent<P, T>);
  return made;
}

function ownedContent<P, T extends BubbleTheme>(scene: BubbleScene<P, T>, options: BubbleContentOptions<P, T>): OwnedContent<P, T> {
  const { content: base, bubbles = [] } = scene;
  const { sources, most, thresholds = BUBBLE_THRESHOLDS } = options;
  const parts: readonly Part<P, T>[] = bubbles.map((bubble, index) => ({
    bubble,
    index,
    sphere: new Sphere(new Vector3(bubble.center.x, bubble.center.y, bubble.center.z), bubble.radius),
    content: undefined,
    space: undefined,
    fault: undefined,
    stop: undefined,
    world: new World(),
    lights: [],
    camera: new PerspectiveCamera(),
    drawn: false,
    pictured: false,
    partial: false,
    sight: new Vector3(),
    away: 0,
    size: 0,
  }));
  const byRecord = new Map(parts.map((part) => [part.bubble.record, part]));
  const glass = createGlass(Math.max(parts.length, 1));
  const pictures = createPictures(parts.length);
  let theme: T | undefined;
  let highlight: (record: string) => Highlight = () => 0;
  let live: ReadonlySet<string> = new Set();
  /** The parts of the last step that have live content, the farthest first, and the parts that get a new picture. */
  let shown: readonly Part<P, T>[] = [];
  let takes: readonly Part<P, T>[] = [];
  /** The parts that the last picture shows. */
  let seen: readonly Part<P, T>[] = [];
  let waiting = false;
  let last: { readonly eye: Vector3; readonly forward: Vector3 } | undefined;

  /** This function takes the objects of a content out of the world of its bubble. Without it, the picture has the old scene and the new scene. */
  const clear = ({ world, content }: Part<P, T>): void => {
    for (const object of content?.objects ?? []) world.remove(object);
  };
  /** This function releases the scene of a bubble. The watch of its document stays, so the bubble gets the next scene of the source. */
  const drop = (part: Part<P, T>): void => {
    clear(part);
    part.content?.dispose();
    part.content = undefined;
    part.space = undefined;
    part.drawn = false;
    part.pictured = false;
  };
  const fail = (part: Part<P, T>, fault: BubbleFault): void => {
    drop(part);
    part.fault = fault;
    options.onFault?.(fault, part.bubble);
  };
  /** This function runs one part of the work of the scene in a bubble. A scene that throws becomes a fault, so the scene around it stays. */
  const guard = <R,>(part: Part<P, T>, run: () => R): R | undefined => {
    try {
      return run();
    } catch (error) {
      fail(part, { code: "failed", message: `The scene in the bubble ${JSON.stringify(part.bubble.record)} cannot make a picture.`, error });
      return undefined;
    }
  };
  const paintPart = (part: Part<P, T>): void => {
    const now = highlight;
    if (theme !== undefined) part.content?.paint(theme, (record) => now(trailText([part.bubble.record, record])));
  };
  const place = (part: Part<P, T>, content: OwnedContent<P, T>): void => {
    clear(part);
    part.content = content;
    part.space = bubbleSpace(content.extent, part.bubble);
    part.pictured = false;
  };
  /** This function starts the watch of the document of a bubble, one time. A source that cannot watch gives a fault, and the bubble keeps its scene. */
  const watch = (part: Part<P, T>): void => {
    const ref = part.bubble.content;
    if (part.stop !== undefined || !Object.hasOwn(sources, ref.kind)) return;
    try {
      part.stop = sources[ref.kind]?.watch?.(ref.id, () => options.onChange?.(ref));
    } catch (error) {
      options.onFault?.({ code: "failed", message: `The source ${JSON.stringify(ref.kind)} cannot watch the scene ${JSON.stringify(ref.id)}.`, error }, part.bubble);
    }
  };
  /** This function gets the scene of a bubble from its source. It keeps the content if the source gives the same scene. */
  const load = (part: Part<P, T>): void => {
    const ref = part.bubble.content;
    watch(part);
    const { scene: found, fault } = findScene(sources, ref);
    if (fault !== undefined) {
      fail(part, fault);
      return;
    }
    part.fault = undefined;
    if (found === part.content?.scene) return;
    const before = part.content;
    guard(part, () => {
      const next = ownedContent(found!, options);
      if (before !== undefined) next.adopt(before);
      place(part, next);
      before?.dispose();
      paintPart(part);
    });
  };

  const frustum = new Frustum();
  const matrix = new Matrix4();
  const toBall = new Vector3();
  const eye = new Vector3();

  /** This function tells if a part needs a new picture: it has none, or the camera sees it from a different place. */
  const isOld = (part: Part<P, T>): boolean => {
    if (!part.pictured || part.partial) return true;
    const away = toBall.subVectors(part.sphere.center, eye).length();
    const ratio = away / part.away;
    return ratio > NEARER || ratio < 1 / NEARER || toBall.divideScalar(away).dot(part.sight) < Math.cos(TURN);
  };
  /** This function moves the camera of a part to the place of the camera of the stage. The place is in the space of the scene in the bubble. */
  const follow = ({ space, camera }: Part<P, T>, { camera: from }: StageFrame): void => {
    const at = innerPoint(space!, eye);
    camera.position.set(at.x, at.y, at.z);
    camera.quaternion.copy(from.quaternion);
    camera.fov = from.fov;
    camera.aspect = from.aspect;
    camera.zoom = from.zoom;
    // The two cameras have the same depth for the same point, so a content hides a part of the scene around it, and the reverse.
    camera.near = from.near / space!.scale;
    camera.far = from.far / space!.scale;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  };
  /** This function puts the content and the lights of the stage in the world of a part. */
  const fill = ({ world, lights, content }: Part<P, T>, around: World): void => {
    // A stage that shows this scene in full has the objects in its own world, so they come back here.
    for (const object of content!.objects) if (object.parent !== world) world.add(object);
    around.children
      .filter((object): object is Light => (object as Partial<Light>).isLight === true)
      .forEach((light, at) => {
        const own = (lights[at] ??= light.clone());
        if (own.parent !== world) world.add(own);
        own.color.copy(light.color);
        own.intensity = light.intensity;
        own.position.copy(light.position);
        if (light instanceof HemisphereLight && own instanceof HemisphereLight) own.groundColor.copy(light.groundColor);
      });
  };

  // This mesh draws nothing. Its place in the sequence of the picture is the time when the renderer draws the scenes in the bubbles.
  const point = new BufferGeometry();
  point.setAttribute("position", new BufferAttribute(new Float32Array(9), 3));
  const nothing = new MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false, transparent: true });
  const host = new Mesh(point, nothing);
  host.frustumCulled = false;
  host.renderOrder = CONTENT_ORDER;
  host.visible = false;
  let restored: AbortController | undefined;
  const draw = (renderer: WebGLRenderer, around: World): void => {
    if (restored === undefined) {
      restored = new AbortController();
      // A graphics context that comes back has no pictures.
      renderer.domElement.addEventListener("webglcontextrestored", () => parts.forEach((part) => void (part.pictured = false)), { signal: restored.signal });
    }
    for (const part of takes) {
      guard(part, () => {
        paintPart(part);
        setPictureCamera(part.camera, part.space!, eye);
        part.content!.step?.({ camera: part.camera, seconds: 0, settle: true, height: part.size * GLASS_MARGIN, fieldOfView: part.camera.fov });
        fill(part, around);
        pictures.take(renderer, part.index, part.world, part.camera);
        toBall.subVectors(part.sphere.center, eye);
        part.away = toBall.length();
        part.sight.copy(toBall).divideScalar(part.away);
        part.pictured = true;
        part.partial = part.content!.waits();
      });
    }
    takes = [];
    glass.setPictures(pictures.texture());
    const clears = renderer.autoClear;
    renderer.autoClear = false;
    try {
      for (const part of shown) {
        if (part.content === undefined) continue;
        guard(part, () => {
          fill(part, around);
          renderer.render(part.world, part.camera);
        });
      }
    } finally {
      renderer.autoClear = clears;
    }
  };
  host.onBeforeRender = (renderer, around) => draw(renderer, around);

  const wrap = (pick: StagePick<P>): StagePick<BubblePick<P>> => ({ record: pick.record, value: { type: "record", value: pick.value, trail: [] }, distance: pick.distance });
  const inRay = new Raycaster();
  const entry = new Vector3();
  /** This function gives the record or the bubble that a ray finds in a part. `distance` is the distance to the glass. */
  const pickPart = (part: Part<P, T>, ray: Raycaster, distance: number): StagePick<BubblePick<P>> => {
    const { bubble, space, content } = part;
    const found =
      !part.drawn || content === undefined || space === undefined
        ? undefined
        : guard(part, () => {
            const from = innerPoint(space, ray.ray.origin);
            inRay.set(entry.set(from.x, from.y, from.z), ray.ray.direction);
            inRay.near = ray.near / space.scale;
            inRay.far = ray.far / space.scale;
            inRay.camera = part.camera;
            return content.pick(inRay);
          });
    if (found === undefined) return { record: bubble.record, value: { type: "bubble", bubble, trail: [] }, distance };
    return { record: trailText([bubble.record, found.record]), value: { ...found.value, trail: [bubble.record, ...found.value.trail] }, distance };
  };

  let extent: { readonly from: StageExtent; readonly whole: StageExtent } | undefined;

  const self: OwnedContent<P, T> = {
    scene,
    objects: parts.length === 0 ? base.objects : [...base.objects, ...glass.objects, host],
    get extent() {
      const from = base.extent;
      if (extent?.from !== from) extent = { from, whole: bubbleExtent(from, bubbles) };
      return extent.whole;
    },
    get camera() {
      return base.camera;
    },
    has(record): boolean {
      if (byRecord.has(record) || base.has(record)) return true;
      const [bubble, inside, ...rest] = readTrail(record) ?? [];
      return bubble !== undefined && inside !== undefined && rest.length === 0 && byRecord.get(bubble)?.content?.has(inside) === true;
    },
    pick(ray): StagePick<BubblePick<P>> | undefined {
      let nearest: { readonly part: Part<P, T>; readonly distance: number } | undefined;
      for (const part of seen) {
        const hit = part.sphere.containsPoint(ray.ray.origin) ? 0 : ray.ray.intersectSphere(part.sphere, entry)?.distanceTo(ray.ray.origin);
        if (hit !== undefined && (nearest === undefined || hit < nearest.distance)) nearest = { part, distance: hit };
      }
      const own = base.pick(ray);
      if (nearest === undefined) return own === undefined ? undefined : wrap(own);
      // The glass is a solid for the pointer: a record behind it does not get the pick. A record with no distance is above each other record.
      if (own !== undefined && (own.distance === undefined || own.distance < nearest.distance)) return wrap(own);
      return pickPart(nearest.part, ray, nearest.distance);
    },
    paint(next, now): void {
      if (next !== theme) for (const part of parts) part.pictured = false;
      theme = next;
      highlight = now;
      glass.paint(next.bubble);
      base.paint(next, now);
      for (const part of parts) if (part.drawn) guard(part, () => paintPart(part));
    },
    step(frame): boolean {
      let active = base.step?.(frame) ?? false;
      if (parts.length === 0) return active;
      const { camera, height, fieldOfView } = frame;
      camera.updateMatrixWorld();
      eye.setFromMatrixPosition(camera.matrixWorld);
      last = { eye: eye.clone(), forward: camera.getWorldDirection(new Vector3()) };
      frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      const pixel = (2 * Math.tan((fieldOfView * Math.PI) / 360)) / Math.max(height, 1);
      seen = parts.filter(({ sphere }) => frustum.intersectsSphere(sphere));
      const sizes = new Map<string, number>();
      for (const part of seen) sizes.set(part.bubble.record, (part.size = bubbleSize(part.bubble.center, part.bubble.radius, eye, pixel)));

      // The largest bubbles get their scenes first.
      const missing = seen.filter((part) => part.content === undefined && part.fault === undefined && part.size >= BUBBLE_LEAST).sort((a, b) => (a.size === b.size ? 0 : b.size - a.size));
      for (const part of missing.slice(0, MAKES)) load(part);
      waiting = missing.length > MAKES;

      const factor = zoomFactor(height * Math.min(camera.aspect, 1));
      live = liveBubbles(sizes, live, { thresholds: { open: thresholds.open * factor, close: thresholds.close * factor }, most });
      const ready = seen.filter(({ content }) => content !== undefined);
      const far = ready.filter((part) => !live.has(part.bubble.record));
      // A bubble that is not live any more had changes with no picture, for example of a highlight or of an animation.
      for (const part of parts) if (part.drawn && !live.has(part.bubble.record)) part.pictured = false;
      const old = far.filter((part) => part.size >= BUBBLE_LEAST && isOld(part)).sort((a, b) => Number(b.drawn) - Number(a.drawn) || Number(a.pictured) - Number(b.pictured) || b.size - a.size);
      takes = old.slice(0, TAKES);
      // The step after a new picture tells if the picture is complete.
      waiting ||= old.length > TAKES || old.some(({ partial }) => partial);
      active = waiting || old.length > 0 || active;

      // A bubble that waits for its picture stays live, so its content does not go away for a time.
      const waits = new Set(far.filter((part) => part.drawn && !part.pictured && !takes.includes(part)));
      const depth = (part: Part<P, T>): number => part.sphere.center.distanceToSquared(eye);
      const order = [...seen].sort((a, b) => depth(b) - depth(a));
      const next = order.filter((part) => part.content !== undefined && (live.has(part.bubble.record) || waits.has(part)));
      for (const part of next) {
        guard(part, () => {
          follow(part, frame);
          if (!part.drawn) paintPart(part);
          active = (part.content!.step?.({ ...frame, camera: part.camera, settle: frame.settle || !part.drawn }) ?? false) || active;
        });
      }
      shown = next.filter(({ content }) => content !== undefined);
      const drawn = new Set(shown);
      for (const part of parts) part.drawn = drawn.has(part);
      host.visible = shown.length + takes.length > 0;
      glass.write(
        order.map(
          (part): GlassBall => ({
            center: part.bubble.center,
            radius: part.bubble.radius,
            highlight: highlight(part.bubble.record),
            tile: !part.drawn && (part.pictured || takes.includes(part)) ? pictures.tile(part.index) : undefined,
          }),
        ),
      );
      return active;
    },
    inner(record): InnerScene<P, T> | undefined {
      const part = byRecord.get(record);
      if (part === undefined) return undefined;
      if (part.content === undefined && part.fault === undefined) load(part);
      return part.content === undefined || part.space === undefined ? undefined : { content: part.content, space: part.space };
    },
    refresh(ref): void {
      for (const part of parts) {
        // A bubble that waits to come into the picture has no scene yet, so there is nothing to ask again. A bubble with a fault gets one more try.
        if ((ref === undefined || sameRef(ref, part.bubble.content)) && (part.content !== undefined || part.fault !== undefined)) load(part);
        const content = part.content;
        if (content === undefined) continue;
        content.refresh(ref);
        // A change at a deeper level is in the picture of this bubble too.
        part.pictured = false;
      }
    },
    middle(): string | undefined {
      if (last === undefined) return undefined;
      const { eye: from, forward } = last;
      const facing = (part: Part<P, T>): number => toBall.subVectors(part.sphere.center, from).normalize().dot(forward);
      return seen.reduce<{ readonly part: Part<P, T>; readonly facing: number } | undefined>((best, part) => (best === undefined || facing(part) > best.facing ? { part, facing: facing(part) } : best), undefined)?.part.bubble.record;
    },
    adopt(from): void {
      for (const part of parts) {
        const content = from.give(part.bubble);
        if (content === undefined) continue;
        place(part, content);
        watch(part);
      }
    },
    give(bubble): OwnedContent<P, T> | undefined {
      const part = byRecord.get(bubble.record);
      if (part?.content === undefined || !sameRef(part.bubble.content, bubble.content)) return undefined;
      const { content } = part;
      clear(part);
      part.content = undefined;
      return content;
    },
    waits: () => waiting,
    dispose(): void {
      restored?.abort();
      for (const part of parts) {
        part.stop?.();
        part.stop = undefined;
        drop(part);
      }
      pictures.dispose();
      glass.dispose();
      point.dispose();
      nothing.dispose();
      base.dispose();
    },
  };
  return self;
}
