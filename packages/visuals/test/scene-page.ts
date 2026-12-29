// The fake page of the tests of the scenes: a page with a WebGL 2 context, frames, observers and a count of the listeners. No entry of the package imports this file.
import { FakeElement } from "./fake-page.ts";

/** The options of a fake page. */
export interface ScenePageOptions {
  /** With `false`, each canvas gives no WebGL 2 context. */
  readonly webgl?: boolean;
  /** With `false`, each canvas gives no 2D context. */
  readonly flat?: boolean;
  readonly width?: number;
}

type Listener = Parameters<EventTarget["addEventListener"]>[1];

/** The active listeners of a page, by target. */
class Listeners {
  readonly list: { readonly target: object; readonly type: string; readonly listener: Listener }[] = [];
  add(target: object, type: string, listener: Listener, signal: AbortSignal | undefined): void {
    if (signal?.aborted === true || this.list.some((one) => one.target === target && one.type === type && one.listener === listener)) return;
    this.list.push({ target, type, listener });
    signal?.addEventListener("abort", () => this.remove(target, type, listener));
  }
  remove(target: object, type: string, listener: Listener): void {
    const at = this.list.findIndex((one) => one.target === target && one.type === type && one.listener === listener);
    if (at >= 0) this.list.splice(at, 1);
  }
}

/** This function gives an event target whose listeners go to a list. */
function watched<T extends EventTarget>(target: T, listeners: Listeners): T {
  const add = target.addEventListener.bind(target);
  const remove = target.removeEventListener.bind(target);
  return Object.assign(target, {
    addEventListener(type: string, listener: Listener, options?: AddEventListenerOptions | boolean): void {
      listeners.add(target, type, listener, typeof options === "object" ? options.signal : undefined);
      add(type, listener, options);
    },
    removeEventListener(type: string, listener: Listener, options?: EventListenerOptions | boolean): void {
      listeners.remove(target, type, listener);
      remove(type, listener, options);
    },
  });
}

/** This function makes a WebGL 2 context with no picture. Each constant has its own number, and each `create` call gives an object. */
function fakeWebgl(canvas: object, lost: () => void): object {
  const numbers = new Map<string, number>();
  const constantOf = (name: string): number => {
    if (!numbers.has(name)) numbers.set(name, 0x10000 + numbers.size);
    return numbers.get(name)!;
  };
  const known: Record<string, unknown> = {
    canvas,
    drawingBufferWidth: 300,
    drawingBufferHeight: 150,
    drawingBufferColorSpace: "srgb",
    getContextAttributes: () => ({ alpha: true, antialias: true, depth: true, stencil: false, premultipliedAlpha: true }),
    getExtension: (name: string) => (name === "WEBGL_lose_context" ? { loseContext: lost, restoreContext: () => undefined } : {}),
    getSupportedExtensions: () => [],
    getParameter: (name: number) => (name === constantOf("VERSION") ? "WebGL 2.0" : name === constantOf("SHADING_LANGUAGE_VERSION") ? "WebGL GLSL ES 3.00" : name === constantOf("SCISSOR_BOX") || name === constantOf("VIEWPORT") ? new Int32Array([0, 0, 300, 150]) : 4096),
    getShaderPrecisionFormat: () => ({ precision: 23, rangeMin: 127, rangeMax: 127 }),
    getProgramParameter: (_program: object, name: number) => (name === constantOf("ACTIVE_UNIFORMS") || name === constantOf("ACTIVE_ATTRIBUTES") ? 0 : true),
    getShaderParameter: () => true,
    getProgramInfoLog: () => "",
    getShaderInfoLog: () => "",
    getShaderSource: () => "",
    getError: () => 0,
    isContextLost: () => false,
  };
  return new Proxy(known, {
    get(target, name): unknown {
      if (typeof name !== "string") return undefined;
      if (name in target) return target[name];
      if (/^[A-Z][A-Z0-9_]*$/.test(name)) return constantOf(name);
      if (name.startsWith("create")) return () => ({});
      return () => undefined;
    },
  });
}

