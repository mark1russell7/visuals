import { addPoints3, cross3, distance3, dot3, scalePoint3, type Point3 } from "@mark1russell7/layout-contract";
import { seedOf } from "@mark1russell7/rigor-generators";
import { uniformDouble } from "@mark1russell7/rigor-testkit/arbitrary";
import fc from "fast-check";
import { Color, InstancedMesh, Matrix4, PerspectiveCamera, Raycaster, Vector3, type Group } from "three";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Highlight } from "../highlight.ts";
import { createMarkers, type MarkersTheme } from "../markers/content.ts";
import { checkMarks } from "../marks/check.ts";
import type { Mark } from "../marks/mark.ts";
import type { StageFrame } from "../stage/stage.ts";
import { stackContents } from "../stage/stack.ts";
import { TUBE_STRENGTH, tubeHalo } from "../tube.ts";
import { createCapacity, solidDistance, type CapacityContent, type CapacityTheme } from "./content.ts";
import type { BeltMark, BlockMark, CapacityMark } from "./mark.ts";
import { beltPlaces } from "./model.ts";
import { BEAM, BELT, BLOCK, DIAL, SAMPLE_CAPACITY, SLOTS } from "./sample.ts";
import { STATE_SECTION, capacityAnchor, capacityExtent, capacityHull, capacitySigns, capacitySolids, capacityView, solidCorners } from "./solids.ts";

const theme: CapacityTheme = {
  sky: "#ffffff",
  ground: "#808080",
  levels: { unknown: "#111111", ok: "#1f5fa8", near: "#d9662f", over: "#c62f2f" },
  held: "#7a5aa8",
  free: "#6b7280",
  track: "#c3c7cd",
  accent: "#f2b705",
};
const none = (): Highlight => 0;
const only = (record: string, highlight: Highlight) => (name: string): Highlight => (name === record ? highlight : 0);

function frameAt(eye: Point3, height: number = 600): StageFrame {
  const camera = new PerspectiveCamera(32, 1, 0.1, 100);
  camera.position.set(eye.x, eye.y, eye.z);
  return { camera, seconds: 0.016, settle: false, height, fieldOfView: 32 };
}
/** The length of a CSS pixel at the distance 1, for a picture of 600 pixels. */
const PIXEL = (2 * Math.tan((32 * Math.PI) / 360)) / 600;
const EYE = { x: 0, y: 1, z: 10 };

function meshOf(content: CapacityContent, name: string): InstancedMesh {
  const mesh = (content.objects[0] as Group).getObjectByName(name);
  if (!(mesh instanceof InstancedMesh)) throw new Error(`the content has no mesh ${name}`);
  return mesh;
}
/** This function gives the center and the size of each box of a mesh. */
function boxesOf(mesh: InstancedMesh): { readonly at: Vector3; readonly size: Vector3 }[] {
  return Array.from({ length: mesh.count }, (_, index) => {
    const matrix = new Matrix4();
    mesh.getMatrixAt(index, matrix);
    return { at: new Vector3().setFromMatrixPosition(matrix), size: new Vector3().setFromMatrixScale(matrix) };
  });
}
function colorsOf(mesh: InstancedMesh): string[] {
  return Array.from({ length: mesh.count }, (_, index) => {
    const color = new Color();
    mesh.getColorAt(index, color);
    return `#${color.getHexString()}`;
  });
}
const rayFrom = (from: Point3, to: Point3): Raycaster => new Raycaster(new Vector3(from.x, from.y, from.z), new Vector3(to.x - from.x, to.y - from.y, to.z - from.z).normalize());

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("the solids of a mark", () => {
  it("are boxes with a size and with three unit axes at right angles", () => {
    for (const mark of SAMPLE_CAPACITY) {
      const solids = [...capacitySolids(mark), ...capacityHull(mark)];
      expect(solids.length).toBeGreaterThan(1);
      for (const { axes: [x, y, z], size } of solids) {
        for (const length of size) expect(length).toBeGreaterThan(0);
        expect(distance3(cross3(x, y), z)).toBeLessThan(1e-9);
        expect(dot3(x, y)).toBeCloseTo(0, 9);
        expect(dot3(x, x)).toBeCloseTo(1, 9);
      }
    }
  });

  it("give each state its own shape, so a stage shows no state by color alone", () => {
    const sections = Object.values(STATE_SECTION);
    expect(STATE_SECTION.held).toBeLessThan(Math.min(STATE_SECTION.used, STATE_SECTION.free));
    expect(sections).toHaveLength(3);
    const cell = (state: string): number | undefined => capacitySolids(SLOTS).find(({ role }) => role === state)?.size[2];
    expect(new Set([cell("used"), cell("held"), cell("free")]).size).toBe(3);
  });

  it("put the sign of each mark above it, with the record and the level of the mark", () => {
    const signs = capacitySigns(SAMPLE_CAPACITY);
    expect(checkMarks(signs)).toEqual([]);
    expect(signs.map(({ record, level }) => [record, level])).toEqual(SAMPLE_CAPACITY.map(({ record, level }) => [record, level]));
    expect(capacityAnchor(BLOCK)).toEqual({ x: 0, y: 2.3, z: 0 });
  });

  it("have a view that looks at some marks only", () => {
    const extent = capacityExtent(SAMPLE_CAPACITY);
    const place = capacityView([DIAL], { polar: 1.2, azimuth: 0 })({ extent, fieldOfView: 32, aspect: 1 });
    expect(distance3(place.target, capacityExtent([DIAL]).center)).toBe(0);
    expect(place.distance).toBeGreaterThan(0);
    expect(capacityExtent([])).toEqual({ corners: [], center: { x: 0, y: 0, z: 0 } });
  });
});

