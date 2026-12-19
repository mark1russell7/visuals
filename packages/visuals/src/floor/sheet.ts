/** The tones of a value: in order, near a limit, over a limit, or no tone. Each tone has a color and a shape, so the color is not the only sign. */
export type FloorTone = "ok" | "warn" | "bad" | "none";

/** One row of a sheet: a name and its value. */
export interface FloorRow {
  readonly label: string;
  readonly value: string | number;
  /** The unit of the value, for example `GB`. It comes after the value. */
  readonly unit?: string | undefined;
  /** The tone of the value. The default is `none`. */
  readonly tone?: FloorTone | undefined;
}

/** A sheet of names and values, as data. The panel makes its HTML. */
export interface FloorSheet {
  readonly rows: readonly FloorRow[];
}

/** The content of a panel: elements of the page, sheets, or a list of the two. */
export type FloorBody = Node | FloorSheet | readonly (Node | FloorSheet)[];

/** The word of each tone that has a sign. A screen reader says it before the value. */
export type FloorToneWords = Readonly<Record<Exclude<FloorTone, "none">, string>>;

/** This function tells if a part of a body is a sheet. A table of the page also has `rows`, but it is a node. */
function isSheet(part: FloorBody): part is FloorSheet {
  return !("nodeType" in part) && "rows" in part;
}

/** This function gives the parts of a body as a list. */
function partsOf(body: FloorBody): readonly (Node | FloorSheet)[] {
  return "nodeType" in body || isSheet(body) ? [body] : body;
}

/** This function gives the value of a row with its unit. */
function valueText(row: FloorRow): string {
  return row.unit === undefined ? String(row.value) : `${String(row.value)} ${row.unit}`;
}

/** This function gives the value of the first row of a body, or `undefined` for a body with no row. */
export function firstValue(body: FloorBody): string | undefined {
  const row = partsOf(body)
    .filter(isSheet)
    .flatMap((sheet) => sheet.rows)[0];
  return row === undefined ? undefined : valueText(row);
}

/** This function makes the HTML of a sheet: a list of descriptions. Each text of a row goes in as text, and not as HTML. */
function sheetElement(page: Document, sheet: FloorSheet, words: FloorToneWords): HTMLElement {
  const make = (tag: string, name: string, text = ""): HTMLElement => {
    const made = page.createElement(tag);
    made.className = `visuals-floor-${name}`;
    if (text !== "") made.textContent = text;
    return made;
  };
  const list = make("dl", "sheet");
  for (const row of sheet.rows) {
    const line = make("div", "row");
    const value = make("dd", "value");
    const { tone = "none" } = row;
    line.dataset["tone"] = tone;
    if (tone !== "none") {
      const sign = make("span", "sign");
      sign.setAttribute("role", "img");
      sign.setAttribute("aria-label", words[tone]);
      value.append(sign);
    }
    value.append(make("span", "number", String(row.value)));
    if (row.unit !== undefined) value.append(" ", make("span", "unit", row.unit));
    line.append(make("dt", "label", row.label), value);
    list.append(line);
  }
  return list;
}

/** This function gives the nodes of a body. Each sheet becomes one element. */
export function bodyNodes(page: Document, body: FloorBody, words: FloorToneWords): readonly Node[] {
  return partsOf(body).map((part) => (isSheet(part) ? sheetElement(page, part, words) : part));
}