/** An element of a page of a scene: it has a style, a shadow root, a size that a hidden parent takes away, and a canvas has its contexts. */
class SceneElement extends FakeElement {
  override readonly style: Record<string, unknown> = { setProperty: (): undefined => undefined };
  readonly dataset: Record<string, string> = {};
  readonly tag: string;
  readonly page: ScenePage;
  type = "";
  min = "";
  step = "";
  open = false;
  tabIndex = -1;
  width = 300;
  height = 150;
  shadow: SceneElement | undefined;
  adoptedStyleSheets: object[] = [];
  readonly offsetWidth = 40;
  readonly offsetHeight = 16;
  constructor(page: ScenePage, tag: string) {
    super(page.document, page.width);
    this.page = page;
    this.tag = tag;
    Object.assign(this.classList, {
      toggle: (name: string, on: boolean): void => this.setAttribute("class", [...(this.getAttribute("class") ?? this.className).split(" ").filter((one) => one !== name && one !== ""), ...(on ? [name] : [])].join(" ")),
      contains: (name: string): boolean => (this.getAttribute("class") ?? this.className).split(" ").includes(name),
      remove: (name: string): void => this.setAttribute("class", (this.getAttribute("class") ?? this.className).split(" ").filter((one) => one !== name).join(" ")),
    });
    watched(this, page.listeners);
  }
  get parentElement(): FakeElement | undefined {
    return this.parent;
  }
  get firstChild(): unknown {
    return this.children[0] ?? null;
  }
  get isConnected(): boolean {
    let at: FakeElement | undefined = this;
    while (at?.parent !== undefined) at = at.parent;
    return at === this.page.host;
  }
  contains(other: unknown): boolean {
    let at = other as FakeElement | undefined;
    while (at !== undefined && at !== null) {
      if (at === this) return true;
      at = at.parent;
    }
    return false;
  }
  appendChild(child: FakeElement): FakeElement {
    this.append(child);
    return child;
  }
  removeChild(child: FakeElement): void {
    child.remove();
  }
  override getRootNode(): object {
    return this.page.document;
  }
  override getBoundingClientRect(): { readonly left: number; readonly top: number; readonly width: number; readonly height: number } {
    return { left: 0, top: 0, width: this.clientWidth, height: this.clientHeight };
  }
  attachShadow(): SceneElement {
    this.shadow = new SceneElement(this.page, "#shadow-root");
    return this.shadow;
  }
  setPointerCapture(): void {
    // A test has no pointer.
  }
  releasePointerCapture(): void {
    // A test has no pointer.
  }
  blur(): void {
    this.dispatchEvent(new Event("blur"));
  }
  getContext(kind: string): object | null {
    if (kind === "webgl2") {
      if (!this.page.webgl) return null;
      this.page.contexts.push(this);
      return fakeWebgl(this, () => this.page.released.push(this));
    }
    if (kind !== "2d" || !this.page.flat) return null;
    return new Proxy({ measureText: (text: string) => ({ width: text.length * 7 }) } as Record<string, unknown>, {
      get: (target, name) => (typeof name === "string" && name in target ? target[name] : (): undefined => undefined),
      set: () => true,
    });
  }
}

/** A page for the test of a scene. */
export class ScenePage {
  readonly listeners: Listeners = new Listeners();
  readonly webgl: boolean;
  readonly flat: boolean;
  readonly width: number;
  /** Each canvas that gave a WebGL context, and each canvas whose context went back to the browser. */
  readonly contexts: SceneElement[] = [];
  readonly released: SceneElement[] = [];
  readonly document: object;
  /** The window of the page. */
  readonly view: object;
  readonly host: SceneElement;
  /** The active observers of the size and of the screen. */
  readonly observers: Set<object> = new Set();
  readonly #sizes = new Map<object, () => void>();
  scheme: "light" | "dark" = "light";
  now = 0;
  #frames = new Map<number, (now: number) => void>();
  #timers = new Map<number, () => void>();
  #ids = 0;
  #screens = new Map<object, { readonly target: object; readonly report: (entries: readonly { readonly isIntersecting: boolean }[]) => void }>();
  /** The globals that a test puts in place with `vi.stubGlobal`. */
  readonly globals: Readonly<Record<string, unknown>>;

