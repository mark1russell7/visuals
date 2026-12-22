import { SpanStatusCode, metrics, trace } from "@opentelemetry/api";
import { Color, Group, InstancedMesh, Matrix4, Mesh, type Material, type Object3D } from "three";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";

/** The names of the telemetry of an export: its scope, its span, its metric and its attributes. */
export const GLTF_TELEMETRY = {
  scope: "@mark1russell7/visuals/gltf",
  span: "visuals.gltf.export",
  /** The time of one export in seconds. A failed export has the attribute `error.type`. */
  duration: "visuals.gltf.export.duration",
  /** The count of the objects in the file. Only the span has it. */
  objects: "visuals.gltf.objects",
  /** The count of the objects that the file does not have. Only the span has it. */
  left: "visuals.gltf.left",
  /** The size of the file in bytes. Only the span has it. */
  size: "visuals.gltf.size",
} as const;

/** The options of an export. */
export interface GltfOptions {
  /** The name of the scene in the file. The default is `scene`. */
  readonly name?: string | undefined;
}

/** The objects of a scene for a file, and the count of the objects that glTF cannot hold. */
export interface GltfParts {
  readonly root: Group;
  /** The count of the objects in the root. */
  readonly count: number;
  /** The count of the visible objects with a material that has its own shader. The signs of `./markers` are an example. */
  readonly left: number;
}

/** A file of glTF 2.0 in the binary form, with the end `.glb`. */
export interface GltfFile {
  readonly bytes: Uint8Array<ArrayBuffer>;
  readonly count: number;
  readonly left: number;
}

/** This function tells if an object has a shape and a material: a mesh, or lines. */
const isDrawn = (object: Object3D): object is Mesh => "geometry" in object && "material" in object;

/** This function tells if the file format has no form for a material: a material with its own shader. */
function ownShader(material: Material | readonly Material[]): boolean {
  return [material].flat().some((one) => "isShaderMaterial" in one);
}

/**
 * This function copies the visible objects of a scene into one group, in the form that each program for glTF reads.
 *
 * - An instanced mesh becomes one mesh for each instance, because many programs do not read the extension for instances. An instance with the size 0 is not in the group.
 * - The instances of one color have one material together.
 * - An object with its own shader has no form in glTF. The group does not have it, and `left` counts it.
 * - The copies use the geometry of the scene. The scene does not change.
 */
export function gltfObjects(objects: readonly Object3D[], name: string = "scene"): GltfParts {
  const root = new Group();
  root.name = name;
  let left = 0;
  const add = (source: Object3D, copy: Object3D, matrix: Matrix4): void => {
    copy.name = source.name;
    matrix.decompose(copy.position, copy.quaternion, copy.scale);
    root.add(copy);
  };
  const instances = (mesh: InstancedMesh): void => {
    const looks = new Map<string, Material>();
    const matrix = new Matrix4();
    const color = new Color();
    for (let at = 0; at < mesh.count; at += 1) {
      mesh.getMatrixAt(at, matrix);
      if (matrix.determinant() === 0) continue;
      let material = [mesh.material].flat()[0];
      if (material === undefined) return;
      if (mesh.instanceColor !== null) {
        mesh.getColorAt(at, color);
        const key = color.getHexString();
        const look = looks.get(key) ?? material.clone();
        // A material with a color multiplies it by the color of the instance.
        if (!looks.has(key) && "color" in look && look.color instanceof Color) look.color.multiply(color);
        looks.set(key, look);
        material = look;
      }
      add(mesh, new Mesh(mesh.geometry, material), matrix.premultiply(mesh.matrixWorld));
    }
  };
  const visit = (object: Object3D): void => {
    if (!object.visible) return;
    if (isDrawn(object)) {
      if (ownShader(object.material)) left += 1;
      else if (object instanceof InstancedMesh) instances(object);
      else add(object, object.clone(false), object.matrixWorld);
    }
    object.children.forEach(visit);
  };
  for (const object of objects) {
    object.updateWorldMatrix(true, true);
    visit(object);
  }
  return { root, count: root.children.length, left };
}

/**
 * This function gives a scene as a binary file of glTF 2.0, for a program that shows or prints 3D models.
 * Give it the objects of a content, `content.objects`, after the stage painted them. The file has the visible objects with their colors.
 * It has no lights, no camera and no HTML layer. One unit of the scene is 1 m in the file, and the y axis goes up.
 *
 * Each export gives a span and a point of the metric of its time to the providers of OpenTelemetry. An error of the exporter goes to the caller.
 */
export async function sceneGltf(objects: readonly Object3D[], options: GltfOptions = {}): Promise<GltfFile> {
  const span = trace.getTracer(GLTF_TELEMETRY.scope).startSpan(GLTF_TELEMETRY.span);
  const started = performance.now();
  let failed: string | undefined;
  try {
    const { root, count, left } = gltfObjects(objects, options.name);
    const file = await new GLTFExporter().parseAsync(root, { binary: true });
    if (!(file instanceof ArrayBuffer)) throw new TypeError("The exporter gave no binary file.");
    const bytes = new Uint8Array(file);
    span.setAttributes({ [GLTF_TELEMETRY.objects]: count, [GLTF_TELEMETRY.left]: left, [GLTF_TELEMETRY.size]: bytes.byteLength });
    return { bytes, count, left };
  } catch (error) {
    failed = error instanceof Error ? error.name : "_OTHER";
    span.recordException(error instanceof Error ? error : String(error));
    span.setAttribute("error.type", failed);
    span.setStatus({ code: SpanStatusCode.ERROR, message: error instanceof Error ? error.message : String(error) });
    throw error;
  } finally {
    metrics
      .getMeter(GLTF_TELEMETRY.scope)
      .createHistogram(GLTF_TELEMETRY.duration, { unit: "s", description: "The time of one export of a scene as a glTF file, by type of error" })
      .record((performance.now() - started) / 1000, failed === undefined ? {} : { "error.type": failed });
    span.end();
  }
}
