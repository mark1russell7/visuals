import { seedOf } from "@mark1russell7/rigor-generators";
import fc from "fast-check";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { append, attrText, COMPONENT_ATTRIBUTE, el, h, isDarkPage, mounted, PRESS_MEASURE, pressReady, s, setAttrs, SVG_NS, SVG_TAGS, THEME_KEY, themeButton, treeNode, watchTheme, whenNear, type DomTree, type Kid } from "../dom.ts";

/** An element with the members that the builder uses. */
class FakeNode extends EventTarget {
  readonly kids: unknown[] = [];
  readonly attrs = new Map<string, string>();
  readonly listeners = new Map<string, unknown[]>();
  readonly style: Record<string, string> = {};
  textContent = "";
  innerHTML = "";
  id = "";
  clicks = 0;
  readonly tag: string;
  readonly ns: string | null;
  constructor(tag: string, ns: string | null = null) {
    super();
    this.tag = tag;
    this.ns = ns;
  }
  setAttribute(name: string, value: string): void {
    this.attrs.set(name, value);
  }
  getAttribute(name: string): string | null {
    return this.attrs.get(name) ?? null;
  }
  removeAttribute(name: string): void {
    this.attrs.delete(name);
  }
  append(...kids: unknown[]): void {
    this.kids.push(...kids);
  }
  override addEventListener(type: string, run: EventListener): void {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), run]);
    super.addEventListener(type, run);
  }
  click(): void {
    this.clicks++;
    this.dispatchEvent(new Event("click"));
  }
}

const fake = (node: unknown): FakeNode => node as FakeNode;
const asNode = (node: FakeNode): Element & HTMLElement => node as unknown as Element & HTMLElement;
const root = { dataset: {} as Record<string, string> };

beforeEach(() => {
  root.dataset = {};
  vi.stubGlobal("document", {
    documentElement: root,
    createElement: (tag: string) => new FakeNode(tag),
    createElementNS: (ns: string, tag: string) => new FakeNode(tag, ns),
    createTextNode: (text: string) => ({ text }),
  });
});
afterEach(() => vi.unstubAllGlobals());

describe("the attributes", () => {
  it("leaves out null, undefined and false, and gives true as an empty attribute, or as the text true for ARIA", () => {
    expect([null, undefined, false, true, 0, ""].map((value) => attrText("hidden", value))).toEqual([null, null, null, "", "0", ""]);
    expect([attrText("aria-hidden", true), attrText("draggable", true), attrText("aria-selected", "false")]).toEqual(["true", "true", "false"]);
  });

  it("sets text, HTML, listeners, a style object and the other attributes", () => {
    const go = (): void => undefined;
    const node = fake(h("div", { text: "Hi", class: "x", hidden: true, open: false, "aria-busy": true, on: { click: go }, style: { color: "red" }, "data-n": 3 }));
    expect(node.textContent).toBe("Hi");
    expect(Object.fromEntries(node.attrs)).toEqual({ class: "x", hidden: "", "aria-busy": "true", "data-n": "3" });
    expect(node.listeners.get("click")).toEqual([go]);
    expect(node.style).toEqual({ color: "red" });
    expect(fake(h("p", { html: "<b>b</b>" })).innerHTML).toBe("<b>b</b>");
  });

  it("sets a custom property of a style through setProperty, because a browser drops its assignment with no error", () => {
    const set: [string, string][] = [];
    const style: Record<string, unknown> = { setProperty: (name: string, value: string) => void set.push([name, value]) };
    setAttrs({ style } as unknown as Element, { style: { "--rows": 3, color: "red", width: null } });
    expect(set).toEqual([["--rows", "3"]]);
    expect([style["color"], "--rows" in style, "width" in style]).toEqual(["red", false, false]);
    expect(fake(h("span", { style: "left:3%" })).attrs.get("style")).toBe("left:3%");
  });

  it("adds a listener for a key on<event> with a function, and keeps a different value as an attribute", () => {
    const go = (): void => undefined;
    const node = fake(h("details", { ontoggle: go, onclick: go, one: "crash", only: 3 }));
    expect([...node.listeners.keys()]).toEqual(["toggle", "click"]);
    expect(Object.fromEntries(node.attrs)).toEqual({ one: "crash", only: "3" });
    expect(fake(h("b", { on: { click: "go()" } })).listeners.size).toBe(0);
  });
});

describe("the children", () => {
  it("flattens the lists, skips null, undefined and false, and gives a number as text", () => {
    const kid = new FakeNode("i");
    expect(fake(h("p", null, "a", null, [1, [false, asNode(kid)]], undefined, 0)).kids).toEqual(["a", "1", kid, "0"]);
    const list = new FakeNode("ul");
    append(asNode(list), [["x"], "y"]);
    expect(list.kids).toEqual(["x", "y"]);
  });

  it("gives each list the children of its flat list", () => {
    const { kid } = fc.letrec<{ kid: Kid }>((tie) => ({ kid: fc.oneof({ maxDepth: 4 }, fc.string(), fc.integer(), fc.constantFrom(null, undefined, false as const), fc.array(tie("kid"), { maxLength: 4 })) }));
    fc.assert(
      fc.property(fc.array(kid, { maxLength: 5 }), (kids) => {
        const flat = (kids as unknown[]).flat(Number.POSITIVE_INFINITY).filter((each) => each !== null && each !== undefined && each !== false);
        expect(fake(h("p", null, ...kids)).kids).toEqual(flat.map(String));
      }),
      { seed: seedOf("visuals/dom"), numRuns: 200 },
    );
  });
});

