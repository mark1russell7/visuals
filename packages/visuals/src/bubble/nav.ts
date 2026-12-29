import type { SceneBubble } from "./model.ts";
import type { BubbleTrail } from "./trail.ts";

/** What the line of a trail shows. */
export interface TrailLine {
  /** The name of each level, from the first scene to the open scene. */
  readonly names: readonly string[];
  readonly trail: BubbleTrail;
  /** The bubbles of the open scene. */
  readonly bubbles: readonly SceneBubble[];
}

/** The line of the open bubbles, with a button for each level and a button for each bubble of the open scene. */
export interface TrailNav {
  readonly element: HTMLElement;
  write(line: TrailLine): void;
}

/**
 * This function makes the line of a trail. A person with a keyboard or a screen reader reaches each level and each bubble with it.
 * The elements have the classes `bubble-trail`, `bubble-levels` and `bubble-list`, and no style of their own.
 */
export function createTrailNav(document: Document, label: string, go: (trail: BubbleTrail) => void): TrailNav {
  const element = document.createElement("nav");
  element.className = "bubble-trail";
  element.setAttribute("aria-label", label);
  const levels = document.createElement("ol");
  levels.className = "bubble-levels";
  const list = document.createElement("ul");
  list.className = "bubble-list";
  element.append(levels, list);
  const item = (child: HTMLElement): HTMLElement => {
    const made = document.createElement("li");
    made.append(child);
    return made;
  };
  const button = (text: string, to: BubbleTrail): HTMLButtonElement => {
    const made = document.createElement("button");
    made.type = "button";
    made.textContent = text;
    made.addEventListener("click", () => go(to));
    return made;
  };
  let shown = "";
  return {
    element,
    write({ names, trail, bubbles }): void {
      // A change of a document with the same bubbles keeps each button, so a person does not lose the focus or a click.
      const next = JSON.stringify([names, trail, bubbles.map(({ record, label: name }) => [record, name])]);
      if (next === shown) return;
      shown = next;
      const had = element.contains(document.activeElement);
      levels.replaceChildren(
        ...names.map((name, at) => {
          if (at < names.length - 1) return item(button(name, trail.slice(0, at)));
          const here = document.createElement("span");
          here.setAttribute("aria-current", "location");
          here.tabIndex = -1;
          here.textContent = name;
          return item(here);
        }),
      );
      list.replaceChildren(...bubbles.map((bubble) => item(button(bubble.label, [...trail, bubble.record]))));
      list.hidden = bubbles.length === 0;
      // The button that had the focus is gone. The focus goes to the name of the open scene, so the next key continues from there.
      if (had) element.querySelector<HTMLElement>("[aria-current]")?.focus({ preventScroll: true });
    },
  };
}