describe("createCapacity", () => {
  it("draws each mark with the colors of the theme", () => {
    const content = createCapacity(SAMPLE_CAPACITY);
    content.paint(theme, none);
    content.step?.(frameAt(EYE));
    expect(colorsOf(meshOf(content, "blocks"))).toEqual([theme.levels.ok, theme.held]);
    expect(colorsOf(meshOf(content, "blocks-free"))).toEqual([theme.free]);
    expect(colorsOf(meshOf(content, "steady-free"))).toEqual([theme.free, theme.free, theme.free]);
    // The three items of the belt, and the pulses of the beam.
    expect(colorsOf(meshOf(content, "moving")).slice(0, 4)).toEqual([theme.levels.ok, theme.levels.ok, theme.levels.ok, theme.levels.unknown]);
    const dark = { ...theme, held: "#abcdef" };
    content.paint(dark, none);
    expect(colorsOf(meshOf(content, "blocks"))[1]).toBe("#abcdef");
    content.dispose();
  });

  it("keeps the gap of a block at 2 pixels for each distance of the camera", () => {
    const content = createCapacity([BLOCK]);
    for (const distance of [5, 10, 40]) {
      content.step?.(frameAt({ x: 0, y: 1, z: distance }));
      const [used, held] = boxesOf(meshOf(content, "blocks"));
      if (used === undefined || held === undefined) throw new Error("the block has two full parts");
      const gap = held.at.y - held.size.z / 2 - (used.at.y + used.size.z / 2);
      expect(gap / (distance * PIXEL)).toBeCloseTo(2, 3);
    }
  });

  it("calculates the blocks again only when the camera moves or the picture changes its size", () => {
    const marks = Array.from({ length: 500 }, (_, index): BlockMark => ({ ...BLOCK, record: `block-${String(index)}`, frame: { at: { x: index * 2, y: 0, z: 0 }, out: BLOCK.frame.out } }));
    let time = 0;
    const content = createCapacity([...marks, BELT], { clock: () => time });
    content.step?.(frameAt(EYE));
    const mesh = meshOf(content, "blocks");
    const items = meshOf(content, "moving");
    const [blocksBefore, itemsBefore] = [mesh.instanceMatrix.version, items.instanceMatrix.version];
    for (let frame = 0; frame < 60; frame += 1) {
      time += 1 / 60;
      content.step?.(frameAt(EYE));
    }
    expect(mesh.instanceMatrix.version).toBe(blocksBefore);
    expect(items.instanceMatrix.version).toBe(itemsBefore + 60);
    content.step?.(frameAt({ ...EYE, z: 11 }));
    expect(mesh.instanceMatrix.version).toBe(blocksBefore + 1);
    content.step?.(frameAt({ ...EYE, z: 11 }, 300));
    expect(mesh.instanceMatrix.version).toBe(blocksBefore + 2);
  });

  it("keeps the meshes of a belt with 1,000 items while the items move", () => {
    const belt: BeltMark = { ...BELT, items: Array.from({ length: 1000 }, (_, index) => ({ id: String(index), enter: index / 200 - 5 })) };
    let time = 0;
    const content = createCapacity([belt], { clock: () => time });
    const mesh = meshOf(content, "moving");
    for (; time < 3; time += 0.1) {
      content.step?.(frameAt(EYE));
      expect(meshOf(content, "moving")).toBe(mesh);
      expect(mesh.count).toBe(beltPlaces(belt, time).length);
    }
  });

  it("puts the items at the places of the model for the time of its clock, and tells when nothing moves", () => {
    let time = 0;
    const content = createCapacity([BELT], { clock: () => time });
    expect(content.step?.(frameAt(EYE))).toBe(true);
    time = 1.5;
    expect(content.step?.(frameAt(EYE))).toBe(true);
    const places = beltPlaces(BELT, 1.5);
    const boxes = boxesOf(meshOf(content, "moving"));
    expect(boxes).toHaveLength(places.length);
    boxes.forEach(({ at }, index) => {
      expect(at.x).toBeCloseTo(places[index]?.at.x ?? NaN, 5);
      expect(at.z).toBeCloseTo(places[index]?.at.z ?? NaN, 5);
    });
    // The last item enters at the time 2 and leaves at the time 10.
    time = 10;
    expect(content.step?.(frameAt(EYE))).toBe(false);
    expect(meshOf(content, "moving").count).toBe(0);
  });

  it("does not ask for the next picture with no clock, or for a person who asks for less motion", () => {
    const still = createCapacity([BEAM, BELT]);
    expect(still.step?.(frameAt(EYE))).toBe(false);
    still.setTime(2);
    expect(meshOf(still, "moving").count).toBe(beltPlaces(BELT, 2).length + 3);
    const content = createCapacity([BEAM], { clock: () => 1 });
    expect(content.step?.(frameAt(EYE))).toBe(true);
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    expect(content.step?.(frameAt(EYE))).toBe(false);
  });

  it("gives the record of each mark for a ray at its center", () => {
    for (const mark of SAMPLE_CAPACITY) {
      const content = createCapacity([mark]);
      const target = mark.type === "belt" ? { x: 3, y: 0.1, z: 3 } : capacityExtent([mark]).center;
      const from = addPoints3(target, { x: 0, y: 3, z: 9 });
      const pick = content.pick(rayFrom(from, target));
      expect(pick?.record).toBe(mark.record);
      expect(pick?.value).toBe(mark);
      expect(pick?.distance).toBeLessThan(distance3(from, target) + 1e-9);
      expect(content.has(mark.record)).toBe(true);
      expect(content.pick(rayFrom(from, addPoints3(target, { x: 0, y: 40, z: 0 })))).toBeUndefined();
    }
  });

  it("gives the nearest mark, and no mark that the picture does not show", () => {
    const behind: CapacityMark = { ...BLOCK, record: "behind", frame: { at: { x: 0, y: 0, z: -5 }, out: BLOCK.frame.out } };
    const content = createCapacity([behind, BLOCK]);
    const ray = rayFrom(EYE, { x: 0, y: 1, z: 0 });
    expect(content.pick(ray)?.record).toBe(BLOCK.record);
    content.show((mark) => mark.record === "behind");
    expect(content.pick(ray)?.record).toBe("behind");
    content.step?.(frameAt(EYE));
    expect(meshOf(content, "blocks").count).toBe(2);
  });

  it("puts a line around a record with a highlight, and the line of a selected record is thicker", () => {
    const content = createCapacity([BLOCK, DIAL]);
    content.step?.(frameAt(EYE));
    content.paint(theme, only(BLOCK.record, 1));
    const mesh = meshOf(content, "outline");
    expect(mesh.count).toBe(12);
    expect(colorsOf(mesh)[0]).toBe(theme.accent);
    const thin = Math.min(...(boxesOf(mesh)[0]?.size.toArray() ?? []));
    content.paint(theme, only(BLOCK.record, 2));
    expect(Math.min(...(boxesOf(mesh)[0]?.size.toArray() ?? [])) / thin).toBeCloseTo(2, 5);
    content.paint(theme, none);
    expect(mesh.count).toBe(0);
  });

  it("shows the next marks in the same objects", () => {
    const content = createCapacity([BLOCK]);
    const [group] = content.objects;
    content.paint(theme, none);
    content.setMarks([{ ...BLOCK, used: 0, level: "over" }, SLOTS]);
    content.step?.(frameAt(EYE));
    expect(content.objects[0]).toBe(group);
    expect(content.has(SLOTS.record)).toBe(true);
    expect(colorsOf(meshOf(content, "blocks"))).toEqual([theme.held]);
    expect(content.extent).toEqual(capacityExtent([BLOCK, SLOTS]));
  });

  it("goes on a stage with the signs of its levels", () => {
    const both: CapacityTheme & MarkersTheme = { ...theme, halo: "#ffffff", field: ["#000000", "#ffffff"] };
    const stack = stackContents<CapacityMark | Mark, CapacityTheme & MarkersTheme>([createCapacity(SAMPLE_CAPACITY), createMarkers(capacitySigns(SAMPLE_CAPACITY))]);
    stack.paint(both, only(DIAL.record, 2));
    stack.step?.(frameAt(EYE));
    expect(stack.has(DIAL.record)).toBe(true);
    stack.dispose();
  });
});