describe("the builders", () => {
  it("h makes HTML, s makes SVG, and el makes SVG only for a tag of SVG_TAGS", () => {
    expect([fake(h("text")).ns, fake(s("a")).ns]).toEqual([null, SVG_NS]);
    for (const tag of SVG_TAGS) expect(fake(el(tag)).ns, tag).toBe(SVG_NS);
    for (const tag of ["div", "a", "title", "style", "script"]) expect(fake(el(tag)).ns, tag).toBeNull();
  });

  it("makes a tree: each part of a picture is SVG, and a page can change the tag of the other parts", () => {
    const tree: DomTree = { tag: "h2", attrs: { id: "top" }, kids: ["Jobs", { tag: "svg", attrs: {}, kids: [{ tag: "a", attrs: { href: "#x" }, kids: [] }] }, { tag: "a", attrs: {}, kids: [] }] };
    const top = fake(treeNode(tree, (tag) => (tag === "h2" ? "h3" : tag)));
    const [text, picture, link] = top.kids as [object, FakeNode, FakeNode];
    expect([top.tag, top.attrs.get("id"), text]).toEqual(["h3", "top", { text: "Jobs" }]);
    expect([picture.ns, fake(picture.kids[0]).ns, link.ns]).toEqual([SVG_NS, SVG_NS, null]);
  });

  it("marks the root of a component, and keeps a part that draws nothing", () => {
    const part = asNode(new FakeNode("div"));
    expect(mounted("charts.table", part)).toBe(part);
    expect(part.getAttribute(COMPONENT_ATTRIBUTE)).toBe("charts.table");
    expect(mounted("charts.table", null)).toBeNull();
  });
});

describe("the early click", () => {
  const button = (press?: string): FakeNode => {
    const made = new FakeNode("button");
    made.id = "save";
    if (press !== undefined) made.attrs.set("data-press", press);
    made.attrs.set("aria-busy", "true");
    return made;
  };

  it("operates an early click one time, and measures its wait", () => {
    performance.clearMeasures(PRESS_MEASURE);
    const early = button("1");
    expect([pressReady(asNode(early)), pressReady(asNode(early)), early.clicks, early.attrs.size]).toEqual([true, false, 1, 0]);
    const measures = performance.getEntriesByName(PRESS_MEASURE) as PerformanceMeasure[];
    expect(measures.map(({ startTime, detail }) => [startTime, detail as unknown])).toEqual([[1, { button: "save" }]]);
  });

  it("does not click a button that had no early click", () => {
    const quiet = button("");
    expect([pressReady(asNode(quiet)), quiet.clicks, quiet.attrs.size]).toEqual([false, 0, 0]);
  });

  it("operates an early click with a time that it cannot read, with no measure", () => {
    performance.clearMeasures(PRESS_MEASURE);
    const odd = button("soon");
    expect([pressReady(asNode(odd)), odd.clicks, performance.getEntriesByName(PRESS_MEASURE).length]).toEqual([true, 1, 0]);
  });
});

describe("the start near the screen", () => {
  /** This function gives the page an observer that a test operates. */
  function observer(): { readonly seen: Element[]; readonly margins: unknown[]; enter(isIntersecting: boolean): void } {
    const seen: Element[] = [];
    const margins: unknown[] = [];
    let tell: (entries: { isIntersecting: boolean }[]) => void = () => undefined;
    vi.stubGlobal("IntersectionObserver", class {
      constructor(run: typeof tell, options: { rootMargin: string }) {
        tell = run;
        margins.push(options.rootMargin);
      }
      observe(element: Element): void {
        seen.push(element);
      }
      disconnect(): void {
        seen.length = 0;
      }
    });
    return { seen, margins, enter: (isIntersecting) => (seen.length > 0 ? tell([{ isIntersecting }]) : undefined) };
  }
  const part = asNode(new FakeNode("div"));

  it("starts one time, when the element comes near the screen", () => {
    const { margins, enter } = observer();
    const start = vi.fn();
    whenNear(part, start);
    enter(false);
    expect(start).not.toHaveBeenCalled();
    enter(true);
    enter(true);
    expect(start).toHaveBeenCalledTimes(1);
    expect(margins).toEqual(["600px 0px"]);
  });

  it("does not start after its signal ends, also when the signal ended before the call", () => {
    const { seen, enter } = observer();
    const start = vi.fn();
    const end = new AbortController();
    whenNear(part, start, end.signal);
    expect(seen).toEqual([part]);
    end.abort();
    enter(true);
    whenNear(part, start, end.signal);
    expect([seen, start.mock.calls]).toEqual([[], []]);
  });

  it("starts at once in a browser with no observer", () => {
    vi.stubGlobal("IntersectionObserver", undefined);
    const start = vi.fn();
    whenNear(part, start);
    expect(start).toHaveBeenCalledTimes(1);
  });
});

