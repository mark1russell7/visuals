import type { ShapeTableRow } from "./shape-table-view.ts";
import { PICK_KEYS, followPicks, markSelected, pickKeys, selectedPart, selectedText, type ChartSelection } from "./selection.ts";

/** The parts of a chart with a slider that a shared selection needs. A row of the data has at most one mark, and the marks have the indexes of the rows. */
export interface LinkedParts<Row> {
  /** The element of the chart. It gets the attribute `data-select`, so a pointer shows that a click selects. */
  readonly element: Element;
  /** The picture of the marks. It has the attribute `data-selection` while the page has a selected record. */
  readonly picture: Element;
  /** The part of the chart that gets the clicks. */
  readonly plot: HTMLElement;
  readonly range: HTMLInputElement;
  /** This function gives the rows of the data that the chart draws. */
  readonly rows: () => readonly Row[];
  /** This function gives the mark of each row. A row that the chart does not draw has no mark. */
  readonly marks: () => readonly (Element | undefined)[];
  /** This function gives the place of the slider of the mark below a pointer. */
  readonly under: (event: MouseEvent) => number | undefined;
  /** This function gives the index of the row at a place of the slider. With no function, the slider has the sequence of the rows. */
  readonly rowAt?: ((place: number) => number | undefined) | undefined;
  /** This function chooses a row that a person picks. */
  readonly choose: (index: number) => void;
  /** This function shows the chart again after a change of the selection. It starts `show` of the link. */
  readonly draw: () => void;
}

/** The link of one chart to a shared selection. A chart with no selection has a link that does nothing. */
export interface LinkedMarks {
  /** This function reads the keys of the records behind each row. A chart uses it for new data. */
  read(): void;
  /** This function writes the selected part of each mark. A chart uses it after it draws its marks. */
  show(): void;
  /** This function gives the text of a row with the word of its selected part. */
  text(text: string, index: number | undefined): string;
  /** This function removes the listeners. */
  stop(): void;
}

/**
 * This function gives the selection of the table of a chart from the selection of the chart. A row of the table then has the same records as its mark.
 * `rows` gives the rows of the chart. With `part`, only the rows of this part of the table have records.
 */
export function tableSelection<Row>(selection: ChartSelection<Row> | undefined, rows: () => readonly Row[], part?: string): ChartSelection<ShapeTableRow> | undefined {
  if (selection === undefined) return undefined;
  return {
    model: selection.model,
    words: selection.words,
    keys: (line, index) => {
      const row = rows()[index];
      // The table also shows data with a fault, so a row can be no record.
      return row === undefined || row === null || (part !== undefined && line.part !== part) ? [] : selection.keys(row, index);
    },
  };
}

const NO_LINK: LinkedMarks = { read: () => undefined, show: () => undefined, text: (text) => text, stop: () => undefined };

/**
 * This function connects the marks of a chart with a slider to a shared selection.
 * A click on a mark, or Enter or Space on the slider, selects the records of the row. With Shift, it adds them. Escape and a click on no mark clear the selection.
 */
export function linkMarks<Row>(selection: ChartSelection<Row> | undefined, parts: LinkedParts<Row>): LinkedMarks {
  if (selection === undefined) return NO_LINK;
  const { model, words } = selection;
  const { element, picture, plot, range } = parts;
  let records: readonly (readonly string[])[] = [];
  const keysOf = (index: number | undefined): readonly string[] => (index === undefined ? [] : (records[index] ?? []));
  element.setAttribute("data-select", "");
  range.setAttribute("aria-keyshortcuts", PICK_KEYS);
  const unpick = followPicks(
    plot,
    range,
    parts.under,
    (place, event) => {
      const index = place === undefined || parts.rowAt === undefined ? place : parts.rowAt(place);
      if (index !== undefined) parts.choose(index);
      pickKeys(model, keysOf(index), event);
    },
    () => {
      model.clear();
    },
    true,
  );
  const unlisten = model.listen(parts.draw);
  return {
    read(): void {
      records = parts.rows().map((row, index) => selection.keys(row, index));
    },
    show(): void {
      picture.toggleAttribute("data-selection", model.keys().size > 0);
      parts.marks().forEach((mark, index) => {
        if (mark !== undefined) markSelected(mark, selectedPart(model, keysOf(index)));
      });
    },
    text(text, index): string {
      const part = selectedPart(model, keysOf(index));
      // The word of the part is a sentence of its own, so the text before it ends as a sentence.
      return selectedText(part === undefined || /[.!?]$/.test(text) ? text : `${text}.`, part, words);
    },
    stop(): void {
      unpick();
      unlisten();
    },
  };
}