  constructor(options: ScenePageOptions = {}) {
    this.webgl = options.webgl ?? true;
    this.flat = options.flat ?? true;
    this.width = options.width ?? 640;
    const page = this;
    const requestAnimationFrame = (step: (now: number) => void): number => {
      page.#frames.set((page.#ids += 1), step);
      return page.#ids;
    };
    const cancelAnimationFrame = (id: number): void => void page.#frames.delete(id);
    class ResizeObserver {
      readonly report: () => void;
      constructor(report: () => void) {
        this.report = report;
      }
      observe(): void {
        page.observers.add(this);
        page.#sizes.set(this, this.report);
      }
      disconnect(): void {
        page.observers.delete(this);
        page.#sizes.delete(this);
      }
      unobserve(): void {
        page.observers.delete(this);
      }
    }
    class IntersectionObserver {
      readonly report: (entries: readonly { readonly isIntersecting: boolean }[]) => void;
      constructor(report: (entries: readonly { readonly isIntersecting: boolean }[]) => void) {
        this.report = report;
      }
      observe(target: object): void {
        page.observers.add(this);
        page.#screens.set(this, { target, report: this.report });
      }
      disconnect(): void {
        page.observers.delete(this);
        page.#screens.delete(this);
      }
    }
    class CSSStyleSheet {
      text = "";
      replaceSync(text: string): void {
        this.text = text;
      }
    }
    class DOMParser {
      parseFromString(svg: string): object {
        const root = new SceneElement(page, "svg");
        const styles = [...svg.matchAll(/<style>([\s\S]*?)<\/style>/g)].map((match) => ({ textContent: match[1], remove: (): undefined => undefined }));
        root.textContent = svg.replace(/<style>[\s\S]*?<\/style>/g, "");
        return { documentElement: Object.assign(root, { querySelectorAll: () => styles }) };
      }
    }
    const matchMedia = (): object => ({ matches: false, addEventListener: () => undefined, removeEventListener: () => undefined });
    const view = Object.assign(watched(new EventTarget(), this.listeners), {
      performance: { now: () => page.now },
      requestAnimationFrame,
      cancelAnimationFrame,
      setTimeout: (step: () => void): number => {
        page.#timers.set((page.#ids += 1), step);
        return page.#ids;
      },
      clearTimeout: (id: number): void => void page.#timers.delete(id),
      ResizeObserver,
      IntersectionObserver,
      CSSStyleSheet,
      DOMParser,
      matchMedia,
      getComputedStyle: () => ({ outlineColor: page.scheme === "dark" ? "rgb(255, 255, 255)" : "rgb(0, 0, 0)" }),
    });
    this.view = view;
    const make = (tag: string): SceneElement => new SceneElement(page, tag);
    this.document = watched(new EventTarget(), this.listeners);
    Object.assign(this.document, { createElement: make, createElementNS: (_space: string, tag: string) => make(tag), importNode: (node: object) => node, activeElement: null, hidden: false, defaultView: view, adoptedStyleSheets: [] });
    Object.assign(view, { document: this.document });
    this.host = make("div");
    this.globals = { requestAnimationFrame, cancelAnimationFrame, ResizeObserver, IntersectionObserver, matchMedia, devicePixelRatio: 1, document: this.document, self: globalThis };
  }

  /** The count of the frames that wait. */
  get waits(): number {
    return this.#frames.size;
  }
  /** The count of the timers that wait. */
  get timers(): number {
    return this.#timers.size;
  }
  /** This function makes the frames that wait, some times. Each frame has 16 ms. */
  frame(times = 1): void {
    for (let at = 0; at < times; at += 1) {
      this.now += 16;
      const steps = [...this.#frames.values()];
      this.#frames.clear();
      for (const step of steps) step(this.now);
    }
  }
  /** This function starts the timers that wait, after a time in milliseconds. */
  timer(after: number): void {
    this.now += after;
    const steps = [...this.#timers.values()];
    this.#timers.clear();
    for (const step of steps) step();
  }
  /** This function puts each watched element on the screen or off the screen. */
  screen(on: boolean): void {
    for (const { report } of [...this.#screens.values()]) report([{ isIntersecting: on }]);
  }
  /** This function gives the host a new width, and tells each observer of the size. */
  resize(width: number): void {
    this.host.clientWidth = width;
    for (const report of [...this.#sizes.values()]) report();
  }
  /** The first element with a class below the host. */
  find(name: string): SceneElement {
    const [found] = this.host.all(name);
    if (found === undefined) throw new Error(`The page has no element with the class ${name}.`);
    return found as SceneElement;
  }
  /** The text of the style sheets of the page. */
  get styles(): readonly string[] {
    return (this.document as { readonly adoptedStyleSheets: readonly { readonly text: string }[] }).adoptedStyleSheets.map(({ text }) => text);
  }
}
