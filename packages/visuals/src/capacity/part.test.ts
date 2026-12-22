import { dot3, subtractPoints3 } from "@mark1russell7/layout-contract";
import { seedOf } from "@mark1russell7/rigor-generators";
import fc from "fast-check";
import { PerspectiveCamera, Raycaster, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { createMarkers } from "../markers/content.ts";
import { checkMarks } from "../marks/check.ts";
import { LEVELS } from "../marks/levels.ts";
import { PART_SIDES, PART_STATES, checkParts, partPorts, portFrame, portRecord, type PartMark } from "../marks/part.ts";
import { checkCapacity } from "./check.ts";
import { createCapacity } from "./content.ts";
import { drawPart, partBlock } from "./part.ts";
import type { CapacityColors } from "./picture.ts";
import { PART } from "./sample.ts";

const seed = seedOf("part-mark");
const colors: CapacityColors = {
  levels: { unknown: "#55677a", ok: "#1f5fa8", near: "#c9740a", over: "#b81d3a" },
  held: "#7a5aa8",
  free: "#6b7280",
  track: "#c3c7cd",
  accent: "#16181d",
};
const size = fc.double({ min: 0.1, max: 50, noNaN: true });
/** Two right angles of a floor and of a wall. */
const face = fc.constantFrom(
  { out: { x: 0, y: 1, z: 0 }, across: { x: 1, y: 0, z: 0 } },
  { out: { x: 0, y: 0, z: 1 }, across: { x: 1, y: 0, z: 0 } },
  { out: { x: 1, y: 0, z: 0 }, across: { x: 0, y: 0.6, z: 0.8 } },
);
const partOf: fc.Arbitrary<PartMark> = fc
  .record({
    face,
    at: fc.record({ x: size, y: size, z: size }),
    width: size,
    depth: size,
    height: size,
    level: fc.constantFrom(...LEVELS),
    state: fc.constantFrom(...PART_STATES),
    ports: fc.array(fc.record({ side: fc.constantFrom(...PART_SIDES), at: fc.double({ min: 0, max: 1, noNaN: true }), level: fc.constantFrom(...LEVELS) }), { maxLength: 6 }),
  })
  .map(({ face: { out, across }, at, ports, ...rest }) => ({
    ...rest,
    type: "part",
    record: "part",
    kind: "switch",
    label: "A part",
    frame: { at, out },
    across,
    ports: ports.map((port, index) => ({ ...port, id: String(index), label: `Port ${String(index)}` })),
  }));

describe("a part", () => {
  it("puts each port at one place in the flat form and in the form in space", () => {
    fc.assert(
      fc.property(partOf, (part) => {
        const { ports, viewBox } = drawPart(part, colors);
        const [width, height] = [viewBox[2], viewBox[3]];
        const scale = Math.min((width - 32) / part.width, 160 / part.depth);
        for (const port of part.ports) {
          const { at, out } = portFrame(part, port);
          const from = subtractPoints3(at, part.frame.at);
          const flat = ports.get(port.id) ?? { x: Number.NaN, y: Number.NaN };
          expect((flat.x - width / 2) / scale).toBeCloseTo(dot3(from, part.across), 6);
          // The front is the direction of a port on the front side.
          const front = portFrame(part, { side: "front", at: 0.5 }).out;
          expect((flat.y - 40 - (part.depth * scale) / 2) / scale).toBeCloseTo(dot3(from, front), 6);
          expect(dot3(from, part.frame.out)).toBeCloseTo(part.height / 2, 6);
          // A port looks out of the body.
          expect(dot3(from, out)).toBeGreaterThan(0);
          expect(flat.x >= 16 - 1e-6 && flat.x <= width - 16 + 1e-6 && flat.y > 24 && flat.y < height).toBe(true);
        }
        expect(checkParts([part])).toEqual([]);
        expect(checkMarks(partPorts(part))).toEqual([]);
        expect(checkCapacity([partBlock(part)])).toEqual([]);
      }),
      { seed },
    );
  });

  it("tells each state with a form of its own, and with a word", () => {
    const pictures = PART_STATES.map((state) => drawPart({ ...PART, state }, colors).svg);
    expect(pictures.map((svg) => /data-state="(\w+)"/.exec(svg)?.[1])).toEqual(["used", "held", "free"]);
    expect(pictures.map((svg) => />(\w+), 4 ports</.exec(svg)?.[1])).toEqual(["On", "Waits", "Off"]);
    expect(PART_STATES.map((state) => partBlock({ ...PART, state })).map(({ used, held }) => [used, held])).toEqual([
      [1, 0],
      [0, 1],
      [0, 0],
    ]);
  });

  it("gives each port its sign and its title, and escapes each text", () => {
    const { svg, line } = drawPart({ ...PART, label: "<b>&", ports: [...PART.ports, { id: '"x', side: "left", at: 1, level: "ok", label: "<i>" }] }, colors, { width: 200 });
    expect(line).toBe("<b>&: On. OK. Uplink: OK. Port 1: Near the limit. Port 2: Over the limit. Port 3: Unknown. <i>: OK.");
    expect(svg).toContain("<title>Port 2: Over the limit</title>");
    expect(svg).toContain('data-port="&quot;x"');
    expect(svg).not.toContain("<b>");
    expect(svg).not.toContain("<i>");
    expect(new Set([...svg.matchAll(/data-sign="(\w+)"/g)].map((match) => match[1])).size).toBe(4);
    expect(() => drawPart(PART, { ...colors, held: '"><b>' })).toThrow(RangeError);
  });

  it("uses the words of the page", () => {
    const { svg } = drawPart({ ...PART, ports: PART.ports.slice(0, 1) }, colors, { words: { states: { on: "An", waits: "Wartet", off: "Aus" } } });
    expect(svg).toContain(">An, 1 port<");
  });

  it("gives a pick of its body and of its ports on a stage", () => {
    const camera = new PerspectiveCamera(32, 1);
    camera.position.set(0, 0.25, 10);
    camera.updateMatrixWorld();
    const ray = (x: number): Raycaster => new Raycaster(camera.position, new Vector3(x, 0.25, 0.5).sub(camera.position).normalize());
    expect(createCapacity([partBlock(PART)]).pick(ray(0.5))?.record).toBe(PART.record);
    // The port at the front is at 0.2 of the width: 0.6 to the left of the center.
    expect(createMarkers(partPorts(PART)).pick(ray(-0.6))?.record).toBe("sample/2#three");
  });
});

describe("checkParts", () => {
  it("finds each fault of a part and of a port", () => {
    const [port] = PART.ports;
    if (port === undefined) throw new Error("the sample has no port");
    const bad = {
      ...PART,
      label: "",
      width: 0,
      across: { x: 0, y: 1, z: 0 },
      state: "broken",
      ports: [port, port, { ...port, id: "", side: "roof", at: 2, level: "bad", label: " " }, { ...port, id: "x", at: Number.NaN }],
    } as unknown as PartMark;
    expect(checkParts([PART, bad]).map(({ index, code, part }) => [index, code, part])).toEqual([
      [1, "label", "label"],
      [1, "angle", "across"],
      [1, "size", "width"],
      [1, "state", "state"],
      [1, "port", "ports[1].id"],
      [1, "port", "ports[2].id"],
      [1, "side", "ports[2].side"],
      [1, "place", "ports[2].at"],
      [1, "level", "ports[2].level"],
      [1, "label", "ports[2].label"],
      [1, "number", "ports[3].at"],
    ]);
  });

  it("gives a port its own record", () => {
    expect(PART.ports.map((port) => portRecord(PART, port))).toEqual(["sample/2#uplink", "sample/2#one", "sample/2#two", "sample/2#three"]);
  });
});
