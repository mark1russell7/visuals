/**
 * The selected records of a page, as a set of keys. Each viewer that has the same selection shows the same records.
 * A key is the name of a record that the page gives, for example the id of a job.
 */
export interface Selection {
  /** This function gives the keys of the selected records. A change makes a new set, so a set that a page keeps stays the same. */
  keys(): ReadonlySet<string>;
  /** This function tells if a record is selected. */
  has(key: string): boolean;
  /** This function selects the records of `keys` and no other record. */
  set(keys: Iterable<string>): void;
  /** This function selects the records of `keys` too. The records before them stay selected. */
  add(keys: Iterable<string>): void;
  /** This function selects no record. */
  clear(): void;
  /**
   * This function starts `listener` after each change of the keys. A call that changes no key starts no listener.
   * The listener gets the keys of the present, also when a listener before it changes them again.
   * The function that it gives removes the listener.
   */
  listen(listener: (keys: ReadonlySet<string>) => void): () => void;
}

/** This function tells if two sets have the same keys. */
const same = (a: ReadonlySet<string>, b: ReadonlySet<string>): boolean => a.size === b.size && [...a].every((key) => b.has(key));

/**
 * This function makes a selection: a set of keys and its listeners. It has no framework, and it needs no page.
 * Give one selection to each viewer of a page. A selection in one viewer then highlights the same records in the others.
 */
export function createSelection(keys: Iterable<string> = []): Selection {
  // The events of the platform tell a listener that throws to the page, and the other listeners still start.
  const events = new EventTarget();
  let now: ReadonlySet<string> = new Set(keys);
  const put = (next: ReadonlySet<string>): void => {
    if (same(now, next)) return;
    now = next;
    events.dispatchEvent(new Event("change"));
  };
  return {
    keys: () => now,
    has: (key) => now.has(key),
    set(next): void {
      put(new Set(next));
    },
    add(more): void {
      put(new Set([...now, ...more]));
    },
    clear(): void {
      put(new Set());
    },
    listen(listener): () => void {
      // Each call has its own function, so one listener can listen two times.
      const start = (): void => {
        listener(now);
      };
      events.addEventListener("change", start);
      return () => {
        events.removeEventListener("change", start);
      };
    },
  };
}

/** The words of a mark with selected records. A screen reader says them after the text of the mark. */
export interface SelectionWords {
  /** The word of a mark with only selected records. */
  readonly all: string;
  /** The word of a mark where only some of the records are selected. */
  readonly some: string;
}

/** The English words of a mark with selected records. */
export const SELECTION_WORDS: SelectionWords = { all: "Selected", some: "Partly selected" };

/** The selection of one viewer: the shared selection, and the keys of the records behind each row of the data of the viewer. */
export interface ChartSelection<Row> {
  /** The selection that the viewer shares with the other viewers of the page. */
  readonly model: Selection;
  /**
   * This function gives the keys of the records behind a row of the data. `index` is the place of the row in the data.
   * A row that is the sum of many records has many keys, and a row with no key has no highlight.
   */
  readonly keys: (row: Row, index: number) => readonly string[];
  /** The words of a mark with selected records. The default is `SELECTION_WORDS`. */
  readonly words?: Partial<SelectionWords> | undefined;
}

/** The part of the records of a mark that is selected. It is `undefined` when no record of the mark is selected. */
export type SelectedPart = "all" | "some" | undefined;

/** This function gives the part of the records of a mark that is selected. */
export function selectedPart(model: Selection, keys: readonly string[]): SelectedPart {
  const count = keys.filter((key) => model.has(key)).length;
  return count === 0 ? undefined : count === keys.length ? "all" : "some";
}

/** This function gives the text of a mark with the word of its selected part. */
export function selectedText(text: string, part: SelectedPart, words: Partial<SelectionWords> | undefined): string {
  return part === undefined ? text : `${text} ${words?.[part] ?? SELECTION_WORDS[part]}.`;
}

/** This function writes the selected part of a mark to its attribute `data-selected`. */
export function markSelected(mark: Element, part: SelectedPart): void {
  if (part === undefined) mark.removeAttribute("data-selected");
  else mark.setAttribute("data-selected", part);
}

/** The keys that a person holds during a pick. With Shift, Ctrl or Cmd, the pick adds to the selection. */
export type PickEvent = Pick<MouseEvent, "shiftKey" | "ctrlKey" | "metaKey"> & { readonly repeat?: boolean };

/**
 * This function changes a selection after a person picks a mark with a click or a key.
 *
 * A pick selects the records of the mark and no other record. A second pick of the same mark clears the selection, and so does a pick of no mark.
 * With Shift, Ctrl or Cmd, a pick adds the records of the mark. It removes them when each of them is selected.
 * A key that a person holds down picks one time.
 */
export function pickKeys(model: Selection, keys: readonly string[], event: PickEvent): void {
  if (event.repeat === true) return;
  const picked = new Set(keys);
  if (event.shiftKey || event.ctrlKey || event.metaKey) {
    if (selectedPart(model, keys) === "all") model.set([...model.keys()].filter((key) => !picked.has(key)));
    else model.add(picked);
  } else if (same(model.keys(), picked)) model.clear();
  else model.set(picked);
}

/** The keys of a pick on the slider of a chart with a selection, in the form of the attribute `aria-keyshortcuts`. */
export const PICK_KEYS = "Enter Space Shift+Enter Escape";

/**
 * This function connects a click and the keys of a chart to its picks. A click picks the item below it, or no item.
 * With `keys`, Enter and Space on the slider pick its item, and Escape starts `clear`.
 * The function that it gives removes the listeners.
 */
export function followPicks(
  plot: HTMLElement,
  range: HTMLInputElement,
  under: (event: MouseEvent) => number | undefined,
  pick: (index: number | undefined, event: MouseEvent | KeyboardEvent) => void,
  clear: () => void,
  keys: boolean,
): () => void {
  const stop = new AbortController();
  const on = { signal: stop.signal };
  plot.addEventListener("click", (event) => void pick(under(event), event), on);
  if (keys) {
    range.addEventListener(
      "keydown",
      (event) => {
        if (event.key === "Escape") clear();
        if (event.key !== "Enter" && event.key !== " ") return;
        // The key Space scrolls the page by default.
        event.preventDefault();
        pick(Number(range.value), event);
      },
      on,
    );
  }
  return () => {
    stop.abort();
  };
}