describe("isDarkPage", () => {
  /** This function gives the document of a frame with its own theme and its own system. */
  const frame = (theme: string | undefined, systemDark: boolean): Document =>
    ({ documentElement: { dataset: theme === undefined ? {} : { theme } }, defaultView: { matchMedia: () => ({ matches: systemDark }) } }) as unknown as Document;

  it.each([true, false])("reads the page that it gets, and not the page of the code (dark: %s)", (dark) => {
    root.dataset = { theme: dark ? "light" : "dark" };
    vi.stubGlobal("matchMedia", () => ({ matches: !dark }));
    expect(isDarkPage()).toBe(!dark);
    expect(isDarkPage(frame(dark ? "dark" : "light", !dark))).toBe(dark);
    expect(isDarkPage(frame(undefined, dark))).toBe(dark);
    // A document with no window uses the system of the code.
    expect(isDarkPage({ documentElement: { dataset: {} }, defaultView: null } as unknown as Document)).toBe(!dark);
  });
});

describe("the theme button", () => {
  const given = new Map<string, string>();
  /** This function gives the page a storage and a theme of the system. */
  const page = (stored: Record<string, string>, systemDark: boolean): void => {
    root.dataset = {};
    given.clear();
    for (const [key, value] of Object.entries(stored)) given.set(key, value);
    vi.stubGlobal("matchMedia", () => ({ matches: systemDark }));
    vi.stubGlobal("localStorage", { getItem: (key: string) => given.get(key) ?? null, setItem: (key: string, value: string) => void given.set(key, value) });
  };
  const shown = (button: FakeNode): unknown[] => [button.textContent, button.attrs.get("aria-pressed"), root.dataset["theme"]];

  it("follows the system with no choice, and a press changes the root, the storage and the words", () => {
    page({}, true);
    const themes: string[] = [];
    const button = fake(themeButton({ class: "quiet", onChange: (theme) => themes.push(theme) }));
    expect([button.attrs.get("class"), button.attrs.get("type")]).toEqual(["quiet", "button"]);
    expect(shown(button)).toEqual(["Light mode", "true", undefined]);
    button.click();
    expect([...shown(button), given.get(THEME_KEY)]).toEqual(["Dark mode", "false", "light", "light"]);
    button.click();
    expect([...shown(button), given.get(THEME_KEY)]).toEqual(["Light mode", "true", "dark", "dark"]);
    expect(themes).toEqual(["light", "dark"]);
  });

  it("takes the stored theme before the theme of the system, and drops a stored value that is not a theme", () => {
    page({ [THEME_KEY]: "light" }, true);
    expect(shown(fake(themeButton()))).toEqual(["Dark mode", "false", "light"]);
    page({ [THEME_KEY]: "blue" }, false);
    const button = fake(themeButton());
    expect(shown(button)).toEqual(["Dark mode", "false", undefined]);
    expect(button.attrs.has("class")).toBe(false);
  });

  it("uses the key and the words of the page", () => {
    page({ mine: "dark" }, false);
    const button = fake(themeButton({ key: "mine", words: { light: "Hell", dark: "Dunkel" } }));
    expect(shown(button)).toEqual(["Hell", "true", "dark"]);
    button.click();
    expect([...shown(button), [...given]]).toEqual(["Dunkel", "false", "light", [["mine", "light"]]]);
  });

  it("works with a storage that throws", () => {
    page({}, false);
    const refuse = (): never => {
      throw new Error("The storage is refused.");
    };
    vi.stubGlobal("localStorage", { getItem: refuse, setItem: refuse });
    const button = fake(themeButton());
    button.click();
    expect(shown(button)).toEqual(["Light mode", "true", "dark"]);
  });
});

describe("the watch of the theme", () => {
  it("runs at a change of the system and of the root, and at no change after its end", () => {
    const media = new EventTarget();
    const watches = new Set<() => void>();
    vi.stubGlobal("MutationObserver", class {
      readonly run: () => void;
      constructor(run: () => void) {
        this.run = run;
      }
      observe(_root: unknown, { attributeFilter }: { attributeFilter: string[] }): void {
        if (attributeFilter.includes("data-theme")) watches.add(this.run);
      }
      disconnect(): void {
        watches.delete(this.run);
      }
    });
    const run = vi.fn();
    const stop = watchTheme({ documentElement: {}, defaultView: { matchMedia: () => media } } as unknown as Document, run);
    const change = (): void => {
      media.dispatchEvent(new Event("change"));
      for (const watch of watches) watch();
    };
    change();
    expect(run).toHaveBeenCalledTimes(2);
    stop();
    change();
    expect(run).toHaveBeenCalledTimes(2);
  });
});
