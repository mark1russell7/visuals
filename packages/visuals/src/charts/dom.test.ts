import { readFileSync, readdirSync } from "node:fs";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { followChoice, hasFocus } from "./dom.ts";

/** The kind of the pointer of a press. */
type Pointer = "mouse" | "touch";

/** The options of a page of a test. */
interface FakeOptions {
  /** With `true`, the chart is in a shadow tree. Then the document has the focus on the host of the tree. */
  readonly shadow?: boolean;
  /** With `true`, the chart does not get the event `mousedown`. It is the chart before the correction. */
  readonly deaf?: boolean;
}

/**
 * A page with one chart for a test. It has no layout, and it has the focus rules of a browser:
 * the element that loses the focus gets `blur`, and the default of `mousedown` moves the focus to the element of the press.
 */
interface FakePage {
  /** The plot of the chart. */
  readonly plot: HTMLElement;
  /** The slider of the chart. */
  readonly range: HTMLInputElement;
  /** Each change of the chosen item, in order. */
  readonly changes: readonly (number | undefined)[];
  /** This function gives the chosen item of the chart. */
  chosen(): number | undefined;
  /** This function does a full press in the plot: each event of a click of a mouse, or of a tap. `at` is the item below the pointer. */
  press(pointer: Pointer, at: number | undefined): void;
  /** This function moves the mouse in the plot. */
  move(at: number | undefined): void;
  /** This function moves the mouse out of the plot. */
  leave(): void;
  /** This function presses a key on the slider. With `to`, the key moves the slider to that item. */
  key(key: string, to?: number): void;
  /** This function gives the focus to the slider, as the key `Tab` does. */
  tab(): void;
  /** This function gives the focus to a different element of the page. */
  away(): void;
  /** This function tells if the chart shows the focus ring. A browser shows it for each slider with the focus, and `data-pressed` hides it. */
  ring(): boolean;
  /** This function leaves the window and comes back. The slider gets `blur` and `focus`, and it stays the element with the focus. */
  window(): void;
  /** This function stops the chart: it calls the function that `followChoice` gave. */
  stop(): void;
}

