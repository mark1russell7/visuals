import { PerspectiveCamera, Raycaster, Vector3 } from "three";
import { describe, expect, it, vi } from "vitest";
import type { CapacityTheme } from "../capacity/content.ts";
import type { StageFrame } from "../stage/stage.ts";
import { createZoomNest, stageSize, zoomMark } from "./content.ts";
import { HOST, itemOf } from "./sample.ts";

const theme: CapacityTheme = { sky: "#ffffff", ground: "#808080", levels: { unknown: "#111111", ok: "#1f5fa8", near: "#d9662f", over: "#c62f2f" }, held: "#7a5aa8", free: "#6b7280", track: "#c3c7cd", accent: "#f2b705" };
const job = HOST.children[0]!.children[0]!;
/** This function gives a frame of a camera above the middle of the first job. */
const frameAt = (height: number, seconds = 1, settle = false): StageFrame => {
  const camera = new PerspectiveCamera();
  camera.position.set(job.x + job.w / 2, height, job.z + job.d / 2);
  return { camera, seconds, settle, height: 720, fieldOfView: 32 };
};
const down = (): Raycaster => new Raycaster(new Vector3(job.x + job.w / 2, 50, job.z + job.d / 2), new Vector3(0, -1, 0));

describe("stageSize", () => {
  it("becomes two times larger at half the distance, and has no end in the box", () => {
    const size = (y: number): number => stageSize(HOST, { x: 2, y, z: 2 }, 0.001);
    expect(size(HOST.h + 5)).toBeCloseTo(2 * size(HOST.h + 10), 9);
    expect(size(1)).toBe(Infinity);
  });
});

describe("zoomMark", () => {
  it("is solid for a closed box, and clear glass for an open box", () => {
    expect([0, 0.25, 1].map((open) => zoomMark({ box: HOST, open }, itemOf).used)).toEqual([1, 0.75, 0]);
    expect(zoomMark({ box: job, open: 0 }, itemOf)).toMatchObject({ record: "job-1", level: "over", label: "Name of job-1", capacity: 1 });
  });
});

describe("createZoomNest", () => {
  it("opens when the camera comes near, and closes when it goes away", () => {
    const onOpen = vi.fn();
    const content = createZoomNest([HOST], { item: itemOf, onOpen });
    content.paint(theme, () => 0);
    const found = (height: number): string | undefined => {
      expect(content.step?.(frameAt(height))).toBe(false);
      return content.pick(down())?.value.path.join("/");
    };
    expect([found(500), found(20), found(4), found(500)]).toEqual(["host", "host/vm-1", "host/vm-1/job-1", "host"]);
    expect(onOpen).toHaveBeenCalledTimes(3);
    content.dispose();
  });

  it("continues while a box opens, and has no move for a person who asks for less motion", () => {
    const step = (settle: boolean): boolean | undefined => createZoomNest([HOST], { item: itemOf }).step?.(frameAt(4, 0.01, settle));
    expect([step(false), step(true)]).toEqual([true, false]);
  });

  it("keeps its extent and its records at each level, so the camera does not move", () => {
    const content = createZoomNest([HOST], { item: itemOf });
    const before = content.extent;
    content.step?.(frameAt(4));
    expect(content.extent).toBe(before);
    expect([content.has("job-3"), content.has("nobody")]).toEqual([true, false]);
    expect(content.objects).toHaveLength(3);
    content.dispose();
  });
});
