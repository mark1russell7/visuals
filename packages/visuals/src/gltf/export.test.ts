import { captureTelemetry } from "@mark1russell7/rigor-testkit/otel";
import { SpanStatusCode } from "@opentelemetry/api";
import { BoxGeometry, Color, Group, InstancedMesh, LineBasicMaterial, LineSegments, Matrix4, Mesh, MeshStandardMaterial, ShaderMaterial, type Object3D } from "three";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { slabContent } from "../slabs/content.ts";
import { GLTF_TELEMETRY, gltfObjects, sceneGltf } from "./export.ts";

/** The part of `FileReader` that the exporter uses. A browser has it, and Node.js has not. */
class BlobReader {
  result: ArrayBuffer | undefined;
  onloadend: (() => void) | undefined;
  readAsArrayBuffer(blob: Blob): void {
    void blob.arrayBuffer().then((buffer) => {
      this.result = buffer;
      this.onloadend?.();
    });
  }
}

interface GltfJson {
  readonly asset: { readonly version: string };
  readonly scenes: readonly { readonly name?: string; readonly nodes: readonly number[] }[];
  readonly nodes: readonly { readonly name?: string; readonly translation?: readonly number[]; readonly scale?: readonly number[]; readonly matrix?: readonly number[]; readonly mesh?: number; readonly children?: readonly number[] }[];
  readonly materials: readonly { readonly pbrMetallicRoughness: { readonly baseColorFactor?: readonly number[] } }[];
  readonly extensionsUsed?: readonly string[];
}

/** This function reads the JSON part of a binary glTF file: a header of 12 bytes, then the length and the type of the part. */
function jsonOf(bytes: Uint8Array): GltfJson {
  const view = new DataView(bytes.buffer, bytes.byteOffset);
  expect(new TextDecoder().decode(bytes.subarray(0, 4))).toBe("glTF");
  expect(view.getUint32(8, true)).toBe(bytes.byteLength);
  return JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20 + view.getUint32(12, true)))) as GltfJson;
}

const capture = captureTelemetry();
let unregister: () => void = () => undefined;

beforeAll(() => {
  unregister = capture.register();
  vi.stubGlobal("FileReader", BlobReader);
});
beforeEach(() => capture.reset());
afterEach(() => vi.restoreAllMocks());
afterAll(async () => {
  vi.unstubAllGlobals();
  unregister();
  await capture.shutdown();
});

const box = (x: number, color = "#ff0000"): Mesh => {
  const mesh = new Mesh(new BoxGeometry(1, 1, 1), new MeshStandardMaterial({ color }));
  mesh.position.x = x;
  return mesh;
};

describe("gltfObjects", () => {
  it("makes one mesh for each instance, and one material for each color", () => {
    const mesh = new InstancedMesh(new BoxGeometry(1, 1, 1), new MeshStandardMaterial(), 4);
    mesh.position.y = 10;
    for (let at = 0; at < 3; at += 1) {
      mesh.setMatrixAt(at, new Matrix4().makeTranslation(at, 0, 0));
      mesh.setColorAt(at, new Color(at === 2 ? "#0000ff" : "#00ff00"));
    }
    mesh.setMatrixAt(3, new Matrix4().makeScale(0, 0, 0));
    const { root, count, left } = gltfObjects([mesh]);
    const copies = root.children as Mesh<BoxGeometry, MeshStandardMaterial>[];
    expect([count, left]).toEqual([3, 0]);
    expect(copies.map((copy) => copy.position.toArray())).toEqual([[0, 10, 0], [1, 10, 0], [2, 10, 0]]);
    expect(copies.map((copy) => copy.material.color.getHexString())).toEqual(["00ff00", "00ff00", "0000ff"]);
    expect(copies[0]?.material).toBe(copies[1]?.material);
  });

  it("keeps the position of an object in a group, and leaves out a hidden object and its children", () => {
    const group = new Group();
    group.position.x = 5;
    const shown = box(1);
    shown.name = "Desk";
    group.add(shown);
    const hidden = box(2);
    hidden.visible = false;
    hidden.add(box(3));
    const { root, count } = gltfObjects([group, hidden]);
    expect(count).toBe(1);
    expect(root.children.map((copy) => [copy.name, copy.position.x])).toEqual([["Desk", 6]]);
    expect(shown.parent).toBe(group);
  });

  it("counts an object with its own shader, and does not copy it", () => {
    const sign = new Mesh(new BoxGeometry(1, 1, 1), new ShaderMaterial());
    expect(gltfObjects([sign, box(0)])).toMatchObject({ count: 1, left: 1 });
  });
});

describe("sceneGltf", () => {
  it("gives a binary file with the names, the positions and the colors of the scene", async () => {
    const desk = box(2);
    desk.name = "Desk";
    const lines = new LineSegments(new BoxGeometry(1, 1, 1), new LineBasicMaterial({ color: "#0000ff" }));
    const { bytes, count, left } = await sceneGltf([desk, lines], { name: "Room" });
    const json = jsonOf(bytes);
    expect([count, left]).toEqual([2, 0]);
    expect(json.asset.version).toBe("2.0");
    expect(json.nodes.map((node) => node.name).filter(Boolean)).toEqual(expect.arrayContaining(["Desk", "Room"]));
    expect(json.materials.map((material) => material.pbrMetallicRoughness.baseColorFactor)).toEqual([[1, 0, 0, 1], [0, 0, 1, 1]]);
  });

  it("gives each slab of a board, with no extension for instances", async () => {
    const content = slabContent({ bounds: { width: 10, height: 10 }, boxes: [{ id: "a", x: 0, y: 0, w: 10, h: 10, depth: 0 }, { id: "b", x: 1, y: 1, w: 5, h: 5, depth: 1 }], stacks: { b: ["one", "two"] } }, { height: () => 100 });
    content.paint({ sky: "#fff", ground: "#888", levels: ["#111111", "#222222"], stack: "#ff0000", hover: "#fff", pick: "#fff" }, () => 0);
    const { bytes, count } = await sceneGltf(content.objects);
    const json = jsonOf(bytes);
    expect(json.nodes.filter((node) => node.mesh !== undefined)).toHaveLength(count);
    expect(count).toBeGreaterThanOrEqual(4);
    expect(json.extensionsUsed).toBeUndefined();
  });

  it("records one span and one time for an export", async () => {
    const { bytes } = await sceneGltf([box(0)]);
    const [span, ...more] = await capture.spans();
    expect(more).toEqual([]);
    expect(span?.name).toBe(GLTF_TELEMETRY.span);
    expect(span?.attributes).toEqual({ [GLTF_TELEMETRY.objects]: 1, [GLTF_TELEMETRY.left]: 0, [GLTF_TELEMETRY.size]: bytes.byteLength });
    expect(await capture.metricPoints()).toEqual([{ name: GLTF_TELEMETRY.duration, attributes: {} }]);
  });

  it("gives an error of the exporter to the caller and to the telemetry", async () => {
    vi.spyOn(GLTFExporter.prototype, "parseAsync").mockRejectedValue(new RangeError("The scene is too large."));
    await expect(sceneGltf([box(0)] as readonly Object3D[])).rejects.toThrow("too large");
    const [span] = await capture.spans();
    expect(span?.status).toEqual({ code: SpanStatusCode.ERROR, message: "The scene is too large." });
    expect(await capture.metricPoints()).toEqual([{ name: GLTF_TELEMETRY.duration, attributes: { "error.type": "RangeError" } }]);
  });
});
