import { seedOf } from "@mark1russell7/rigor-generators";
import fc from "fast-check";
import { PerspectiveCamera } from "three";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ScenePage } from "../../test/scene-page.ts";
import type { StageFrame } from "../stage/stage.ts";
import { createTowerNumbers, type TowerNumber } from "./numbers.ts";

const NUMBERS: readonly TowerNumber[] = [
  { run: "a~b", text: "68", name: "68 edges between Store and Server", at: { x: 0, y: 0, z: 0 } },
  { run: "a~c", text: "2", name: "2 edges between Store and Mail", at: { x: 5000, y: 0, z: 0 } },
];
const camera = new PerspectiveCamera(40, 2, 1, 1000);
camera.position.set(0, 0, 100);
const frame: StageFrame = { seconds: 0, camera, height: 400, fieldOfView: 40, settle: false };

afterEach(() => void vi.unstubAllGlobals());

/** This function makes the numbers in a fake page. */
function show(numbers = NUMBERS, focused?: string) {
  const page = new ScenePage();
  for (const [name, value] of Object.entries(page.globals)) vi.stubGlobal(name, value);
  const open = new Set<string>();
  const [onPress, onSeek] = [vi.fn(), vi.fn()];
  const content = createTowerNumbers(page.host as unknown as HTMLElement, { numbers, isOpen: (run) => open.has(run), onPress, onSeek, focused });
  return { page, open, onPress, onSeek, content, buttons: [...content.element.children] as HTMLButtonElement[] };
}

describe("the numbers of the towers", () => {
  it("are buttons with the count, the name of the run and its state", () => {
    const { buttons, open, content, onPress } = show();
    expect(buttons.map((button) => [(button as unknown as { readonly tag: string }).tag, button.type, button.textContent, button.getAttribute("aria-label"), button.getAttribute("aria-expanded")])).toEqual(NUMBERS.map(({ text, name }) => ["button", "button", text, name, "false"]));
    buttons[0]!.dispatchEvent(new Event("click"));
    expect(onPress.mock.calls).toEqual([["a~b"]]);
    open.add("a~b");
    content.refresh();
    expect(buttons.map((button) => button.getAttribute("aria-expanded"))).toEqual(["true", "false"]);
  });

  it("follow the camera, and a number out of the picture is not in view", () => {
    const { buttons, content } = show();
    expect(content.step?.(frame)).toBe(false);
    expect(buttons[0]!.style.transform).toBe("translate(400px, 200px) translate(-50%, -50%)");
    expect(buttons.map((button) => button.classList.contains("visuals-tower-off"))).toEqual([false, true]);
  });

  it("do not cover each other: the number of the farther tower moves up", () => {
    const { buttons, content } = show([
      { run: "far", text: "9", name: "9 edges", at: { x: 0, y: 0, z: -20 } },
      { run: "near", text: "8", name: "8 edges", at: { x: 0, y: 0, z: 0 } },
      { run: "beside", text: "7", name: "7 edges", at: { x: 30, y: 0, z: 0 } },
      { run: "back", text: "6", name: "6 edges", at: { x: 0, y: 0, z: -40 } },
    ]);
    content.step?.(frame);
    const tops = buttons.map(({ style }) => Number(/, (-?\d+)px/.exec(style.transform)?.[1]));
    const { offsetHeight: height } = buttons[0]!;
    expect(tops).toEqual([200 - height - 4, 200, 200, 200 - 2 * (height + 4)]);
  });

  it("do not cover each other at any place, and none goes out of the picture at the top", () => {
    const place = fc.record({ x: fc.integer({ min: -30, max: 30 }), y: fc.integer({ min: 0, max: 36 }), z: fc.integer({ min: -30, max: 0 }) });
    fc.assert(
      fc.property(fc.array(place, { minLength: 2, maxLength: 9 }), (places) => {
        const { content } = show(places.map((at, index) => ({ run: String(index), text: "9", name: "9 edges", at })));
        content.step?.(frame);
        const boxes = content.boxes();
        expect(boxes.every(({ y }) => y >= 0)).toBe(true);
        boxes.forEach((a, at) => {
          for (const b of boxes.slice(at + 1)) expect(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y).toBe(true);
        });
      }),
      { seed: seedOf("edge-tower/numbers"), numRuns: 200 },
    );
  });

  it("give the focus of the keyboard to the numbers that come after them", () => {
    const first = show();
    expect(first.content.focused()).toBeUndefined();
    first.buttons[1]!.focus();
    expect(first.content.focused()).toBe("a~c");
    const next = show(NUMBERS, "a~c");
    expect([next.content.focused(), next.onSeek.mock.calls]).toEqual(["a~c", []]);
    expect(show(NUMBERS, "no run").content.focused()).toBeUndefined();
  });

  it("give their boxes, so a name does not go below a number", () => {
    const { buttons, content } = show();
    expect(content.boxes()).toEqual([]);
    content.step?.(frame);
    const { offsetWidth: w, offsetHeight: h } = buttons[0]!;
    // The second number is out of the picture, so it has no box.
    expect(content.boxes()).toEqual([{ x: 400 - w / 2, y: 200 - h / 2, w, h }]);
  });

  it("ask for the tower when the keyboard goes to a number that is out of the picture", () => {
    const { buttons, content, onSeek } = show();
    content.step?.(frame);
    for (const button of buttons) button.dispatchEvent(new Event("focus"));
    expect(onSeek.mock.calls).toEqual([["a~c"]]);
  });

  it("have no record and no object, and go away with the content", () => {
    const { content, page } = show();
    expect([content.objects, content.has("a~b"), page.host.children.length]).toEqual([[], false, 1]);
    content.dispose();
    expect(page.host.children).toHaveLength(0);
    expect(show([]).content.extent).toEqual({ corners: [], center: { x: 0, y: 0, z: 0 } });
  });
});