function fakePage(options: FakeOptions = {}): FakePage {
  let active: EventTarget | undefined;
  let chosen: number | undefined;
  const changes: (number | undefined)[] = [];
  const host = new EventTarget();
  const other = new EventTarget();
  const event = (type: string, fields: object = {}): Event => Object.assign(new Event(type, { cancelable: true }), fields);

  /** This function moves the focus as a browser does. No element has the focus while `blur` goes out. */
  const focus = (next: EventTarget | undefined): void => {
    if (next === active) return;
    const last = active;
    active = undefined;
    last?.dispatchEvent(event("blur"));
    active = next;
    next?.dispatchEvent(event("focus"));
  };

  /** The root of the shadow tree of the chart. */
  const tree = {
    get activeElement(): EventTarget | undefined {
      return active;
    },
  };
  /** The document. For a chart in a shadow tree, its element with the focus is the host of the tree. */
  const page = {
    get activeElement(): EventTarget | undefined {
      return options.shadow === true && active !== undefined && active !== other ? host : active;
    },
  };
  const root = options.shadow === true ? tree : page;
  const plot = Object.assign(new EventTarget(), { ownerDocument: page, getRootNode: () => root });
  const attributes = new Map<string, string>();
  const range = Object.assign(new EventTarget(), {
    hasAttribute: (name: string): boolean => attributes.has(name),
    setAttribute: (name: string, value: string): void => void attributes.set(name, value),
    removeAttribute: (name: string): void => void attributes.delete(name),
    ownerDocument: page,
    getRootNode: () => root,
    disabled: false,
    value: "0",
    focus: (): void => {
      focus(range);
    },
  });
  if (options.deaf === true) {
    plot.addEventListener("mousedown", (down) => {
      down.stopImmediatePropagation();
    });
  }

  const stop = followChoice(
    plot as unknown as HTMLElement,
    range as unknown as HTMLInputElement,
    (pointer) => (pointer as unknown as { readonly at?: number }).at,
    () => chosen,
    // A view sets its slider to the chosen item.
    (index) => {
      if (index === chosen) return;
      chosen = index;
      changes.push(index);
      if (index !== undefined) range.value = String(index);
    },
  );

  return {
    plot: plot as unknown as HTMLElement,
    range: range as unknown as HTMLInputElement,
    changes,
    chosen: () => chosen,
    press(pointer, at) {
      plot.dispatchEvent(event("pointerdown", { pointerType: pointer, at }));
      // The pointer of a touch ends when the finger lifts. A browser sends the mouse events of a tap after that.
      if (pointer === "touch") {
        plot.dispatchEvent(event("pointerup", { pointerType: pointer, at }));
        plot.dispatchEvent(event("pointerleave", { pointerType: pointer, at }));
      }
      const down = event("mousedown", { at });
      plot.dispatchEvent(down);
      // The default of `mousedown`: the focus goes to the element of the press. A plot cannot have the focus, so no element has it.
      if (!down.defaultPrevented) focus(undefined);
      if (pointer === "mouse") plot.dispatchEvent(event("pointerup", { pointerType: pointer, at }));
      plot.dispatchEvent(event("mouseup", { at }));
      plot.dispatchEvent(event("click", { at }));
    },
    move(at) {
      plot.dispatchEvent(event("pointermove", { pointerType: "mouse", at }));
    },
    leave() {
      plot.dispatchEvent(event("pointerleave", { pointerType: "mouse" }));
    },
    key(key, to) {
      range.dispatchEvent(event("keydown", { key }));
      if (to === undefined) return;
      range.value = String(to);
      range.dispatchEvent(event("input"));
    },
    tab() {
      focus(range);
    },
    away() {
      focus(other);
    },
    ring: () => active === range && !attributes.has("data-pressed"),
    window() {
      range.dispatchEvent(event("blur"));
      range.dispatchEvent(event("focus"));
    },
    stop,
  };
}

describe("hasFocus", () => {
  it("tells if an element of a document has the focus", () => {
    const page = fakePage();
    expect(hasFocus(page.range)).toBe(false);
    page.tab();
    expect(hasFocus(page.range)).toBe(true);
    expect(hasFocus(page.plot)).toBe(false);
    page.away();
    expect(hasFocus(page.range)).toBe(false);
  });

  it("tells if an element of a shadow tree has the focus, where the document has the focus on the host", () => {
    const page = fakePage({ shadow: true });
    page.tab();
    expect(page.range.ownerDocument.activeElement).not.toBe(page.range);
    expect(hasFocus(page.range)).toBe(true);
    page.away();
    expect(hasFocus(page.range)).toBe(false);
  });
});

