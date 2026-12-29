// The scenes of the tests of the bubbles: documents of named balls, a source that tells of their changes, and the stage on a fake page. No entry of the package imports this file.
import { Mesh, MeshBasicMaterial, SphereGeometry, Vector3, type Camera } from "three";
import { vi } from "vitest";
import type { BubbleScene, BubbleTheme } from "../src/bubble/content.ts";
import type { SceneBubble, BubbleSource } from "../src/bubble/model.ts";
import type { Highlight } from "../src/highlight.ts";
import type { StageContent } from "../src/stage/stage.ts";
import { ScenePage } from "./scene-page.ts";

export const THEME: BubbleTheme = { sky: "#ffffff", ground: "#808080", bubble: { glass: "#336699", floor: "#dddddd", accent: "#cc3300" } };

/** A document: the names of its balls in a row on the x axis, 2 units apart, and its bubbles. */
export interface Doc {
  readonly names: readonly string[];
  readonly bubbles?: readonly SceneBubble[];
  /** With `true`, the content throws in its next step. */
  readonly broken?: boolean;
}

/** What a test reads of the content of a document. */
export interface Drawn {
  /** The count of the times that the renderer drew the first ball, and the camera of the last time. */
  draws: number;
  camera: Camera | undefined;
  /** The highlight of each ball at the last paint. */
  highlights: Readonly<Record<string, Highlight>>;
  settles: boolean[];
  disposed: number;
  /** The count of the scenes that the source made. */
  made: number;
}

/** The value of a pick. */
export interface BallPick {
  readonly ball: string;
  readonly from: string;
}

/** The source of the documents. It gives the same scene until the document changes. */
export class Docs implements BubbleSource<BubbleScene<BallPick>> {
  readonly drawn: Map<string, Drawn> = new Map();
  readonly asked: string[] = [];
  readonly #docs = new Map<string, Doc>();
  readonly #scenes = new Map<string, BubbleScene<BallPick>>();
  readonly #watches = new Map<string, Set<() => void>>();
  constructor(docs: Readonly<Record<string, Doc>>) {
    for (const [id, doc] of Object.entries(docs)) this.#docs.set(id, doc);
  }
  /** The count of the active watches. */
  get watches(): number {
    return [...this.#watches.values()].reduce((sum, { size }) => sum + size, 0);
  }
  of(id: string): Drawn {
    const found = this.drawn.get(id);
    if (found === undefined) throw new Error(`The source made no scene ${id}.`);
    return found;
  }
  set(id: string, doc: Doc | undefined): void {
    if (doc === undefined) this.#docs.delete(id);
    else this.#docs.set(id, doc);
    this.#scenes.delete(id);
    for (const changed of [...(this.#watches.get(id) ?? [])]) changed();
  }
  scene(id: string): BubbleScene<BallPick> | undefined {
    this.asked.push(id);
    const doc = this.#docs.get(id);
    if (doc === undefined) return undefined;
    if (!this.#scenes.has(id)) this.#scenes.set(id, { content: this.#content(id, doc), bubbles: doc.bubbles });
    return this.#scenes.get(id);
  }
  watch(id: string, changed: () => void): () => void {
    const set = this.#watches.get(id) ?? new Set();
    this.#watches.set(id, set.add(changed));
    return () => void set.delete(changed);
  }
  #content(id: string, doc: Doc): StageContent<BallPick> {
    const drawn: Drawn = this.drawn.get(id) ?? { draws: 0, camera: undefined, highlights: {}, settles: [], disposed: 0, made: 0 };
    drawn.made += 1;
    this.drawn.set(id, drawn);
    const [ball, material] = [new SphereGeometry(0.5, 8, 6), new MeshBasicMaterial()];
    const meshes = doc.names.map((_name, at) => {
      const mesh = new Mesh(ball, material);
      mesh.position.set(at * 2, 0.5, 0);
      mesh.updateMatrixWorld();
      return mesh;
    });
    if (meshes[0] !== undefined) {
      meshes[0].frustumCulled = false;
      meshes[0].onBeforeRender = (_renderer, _scene, camera) => {
        drawn.draws += 1;
        drawn.camera = camera;
      };
    }
    return {
      objects: meshes,
      extent: { center: { x: doc.names.length - 1, y: 0.5, z: 0 }, corners: [{ x: -0.5, y: 0, z: -0.5 }, { x: doc.names.length * 2 - 1.5, y: 1, z: 0.5 }] },
      has: (record) => doc.names.includes(record),
      pick(ray) {
        const [hit] = ray.intersectObjects(meshes, false);
        if (hit === undefined) return undefined;
        const name = doc.names[meshes.indexOf(hit.object as (typeof meshes)[number])]!;
        return { record: name, value: { ball: name, from: id }, distance: hit.distance };
      },
      paint(_theme, highlight): void {
        drawn.highlights = Object.fromEntries(doc.names.map((name) => [name, highlight(name)]));
      },
      step({ settle }): boolean {
        if (doc.broken === true) throw new Error("a broken step");
        drawn.settles.push(settle);
        return false;
      },
      dispose(): void {
        drawn.disposed += 1;
        ball.dispose();
        material.dispose();
      },
    };
  }
}

/** This function gives a bubble with the name and the document of a word. */
export function ballOf(record: string, x: number, radius: number, id: string = record, kind: string = "graph"): SceneBubble {
  return { record, label: `The ${record}`, center: { x, y: 3, z: 0 }, radius, content: { kind, id } };
}

/** This function puts a fake page in place of the globals. The clock of the stage is the clock of the page. */
export function openPage(less: () => boolean = () => false, width = 640): ScenePage {
  const page = new ScenePage({ width });
  for (const [name, value] of Object.entries(page.globals)) vi.stubGlobal(name, value);
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: less() && query === "(prefers-reduced-motion: reduce)", addEventListener: () => undefined, removeEventListener: () => undefined }));
  vi.spyOn(performance, "now").mockImplementation(() => page.now);
  return page;
}

/** This function gives the point of the page, in CSS pixels, where a camera shows a point of its scene. */
export function pixelOf(camera: Camera, point: { readonly x: number; readonly y: number; readonly z: number }, width = 640, height = 320): { readonly clientX: number; readonly clientY: number } {
  const { x, y } = new Vector3(point.x, point.y, point.z).project(camera);
  return { clientX: ((x + 1) / 2) * width, clientY: ((1 - y) / 2) * height };
}

/** This function sends a pointer event or a key event to an element. */
export function send(target: EventTarget, type: string, fields: object = {}): Event {
  const event = Object.assign(new Event(type, { cancelable: true, bubbles: true }), { pointerId: 1, pointerType: "mouse", button: 0, buttons: 0, clientX: 0, clientY: 0, pageX: 0, pageY: 0, altKey: false, ctrlKey: false, metaKey: false, shiftKey: false, ...fields });
  target.dispatchEvent(event);
  return event;
}

/** This function does a tap at a point of the page. */
export function tap(target: EventTarget, at: { readonly clientX: number; readonly clientY: number }): void {
  send(target, "pointerdown", { ...at, buttons: 1 });
  send(target, "pointerup", at);
}
