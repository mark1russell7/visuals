import { Color, PerspectiveCamera, Raycaster, Vector3, type Group, type InstancedMesh } from "three";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Highlight } from "../highlight.ts";
import { LEVELS } from "../marks/levels.ts";
import { tokenHops, tokenPlace, type TokenMark } from "../marks/tokens.ts";
import type { StageFrame } from "../stage/stage.ts";
import { createTokens, type TokensContent, type TokensTheme } from "./tokens.ts";

const theme: TokensTheme = { sky: "#ffffff", ground: "#808080", levels: { unknown: "#55677a", ok: "#1f5fa8", near: "#d9662f", over: "#c62f2f" }, accent: "#f2b705" };
const none = (): Highlight => 0;
const packet = (record: string, z = 0, rest: Partial<TokenMark> = {}): TokenMark => ({
  type: "token",
  record,
  kind: "packet",
  level: "ok",
  label: record,
  hops: tokenHops([{ link: "wire", points: [{ x: 0, y: 0, z }, { x: 10, y: 0, z }] }], { start: 0, speed: 1 }),
  ...rest,
});
const meshesOf = (content: TokensContent): InstancedMesh[] => (content.objects[0] as Group).children as InstancedMesh[];
const first = (content: TokensContent): InstancedMesh => {
  const [mesh] = meshesOf(content);
  if (mesh === undefined) throw new Error("The content has no mesh.");
  return mesh;
};
const middleOf = (mesh: InstancedMesh, index = 0): number[] => [...mesh.instanceMatrix.array.slice(index * 16 + 12, index * 16 + 15)];
const widthOf = (mesh: InstancedMesh, index = 0): number => new Vector3().fromArray(mesh.instanceMatrix.array, index * 16).length();
const rayTo = (x: number, y: number): Raycaster => new Raycaster(new Vector3(x, y, 50), new Vector3(0, 0, -1));
const frameAt = (z: number, height = 600): StageFrame => {
  const camera = new PerspectiveCamera();
  camera.position.set(0, 0, z);
  return { camera, height, fieldOfView: 45, seconds: 0, settle: false };
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("createTokens", () => {
  it("puts each token at the place of tokenPlace at its time", () => {
    const tokens = [packet("a"), packet("b", 3)];
    const content = createTokens(tokens, { radius: 0.2 });
    content.paint(theme, none);
    for (const time of [0, 2.5, 7]) {
      content.setTime(time);
      tokens.forEach((token, index) => {
        const place = tokenPlace(token, time);
        middleOf(first(content), index).forEach((value, axis) => {
          expect(value).toBeCloseTo([place?.at.x, place?.at.y, place?.at.z][axis] ?? Number.NaN, 5);
        });
      });
    }
    content.setTime(10);
    expect(first(content).count).toBe(0);
    expect(first(content).visible).toBe(false);
  });

  it("gives each level its own solid and its own color", () => {
    const content = createTokens(LEVELS.map((level, index) => packet(level, index, { level })));
    content.paint(theme, none);
    const meshes = meshesOf(content);
    expect(new Set(meshes.map((mesh) => mesh.geometry.type)).size).toBe(LEVELS.length);
    const color = new Color();
    meshes.forEach((mesh, index) => {
      mesh.getColorAt(0, color);
      expect(color.getHexString()).toBe(theme.levels[LEVELS[index] ?? "ok"].slice(1));
    });
  });

  it("keeps a token large enough to see from far", () => {
    const content = createTokens([packet("a")], { radius: 0.01, leastPixels: 5 });
    content.paint(theme, none);
    expect(widthOf(first(content))).toBeCloseTo(0.01);
    content.step?.(frameAt(100));
    // The height of the picture at 100 units is 82.8 units, so 5 of 600 pixels are 0.69 units.
    expect(widthOf(first(content))).toBeCloseTo((2 * 100 * Math.tan(Math.PI / 8) * 5) / 600, 4);
  });

  it("finds the token in front below the pointer, and no token that is not in the picture", () => {
    const content = createTokens([packet("back", -5), packet("front", 5)], { radius: 0.3 });
    content.paint(theme, none);
    content.setTime(4);
    const pick = content.pick(rayTo(4, 0));
    expect(pick?.record).toBe("front");
    expect(pick?.distance).toBeLessThan(45);
    expect(content.pick(rayTo(5, 0))).toBeUndefined();
    content.setTime(20);
    expect(content.pick(rayTo(4, 0))).toBeUndefined();
  });

  it("shows a highlight with a larger token in the accent color", () => {
    const content = createTokens([packet("a"), packet("b", 3)], { radius: 0.2 });
    content.paint(theme, (record) => (record === "b" ? 2 : 0));
    const mesh = first(content);
    expect(widthOf(mesh, 1)).toBeGreaterThan(widthOf(mesh, 0));
    const color = new Color();
    mesh.getColorAt(1, color);
    expect(color.getHexString()).toBe("f2b705");
  });

  it("follows its clock and asks for pictures until the last token is gone", () => {
    let now = 0;
    const content = createTokens([packet("a")], { radius: 0.2, clock: () => now });
    content.paint(theme, none);
    now = 4;
    expect(content.step?.(frameAt(20))).toBe(true);
    expect(middleOf(first(content))[0]).toBeCloseTo(4);
    now = 10;
    expect(content.step?.(frameAt(20))).toBe(false);
    expect(first(content).count).toBe(0);
  });

  it("stands still for a person who asks for less motion, and moves with setTime", () => {
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    let now = 0;
    const content = createTokens([packet("a")], { radius: 0.2, clock: () => now });
    content.paint(theme, none);
    now = 4;
    expect(content.step?.(frameAt(20))).toBe(false);
    expect(middleOf(first(content))[0]).toBeCloseTo(0);
    content.setTime(3);
    expect(middleOf(first(content))[0]).toBeCloseTo(3);
  });

  it("changes its tokens, and frees its memory", () => {
    const content = createTokens([packet("a")]);
    const old = first(content);
    const freed = vi.fn();
    old.addEventListener("dispose", freed);
    content.setTokens([packet("b", 0, { level: "over" })]);
    expect(freed).toHaveBeenCalledOnce();
    expect([content.has("a"), content.has("b")]).toEqual([false, true]);
    expect(content.extent.corners).toHaveLength(8);
    content.dispose();
    expect(meshesOf(content)).toHaveLength(0);
    expect(createTokens([]).extent.corners).toEqual([]);
  });
});
