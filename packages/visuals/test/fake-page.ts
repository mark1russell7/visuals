// The fake page of the tests of the views. No entry of the package imports this file.

/** An element of a page for a test. It has no layout: each element has the width of its page and one fixed height. */
export class FakeElement extends EventTarget {
  readonly attributes: Map<string, string> = new Map();
  children: (FakeElement | string)[] = [];
  parent: FakeElement | undefined;
  value = "0";
  max = "";
  disabled = false;
  hidden = false;
  className = "";
  /** The style that a view sets through the object model, for example the transform of an overlay. */
  readonly style: Record<string, unknown> = {};
  /** The classes of the element. Only the parts that the views use are here. */
  readonly classList = {
    add: (name: string): void => {
      this.setAttribute("class", [this.getAttribute("class") ?? this.className, name].filter((part) => part !== "").join(" "));
    },
    toggle: (name: string, on: boolean): void => {
      const names = (this.getAttribute("class") ?? this.className).split(" ").filter((part) => part !== "" && part !== name);
      this.setAttribute("class", [...names, ...(on ? [name] : [])].join(" "));
    },
  };
  readonly clientWidth: number;
  readonly clientHeight = 320;
  readonly ownerDocument: object;
  constructor(page: object, width: number) {
    super();
    this.clientWidth = width;
    this.ownerDocument = page;
  }
  get textContent(): string {
    return this.children.map((child) => (typeof child === "string" ? child : child.textContent)).join("");
  }
  set textContent(text: string) {
    this.replaceChildren(...(text === "" ? [] : [text]));
  }
  append(...items: (FakeElement | string)[]): void {
    for (const item of items) if (typeof item !== "string") item.parent = this;
    this.children.push(...items);
  }
  replaceChildren(...items: (FakeElement | string)[]): void {
    this.children = [];
    this.append(...items);
  }
  remove(): void {
    if (this.parent !== undefined) this.parent.children = this.parent.children.filter((child) => child !== this);
  }
  setAttribute(name: string, value: string): void {
    this.attributes.set(name, value);
  }
  getAttribute(name: string): string | null {
    return this.attributes.get(name) ?? null;
  }
  hasAttribute(name: string): boolean {
    return this.attributes.has(name);
  }
  removeAttribute(name: string): void {
    this.attributes.delete(name);
  }
  toggleAttribute(name: string, on: boolean): void {
    if (on) this.attributes.set(name, "");
    else this.attributes.delete(name);
  }
  getBoundingClientRect(): { readonly left: number; readonly top: number } {
    return { left: 0, top: 0 };
  }
  getRootNode(): object {
    return this.ownerDocument;
  }
  /** This function gives the focus to the element, as a browser does: the page has it as `activeElement`. */
  focus(): void {
    Object.assign(this.ownerDocument, { activeElement: this });
    this.dispatchEvent(new Event("focus"));
  }
  /** This function does a click of a program, as a browser does for an HTML element. */
  click(): void {
    this.dispatchEvent(new Event("click"));
  }
  /** This function gives each element below this element that has a class. */
  all(name: string): FakeElement[] {
    const below = this.children.filter((child): child is FakeElement => typeof child !== "string");
    return below.flatMap((child) => [...((child.getAttribute("class") ?? child.className).split(" ").includes(name) ? [child] : []), ...child.all(name)]);
  }
}

/** This function makes a page with one host element. Each element of the page has the width `width`, in CSS pixels. */
export function fakeHost(width = 480): FakeElement {
  const page: object = { createElement: () => new FakeElement(page, width), createElementNS: () => new FakeElement(page, width), activeElement: null, defaultView: null };
  return new FakeElement(page, width);
}
