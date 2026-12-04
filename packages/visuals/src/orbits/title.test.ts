import { describe, expect, it } from "vitest";
import { startTitle, type TitleTheme } from "./title.ts";

const theme: TitleTheme = { face: "#101820", ink: "#ffffff", rim: "#c0a060", cap: "#203040" };

/** This function makes a container of a page with no WebGL 2, and a surface. Each of them counts what the title does to it. */
function page(): { readonly container: HTMLElement; readonly surface: HTMLElement; readonly asked: string[]; readonly added: unknown[]; readonly listened: string[]; readonly style: { touchAction: string } } {
  const asked: string[] = [];
  const added: unknown[] = [];
  const listened: string[] = [];
  const style = { touchAction: "auto" };
  const canvas = {
    getContext: (kind: string): null => {
      asked.push(kind);
      return null;
    },
  };
  const ownerDocument = { createElement: (tag: string): unknown => (tag === "canvas" ? canvas : undefined), addEventListener: (type: string): void => void listened.push(type) };
  const container = { ownerDocument, append: (...nodes: unknown[]): void => void added.push(...nodes) } as unknown as HTMLElement;
  const surface = { ownerDocument, style, addEventListener: (type: string): void => void listened.push(type) } as unknown as HTMLElement;
  return { container, surface, asked, added, listened, style };
}

describe("startTitle", () => {
  it("gives undefined for a browser with no WebGL 2, and adds nothing to the page", () => {
    const { container, surface, asked, added, listened, style } = page();
    const rolled: number[] = [];

    const title = startTitle(container, { words: ["one", "two"], theme, surface, onRoll: (index) => void rolled.push(index) });

    expect(title).toBeUndefined();
    expect(asked).toEqual(["webgl2"]);
    expect(added).toEqual([]);
    // The surface keeps its touch action and gets no listener: the page shows its words as text.
    expect(listened).toEqual([]);
    expect(style.touchAction).toBe("auto");
    expect(rolled).toEqual([]);
  });

  it("throws a RangeError for a list with no word, before it asks the page for a canvas", () => {
    const { container, asked, added } = page();
    expect(() => startTitle(container, { words: [], theme })).toThrow(RangeError);
    expect(asked).toEqual([]);
    expect(added).toEqual([]);
  });
});