describe("followChoice", () => {
  const pages: [string, FakeOptions][] = [
    ["a document", {}],
    ["a shadow tree", { shadow: true }],
  ];

  describe.each(pages)("in %s", (_name, options) => {
    it("keeps the item of a click", () => {
      const page = fakePage(options);
      page.move(3);
      page.press("mouse", 3);
      expect(page.chosen()).toBe(3);
      expect(hasFocus(page.range)).toBe(true);
      expect(page.changes).toEqual([3]);
    });

    it("keeps the item of a tap", () => {
      const page = fakePage(options);
      page.press("touch", 3);
      expect(page.chosen()).toBe(3);
      expect(hasFocus(page.range)).toBe(true);
      expect(page.changes).toEqual([3]);
    });

    it("goes from the item of one press to the item of the next press", () => {
      const page = fakePage(options);
      page.press("mouse", 3);
      page.press("mouse", 5);
      page.press("touch", 2);
      page.press("touch", 2);
      expect(page.changes).toEqual([3, 5, 2]);
      expect(page.range.value).toBe("2");
    });

    it("continues from the item of a press with the arrow keys", () => {
      const page = fakePage(options);
      page.press("touch", 3);
      page.key("ArrowRight", 4);
      expect(page.chosen()).toBe(4);
      page.press("mouse", 7);
      page.key("ArrowLeft", 6);
      expect(page.changes).toEqual([3, 4, 7, 6]);
    });

    it("keeps the item of a slider with the focus when the mouse leaves the plot", () => {
      const page = fakePage(options);
      page.press("mouse", 3);
      page.leave();
      expect(page.chosen()).toBe(3);
    });

    it("removes the item of the mouse when the mouse leaves a plot with no focus", () => {
      const page = fakePage(options);
      page.move(3);
      expect(page.chosen()).toBe(3);
      expect(hasFocus(page.range)).toBe(false);
      page.leave();
      expect(page.chosen()).toBeUndefined();
    });

    it("removes the choice when the focus goes to a different element", () => {
      const page = fakePage(options);
      page.press("mouse", 3);
      page.away();
      expect(page.chosen()).toBeUndefined();
      expect(page.changes).toEqual([3, undefined]);
    });

    it("removes the choice with the key Escape, and the arrow keys then continue", () => {
      const page = fakePage(options);
      page.press("touch", 3);
      page.key("Escape");
      expect(page.chosen()).toBeUndefined();
      expect(hasFocus(page.range)).toBe(true);
      page.key("ArrowRight", 4);
      expect(page.chosen()).toBe(4);
    });

    it("shows the item of the slider when a keyboard gives the focus to it", () => {
      const page = fakePage(options);
      page.range.value = "6";
      page.tab();
      expect(page.chosen()).toBe(6);
    });

    it.each(["mouse", "touch"] as const)("shows no focus ring after a press of a %s, and shows it after the first key", (pointer) => {
      const page = fakePage(options);
      page.press(pointer, 3);
      expect(hasFocus(page.range)).toBe(true);
      expect(page.ring()).toBe(false);
      page.key("ArrowRight", 4);
      expect(page.ring()).toBe(true);
      page.press(pointer, 5);
      expect(page.ring()).toBe(false);
    });

    it("shows the focus ring when the focus comes with the key Tab, also after a press", () => {
      const page = fakePage(options);
      page.tab();
      expect(page.ring()).toBe(true);
      page.press("mouse", 3);
      page.away();
      page.tab();
      expect(page.ring()).toBe(true);
    });

    it("shows no focus ring when a person comes back to the window after a press", () => {
      const page = fakePage(options);
      page.press("mouse", 3);
      page.window();
      expect(page.ring()).toBe(false);
      page.key("ArrowRight", 4);
      expect(page.ring()).toBe(true);
    });

    it("chooses no item for a press on no item", () => {
      const page = fakePage(options);
      page.press("mouse", undefined);
      expect(page.chosen()).toBeUndefined();
      expect(hasFocus(page.range)).toBe(false);
      expect(page.changes).toEqual([]);
    });

    it("keeps the focus for a press on no item, so the arrow keys continue", () => {
      const page = fakePage(options);
      page.press("touch", 3);
      page.press("touch", undefined);
      expect(page.chosen()).toBeUndefined();
      expect(hasFocus(page.range)).toBe(true);
      page.key("ArrowRight", 4);
      expect(page.changes).toEqual([3, undefined, 4]);
    });

    it("gives no focus to a slider that is disabled", () => {
      const page = fakePage(options);
      page.range.disabled = true;
      page.press("mouse", 3);
      expect(page.chosen()).toBe(3);
      expect(hasFocus(page.range)).toBe(false);
      page.leave();
      expect(page.chosen()).toBeUndefined();
    });

    it("removes its listeners with the function that it gives", () => {
      const page = fakePage(options);
      page.stop();
      page.move(3);
      page.press("mouse", 3);
      page.tab();
      page.key("ArrowRight", 4);
      expect(page.changes).toEqual([]);
    });

    // This case shows that the page of the test has the fault of a browser: a chart with no `mousedown` listener loses its item.
    it.each(["mouse", "touch"] as const)("loses the item of a press of a %s when the chart does not get mousedown", (pointer) => {
      const page = fakePage({ ...options, deaf: true });
      page.press(pointer, 3);
      expect(page.chosen()).toBeUndefined();
      expect(page.changes).toEqual([3, undefined]);
    });
  });

  // The class of the fault: an action in the plot takes the focus from the slider, and the loss of the focus removes the item.
  it("keeps an item and the focus through each sequence of actions in the plot", () => {
    const anyItem = fc.integer({ min: 0, max: 20 });
    const anyPointer = fc.constantFrom<Pointer>("mouse", "touch");
    const anyAction = fc.oneof(
      fc.record({ kind: fc.constant("press" as const), pointer: anyPointer, at: anyItem }),
      fc.record({ kind: fc.constant("move" as const), at: anyItem }),
      fc.record({ kind: fc.constant("key" as const), at: anyItem }),
      fc.record({ kind: fc.constant("leave" as const) }),
    );
    fc.assert(
      fc.property(fc.boolean(), anyPointer, anyItem, fc.array(anyAction, { maxLength: 30 }), (shadow, pointer, first, actions) => {
        const page = fakePage({ shadow });
        page.press(pointer, first);
        let item = first;
        for (const action of actions) {
          if (action.kind === "press") page.press(action.pointer, action.at);
          else if (action.kind === "move") page.move(action.at);
          else if (action.kind === "key") page.key("ArrowRight", action.at);
          else page.leave();
          if (action.kind !== "leave") item = action.at;
          expect(page.chosen()).toBe(item);
          expect(hasFocus(page.range)).toBe(true);
        }
        expect(page.changes).not.toContain(undefined);
      }),
    );
  });
});