describe("solidDistance", () => {
  it("gives the distance of the first point of the solid, and a ray away from it gives no distance", () => {
    const part = uniformDouble({ min: -0.49, max: 0.49 });
    fc.assert(
      fc.property(part, part, part, uniformDouble({ min: 0, max: 2 * Math.PI }), (a, b, c, turn) => {
        const [hull] = capacityHull(BLOCK);
        if (hull === undefined) throw new Error("a block has one hull");
        const inside = addPoints3(hull.center, addPoints3(scalePoint3(hull.axes[0], a * hull.size[0]), addPoints3(scalePoint3(hull.axes[1], b * hull.size[1]), scalePoint3(hull.axes[2], c * hull.size[2]))));
        const eye = { x: Math.cos(turn) * 20, y: 3, z: Math.sin(turn) * 20 };
        const way = scalePoint3({ x: inside.x - eye.x, y: inside.y - eye.y, z: inside.z - eye.z }, 1 / distance3(inside, eye));
        const distance = solidDistance(hull, eye, way) ?? Infinity;
        expect(distance).toBeLessThanOrEqual(distance3(eye, inside) + 1e-9);
        // The first point is on the edge of the solid: no corner is nearer along the ray.
        expect(distance).toBeGreaterThan(Math.min(...solidCorners(hull).map((corner) => distance3(corner, eye))) - 2);
        expect(solidDistance(hull, eye, scalePoint3(way, -1))).toBeUndefined();
      }),
      { seed: seedOf("capacity/pick") },
    );
  });
});

