import { BoxGeometry, Color, Group, InstancedMesh, Matrix4, MeshBasicMaterial, MeshStandardMaterial, Vector3, type Material, type Raycaster } from "three";
import { addPoints3, distance3, dot3, scalePoint3, subtractPoints3, type Point3 } from "@mark1russell7/layout-contract";
import type { StageExtent } from "../extent.ts";
import type { Highlight } from "../highlight.ts";
import type { Level } from "../marks/levels.ts";
import { lessMotion } from "../motion.ts";
import type { StageContent, StageFrame, StagePick } from "../stage/stage.ts";
import type { StageTheme } from "../theme.ts";
import type { TubeLayer } from "../tube.ts";
import { FIELD_OF_VIEW } from "../view.ts";
import type { CapacityMark } from "./mark.ts";
import { BLOCK_GAP, beltLeave, beltTrack, type BeltTrack } from "./model.ts";
import type { CapacityColors } from "./picture.ts";
import { blockSolids, capacityExtent, capacityHull, movingSolids, steadySolids, type Solid, type SolidRole } from "./solids.ts";

/** The colors of the marks of capacity on a stage: the colors of the flat picture and the two lights of the stage. */
export interface CapacityTheme extends StageTheme, CapacityColors {
  /**
   * The halo of the tube look of the beams: `tubeHalo(strength)` of the root entry, with three layers or fewer.
   * With a halo, a beam is a lit tube in the color of its level, and its pulses are pale. Give a light page no halo.
   * With no halo, a beam has the color `track`, and its pulses have the color of its level.
   */
  readonly glow?: readonly TubeLayer[] | undefined;
}

/** The options of the marks of capacity on a stage. */
export interface CapacityOptions {
  /**
   * This function gives the time of each picture in seconds, for the items of a belt and the pulses of a beam.
   * The page chooses the clock, for example the clock of a replay. With no clock, the marks stay at the time of `setTime`.
   */
  readonly clock?: (() => number) | undefined;
}

/** The content of a stage for marks of capacity. Start `refresh` of the stage after each of its functions. */
export interface CapacityContent extends StageContent<CapacityMark, CapacityTheme> {
  /** This function changes the marks. The camera of the stage stays. */
  setMarks(marks: readonly CapacityMark[]): void;
  /** This function sets the time of a content with no clock, in seconds. A clock replaces this time at the next picture. */
  setTime(seconds: number): void;
  /** This function shows only the marks that a test accepts, for example the marks of one kind. A mark that the picture does not show gets no pick. */
  show(test: (mark: CapacityMark) => boolean): void;
}

/** The sequence of the pictures of the clear parts: they come after the solids. */
const GLASS_ORDER = 6;
/** The opacity of a free part. */
const GLASS_OPACITY = 0.36;
/** The sequence of the pictures of the shells of a tube: after the free parts. */
const SHELL_ORDER = 7;
/** The opacity of the shell in the color of a tube. The pale core shows through it. */
const TUBE_OPACITY = 0.62;
/** The width of the core of a tube in space, divided by the width of its beam. */
const CORE_WIDTH = 0.6;
/** The color of the core and of the pulses of a tube. */
const CORE_COLOR = new Color("#ffffff");
/** The space around a mark that also gets its pick, in CSS pixels. */
const PICK_MARGIN = 4;
/** The thickness of the line around a mark with the highlight 1 and 2, in CSS pixels. */
const OUTLINE: readonly [number, number, number] = [0, 1.5, 3];

/** A mark in the picture with the parts that do not change with the time. */
interface Part {
  readonly mark: CapacityMark;
  readonly hull: readonly Solid[];
  readonly center: Point3;
  readonly track: BeltTrack | undefined;
}

/** A solid with the level of its mark. */
interface Placed {
  readonly solid: Solid;
  readonly level: Level;
}

/** The colors of a theme as objects of three.js, so a picture reads no text of a color. */
type Palette = (role: SolidRole, level: Level) => Color;

function paletteOf(theme: CapacityTheme): Palette {
  const levels = { unknown: new Color(theme.levels.unknown), ok: new Color(theme.levels.ok), near: new Color(theme.levels.near), over: new Color(theme.levels.over) };
  const held = new Color(theme.held);
  const free = new Color(theme.free);
  const track = new Color(theme.track);
  const accent = new Color(theme.accent);
  return (role, level) => {
    switch (role) {
      case "used":
      case "fill":
      case "item":
      case "pulse":
        return levels[level];
      case "held":
        return held;
      case "free":
        return free;
      case "track":
      case "beam":
        return track;
      default:
        return accent;
    }
  };
}

