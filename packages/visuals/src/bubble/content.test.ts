import { InstancedMesh, Mesh, PerspectiveCamera, Raycaster, Vector2, Vector3 } from "three";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ballOf, Docs, openPage, THEME, type BallPick } from "../../test/bubble-scenes.ts";
import type { ScenePage } from "../../test/scene-page.ts";
import { createStage, type Stage } from "../stage/stage.ts";
import { FIELD_OF_VIEW } from "../view.ts";
import { zoomFactor } from "../zoom/levels.ts";
import { bubbleExtent, createBubbles, type BubbleContent, type BubblePick } from "./content.ts";
import { bubbleSpace } from "./fit.ts";
import { GLASS_MARGIN } from "./glass.ts";
import { BUBBLE_MOST, BUBBLE_THRESHOLDS } from "./level.ts";
import type { SceneBubble } from "./model.ts";
import { setPictureCamera } from "./pictures.ts";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const BALL = ballOf("orders", 0, 1);
const HEIGHT = 320;
/** The two sizes of the change, for the height of the picture of the test. */
const FACTOR = zoomFactor(HEIGHT);
const LARGE = BUBBLE_THRESHOLDS.open * FACTOR;
const SMALL = BUBBLE_THRESHOLDS.close * FACTOR;

interface Opened {
  readonly page: ScenePage;
  readonly docs: Docs;
  readonly content: BubbleContent<BallPick>;
  readonly stage: Stage<BubblePick<BallPick>, typeof THEME>;
  /** This function puts the camera where the first bubble has a size in CSS pixels, and makes one picture. */
  readonly look: (size: number) => void;
}

function open(bubbles: readonly SceneBubble[] = [BALL], more: ConstructorParameters<typeof Docs>[0] = {}, width?: number): Opened {
  const page = openPage(undefined, width);
  const docs = new Docs({ plan: { names: ["a"], bubbles }, orders: { names: ["pay", "ship"] }, ...more });
  const content = createBubbles(docs.scene("plan")!, { sources: { graph: docs } });
  const at = (distance: number) => ({ target: BALL.center, polar: Math.PI / 2, azimuth: 0, distance });
  // The far view gives the camera its largest distance.
  const stage = createStage(page.host as unknown as HTMLElement, { content, theme: THEME, label: "A plan", views: { home: () => at(400) }, home: "home" })!;
  const look = (size: number): void => {
    const half = (size / HEIGHT) * Math.tan((FIELD_OF_VIEW * Math.PI) / 360);
    // The half angle of the outline of the ball has this tangent, so its sine gives the distance.
    stage.setView(() => at(Math.sqrt(1 + 1 / half ** 2)), false);
    page.frame();
  };
  return { page, docs, content, stage, look };
}
/** The camera of a picture has the aspect 1, and the camera of the live content has the aspect of the stage. */
const isLive = (docs: Docs): boolean => (docs.of("orders").camera as PerspectiveCamera).aspect === 2;
const glassOf = ({ objects }: BubbleContent<BallPick>): { readonly glass: Mesh; readonly floors: InstancedMesh } => ({ floors: objects.find((object) => object instanceof InstancedMesh)!, glass: objects.find((object) => object instanceof Mesh && object.geometry.hasAttribute("ball")) as Mesh });

describe("the change between the live content and its picture", () => {
  it("is at two sizes, so a bubble between them keeps what it shows", () => {
    const { docs, look, stage } = open();
    const seen: boolean[] = [];
    for (const size of [SMALL * 0.6, SMALL + 2, LARGE - 2, LARGE + 2, LARGE - 2, SMALL + 2, SMALL - 2, SMALL + 2]) {
      look(size);
      seen.push(isLive(docs));
    }
    expect(seen).toEqual([false, false, false, true, true, true, false, false]);
    stage.dispose();
  });

  it("uses the short side of the picture, so a tall and narrow picture has smaller sizes", () => {
    // The picture of 120 by 320 pixels has the sizes of a side of 120 pixels.
    const width = 120;
    const least = BUBBLE_THRESHOLDS.open * zoomFactor(width);
    expect(least + 4).toBeLessThan(LARGE);
    const { docs, look, stage } = open(undefined, {}, width);
    const live = (): boolean => (docs.of("orders").camera as PerspectiveCamera).aspect === width / HEIGHT;
    look(least - 4);
    expect(live()).toBe(false);
    look(least + 4);
    expect(live()).toBe(true);
    stage.dispose();
  });

  it("does not flicker for a camera that moves a little around one of the two sizes", () => {
    const { docs, look, stage } = open();
    let [changes, last] = [0, false];
    for (let at = 0; at < 60; at += 1) {
      look(LARGE + (at % 2 === 0 ? 2 : -2));
      if (isLive(docs) !== last) changes += 1;
      last = isLive(docs);
    }
    expect(changes).toBe(1);
    stage.dispose();
  });

  it("makes one picture for a bubble that is far away, and a new one only after the camera moves enough or the document changes", () => {
    const { docs, look, stage, page, content } = open();
    look(SMALL * 0.8);
    page.frame(5);
    const { draws } = docs.of("orders");
    look(SMALL * 0.81);
    look(SMALL * 0.79);
    expect(docs.of("orders").draws).toBe(draws);
    look(SMALL * 0.6);
    expect(docs.of("orders").draws).toBe(draws + 1);
    docs.set("orders", { names: ["pay"] });
    content.refresh({ kind: "graph", id: "orders" });
    stage.refresh();
    page.frame(3);
    expect([docs.of("orders").draws, docs.of("orders").made]).toEqual([draws + 2, 2]);
    // The glass has a part of the texture for the picture.
    expect((glassOf(content).glass.geometry.getAttribute("tile").array as Float32Array)[2]).toBeGreaterThan(0);
    stage.dispose();
  });

  it("asks for no scene for a bubble that is too small or off the picture", () => {
    const { docs, look, stage } = open();
    look(10);
    expect(docs.asked).toEqual(["plan"]);
    stage.dispose();
  });

  it("has a limit for the count of live bubbles, and each scene and picture is there after some pictures", () => {
    const count = BUBBLE_MOST + 6;
    const bubbles = Array.from({ length: count }, (_none, at): SceneBubble => ({ ...ballOf(`b${at}`, 0, 1, `d${at}`), center: { x: ((at % 7) - 3) * 0.4, y: 3 + (Math.floor(at / 7) - 0.5) * 0.4, z: 0 } }));
    const { docs, look, stage, page } = open(bubbles, Object.fromEntries(bubbles.map((_bubble, at) => [`d${at}`, { names: ["x"] }])));
    look(200);
    page.frame(20);
    const aspects = bubbles.map((_bubble, at) => (docs.of(`d${at}`).camera as PerspectiveCamera).aspect);
    expect([aspects.filter((aspect) => aspect === 2).length, aspects.filter((aspect) => aspect === 1).length]).toEqual([BUBBLE_MOST, count - BUBBLE_MOST]);
    // The stage has no work after the last picture.
    expect(page.waits).toBe(0);
    stage.dispose();
  });
});