describe("the tube look of the beams", () => {
  const glowing: CapacityTheme = { ...theme, glow: tubeHalo(TUBE_STRENGTH) };
  const TUBES = ["tube-core", "tube-0", "tube-1", "tube-2", "tube-3"];
  /** This function gives the length and the width of the first box of a mesh. */
  const sizeOf = (content: CapacityContent, name: string): readonly [number, number] => {
    const [box] = boxesOf(meshOf(content, name));
    if (box === undefined) throw new Error(`the mesh ${name} has no box`);
    return [box.size.x, box.size.y];
  };

  it("makes no mesh for a theme with no halo", () => {
    const content = createCapacity(SAMPLE_CAPACITY);
    content.paint(theme, none);
    for (const name of [...TUBES, "tube-pulses"]) expect(() => meshOf(content, name)).toThrow("no mesh");
  });

  it("makes a beam a pale core in a shell of its level and a halo with the widths of the tokens", () => {
    const content = createCapacity([BEAM]);
    const before = meshOf(content, "steady").count;
    content.paint(glowing, none);
    // The arrow of the beam stays with the solids.
    expect(meshOf(content, "steady").count).toBe(before - 1);
    const [length, width] = sizeOf(content, "tube-0");
    expect(width).toBeCloseTo(BEAM.width, 6);
    expect(colorsOf(meshOf(content, "tube-0"))).toEqual([theme.levels[BEAM.level]]);
    expect(colorsOf(meshOf(content, "tube-core"))).toEqual(["#ffffff"]);
    expect(sizeOf(content, "tube-core")[1]).toBeLessThan(width);
    tubeHalo(TUBE_STRENGTH).forEach(({ scale, opacity }, index) => {
      const mesh = meshOf(content, `tube-${String(index + 1)}`);
      const [long, wide] = sizeOf(content, mesh.name);
      expect(long).toBeCloseTo(length, 6);
      expect(wide).toBeCloseTo(BEAM.width * scale, 6);
      expect(mesh.material).toMatchObject({ transparent: true, depthWrite: false, opacity });
    });
  });

  it("makes the pulses pale, and leaves each other mark as it was", () => {
    const content = createCapacity(SAMPLE_CAPACITY);
    content.setTime(1.3);
    content.paint(theme, none);
    const [steady, moving] = [meshOf(content, "steady").count, meshOf(content, "moving").count];
    content.paint(glowing, none);
    const beams = meshOf(content, "tube-0").count;
    const pulses = meshOf(content, "tube-pulses").count;
    expect(beams).toBeGreaterThan(0);
    expect(pulses).toBeGreaterThan(0);
    expect(new Set(colorsOf(meshOf(content, "tube-pulses")))).toEqual(new Set(["#ffffff"]));
    expect([meshOf(content, "steady").count + beams, meshOf(content, "moving").count + pulses]).toEqual([steady, moving]);
    // A theme with no halo gives the plain beams again, for example after a change to a light page.
    content.paint(theme, none);
    expect([meshOf(content, "steady").count, meshOf(content, "moving").count, ...[...TUBES, "tube-pulses"].map((name) => meshOf(content, name).count)]).toEqual([steady, moving, 0, 0, 0, 0, 0, 0]);
  });
});