const matrix = new Matrix4();

/** This function gives the matrix of a solid for a cube with the side 1. */
function matrixOf({ axes: [x, y, z], size: [w, d, h], center }: Solid): Matrix4 {
  return matrix.set(x.x * w, y.x * d, z.x * h, center.x, x.y * w, y.y * d, z.y * h, center.y, x.z * w, y.z * d, z.z * h, center.z, 0, 0, 0, 1);
}

/** A mesh of cubes with room for a list of solids. The mesh grows when a list needs more room. */
interface Layer {
  /** This function puts a list of solids in the mesh, with their colors. */
  write(list: readonly Placed[], palette: Palette | undefined): void;
  /** This function gives each solid its color again. */
  paint(palette: Palette): void;
  dispose(): void;
}

function layerOf(group: Group, geometry: BoxGeometry, material: Material, order: number, name: string): Layer {
  let mesh: InstancedMesh | undefined;
  let room = 0;
  let written: readonly Placed[] = [];
  const paint = (palette: Palette): void => {
    if (mesh === undefined) return;
    written.forEach(({ solid, level }, index) => mesh?.setColorAt(index, palette(solid.role, level)));
    if (mesh.instanceColor !== null) mesh.instanceColor.needsUpdate = true;
  };
  return {
    write(list, palette) {
      if (list.length > room || mesh === undefined) {
        if (mesh !== undefined) {
          group.remove(mesh);
          mesh.dispose();
        }
        // The room grows by half more, so a belt with one more item does not make a new mesh each time.
        room = Math.max(8, Math.ceil(list.length * 1.5));
        mesh = new InstancedMesh(geometry, material, room);
        mesh.name = name;
        mesh.frustumCulled = false;
        mesh.renderOrder = order;
        group.add(mesh);
      }
      list.forEach(({ solid }, index) => mesh?.setMatrixAt(index, matrixOf(solid)));
      mesh.count = list.length;
      mesh.visible = list.length > 0;
      mesh.instanceMatrix.needsUpdate = true;
      written = list;
      if (palette !== undefined) paint(palette);
    },
    paint,
    dispose() {
      mesh?.dispose();
    },
  };
}

/** This function gives a beam with a different width. Its length stays. */
const widthOf = (solid: Solid, scale: number): Solid => ({ ...solid, size: [solid.size[0], solid.size[1] * scale, solid.size[2] * scale] });

/** This function gives the distance from a point to a solid with more space around it, along a direction. A ray that does not hit it gives `undefined`. */
export function solidDistance(solid: Solid, origin: Point3, direction: Point3, margin: number = 0): number | undefined {
  const offset = subtractPoints3(solid.center, origin);
  let near = -Infinity;
  let far = Infinity;
  for (const [index, axis] of solid.axes.entries()) {
    const half = (solid.size[index] ?? 0) / 2 + margin;
    const along = dot3(axis, direction);
    const middle = dot3(axis, offset);
    if (Math.abs(along) < 1e-12) {
      if (Math.abs(middle) > half) return undefined;
      continue;
    }
    const a = (middle - half) / along;
    const b = (middle + half) / along;
    near = Math.max(near, Math.min(a, b));
    far = Math.min(far, Math.max(a, b));
  }
  return far < Math.max(near, 0) ? undefined : Math.max(near, 0);
}

/** This function gives the twelve edges of a solid as solids with a thickness. */
function edgesOf(solid: Solid, thick: number): readonly Solid[] {
  const signs = [-1, 1];
  return [0, 1, 2].flatMap((along) => {
    const [side, up] = [(along + 1) % 3, (along + 2) % 3];
    const step = (axis: number, sign: number): Point3 => scalePoint3(solid.axes[axis] ?? { x: 0, y: 0, z: 0 }, (sign * (solid.size[axis] ?? 0)) / 2);
    const size = solid.size.map((length, axis) => (axis === along ? length + thick : thick)) as [number, number, number];
    return signs.flatMap((a) => signs.map((b): Solid => ({ role: "hull", axes: solid.axes, center: addPoints3(solid.center, addPoints3(step(side, a), step(up, b))), size })));
  });
}

