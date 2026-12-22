import { InstancedMesh, PerspectiveCamera, Raycaster, Vector3, type Object3D } from "three";
import { describe, expect, it } from "vitest";
import { quantity } from "@mark1russell7/quantity";
import { createLensStack, type LensStackTheme } from "./content.ts";
import { lensPlanes, lensToken } from "./stack.ts";
import { LANES, STACK } from "./sample.ts";

const theme: LensStackTheme = { sky: "#ffffff", ground: "#808080", levels: { unknown: "#111111", ok: "#1f5fa8", near: "#d9662f", over: "#c62f2f" }, held: "#7a5aa8", free: "#6b7280", track: "#c3c7cd", accent: "#f2b705", halo: "#ffffff", field: [] };
const FAULT = { label: "The wire is out", end: quantity(8, "s") };

function rayAt(x: number, y: number): Raycaster {
  const caster = new Raycaster(new Vector3(x, y, 50), new Vector3(0, 0, -1));
  caster.camera = new PerspectiveCamera();
  return caster;
}
const meshes = (objects: readonly Object3D[]): number => {
  let count = 0;
  for (const object of objects) object.traverse((part) => void (count += part instanceof InstancedMesh ? 1 : 0));
  return count;
};

describe("createLensStack", () => {
  it("has a record for each lane, each empty plane, each wire and each request", () => {
    const token = lensToken(STACK, { record: "request", label: "the request", stops: [{ host: "client", level: "app", at: quantity(0, "s") }, { host: "client", level: "link", at: quantity(1, "s") }] });
    const content = createLensStack(STACK, LANES, { tokens: [token], fault: FAULT });
    content.paint(theme, () => 0);
    expect(["app", "tcp", "link", "peer", "route", "client/ip", "wire", "request", "wire!"].map((record) => content.has(record))).toEqual(Array.from({ length: 9 }, () => true));
    expect(content.has("nobody")).toBe(false);
    expect(meshes(content.objects)).toBeGreaterThan(0);
    content.dispose();
  });

  it("picks the plane of a lane at each time", () => {
    const content = createLensStack(STACK, LANES, { fault: FAULT });
    content.paint(theme, () => 0);
    const { center } = lensPlanes(STACK).find(({ record }) => record === "client/app")!;
    for (const time of [0, 5, 30]) {
      content.setTime(time);
      expect(content.pick(rayAt(center.x, center.y))?.value.record).toBe("app");
    }
    content.dispose();
  });

  it("shows the sign of the fault only while the fault is there", () => {
    const content = createLensStack(STACK, LANES, { fault: FAULT });
    content.paint(theme, () => 0);
    const { center } = lensPlanes(STACK).find(({ record }) => record === "client/link")!;
    const found = (time: number): string | undefined => {
      content.setTime(time);
      return content.pick(rayAt(0, center.y))?.value.record;
    };
    expect([found(0), found(7), found(9)]).toEqual(["wire!", "wire!", "wire"]);
    content.dispose();
  });
});
