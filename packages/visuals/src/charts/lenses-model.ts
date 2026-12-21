/**
 * The model of a lens bar: a row of named strategies, of which a person chooses one.
 * A lens is one way to read the same data, for example one rule for the order of a queue. The model has no page.
 */

/** One strategy of a lens bar. */
export interface Lens {
  /** The key of the lens. Each view of a page knows the chosen lens by this key. */
  readonly id: string;
  /** The text of its button. */
  readonly name: string;
  /** One sentence about the rule of the lens. The bar shows it for the chosen lens. */
  readonly say?: string | undefined;
}

/** One fault of the lenses of a bar. */
export interface LensFault {
  readonly code: "id" | "name" | "duplicate";
  /** The part with the fault, for example `lenses[2]`. */
  readonly part: string;
  /** The fault in plain words. */
  readonly message: string;
}

/** This function gives the faults of the lenses of a bar. A bar with a fault shows no button. */
export function checkLenses(lenses: readonly Lens[]): readonly LensFault[] {
  const faults: LensFault[] = [];
  const seen = new Set<string>();
  lenses.forEach((lens, at) => {
    const part = `lenses[${String(at)}]`;
    if (lens.id === "") faults.push({ code: "id", part, message: `${part} has an empty id` });
    else if (seen.has(lens.id)) faults.push({ code: "duplicate", part, message: `${part} has the id ${lens.id} of a lens before it` });
    seen.add(lens.id);
    if (lens.name === "") faults.push({ code: "name", part, message: `${part} has an empty name` });
  });
  return faults;
}

/**
 * This function gives the item that a key of a row of choices goes to, from the item `at` of `count` items.
 * The arrow keys go to the next item or to the item before, and they go around the ends. `Home` and `End` go to the ends.
 * A key with no action gives `undefined`.
 */
export function choiceKey(key: string, at: number, count: number): number | undefined {
  if (count < 1) return undefined;
  switch (key) {
    case "ArrowRight":
    case "ArrowDown":
      return (at + 1) % count;
    case "ArrowLeft":
    case "ArrowUp":
      return (at - 1 + count) % count;
    case "Home":
      return 0;
    case "End":
      return count - 1;
    default:
      return undefined;
  }
}

/**
 * This function gives the chosen lens from the keys of a shared choice: the first lens with a key in `keys`.
 * A choice with no key of a lens gives the first lens. A bar with no lens gives `undefined`.
 */
export function chosenLens(lenses: readonly Lens[], keys: ReadonlySet<string>): Lens | undefined {
  return lenses.find((lens) => keys.has(lens.id)) ?? lenses[0];
}