describe("the focus ring in the style sheet", () => {
  it("has no ring for a slider with the focus of a press", () => {
    const styles = readFileSync(new URL("../../styles/charts.css", import.meta.url), "utf8");
    const rules = styles.match(/\.visuals-(?:bars|fan|flow|lanes|line|queue|ranges|timeline)-(?:range|start|end):focus-visible[^ ]*/g) ?? [];
    expect(rules.length).toBeGreaterThanOrEqual(10);
    expect(rules.filter((rule) => !rule.endsWith(":not([data-pressed])"))).toEqual([]);
  });
});

describe("the focus in the charts", () => {
  // A view that moves or reads the focus with its own code does not have the rules that the tests of this file hold.
  it("moves and reads the focus in dom.ts only", () => {
    const folder = new URL("./", import.meta.url);
    const sources = readdirSync(folder).filter((name) => name.endsWith(".ts") && !name.endsWith(".test.ts"));
    expect(sources).toContain("fan-view.ts");
    expect(sources).toContain("lanes-view.ts");
    const withFocus = sources.filter((name) => /\.focus\(|\.blur\(|activeElement/.test(readFileSync(new URL(name, folder), "utf8")));
    expect(withFocus).toEqual(["dom.ts"]);
  });
});

describe("the focus ring of the style sheet", () => {
  it("does not show after a press, in each chart that uses followChoice", () => {
    const folder = new URL("./", import.meta.url);
    const views = readdirSync(folder).filter((file) => file.endsWith("-view.ts") && readFileSync(new URL(file, folder), "utf8").includes("followChoice("));
    const styles = readFileSync(new URL("../../styles/charts.css", import.meta.url), "utf8");
    expect(views).toContain("dots-view.ts");
    for (const view of views) {
      const name = `.visuals-${view.replace("-view.ts", "")}-range:focus-visible`;
      const rules = styles.split(name).slice(1);
      expect([view, rules.length > 0]).toEqual([view, true]);
      expect([view, rules.filter((rule) => !rule.startsWith(":not([data-pressed])"))]).toEqual([view, []]);
    }
  });
});