/**
 * This function makes the content of a stage for marks of capacity: blocks, grids of slots, dials, belts and beams.
 *
 * - Each part of a mark is a box from `capacitySolids`, and the boxes are a small number of instanced meshes.
 * - The gap of two parts of a block is `BLOCK_GAP` pixels at each distance. The content calculates the blocks again only when the camera moves.
 * - The items of a belt and the pulses of a beam have the places of `beltPlaces` and `beamPulses` at the time of the content.
 * - With a clock, the step gives true while a mark moves. For a person who asks for less motion, each picture is still.
 * - A pick gives the mark with its distance. A mark gets its pick also from a small number of pixels around it.
 * - A record with a highlight gets a line around it in the color `accent`.
 * - With `glow` of the theme, a beam is a lit tube with no blur. A pale core is in a shell of the color of its level, and clear shells make the halo.
 * - The sign of each level is not in this content. Put `createMarkers(capacitySigns(marks))` after it in `stackContents`.
 */
export function createCapacity(marks: readonly CapacityMark[], options: CapacityOptions = {}): CapacityContent {
  const geometry = new BoxGeometry(1, 1, 1);
  const solid = new MeshStandardMaterial({ roughness: 0.7, metalness: 0 });
  const glass = new MeshStandardMaterial({ roughness: 0.7, metalness: 0, transparent: true, opacity: GLASS_OPACITY, depthWrite: false });
  const flat = new MeshBasicMaterial();
  const group = new Group();
  const steady = layerOf(group, geometry, solid, 0, "steady");
  const steadyFree = layerOf(group, geometry, glass, GLASS_ORDER, "steady-free");
  const blocks = layerOf(group, geometry, solid, 0, "blocks");
  const blocksFree = layerOf(group, geometry, glass, GLASS_ORDER, "blocks-free");
  const moving = layerOf(group, geometry, solid, 0, "moving");
  const outline = layerOf(group, geometry, flat, 0, "outline");
  /** The shells of the tubes: the color, then the halo. The first tube makes them. */
  const shells: { readonly material: MeshBasicMaterial; readonly layer: Layer }[] = [];
  const cores = layerOf(group, geometry, flat, 0, "tube-core");
  const pulses = layerOf(group, geometry, flat, 0, "tube-pulses");
  const layers = [steady, steadyFree, blocks, blocksFree, moving, outline];
  /** The halo of the tube look. The theme gives it. With no layer, the beams are plain solids. */
  let glow: readonly TubeLayer[] = [];
  /** This function gives the color of each core and of each pulse of a tube. */
  const pale: Palette = () => CORE_COLOR;

  let all: readonly Part[] = [];
  let shown: readonly Part[] = [];
  let records = new Set<string>();
  let accepted: (mark: CapacityMark) => boolean = () => true;
  let extent: StageExtent | undefined;
  let palette: Palette | undefined;
  let lit: (record: string) => Highlight = () => 0;
  let time = options.clock?.() ?? 0;

  /** The length of one CSS pixel at the distance 1 from the camera. The first picture sets it. */
  let pixelAngle = (2 * Math.tan((FIELD_OF_VIEW * Math.PI) / 360)) / 720;
  const eye = new Vector3(Infinity, 0, 0);
  /** This value is true when the blocks and the lines around the marks do not agree with the marks or with the camera. */
  let stale = true;

  /** This function gives the length of a CSS pixel at a part. Before the first picture, the content knows no camera. */
  const pixelAt = (part: Part): number => (Number.isFinite(eye.x) ? distance3(eye, part.center) * pixelAngle : 0);

  const split = (list: readonly Placed[]): readonly [readonly Placed[], readonly Placed[]] => [list.filter((each) => each.solid.role !== "free"), list.filter((each) => each.solid.role === "free")];

  const writeSteady = (): void => {
    const [full, free] = split(shown.flatMap(({ mark }) => steadySolids(mark).map((each): Placed => ({ solid: each, level: mark.level }))));
    steady.write(glow.length > 0 ? full.filter(({ solid: each }) => each.role !== "beam") : full, palette);
    steadyFree.write(free, palette);
    writeTubes(glow.length > 0 ? full.filter(({ solid: each }) => each.role === "beam") : []);
  };
  const writeTubes = (beams: readonly Placed[]): void => {
    if (beams.length === 0 && shells.length === 0) return;
    const wide = (scale: number): readonly Placed[] => beams.map((beam) => ({ ...beam, solid: widthOf(beam.solid, scale) }));
    cores.write(wide(CORE_WIDTH), pale);
    // A smaller halo leaves no beam in a shell that it does not use.
    for (const { layer } of shells) layer.write([], palette);
    [{ scale: 1, opacity: TUBE_OPACITY }, ...glow].forEach(({ scale, opacity }, index) => {
      let shell = shells[index];
      if (shell === undefined) {
        const material = new MeshBasicMaterial({ transparent: true, depthWrite: false });
        shell = { material, layer: layerOf(group, geometry, material, SHELL_ORDER, `tube-${String(index)}`) };
        shells.push(shell);
      }
      shell.material.opacity = opacity;
      // The shell takes the color of the level of its beam, so a beam tells its level with no pulse on it.
      shell.layer.write(wide(scale), palette && ((_role, level) => palette?.("used", level) ?? CORE_COLOR));
    });
  };
  const writeBlocks = (): void => {
    const list = shown.flatMap((part): readonly Placed[] => {
      const { mark } = part;
      return mark.type === "block" ? blockSolids(mark, BLOCK_GAP * pixelAt(part)).map((each): Placed => ({ solid: each, level: mark.level })) : [];
    });
    const [full, free] = split(list);
    blocks.write(full, palette);
    blocksFree.write(free, palette);
  };
  const writeOutline = (): void => {
    const list = shown.flatMap((part): readonly Placed[] => {
      const thick = OUTLINE[lit(part.mark.record)] * pixelAt(part);
      return thick > 0 ? part.hull.flatMap((hull) => edgesOf(hull, thick).map((each): Placed => ({ solid: each, level: part.mark.level }))) : [];
    });
    outline.write(list, palette);
  };
  const writeMoving = (): void => {
    const list = shown.flatMap(({ mark, track }) => movingSolids(mark, time, track).map((each): Placed => ({ solid: each, level: mark.level })));
    const pulse = ({ solid: each }: Placed): boolean => glow.length > 0 && each.role === "pulse";
    moving.write(list.filter((each) => !pulse(each)), palette);
    if (shells.length > 0) pulses.write(list.filter(pulse), pale);
  };

  /** This function tells if a mark changes after the time of the content. */
  const moves = ({ mark, track }: Part): boolean => {
    if (mark.type === "beam") return mark.rate > 0;
    return mark.type === "belt" && mark.items.some((item) => time < beltLeave(mark, item, track));
  };

  const filter = (): void => {
    shown = all.filter(({ mark }) => accepted(mark));
    stale = true;
    writeSteady();
    writeMoving();
  };
  const setMarks = (next: readonly CapacityMark[]): void => {
    all = next.map((mark): Part => ({ mark, hull: capacityHull(mark), center: capacityExtent([mark]).center, track: mark.type === "belt" ? beltTrack(mark) : undefined }));
    records = new Set(next.map((mark) => mark.record));
    extent = undefined;
    filter();
  };
  setMarks(marks);

  return {
    objects: [group],
    get extent() {
      extent ??= capacityExtent(all.map(({ mark }) => mark));
      return extent;
    },
    has: (record) => records.has(record),
    pick(ray: Raycaster): StagePick<CapacityMark> | undefined {
      const { origin, direction } = ray.ray;
      let best: { readonly mark: CapacityMark; readonly distance: number } | undefined;
      for (const { mark, hull } of shown) {
        for (const each of hull) {
          const margin = PICK_MARGIN * pixelAngle * distance3(origin, each.center);
          const distance = solidDistance(each, origin, direction, margin);
          if (distance !== undefined && (best === undefined || distance < best.distance)) best = { mark, distance };
        }
      }
      return best === undefined ? undefined : { record: best.mark.record, value: best.mark, distance: best.distance };
    },
    paint(theme: CapacityTheme, highlight: (record: string) => Highlight): void {
      palette = paletteOf(theme);
      lit = highlight;
      for (const layer of layers) layer.paint(palette);
      const next = theme.glow ?? [];
      if (next.length > 0 || glow.length > 0) {
        glow = next;
        writeSteady();
        writeMoving();
      }
      writeOutline();
    },
    step(frame: StageFrame): boolean {
      const angle = (2 * Math.tan((frame.fieldOfView * Math.PI) / 360)) / Math.max(frame.height, 1);
      if (stale || angle !== pixelAngle || !eye.equals(frame.camera.position)) {
        pixelAngle = angle;
        eye.copy(frame.camera.position);
        stale = false;
        writeBlocks();
        writeOutline();
      }
      const next = options.clock?.() ?? time;
      if (next !== time) {
        time = next;
        writeMoving();
      }
      return options.clock !== undefined && !lessMotion() && shown.some(moves);
    },
    setMarks,
    setTime(seconds: number): void {
      time = seconds;
      writeMoving();
    },
    show(test): void {
      accepted = test;
      filter();
    },
    dispose(): void {
      for (const layer of [...layers, cores, pulses]) layer.dispose();
      for (const { material, layer } of shells) {
        layer.dispose();
        material.dispose();
      }
      geometry.dispose();
      solid.dispose();
      glass.dispose();
      flat.dispose();
    },
  };
}