describe("the glass", () => {
  it("draws all the bubbles with two draws, a flat floor for each, and no other object", () => {
    const bubbles = [BALL, ballOf("more", 3, 1, "orders"), ballOf("last", -3, 1, "orders")];
    const { content, look, stage, docs } = open(bubbles);
    look(60);
    const { glass, floors } = glassOf(content);
    expect([floors.count, (glass.geometry as { instanceCount?: number }).instanceCount]).toEqual([3, 3]);
    // The objects are the content of the scene, the floors, the glass, and the mesh that starts the scenes in the bubbles. There are no particles.
    expect(content.objects).toHaveLength(docs.scene("plan")!.content.objects.length + 3);
    // Each floor is flat: the disc has one height in its own space, and each matrix turns no axis out of the plane.
    const normals = new Set(Array.from({ length: 3 }, (_none, at) => Array.from(floors.instanceMatrix.array.slice(at * 16, at * 16 + 12)).map((value) => Number(value.toFixed(6))).join(" ")));
    expect(normals.size).toBe(1);
    stage.dispose();
  });

  it("gives the pointer the bubble for its picture, and the record of the scene for its live content", () => {
    const { content, look, stage, page } = open();
    const pick = (): BubblePick<BallPick> | undefined => {
      const camera = new PerspectiveCamera(FIELD_OF_VIEW, 2, 0.01, 1000);
      const { target, distance } = stage.place();
      camera.position.set(target.x, target.y, target.z + distance);
      camera.updateMatrixWorld();
      const ray = new Raycaster();
      const space = bubbleSpace(content.inner("orders")!.content.extent, BALL);
      const at = new Vector3(BALL.center.x + (0 - space.inner.x) * space.scale, BALL.center.y + (0.5 - space.inner.y) * space.scale, 0).project(camera);
      ray.setFromCamera(new Vector2(at.x, at.y), camera);
      return content.pick(ray)?.value;
    };
    look(SMALL * 0.8);
    page.frame(2);
    expect(pick()).toEqual({ type: "bubble", bubble: BALL, trail: [] });
    look(200);
    expect(pick()).toEqual({ type: "record", value: { ball: "pay", from: "orders" }, trail: ["orders"] });
    stage.dispose();
  });
});

describe("the camera of a picture", () => {
  it("shows the outline of the ball at the edge of its picture, with the margin of the glass", () => {
    const camera = new PerspectiveCamera();
    const space = bubbleSpace({ center: { x: 0, y: 0, z: 0 }, corners: [{ x: -1, y: 0, z: -1 }, { x: 3, y: 2, z: 1 }] }, { center: { x: 10, y: 0, z: 0 }, radius: 2 });
    setPictureCamera(camera, space, { x: 10, y: 0, z: 12 });
    // The point where a sight line touches the ball: its distance to the center is the radius, and it has a right angle to the sight line.
    const away = 12 / space.scale;
    const back = space.radius ** 2 / away;
    const up = Math.sqrt(space.radius ** 2 - back ** 2);
    const edge = new Vector3(space.inner.x, space.inner.y + up, space.inner.z + back).project(camera);
    expect(edge.y).toBeCloseTo(1 / GLASS_MARGIN, 6);
    expect(new Vector3(space.inner.x, space.inner.y, space.inner.z).project(camera).x).toBeCloseTo(0, 6);
  });
});

describe("bubbleExtent", () => {
  it("has each bubble in the view, and lets the camera go as near as the smallest bubble needs", () => {
    const extent = bubbleExtent({ center: { x: 0, y: 0, z: 0 }, corners: [{ x: -5, y: 0, z: -5 }, { x: 5, y: 0, z: 5 }] }, [ballOf("a", 9, 1), ballOf("b", 0, 0.25)]);
    expect(Math.max(...extent.corners.map(({ x }) => x))).toBe(10);
    expect(extent.minDistance).toBe(0.25);
    // The box of the records and the bubbles is from -5 to 10 on the x axis, and from 0 to 4 on the y axis.
    expect(extent.center).toEqual({ x: 2.5, y: 2, z: 0 });
    const plain = { center: { x: 0, y: 0, z: 0 }, corners: [] };
    expect(bubbleExtent(plain, [])).toBe(plain);
  });
});
