import { seedOf } from "@mark1russell7/rigor-generators";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { createSelection, pickKeys, selectedPart, selectedText, type PickEvent } from "./selection.ts";

const PLAIN: PickEvent = { shiftKey: false, ctrlKey: false, metaKey: false };
const SHIFT: PickEvent = { ...PLAIN, shiftKey: true };
const sorted = (keys: Iterable<string>): readonly string[] => [...keys].sort();

describe("createSelection", () => {
  it("sets, adds and clears its keys", () => {
    const selection = createSelection(["a"]);
    expect([...selection.keys()]).toEqual(["a"]);
    selection.add(["b", "a"]);
    expect([...selection.keys()]).toEqual(["a", "b"]);
    selection.set(["c"]);
    expect([...selection.keys()]).toEqual(["c"]);
    expect([selection.has("c"), selection.has("a")]).toEqual([true, false]);
    selection.clear();
    expect(selection.keys().size).toBe(0);
  });

  it("starts a listener after a change, and not after a call that changes no key", () => {
    const selection = createSelection();
    const told: (readonly string[])[] = [];
    const stop = selection.listen((keys) => void told.push([...keys]));
    selection.clear();
    selection.set(["a", "b"]);
    selection.set(["b", "a"]);
    selection.add(["a"]);
    selection.clear();
    expect(told).toEqual([["a", "b"], []]);
    stop();
    selection.set(["c"]);
    expect(told).toHaveLength(2);
  });

  it("keeps a set that a page has", () => {
    const selection = createSelection(["a"]);
    const before = selection.keys();
    selection.add(["b"]);
    expect([...before]).toEqual(["a"]);
  });

  it("gives each listener the keys of the present, also when a listener changes them", () => {
    const selection = createSelection();
    const told: (readonly string[])[] = [];
    selection.listen((keys) => {
      if (keys.has("a")) selection.set(["b"]);
    });
    selection.listen((keys) => void told.push([...keys]));
    selection.set(["a"]);
    expect(told.at(-1)).toEqual(["b"]);
    expect(told.flat()).not.toContain("a");
  });

  it("lets one function listen two times, and stops one of them", () => {
    const selection = createSelection();
    let count = 0;
    const listener = (): void => void (count += 1);
    const stop = selection.listen(listener);
    selection.listen(listener);
    stop();
    stop();
    selection.set(["a"]);
    expect(count).toBe(1);
  });

  it("has the same keys as a set for each sequence of calls, and one event for each change", () => {
    const keys = fc.array(fc.constantFrom("a", "b", "c", "d"), { maxLength: 4 });
    const step = fc.oneof(fc.record({ call: fc.constantFrom("set" as const, "add" as const), keys }), fc.constant({ call: "clear" as const, keys: [] }));
    fc.assert(
      fc.property(fc.array(step, { maxLength: 12 }), (steps) => {
        const selection = createSelection();
        let model = new Set<string>(), changes = 0, events = 0;
        selection.listen(() => void (events += 1));
        for (const { call, keys: list } of steps) {
          const before = sorted(model).join();
          model = new Set(call === "add" ? [...model, ...list] : list);
          if (call === "clear") selection.clear();
          else selection[call](list);
          if (sorted(model).join() !== before) changes += 1;
          expect(sorted(selection.keys())).toEqual(sorted(model));
        }
        expect(events).toBe(changes);
      }),
      { seed: seedOf("charts/selection"), numRuns: 300 },
    );
  });
});

describe("pickKeys", () => {
  it("selects the records of a mark, and a second pick of the mark clears them", () => {
    const selection = createSelection(["z"]);
    pickKeys(selection, ["a", "b"], PLAIN);
    expect([...selection.keys()]).toEqual(["a", "b"]);
    pickKeys(selection, ["b", "a", "a"], PLAIN);
    expect(selection.keys().size).toBe(0);
  });

  it("clears the selection after a pick of no mark, and keeps it with Shift", () => {
    const selection = createSelection(["a"]);
    pickKeys(selection, [], SHIFT);
    expect([...selection.keys()]).toEqual(["a"]);
    pickKeys(selection, [], PLAIN);
    expect(selection.keys().size).toBe(0);
  });

  it("adds the records of a mark with Shift, Ctrl or Cmd, and removes them when each of them is selected", () => {
    for (const held of ["shiftKey", "ctrlKey", "metaKey"] as const) {
      const selection = createSelection(["a"]);
      const event = { ...PLAIN, [held]: true };
      pickKeys(selection, ["a", "b"], event);
      expect([...selection.keys()]).toEqual(["a", "b"]);
      pickKeys(selection, ["b"], event);
      expect([...selection.keys()]).toEqual(["a"]);
    }
  });

  it("picks one time for a key that a person holds down", () => {
    const selection = createSelection();
    pickKeys(selection, ["a"], PLAIN);
    pickKeys(selection, ["a"], { ...PLAIN, repeat: true });
    expect([...selection.keys()]).toEqual(["a"]);
  });
});

describe("the selected part of a mark", () => {
  it("tells all, some or none of its records", () => {
    const selection = createSelection(["a", "b"]);
    expect(selectedPart(selection, ["a", "b"])).toBe("all");
    expect(selectedPart(selection, ["a", "c"])).toBe("some");
    expect(selectedPart(selection, ["c"])).toBeUndefined();
    expect(selectedPart(selection, [])).toBeUndefined();
  });

  it("adds its word to the text of the mark", () => {
    expect(selectedText("Build: 2.", "all", undefined)).toBe("Build: 2. Selected.");
    expect(selectedText("Build: 2.", "some", { all: "Gewählt" })).toBe("Build: 2. Partly selected.");
    expect(selectedText("Build: 2.", "all", { all: "Gewählt" })).toBe("Build: 2. Gewählt.");
    expect(selectedText("Build: 2.", undefined, undefined)).toBe("Build: 2.");
  });
});
