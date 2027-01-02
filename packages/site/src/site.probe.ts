// The probe of the home page for the command `site-pages check`. The check runs this code in the page, at each width.
// It tests the interactive core: the list selects a record, the legend filters the records, the scrubber sets the time,
// and the pointer finds a record in the picture. Then it tests the room: its list, its legend and the marks under the pointer.
declare const check: (name: string, ok: unknown, detail?: unknown) => boolean;
declare const $: (selector: string) => HTMLElement | null;
declare const $$: (selector: string) => HTMLElement[];
declare const click: (element: Element | string) => void;
declare const until: (fn: () => unknown, ms?: number) => Promise<unknown>;
declare const wait: (ms: number) => Promise<void>;
/** A point of the screen, in CSS pixels. */
interface ScreenPoint {
  readonly x: number;
  readonly y: number;
}
// The trusted input of the site check: the browser gets the input of a person, and it does each default of a press itself.
declare const mouse: { readonly move: (point: ScreenPoint) => Promise<void>; readonly click: (point: ScreenPoint) => Promise<void> };
declare const touchscreen: { readonly tap: (point: ScreenPoint) => Promise<void> };

const text = (selector: string): string => $(selector)?.textContent ?? "";
const pressed = (selector: string): string | null => $(selector)?.getAttribute("aria-pressed") ?? null;
const shown = (selector: string): boolean => {
  const element = $(selector);
  return element !== null && getComputedStyle(element).display !== "none";
};
const rows = (): number => $$("#records li").filter((item) => !item.hidden).length;
// The globe checks name their own list and legend, because the room has a list and a legend too.
const GALE = '#records .record[data-record="gale-biscay"]';
const SUMATRA = '#records .record[data-record="quake-sumatra"]';
const SAHEL = '#records .record[data-record="dust-sahel"]';
const QUAKES = '#legend .kind[data-kind="quake"]';
const WARNINGS = '#legend .kind[data-kind="warning"]';
const SELECTED = '#records .record[aria-pressed="true"]';
/** The number of frames after which the turn of a drag stopped. The stage decreases the turn that remains by 14 parts in 100 at each frame. */
const TURN_FRAMES = 45;
/** A time longer than the move of the camera to a record, in milliseconds. The stage moves its camera for 380 milliseconds (`MOVE_TIME`). */
const MOVE_WAIT = 600;
/** This function waits for `count` frames of the page. Thus a wait does not change with the speed of the browser. */
const frames = (count: number): Promise<void> =>
  new Promise((done) => {
    const next = (left: number): void => {
      if (left <= 0) done();
      else requestAnimationFrame(() => next(left - 1));
    };
    next(count);
  });
/** This function takes the focus from the element that has it. */
const unfocus = (): void => {
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
};
/**
 * This function presses a point of the plot of a chart, with the mouse or with a finger. The point starts at the top left of the plot.
 * The input is trusted. Thus the browser itself moves the focus at the press, unless the page stops that default.
 * The mouse leaves the plot after its click, so a later check does not get the item of a mouse that stayed.
 */
const press = async (plot: HTMLElement, pointerType: "mouse" | "touch", point: ScreenPoint): Promise<void> => {
  plot.scrollIntoView({ block: "center", inline: "center", behavior: "instant" });
  const box = plot.getBoundingClientRect();
  const at = { x: box.left + point.x, y: box.top + point.y };
  const hit = document.elementFromPoint(at.x, at.y);
  if (!plot.contains(hit)) throw new Error(`A person cannot press ${plot.className} at ${at.x}, ${at.y}: ${hit?.className ?? "no element"} is there.`);
  if (pointerType === "touch") return touchscreen.tap(at);
  await mouse.click(at);
  await mouse.move({ x: 0, y: 0 });
};
/** This function gives the style rules of a list of rules, also of the groups in it. */
const styleRules = (rules: CSSRuleList): CSSStyleRule[] =>
  [...rules].flatMap((rule) => (rule instanceof CSSStyleRule ? [rule] : "cssRules" in rule ? styleRules(rule.cssRules as CSSRuleList) : []));
/** The selectors of the focus rings of the flat charts. Each selector has no `:focus-visible`. */
const RINGS = [...document.styleSheets]
  .flatMap((sheet) => styleRules(sheet.cssRules))
  .filter((rule) => /^\.visuals-[a-z]+-(?:range|start|end):/.test(rule.selectorText) && rule.selectorText.includes(":focus-visible") && rule.style.outline !== "")
  .map((rule) => rule.selectorText.replaceAll(":focus-visible", ""));
/**
 * This function tells if a chart shows a focus ring when its slider has the focus.
 * The page of the probe does not have the focus of the system, so no element matches `:focus-visible` in it.
 * A browser matches it for each slider with the focus, thus the function reads the other parts of the selector of each ring.
 */
const ringed = (plot: HTMLElement): boolean => RINGS.some((selector) => plot.querySelector(selector) !== null);
/**
 * This function checks that a press in the plot of a chart keeps its item, for a mouse and for a touch.
 * A press shows no focus ring, and the first key after it shows the ring.
 * The fault of this class: a press moves the focus from the slider of the chart, and the loss of the focus removes the item.
 * `read` gives the text of the item in the readout. `item` is the text of the item at the point `x`, `y` of the screen.
 */
const pressKeeps = async (name: string, plot: HTMLElement, slider: HTMLElement | null, read: () => string, item: string, x: number, y: number): Promise<void> => {
  const { left, top } = plot.getBoundingClientRect();
  for (const pointer of ["mouse", "touch"] as const) {
    const kind = pointer === "mouse" ? "a click" : "a tap";
    await press(plot, pointer, { x: x - left, y: y - top });
    await frames(2);
    check(`${name} keeps the item of ${kind}`, item !== "" && read() === item, [item, read()]);
    check(`the slider of ${name} has the focus after ${kind}, so the arrow keys continue`, document.activeElement === slider, document.activeElement?.className);
    check(`${kind} in ${name} shows no focus ring`, !ringed(plot), slider?.getAttribute("data-pressed"));
    // The key Shift changes no item. The ring comes with each key.
    slider?.dispatchEvent(new KeyboardEvent("keydown", { key: "Shift", bubbles: true, cancelable: true }));
    check(`the first key after ${kind} in ${name} shows the focus ring`, ringed(plot), slider?.getAttribute("data-pressed"));
    unfocus();
    check(`the item of ${kind} leaves ${name} with the focus`, await until(() => read() === ""), read());
  }
  // The key Tab gives the focus with no press.
  slider?.focus({ preventScroll: true });
  check(`the focus with no press shows the focus ring of ${name}`, document.activeElement === slider && ringed(plot), slider?.getAttribute("data-pressed"));
  unfocus();
  await until(() => read() === "");
};
/** The names of the places that are in the picture. */
const names = (): HTMLElement[] => $$("#globe .visuals-label").filter((name) => !name.classList.contains("visuals-label-off"));
/** The names of the earthquakes that are in the picture. */
const quakeNames = (): HTMLElement[] => names().filter((name) => name.dataset["kind"] === "quake");
/** The names of the warning areas that are in the picture. */
const areaNames = (): HTMLElement[] => names().filter((name) => name.dataset["kind"] !== "quake");
/** The warning areas that the first view of the globe shows at the present. */
const HOME_AREAS = ["Bay of Biscay", "Lower Mississippi", "North Sea", "Gulf of Mexico", "Iberian Peninsula", "Western Sahel"];

// The globe needs WebGL 2. A browser with no WebGL 2 gets a flat map.
const picture = await until(() => $("#globe canvas") ?? $("#globe svg.flat"), 15000);
check("the page shows the Earth as a globe or as a flat map", picture, "The picture has no canvas and no map.");
const height = (picture as Element | null)?.getBoundingClientRect().height ?? 0;
check("the picture has a height of 150 pixels or more", height >= 150, height);

check("the list has each sample record of the present", rows() === 16, rows());

// The names of the places are HTML elements above the 3D picture. The flat map has no names.
const globe = $("#globe canvas") === null ? null : $("#globe");
if (globe !== null) {
  check("the globe names the place of an earthquake", await until(() => quakeNames().length > 0, 8000), $$("#globe .visuals-label").length);
  const frame = globe.getBoundingClientRect();
  const boxes = names().map((name) => name.getBoundingClientRect());
  const out = boxes.filter((box) => box.left < frame.left - 1 || box.top < frame.top - 1 || box.right > frame.right + 1 || box.bottom > frame.bottom + 1);
  check("each name is in the picture", out.length === 0, out.map((box) => [box.left, box.top, box.right, box.bottom]));
  const crossed = boxes.filter((box, at) => boxes.some((other, to) => to > at && box.left < other.right - 1 && other.left < box.right - 1 && box.top < other.bottom - 1 && other.top < box.bottom - 1));
  check("no name is on a different name", crossed.length === 0, crossed.length);
  const texts = names().map((name) => name.textContent);
  check("a name is the place of its record", texts.every((name) => $$(".record-place").some((place) => place.textContent === name)), texts);
  // Each warning area has its name in one view or more. The buttons of the views show each side of the Earth.
  const areas = $$("#records li")
    .filter((item) => !item.hidden && item.querySelector('.record[data-kind="quake"]') === null)
    .map((item) => item.querySelector(".record-place")?.textContent ?? "");
  const missing = new Set(areas);
  const readNames = (): boolean => {
    for (const name of areaNames()) missing.delete(name.textContent);
    return missing.size === 0;
  };
  for (const view of ["indian", "pacific", "atlantic"]) {
    click(`#views button[data-view="${view}"]`);
    await wait(MOVE_WAIT);
    await frames(2);
    readNames();
  }
  check("the globe names each warning area", areas.length === 10 && readNames(), [areas.length, ...missing]);
  const home = areaNames().map((name) => name.textContent);
  check("the first view names each warning area of its side of the Earth", HOME_AREAS.every((name) => home.includes(name)), home);
}
check("the legend has a button for each kind, and each kind is on", $$('#legend .kind[aria-pressed="true"]').length === 4, $$("#legend .kind").length);
check("the line of the name is empty before a selection", text("#readout") === "", text("#readout"));

click(GALE);
check("a record of the list shows its text", await until(() => pressed(GALE) === "true" && shown(`${GALE} .record-more`)), pressed(GALE));
check("the picture names the selected record", text("#readout") === "Gale warning, Bay of Biscay", text("#readout"));

click(SUMATRA);
check("a second record replaces the first record", await until(() => pressed(SUMATRA) === "true" && pressed(GALE) === "false"), [pressed(SUMATRA), pressed(GALE)]);
check("only one record is selected", $$(SELECTED).length === 1, $$(SELECTED).length);
check("the text of the first record is not in view", !shown(`${GALE} .record-more`), shown(`${GALE} .record-more`));

click(QUAKES);
check("the legend hides the records of a kind", await until(() => rows() === 10 && pressed(QUAKES) === "false"), rows());
check("a hidden record is not selected", $$(SELECTED).length === 0 && text("#readout") === "", text("#readout"));
if (globe !== null) check("the legend also hides the names of the kind, and the names of the areas stay", await until(() => quakeNames().length === 0 && areaNames().length > 0), [quakeNames().length, areaNames().length]);
click(QUAKES);
check("the legend shows the records of the kind again", await until(() => rows() === 16 && pressed(QUAKES) === "true"), rows());
if (globe !== null) check("the legend shows the names of the kind again", await until(() => quakeNames().length > 0), quakeNames().length);

// The time of the picture. The sample has 72 hours, so the middle of the slider is 36 hours before the present.
const slider = $("#time input[type=range]") as HTMLInputElement | null;
const time = (): string => text("#time .visuals-scrubber-time");
const label = (selector: string): string | null => $(selector)?.getAttribute("aria-label") ?? null;
const key = (name: string): void => {
  slider?.dispatchEvent(new KeyboardEvent("keydown", { key: name, bubbles: true, cancelable: true }));
};
const PLAY = "#time .visuals-scrubber-play";
const SPEED = "#time .visuals-scrubber-speed";
check("the page has a control of the time, at the present", slider !== null && time() === "Now" && label(PLAY) === "Play", [time(), label(PLAY)]);

if (slider !== null) {
  slider.value = "0.5";
  slider.dispatchEvent(new Event("input", { bubbles: true }));
}
check("the slider sets the time of the picture", await until(() => time() === "36 hours ago" && rows() === 8), [time(), rows()]);
check("the slider tells its time to a screen reader", slider?.getAttribute("aria-valuetext") === "36 hours ago", slider?.getAttribute("aria-valuetext"));
check("a record of the list has its level at that time", text(`${GALE} .record-name`) === "Gale watch", text(`${GALE} .record-name`));
check("the legend counts the records of that time", text(`${WARNINGS} .count`) === "3" && text(`${QUAKES} .count`) === "3", [text(`${WARNINGS} .count`), text(`${QUAKES} .count`)]);

key("ArrowRight");
check("an arrow key goes to the next change", await until(() => time() === "35 hours ago" && rows() === 7), [time(), rows()]);

click(SPEED);
check("the button of the speed goes to the next speed", await until(() => text(SPEED) === "2×"), text(SPEED));

// A replay at the present starts again from the start of the time. The picture has no record there.
key("End");
click(PLAY);
check("the button of the replay starts the replay from the start", await until(() => label(PLAY) === "Pause" && time() !== "Now" && rows() < 16, 8000), [label(PLAY), time(), rows()]);
click(PLAY);
check("the button stops the replay", await until(() => label(PLAY) === "Play"), label(PLAY));
const stopped = time();
await wait(300);
check("a stopped replay keeps its time", time() === stopped, [stopped, time()]);
key("End");
check("the key End goes to the present", await until(() => time() === "Now" && rows() === 16), [time(), rows()]);

const flat = $("#globe svg.flat");
if (flat !== null) {
  const shapes = [...flat.querySelectorAll<SVGElement>("[data-record]")].filter((shape) => shape.style.display !== "none").length;
  check("the flat map shows a shape for each record of the present", shapes === 16, shapes);
  check("the page tells why it shows a flat map", text("#hint").includes("WebGL 2"), text("#hint"));
}

// The pointer in the 3D picture. The picture has no elements to examine.
// So the probe sends pointer events to the canvas, and the page tells the name of the record under each one.
const canvas = $("#globe canvas");
if (canvas !== null) {
  const send = (type: string, x: number, y: number, buttons: number): void => {
    const button = type === "pointermove" ? -1 : 0;
    canvas.dispatchEvent(new PointerEvent(type, { pointerId: 1, pointerType: "mouse", isPrimary: true, bubbles: true, cancelable: true, clientX: x, clientY: y, button, buttons }));
  };
  const center = (): readonly [number, number] => {
    const box = canvas.getBoundingClientRect();
    return [box.left + box.width / 2, box.top + box.height / 2];
  };

  // A record of the list moves the camera to its area. Then the area is at the center of the picture.
  // The second click removes the selection, and the camera continues to the area.
  click(SAHEL);
  click(SAHEL);
  // A click in the picture stops the move of the camera. A camera that stops far from the area shows a small area,
  // and a drag there turns the globe by a large angle: the area does not stay below the pointer.
  // So the probe reads the picture only after the move. The two frames let the stage draw the end of the move.
  await wait(MOVE_WAIT);
  await frames(2);
  const found = await until(async () => {
    await wait(100);
    const [x, y] = center();
    send("pointermove", x, y, 0);
    return text("#readout") === "Dust advisory, Western Sahel";
  }, 8000);
  check("the pointer finds the area at the center of the picture", found, text("#readout"));
  check("the list highlights the record under the pointer", $(SAHEL)?.classList.contains("is-hovered") === true, $(SAHEL)?.className);

  const [x, y] = center();
  send("pointerdown", x, y, 1);
  send("pointerup", x, y, 0);
  check("a click in the picture selects the record under the pointer", await until(() => pressed(SAHEL) === "true"), pressed(SAHEL));

  // The surface follows the pointer in a drag. So the area that was below the pointer at the start is below it at the end.
  // The drag is longer than the way from the middle of the area to its edge. Thus a turn that is too fast moves the area away from the pointer.
  const far = canvas.getBoundingClientRect().height * 0.2;
  send("pointerdown", x, y, 1);
  for (let step = 1; step <= 8; step += 1) send("pointermove", x + (far * step) / 8, y, 1);
  const cursor = canvas.style.cursor;
  send("pointerup", x + far, y, 0);
  const grabbed = canvas.style.cursor;
  // The pointer goes out of the picture, so no record is below it.
  send("pointerleave", 0, 0, 0);
  const left = $(SAHEL)?.classList.contains("is-hovered") === false;
  // The turn continues for some frames after the drag, and the area moves below the pointer during that time.
  // So the pointer comes back to the end of the drag only after the turn stopped.
  await frames(TURN_FRAMES);
  send("pointermove", x + far, y, 0);
  const followed = await until(() => $(SAHEL)?.classList.contains("is-hovered") === true, 2000);
  send("pointerleave", 0, 0, 0);
  check("the cursor shows a drag, and only during the drag", cursor === "grabbing" && grabbed !== "grabbing", [cursor, grabbed]);
  check("the area below the pointer follows the pointer in a drag", left && followed, [left, followed]);
  check("a drag keeps the selected record", pressed(SAHEL) === "true" && text("#readout") === "Dust advisory, Western Sahel", text("#readout"));

  // The area is not at the center after the drag. The name of the selected record stays in the line.
  click('#views button[data-view="atlantic"]');
  click(SAHEL);
  check("a second click on the record removes the selection", await until(() => pressed(SAHEL) === "false" && text("#readout") === ""), text("#readout"));
}

// The room. Its picture needs WebGL 2. A browser with no WebGL 2 gets the list of the marks and no picture.
const roomRows = (): number => $$("#room-records li").filter((item) => !item.hidden).length;
const OUTLET = '#room-records .record[data-record="outlet-3"]';
const OUTLETS = '#room-legend .kind[data-kind="outlet"]';
/** The names of the outlets that are in the picture of the room. */
const outletNames = (): HTMLElement[] => $$("#room .visuals-label").filter((name) => !name.classList.contains("visuals-label-off"));

const room = $("#room canvas");
check("the page shows the room, or it tells why it does not", room !== null || text("#room-hint").includes("WebGL 2"), text("#room-hint"));
check("the list of the room has each sample mark", roomRows() === 8, roomRows());
check("the legend of the room has a button for each kind, and each kind is on", $$('#room-legend .kind[aria-pressed="true"]').length === 5, $$("#room-legend .kind").length);
check("the key of the room has the shape of each level", $$("#room-levels .mark-sign").length === 4, $$("#room-levels .mark-sign").length);
check("the key of the room has the two ends of the scale of the light", text("#room-scale") === "0 lx500 lx", text("#room-scale"));
check("the line of the mark is empty before a selection", text("#room-readout") === "", text("#room-readout"));
if (room !== null) {
  const height = room.getBoundingClientRect().height;
  check("the picture of the room has a height of 150 pixels or more", height >= 150, height);
  check("the room names its outlets", await until(() => outletNames().length > 0, 8000), $$("#room .visuals-label").length);
}

click(OUTLET);
check("a mark of the list is selected", await until(() => pressed(OUTLET) === "true"), pressed(OUTLET));
check("the room names the selected mark", text("#room-readout") === "Outlet 3: 1900 W of 1440 W", text("#room-readout"));
check("a selection in the room keeps the line of the globe", text("#readout") === "", text("#readout"));

// The panel of a record lies on the floor of the room, next to its mark. It is HTML, so its input gets a text.
const panels = (): HTMLElement[] => $$("#room .visuals-floor-panel");
if (room !== null) {
  const flat = (): boolean => panels()[0]?.style.transform.startsWith("matrix3d(") === true;
  check("a selected mark opens its panel on the floor", await until(() => panels().length === 1 && flat(), 8000), panels().length);
  check("the panel has the name of its mark", text("#room .visuals-floor-title") === "Outlet 3", text("#room .visuals-floor-title"));
  check("the panel has a sheet with the reading of its mark", text("#room .visuals-floor-value") === "1900 W of 1440 W", text("#room .visuals-floor-value"));
  const sign = $("#room .visuals-floor-sign")?.getAttribute("aria-label");
  check("the reading over its limit has a sign with a name", sign === "Problem", sign);
  const input = $("#room .visuals-floor-body input")!;
  input.scrollIntoView({ block: "center" });
  await wait(MOVE_WAIT);
  await frames(2);
  const view = $("#room")!.getBoundingClientRect();
  const box = panels()[0]!.getBoundingClientRect();
  const inView = box.left >= view.left - 1 && box.right <= view.right + 1 && box.top >= view.top - 1 && box.bottom <= view.bottom + 1;
  check("the picture shows all of the panel", inView, [box.left - view.left, box.top - view.top, box.width, box.height, view.width, view.height]);
  const far = $("#room .visuals-floor-read");
  check("a panel that a person can read shows its content, and not its far line", far !== null && getComputedStyle(far).display === "none" && getComputedStyle(input).visibility === "visible", panels()[0]!.className);
  if (view.width <= 480) check("the panel has the width of a narrow picture", box.width >= view.width * 0.8, [box.width, view.width]);
  const seen = input.getBoundingClientRect();
  check("the pointer gets to the input of the panel", document.elementFromPoint(seen.left + seen.width / 2, seen.top + seen.height / 2) === input, [seen.left, seen.top]);
  const line = $("#room .visuals-floor-line")?.getAttribute("d") ?? "";
  check("a leader line goes from the mark to the panel", line.startsWith("M"), line);
  // The view of all of the room is far from the panel on most screens. The far line then takes the place of the content, and a click on it brings the camera back.
  click('#room-views button[data-view="corner"]');
  await wait(MOVE_WAIT);
  await frames(2);
  const isFar = panels()[0]!.classList.contains("visuals-floor-far");
  const shown = [getComputedStyle(far!).display !== "none", getComputedStyle(input).visibility === "visible"];
  check("the panel shows its far line or its content, and not the two together", shown[0] === isFar && shown[1] === !isFar, [isFar, ...shown]);
  if (isFar) {
    check("the far line has the name and the reading of the mark", far!.textContent === "Outlet 3 1900 W of 1440 W", far!.textContent);
    far!.click();
    check("a click on the far line brings the content back", await until(() => getComputedStyle(input).visibility === "visible", 4000), panels()[0]!.className);
    await wait(MOVE_WAIT);
  }
  input.focus();
  input.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
  check("Escape closes the panel and removes the selection", await until(() => panels().length === 0 && pressed(OUTLET) === "false"), panels().length);
  await wait(MOVE_WAIT);
  click(OUTLET);
}

click(OUTLETS);
check("the legend of the room hides the marks of a kind", await until(() => roomRows() === 4 && pressed(OUTLETS) === "false"), roomRows());
check("a hidden mark is not selected", $$('#room-records .record[aria-pressed="true"]').length === 0 && text("#room-readout") === "", text("#room-readout"));
if (room !== null) check("the legend of the room also hides the names of the outlets", await until(() => outletNames().length === 0), outletNames().length);
check("a hidden mark has no panel", panels().length === 0, panels().length);
// The camera goes back to the first view after the last panel closes. The pointer checks below need that view.
await wait(MOVE_WAIT);
await frames(2);
click(OUTLETS);
check("the legend of the room shows the marks of the kind again", await until(() => roomRows() === 8 && pressed(OUTLETS) === "true"), roomRows());

// The pointer in the picture of the room. The probe moves the pointer across all of the picture, and the page names each record that it finds.
if (room !== null) {
  await until(() => outletNames().length > 0, 8000);
  await frames(2);
  const box = room.getBoundingClientRect();
  const found = new Set<string>();
  /** The distance between two positions of the pointer, in CSS pixels. It is less than the width of the smallest sign. */
  const STEP = 6;
  const move = (type: string, x: number, y: number): void => {
    room.dispatchEvent(new PointerEvent(type, { pointerId: 1, pointerType: "mouse", isPrimary: true, bubbles: true, cancelable: true, clientX: x, clientY: y, button: -1, buttons: 0 }));
  };
  for (let y = box.top + STEP / 2; y < box.bottom; y += STEP) {
    for (let x = box.left + STEP / 2; x < box.right; x += STEP) {
      move("pointermove", x, y);
      found.add(text("#room-readout"));
    }
  }
  move("pointerleave", 0, 0);
  const marks = [...found].sort();
  check("the pointer finds the sign of an outlet", found.has("Outlet 3: 1900 W of 1440 W") && found.has("Outlet 1: 310 W of 1440 W"), marks);
  check("the pointer finds the sign of the outlet behind the desk", found.has("Outlet 2: 1210 W of 1440 W"), marks);
  check("the pointer finds the sign with a size", found.has("Wall lamp: 12 W"), marks);
  check("the pointer finds the cable", found.has("Cable of outlet 3: 1900 W of 1800 W"), marks);
  check("the pointer finds the light on the floor", marks.some((mark) => mark.startsWith("Light on the floor: ")), marks);
  check("the pointer finds a box of the room", found.has("Computer") && found.has("Desk"), marks);
  check("the pointer finds no link", !found.has("Feed of the computer: from outlet 2"), marks);
  check("the line of the mark is empty after the pointer goes out of the picture", text("#room-readout") === "", text("#room-readout"));

  // The comparison of two layouts, and the export of the picture as a glTF file.
  check("the room tells no difference for its first layout", text("#room-changes") === "", text("#room-changes"));
  click('#room-layouts button[data-side="both"]');
  check("the comparison tells each difference of the two layouts", text("#room-changes") === "Desk: moved 0.6 m. Computer: no change. Shelf: added", text("#room-changes"));
  check("the button of the comparison is on", pressed('#room-layouts button[data-side="both"]') === "true" && pressed('#room-layouts button[data-side="before"]') === "false");
  click("#room-save");
  check("the room saves its picture as a glTF file", await until(() => Number($("#room-save")?.dataset["saved"] ?? "0") > 0, 8000), text("#room-changes"));
  click('#room-layouts button[data-side="before"]');
  check("the first layout is back, with no text of the differences", text("#room-changes") === "" && pressed('#room-layouts button[data-side="before"]') === "true", text("#room-changes"));
}

// The conversation. Its picture is a canvas, and the card of a box is HTML. So the probe uses the list of the topics and the card.
const CARD = "#thread .thread-card";
const WATER = '#thread-topics .kind[data-topic="water"]';
const cardBox = (): string | undefined => $(CARD)?.dataset["box"];
const partsOf = (topic: string): number => Number(text(`#thread-topics .kind[data-topic="${topic}"] .count`));

$("#thread")?.scrollIntoView();
const thread = await until(() => $("#thread canvas"), 15000);
check("the page shows the conversation", thread, "The picture has no canvas.");
const threadHeight = (thread as Element | null)?.getBoundingClientRect().height ?? 0;
check("the picture of the conversation has a height of 150 pixels or more", threadHeight >= 150, threadHeight);
// The view tells the page the layout and the first drawing of its picture. The line of the times has the two.
check("the view tells the times of its first picture", await until(() => /^The view made this picture of \d+ boxes in .+, and drew it in .+\.$/.test(text("#thread-time"))), text("#thread-time"));
check("the line of the times shows", $("#thread-time")?.hidden === false, $("#thread-time")?.hidden);
// One entry of the sample has an image, and bed 6 of that image has the color (200, 71, 43).
// No other shape of the picture has a color near it. The probe counts the pixels of that color in each canvas of the picture.
// A canvas that the probe cannot read gives -1.
const markPixels = (): number => {
  let count = 0;
  for (const element of $$("#thread canvas")) {
    const canvas = element as HTMLCanvasElement;
    try {
      const data = canvas.getContext("2d")?.getImageData(0, 0, canvas.width, canvas.height).data;
      if (data === undefined) continue;
      for (let at = 0; at < data.length; at += 4) {
        if (Math.abs((data[at] ?? 0) - 200) <= 12 && Math.abs((data[at + 1] ?? 0) - 71) <= 12 && Math.abs((data[at + 2] ?? 0) - 43) <= 12) count += 1;
      }
    } catch {
      return -1;
    }
  }
  return count;
};
check("the picture of the conversation shows the image of an entry", await until(() => markPixels() >= 12, 15000), markPixels());
check("the list has each topic of the sample", $$("#thread-topics .kind").length === 10, $$("#thread-topics .kind").length);
check("no box is selected at the start", $$('#thread-topics .kind[aria-pressed="true"]').length === 0 && $(CARD)?.hidden === true, cardBox());

click(WATER);
check("a topic of the list is selected, and the card shows it", await until(() => pressed(WATER) === "true" && cardBox() === "water"), cardBox());
check("the card names the topic", text(`${CARD} .thread-text`) === "Water and drainage", text(`${CARD} .thread-text`));
// The topic has two topics in it. Its card lists those boxes first, then its parts.
const inner = $$(`${CARD} .thread-part[data-key^="box:"]`).map((row) => row.dataset["key"]);
check("the card of a topic with topics in it lists those topics", inner.join(" ") === "box:trench box:rota", inner);
// The controls of the picture are in one row at each width. A page can then put its own bar below one row of buttons.
const placed = (selector: string): DOMRect[] =>
  $$(selector)
    .filter((element) => element.getClientRects().length > 0)
    .map((element) => element.getBoundingClientRect());
const tools = placed("#thread .thread-tool");
const walksEnd = Math.max(0, ...placed("#thread .thread-jump").map((box) => box.right));
check("the controls of the picture are in one row", tools.length > 1 && tools.every((box) => Math.abs(box.top - (tools[0]?.top ?? 0)) < 1), tools.map((box) => Math.round(box.top)));
check("the controls do not touch the buttons of the walks", walksEnd > 0 && tools.every((box) => box.left >= walksEnd), [Math.round(walksEnd), tools.map((box) => Math.round(box.left))]);
// The button of the card closes the topic: the picture shows it as one box, and the card tells that state. The same button opens it.
const FOLD = `${CARD} [data-key="fold"]`;
const inside = (): string => text(`${CARD} .thread-inside .thread-heading`);
check("the card of an open container tells the boxes in it", inside() === "Inside (2)" && text(FOLD) === "Collapse", [inside(), text(FOLD)]);
click(FOLD);
check("the button closes the container, and the card tells it", await until(() => inside() === "Inside, not shown (2)" && text(FOLD) === "Expand"), [inside(), text(FOLD)]);
check("the closed container stays the selected box", cardBox() === "water" && pressed(WATER) === "true", cardBox());
click(FOLD);
check("the button opens the container again", await until(() => inside() === "Inside (2)" && text(FOLD) === "Collapse"), [inside(), text(FOLD)]);
// A row of a closed container opens the container, so the picture shows the box of the row.
click(FOLD);
check("the container is closed before the click on a row", await until(() => text(FOLD) === "Expand"), text(FOLD));
click(`${CARD} .thread-part[data-key="box:trench"]`);
check("a row of a closed container selects its box", await until(() => cardBox() === "trench"), cardBox());
click(WATER);
check("the container of that box is open then", await until(() => cardBox() === "water" && inside() === "Inside (2)" && text(FOLD) === "Collapse"), [cardBox(), inside(), text(FOLD)]);
const parts = $$(`${CARD} .thread-part[data-key^="part:"]`);
check("the card of a topic has each part of the topic", parts.length > 0 && parts.length === partsOf("water"), [parts.length, partsOf("water")]);

// A part of the card opens the card of the part. There, a person gives the part a different topic.
const part = parts[0];
if (part !== undefined) {
  click(part);
  check("a part of the card opens the card of the part", await until(() => cardBox() !== undefined && cardBox() !== "water"), cardBox());
  check("the list has no selected topic then", pressed(WATER) === "false", pressed(WATER));
  check("the part has one topic", $$(`${CARD} [role="radio"][aria-checked="true"]`).length === 1, $$(`${CARD} [role="radio"]`).length);
  const free = $$(`${CARD} [role="radio"][aria-checked="false"]`)[0];
  const key = free?.dataset["key"] ?? "";
  const topic = key.replace("choice:", "");
  const before = [partsOf(topic), partsOf("water")];
  if (free !== undefined) click(free);
  check("a choice gives the topic to the part", await until(() => $(`${CARD} [data-key="${key}"]`)?.getAttribute("aria-checked") === "true"), key);
  check("the part has one topic after the choice", $$(`${CARD} [role="radio"][aria-checked="true"]`).length === 1, $$(`${CARD} [role="radio"][aria-checked="true"]`).length);
  check("the list counts the part at its new topic", partsOf(topic) === (before[0] ?? 0) + 1 && partsOf("water") === (before[1] ?? 0) - 1, [topic, before, partsOf(topic), partsOf("water")]);
  // A different field gives the boxes other containers. The selected part stays selected, and its card stays open.
  const focused = cardBox();
  const group = $("#thread-group") as HTMLSelectElement | null;
  const shows = (field: string): void => {
    if (group === null) return;
    group.value = field;
    group.dispatchEvent(new Event("change"));
  };
  const times = text("#thread-time");
  shows("day");
  check("a regroup makes a new picture", await until(() => text("#thread-time") !== times), text("#thread-time"));
  check("the selected part stays selected after a regroup", focused !== undefined && cardBox() === focused && $(CARD)?.hidden === false, [focused, cardBox()]);
  shows("topic");
  check("the old group gives the same selected part", await until(() => cardBox() === focused), [focused, cardBox()]);
  // A different router changes only the lines. The selected part stays selected, and the line of the measures tells the change.
  const router = $("#thread-router") as HTMLSelectElement | null;
  const measured = text("#thread-lines");
  check("the picture tells the measures of its lines", measured.startsWith("Mixed lines ") && !measured.includes("through a box"), measured);
  if (router !== null) {
    router.value = "corners-smooth";
    router.dispatchEvent(new Event("change"));
    check("a different router gives other lines and keeps the selected part", text("#thread-lines") !== measured && cardBox() === focused, [measured, text("#thread-lines"), cardBox()]);
    router.value = "shared";
    router.dispatchEvent(new Event("change"));
    check("the default router gives the first lines again", text("#thread-lines") === measured, [measured, text("#thread-lines")]);
  }
  click(`${CARD} .thread-close`);
  check("the button of the card closes it", await until(() => $(CARD)?.hidden === true), cardBox());
}

// One entry of the sample waits on the person of the page. A button of the view goes to it, and its card has the button of an answer.
const WAITS = "#thread .thread-waits";
const FORM = "#thread-form";
const ANSWER = `${CARD} [data-key="action:answer"]`;
check("the view counts the entries that wait on the person of the page", $(WAITS)?.hidden === false && text(WAITS) === "Waits on you: 1", text(WAITS));
check("the form of an answer is hidden at the start", $(FORM)?.hidden === true, $(FORM)?.hidden);
click(WAITS);
check("the button goes to the entry that waits", await until(() => cardBox() === "e04"), cardBox());
check("the card tells who the entry waits on", text(`${CARD} .thread-waiting`) === "Waits on you", text(`${CARD} .thread-waiting`));
check("the card has the button of an answer", $(ANSWER) !== null, $$(`${CARD} .thread-action`).length);
if ($(ANSWER) !== null) {
  const before = partsOf("trench");
  click(ANSWER);
  check("the button opens the form, and the card closes", await until(() => $(FORM)?.hidden === false && $(CARD)?.hidden === true), [$(FORM)?.hidden, cardBox()]);
  check("the form names the entry", text(`${FORM} .thread-form-title`) === "Order two cubic meters of gravel before Saturday.", text(`${FORM} .thread-form-title`));
  // A wide page has the form in a panel of the picture, next to its entry. A narrow page has the form in a sheet at the bottom.
  const wide = !matchMedia("(max-width: 44rem)").matches;
  const panel = (): HTMLElement | null => $(FORM)?.closest<HTMLElement>(".thread-slot") ?? null;
  const sheet = $(FORM)?.classList.contains("is-sheet") === true;
  check("a wide page has the form in the panel of its entry, and a narrow page has it in a sheet", wide ? panel()?.dataset["panel"] === "panel:answer:e04" && !sheet : panel() === null && sheet, [wide, panel()?.dataset["panel"], $(FORM)?.className]);
  // The camera moves to the form, so the form is in the picture. A form at the start of the page is a form with no place.
  const rects = (): [DOMRect | undefined, DOMRect | undefined] => [$("#thread")?.getBoundingClientRect(), $(FORM)?.getBoundingClientRect()];
  const inside = (): boolean => {
    const [frame, place] = rects();
    return frame !== undefined && place !== undefined && place.width > 0 && place.left >= frame.left && place.right <= frame.right + 1 && place.top >= frame.top && place.bottom <= frame.bottom + 1;
  };
  check(
    "the form is in the picture",
    await until(() => inside() && panel()?.classList.contains("is-far") !== true),
    rects().map((rect) => rect?.toJSON()),
  );
  if (wide) {
    check("the panel has the name of its action", panel()?.getAttribute("role") === "group" && panel()?.getAttribute("aria-label") === "Answer", panel()?.getAttribute("aria-label"));
    // The view makes the picture again for the height of the form. The form stays in the same element, so it keeps its focus.
    check("the field of the form keeps the focus", document.activeElement?.id === "thread-answer", document.activeElement?.id);
    // A far view shows no content of a panel. The content stays in the page, so the field keeps its focus.
    const out = '#thread .thread-zoom[aria-label="Zoom out"]';
    click(out);
    click(out);
    click(out);
    check("a far view shows no content of the panel", await until(() => panel()?.classList.contains("is-far") === true), panel()?.className);
    check("the field keeps the focus in a far view", document.activeElement?.id === "thread-answer", document.activeElement?.id);
    // A focus in content that is not in view moves the camera to the panel of the content.
    const answer = $("#thread-answer");
    // A browser gives no focus event in a page that does not have the focus of the system. The probe gives the event then.
    const focused = document.hasFocus();
    if (focused) {
      answer?.blur();
      answer?.focus({ preventScroll: true });
    } else answer?.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
    check("a focus in a far panel moves the camera to the panel", await until(() => inside() && panel()?.classList.contains("is-far") !== true), [focused, ...rects().map((rect) => rect?.toJSON())]);
    check("the field has the focus after the move", document.activeElement?.id === "thread-answer", document.activeElement?.id);
  }
  const field = $(`${FORM} textarea`);
  if (field instanceof HTMLTextAreaElement) field.value = "I order it on Thursday.";
  click(`${FORM} button[type="submit"]`);
  check("an answer closes the form, and no entry waits after it", await until(() => $(FORM)?.hidden === true && $(WAITS)?.hidden === true), [$(FORM)?.hidden, text(WAITS)]);
  check("the panel goes with the form", $$("#thread .thread-slot").length === 0 && $(FORM)?.closest(".thread-frame") !== null && panel() === null, [$$("#thread .thread-slot").length, $(FORM)?.parentElement?.className]);
  check("the list counts the answer at the topic of its entry", partsOf("trench") === before + 1, [before, partsOf("trench")]);
}

// The marks of a capacity: one record gives the form in space and the flat form. Its picture needs WebGL 2, and the list does not.
$("#capacity")?.scrollIntoView();
const capacityCard = (record: string): string => `#capacity-cards .capacity-card[data-record="${record}"]`;
const capacityScene = $("#capacity canvas");
check("the page shows the capacity, or it tells why it does not", capacityScene !== null || text("#capacity-hint").includes("WebGL 2"), text("#capacity-hint"));
if (capacityScene !== null) {
  const height = capacityScene.getBoundingClientRect().height;
  check("the picture of the capacity has a height of 150 pixels or more", height >= 150, height);
  const capacityNames = (): number => $$("#capacity .visuals-label").filter((name) => !name.classList.contains("visuals-label-off")).length;
  check("the picture names its marks", await until(() => capacityNames() >= 3, 8000), capacityNames());
}
const flatMarks = $$("#capacity-cards svg");
// One picture for each of the four types, the switch and the packets. The packets card moves with the time, as the belt and the beam do.
check("the list has a flat picture of each type, of the switch and of the packets", flatMarks.length === 7, flatMarks.length);
check("the packets card has its own flat picture and a name", $$(`${capacityCard("packets")} svg`).length === 1 && /^Packets?[^:]*: .+\.$/.test($(capacityCard("packets"))?.getAttribute("aria-label") ?? ""), $(capacityCard("packets"))?.getAttribute("aria-label"));
check("each flat picture has a size, and fits in its card", flatMarks.every((picture) => picture.getBoundingClientRect().height > 30 && picture.getBoundingClientRect().right <= (picture.parentElement?.getBoundingClientRect().right ?? 0)), flatMarks.map((picture) => picture.getBoundingClientRect().height));
check("each card has a name with its values", $$("#capacity-cards .capacity-card").every((card) => /^[^:]+: .+\.$/.test(card.getAttribute("aria-label") ?? "")), $$("#capacity-cards .capacity-card").map((card) => card.getAttribute("aria-label")));
check("the flat pictures have the colors of the page", $(`${capacityCard("load")} [data-part="fill"]`)?.getAttribute("stroke") === getComputedStyle(document.documentElement).getPropertyValue("--level-over").trim(), $(`${capacityCard("load")} [data-part="fill"]`)?.getAttribute("stroke"));
check("the switch has its five ports", $$(`${capacityCard("switch")} [data-port]`).length === 5, $$(`${capacityCard("switch")} [data-port]`).length);
click(capacityCard("memory"));
check("a card selects its mark", await until(() => pressed(capacityCard("memory")) === "true" && text("#capacity-readout") === "Memory: 28 GB used, 12 GB held, 24 GB free of 64 GB. OK."), text("#capacity-readout"));
click(capacityCard("memory"));
check("a second click on the card removes the selection", await until(() => pressed(capacityCard("memory")) === "false" && text("#capacity-readout") === ""), text("#capacity-readout"));
const capacityTime = $("#capacity-time [role=slider], #capacity-time input[type=range]");
const queueBefore = $(`${capacityCard("queue")} svg`)?.outerHTML;
capacityTime?.focus();
capacityTime?.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true, cancelable: true }));
check("the control of the time moves the jobs of the flat queue", await until(() => $(`${capacityCard("queue")} svg`)?.outerHTML !== queueBefore, 4000), capacityTime?.getAttribute("aria-valuetext"));

// The chart of a forecast: a fan of the entry `charts`. Its slider gives the steps to a keyboard, and the pointer finds the nearest step.
$("#fan")?.scrollIntoView();
const FAN = "#fan .visuals-fan";
const FAN_AT = "#fan .visuals-fan-at";
const FAN_READOUT = "#fan .visuals-fan-readout";
const fanParts = (): string => $$("#fan .visuals-chart-entry").map((part) => part.textContent).join(", ");
const fanSample = (id: string): string => `#fan-views [data-fan="${id}"]`;
check("the page shows the chart of the forecast", await until(() => $(`${FAN}[data-state="ready"] .visuals-fan-picture .visuals-fan-middle`) !== null, 8000), $(FAN)?.getAttribute("data-state"));
check("the chart has two bands and one line on top", $$("#fan .visuals-fan-picture .visuals-fan-band").length === 2 && $$("#fan .visuals-fan-picture .visuals-fan-line").length === 1, [$$("#fan .visuals-fan-picture .visuals-fan-band").length, $$("#fan .visuals-fan-picture .visuals-fan-line").length]);
check("the legend names each part of the chart", fanParts() === "Median, 5 of 10 runs, 8 of 10 runs, Real path", fanParts());
check("the chart has the name of its sample", text("#fan-title") !== "" && $(FAN)?.getAttribute("aria-label") === text("#fan-title"), [text("#fan-title"), $(FAN)?.getAttribute("aria-label")]);
check("the first sample is on", pressed(fanSample("queue")) === "true" && pressed(fanSample("plans")) === "false", [pressed(fanSample("queue")), pressed(fanSample("plans"))]);
{
  // Each text of the axis of the steps is clear of the text before it, also on a phone.
  const ticks = $$("#fan .visuals-fan-picture text")
    .map((tick) => tick.getBoundingClientRect())
    .filter((box) => box.width > 0);
  const frame = $("#fan .visuals-fan-plot")?.getBoundingClientRect();
  const row = ticks.filter((box) => frame !== undefined && box.top >= frame.bottom - 30).sort((a, b) => a.left - b.left);
  check("the axis of the steps has two texts or more", row.length >= 2, row.length);
  check("no text of the axis is on a different text", row.every((box, at) => at === 0 || box.left >= (row[at - 1]?.right ?? 0)), row.map((box) => [Math.round(box.left), Math.round(box.right)]));
}
check("the readout is empty before a step", text(FAN_READOUT) === "", text(FAN_READOUT));

const fanSlider = $("#fan .visuals-fan-range") as HTMLInputElement | null;
check("the chart has a slider for a keyboard, with one stop for each step", fanSlider?.max === "30" && fanSlider.getAttribute("aria-label") === text("#fan-title"), [fanSlider?.max, fanSlider?.getAttribute("aria-label")]);
if (fanSlider !== null) {
  fanSlider.value = "12";
  fanSlider.dispatchEvent(new Event("input", { bubbles: true }));
  check("the slider chooses a step, and the readout shows its values", await until(() => text(FAN_AT) === "+12 min"), text(FAN_READOUT));
  check("the readout has the middle, each band and the line", $$(`${FAN_READOUT} .visuals-fan-item`).length === 4 && text(`${FAN_READOUT} .visuals-fan-value`) === "17.3", text(FAN_READOUT));
  check("the slider tells the values to a screen reader", fanSlider.getAttribute("aria-valuetext") === "+12 min. Median: 17.3. 5 of 10 runs: 14.8 to 19.9. 8 of 10 runs: 12.5 to 22.2. Real path: 16.", fanSlider.getAttribute("aria-valuetext"));
  check("the picture shows the chosen step: a line and a dot on each line", $("#fan .visuals-fan-cross")?.hasAttribute("data-on") === true && $$("#fan .visuals-fan-dot").length === 2, $$("#fan .visuals-fan-dot").length);
  fanSlider.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
  check("the key Escape leaves the step", await until(() => text(FAN_READOUT) === "" && $("#fan .visuals-fan-cross")?.hasAttribute("data-on") === false), text(FAN_READOUT));
}

const fanPlot = $("#fan .visuals-fan-plot");
if (fanPlot !== null) {
  const point = (type: string, part: number): void => {
    const box = fanPlot.getBoundingClientRect();
    fanPlot.dispatchEvent(new PointerEvent(type, { pointerId: 1, pointerType: "mouse", isPrimary: true, bubbles: true, cancelable: true, clientX: box.left + box.width * part, clientY: box.top + box.height / 2, button: -1, buttons: 0 }));
  };
  point("pointermove", 0.999);
  check("the pointer finds the nearest step", await until(() => text(FAN_AT) === "+30 min"), text(FAN_READOUT));
  check("a line has no value after its last point", $$(`${FAN_READOUT} .visuals-fan-item`).length === 3 && $$("#fan .visuals-fan-dot").length === 1, text(FAN_READOUT));
  point("pointerleave", 0.999);
  check("the readout is empty after the pointer leaves the chart", await until(() => text(FAN_READOUT) === ""), text(FAN_READOUT));
  // A press in the plot: the step of the press stays in the readout after the press ends.
  const box = fanPlot.getBoundingClientRect();
  await pressKeeps("the fan", fanPlot, fanSlider, () => text(FAN_AT), "+30 min", box.left + box.width * 0.999, box.top + box.height / 2);
}

// The table has the values of the chart, and the row under the pointer is the step of the chart.
const fanData = $("#fan-data") as HTMLDetailsElement | null;
if (fanData !== null) fanData.open = true;
const fanRows = (): HTMLElement[] => $$("#fan-table tbody tr");
check("the table has one row for each step", fanRows().length === 31 && $$("#fan-table thead th").length === 7, [fanRows().length, $$("#fan-table thead th").length]);
check("a row has the values of its step", fanRows()[12]?.textContent === "+12 min12.514.817.319.922.216", fanRows()[12]?.textContent);
fanRows()[5]?.dispatchEvent(new PointerEvent("pointerover", { pointerId: 1, pointerType: "mouse", isPrimary: true, bubbles: true }));
check("the row under the pointer is the step of the chart", await until(() => text(FAN_AT) === "+5 min" && fanRows()[5]?.classList.contains("is-step") === true), text(FAN_READOUT));
$("#fan-table")?.dispatchEvent(new PointerEvent("pointerleave", { pointerId: 1, pointerType: "mouse", isPrimary: true }));
check("the chart has no step after the pointer leaves the table", await until(() => text(FAN_READOUT) === "" && $$("#fan-table .is-step").length === 0), text(FAN_READOUT));

// The slider of the present gives the real path its next points. The chart then draws only that path again.
const fanNow = $("#fan-now") as HTMLInputElement | null;
check(
  "the fan has a slider of the present, at the last minute of the real path",
  fanNow?.min === "0" && fanNow.max === "30" && fanNow.value === "18" && text("#fan-now-text") === "+18 min" && fanNow.getAttribute("aria-valuetext") === "+18 min" && shown("#fan-clock"),
  [fanNow?.min, fanNow?.max, fanNow?.value, text("#fan-now-text")],
);
if (fanNow !== null) {
  const part = (name: string): Element | null => $(`#fan .visuals-fan-picture ${name}`);
  const line = (): string => part(".visuals-fan-line")?.getAttribute("d") ?? "";
  const last = (row: number): string => fanRows()[row]?.lastElementChild?.textContent ?? "";
  const fanAt = (minute: number): void => {
    fanNow.value = String(minute);
    fanNow.dispatchEvent(new Event("input", { bubbles: true }));
  };
  // A chart that draws its whole picture again makes new elements. These elements stay in the page only when it draws the path alone.
  const kept = [part(".visuals-fan-band"), part(".visuals-fan-middle"), part("text"), part(".visuals-chart-grid"), part(".visuals-fan-line"), $("#fan .visuals-chart-entry")];
  const before = line();
  check("the real path ends at the present", before !== "" && last(18) === "17" && last(19) === "", [before.length, last(18), last(19)]);
  fanAt(24);
  check("a later present makes the real path longer", await until(() => text("#fan-now-text") === "+24 min" && line().length > before.length && line().startsWith(before)), [before.length, line().length]);
  check(
    "the chart draws only the path again: each other part is the same element",
    kept.every((element) => element?.isConnected === true),
    kept.map((element) => element?.isConnected),
  );
  check("the table has the new points of the real path", last(24) === "4" && last(25) === "", [last(24), last(25)]);
  if (fanSlider !== null) {
    fanSlider.value = "24";
    fanSlider.dispatchEvent(new Event("input", { bubbles: true }));
    check("the readout has the new point of the real path", await until(() => text(FAN_AT) === "+24 min" && $$(`${FAN_READOUT} .visuals-fan-item`).length === 4 && $$("#fan .visuals-fan-dot").length === 2), text(FAN_READOUT));
    fanSlider.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
  }
  fanAt(0);
  check("the real path is one point at the start of the forecast", await until(() => text("#fan-now-text") === "+0 min" && line() !== "" && line().length < before.length), line());
  fanAt(18);
  check("the present comes back to the minute 18", await until(() => line() === before && last(19) === "" && text(FAN_READOUT) === ""), [line() === before, last(19), text(FAN_READOUT)]);
}

// A button gives the data of a second sample to the same chart. Its values are on the two sides of zero.
click(fanSample("plans"));
check("a button changes the sample of the chart", await until(() => pressed(fanSample("plans")) === "true" && pressed(fanSample("queue")) === "false" && fanParts() === "Median, 8 of 10 runs"), fanParts());
check("the chart of the second sample has one band, no line on top and the line of zero", $$("#fan .visuals-fan-picture .visuals-fan-band").length === 1 && $$("#fan .visuals-fan-picture .visuals-fan-line").length === 0 && $("#fan .visuals-chart-zero") !== null, [$$("#fan .visuals-fan-picture .visuals-fan-band").length, $("#fan .visuals-chart-zero") !== null]);
check("the chart has the name of the second sample", text("#fan-title").includes("plan B") && $(FAN)?.getAttribute("aria-label") === text("#fan-title"), text("#fan-title"));
check("the table has the rows of the second sample", fanRows().length === 13 && $$("#fan-table thead th").length === 4, [fanRows().length, $$("#fan-table thead th").length]);
check("a sample with no real path has no slider of the present", !shown("#fan-clock"), $("#fan-clock")?.hidden);
// The wide table of the first sample is in view for the measure of the page.
click(fanSample("queue"));
check("the first sample comes back", await until(() => fanRows().length === 31 && fanParts() === "Median, 5 of 10 runs, 8 of 10 runs, Real path" && shown("#fan-clock") && fanNow?.value === "18"), [fanParts(), fanNow?.value]);

// The chart of work on lanes: the lanes of the entry `charts/lanes`. Its slider gives the bars to a keyboard, and the pointer finds the bar below it.
$("#lanes")?.scrollIntoView();
const LANES = "#lanes .visuals-lanes";
const LANES_PICTURE = "#lanes .visuals-lanes-picture";
const LANES_READOUT = "#lanes .visuals-lanes-readout";
const LANES_SUMMARY = "#lanes .visuals-lanes-summary";
const LANES_PARTS = "Build, Test, Deploy, Planned, Capacity, Over the capacity";
const lanesParts = (): string => $$("#lanes .visuals-chart-entry").map((part) => part.textContent).join(", ");
const lanesSample = (id: string): string => `#lanes-views [data-sample="${id}"]`;
/** The number of the parts of one kind in the picture. The legend has signs of the same kinds, and the count does not have them. */
const lanesCount = (name: string): number => $$(`${LANES_PICTURE} .visuals-lanes-${name}`).length;
const lanesHeads = (): string => $$(`${LANES_PICTURE} .visuals-lanes-head`).map((head) => head.textContent).join(" | ");
const lanesFacts = (): string => $$(`${LANES_READOUT} .visuals-lanes-fact`).map((fact) => fact.textContent).join(" | ");
const lanesOn = (): number => $$(`${LANES_PICTURE} .visuals-lanes-mark[data-on]`).length;
const lanesRows = (): HTMLElement[] => $$("#lanes-table tbody tr");
check("the page shows the chart of the lanes", await until(() => $(`${LANES}[data-state="ready"] .visuals-lanes-picture .visuals-lanes-mark`) !== null, 8000), $(LANES)?.getAttribute("data-state"));
check("the chart has one mark for each bar of its lane", lanesCount("mark") === 8 && $(LANES)?.getAttribute("data-lanes") === "1", [lanesCount("mark"), $(LANES)?.getAttribute("data-lanes")]);
check("a bar is solid until the present, and a ghost after it", lanesCount("bar") === 5 && lanesCount("ghost") === 5, [lanesCount("bar"), lanesCount("ghost")]);
check("the legend names each part of the lanes", lanesParts() === LANES_PARTS, lanesParts());
check("the lanes have the name of their sample", text("#lanes-title") !== "" && $(LANES)?.getAttribute("aria-label") === text("#lanes-title"), [text("#lanes-title"), $(LANES)?.getAttribute("aria-label")]);
check("the first sample of the lanes is on", pressed(lanesSample("memory")) === "true" && pressed(lanesSample("host")) === "false", [pressed(lanesSample("memory")), pressed(lanesSample("host"))]);
{
  const drawn = (name: string): boolean => ($(`${LANES_PICTURE} .visuals-lanes-${name}`)?.getAttribute("d") ?? "") !== "";
  check("the picture has the line of the capacity, the line of the present and the hatch", drawn("capacity") && drawn("now") && drawn("over") && text(`${LANES_PICTURE} .visuals-lanes-at`) === "Now", [drawn("capacity"), drawn("now"), drawn("over"), text(`${LANES_PICTURE} .visuals-lanes-at`)]);
}
check("the head of the lane tells its load at the present", lanesHeads() === "Memory: 12 GB of 16 GB now", lanesHeads());
check("the chart tells its lanes to a screen reader", text(LANES_SUMMARY) === "Memory: 12 GB of 16 GB now. 2 running. 3 planned.", text(LANES_SUMMARY));
{
  // Each text of the axis of the time is clear of the text before it, also on a phone. The text at the line of the present is one of them.
  const row = $$(`${LANES_PICTURE} text[dy="0.8em"]`)
    .map((tick) => tick.getBoundingClientRect())
    .filter((box) => box.width > 0)
    .sort((a, b) => a.left - b.left);
  check("the axis of the time has two texts or more", row.length >= 2, row.length);
  check("no text of the axis of the time is on a different text", row.every((box, at) => at === 0 || box.left >= (row[at - 1]?.right ?? 0)), row.map((box) => [Math.round(box.left), Math.round(box.right)]));
}
check("the readout of the lanes is empty before a bar", text(LANES_READOUT) === "" && lanesOn() === 0, text(LANES_READOUT));

const lanesSlider = $("#lanes .visuals-lanes-range") as HTMLInputElement | null;
check("the lanes have a slider for a keyboard, with one stop for each bar", lanesSlider?.max === "7" && lanesSlider.getAttribute("aria-label") === text("#lanes-title"), [lanesSlider?.max, lanesSlider?.getAttribute("aria-label")]);
if (lanesSlider !== null) {
  lanesSlider.value = "5";
  lanesSlider.dispatchEvent(new Event("input", { bubbles: true }));
  check("the slider chooses a bar, and the readout shows it", await until(() => text(`${LANES_READOUT} .visuals-lanes-name`) === "Build docs: 6 GB"), text(LANES_READOUT));
  check("the readout has the time, the state and the group of the bar", lanesFacts() === "10:10 to 10:45 | Planned | Build", lanesFacts());
  check("the slider tells the bar to a screen reader", lanesSlider.getAttribute("aria-valuetext") === "Memory. Build docs: 6 GB. Build. 10:10 to 10:45. Planned.", lanesSlider.getAttribute("aria-valuetext"));
  check("the picture and the table show the chosen bar", lanesOn() === 1 && lanesRows()[5]?.classList.contains("is-step") === true, [lanesOn(), lanesRows()[5]?.className]);
  lanesSlider.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
  check("the key Escape leaves the bar", await until(() => text(LANES_READOUT) === "" && lanesOn() === 0 && $$("#lanes-table .is-step").length === 0), text(LANES_READOUT));
}

const lanesPlot = $("#lanes .visuals-lanes-plot");
const lanesFirst = $(`${LANES_PICTURE} .visuals-lanes-mark`);
if (lanesPlot !== null && lanesFirst !== null) {
  // The middle of the first bar of the picture.
  const box = lanesFirst.getBoundingClientRect();
  const point = (type: string): void => {
    lanesPlot.dispatchEvent(new PointerEvent(type, { pointerId: 1, pointerType: "mouse", isPrimary: true, bubbles: true, cancelable: true, clientX: box.left + box.width / 2, clientY: box.top + box.height / 2, button: -1, buttons: 0 }));
  };
  point("pointermove");
  check("the pointer finds the bar below it", await until(() => text(`${LANES_READOUT} .visuals-lanes-name`) === "Build api: 8 GB"), text(LANES_READOUT));
  check("a bar that ended tells its state", lanesFacts() === "9:00 to 9:30 | Done | Build", lanesFacts());
  point("pointerleave");
  check("the readout is empty after the pointer leaves the lanes", await until(() => text(LANES_READOUT) === ""), text(LANES_READOUT));
  // A press on a bar: the bar of the press stays in the readout after the press ends.
  await pressKeeps("the lanes", lanesPlot, lanesSlider, () => text(`${LANES_READOUT} .visuals-lanes-name`), "Build api: 8 GB", box.left + box.width / 2, box.top + box.height / 2);
}

// The slider of the present replays the morning: a planned bar starts and becomes solid.
const lanesNow = $("#lanes-now") as HTMLInputElement | null;
const lanesAt = (minute: number): void => {
  if (lanesNow === null) return;
  lanesNow.value = String(minute);
  lanesNow.dispatchEvent(new Event("input", { bubbles: true }));
};
check("the slider of the present starts at 10:00", lanesNow?.value === "60" && text("#lanes-now-text") === "10:00" && lanesNow.getAttribute("aria-valuetext") === "10:00", [lanesNow?.value, text("#lanes-now-text")]);
lanesAt(90);
check("a later present starts each bar of that time", await until(() => text("#lanes-now-text") === "10:30" && text(LANES_SUMMARY) === "Memory: 18 GB of 16 GB now. 4 running. 0 planned."), text(LANES_SUMMARY));
check("a bar that started is solid until the present", lanesCount("bar") === 8 && lanesCount("ghost") === 4 && lanesParts() === LANES_PARTS, [lanesCount("bar"), lanesCount("ghost"), lanesParts()]);
lanesAt(120);
check("each bar is solid at the end of the morning", await until(() => lanesCount("bar") === 8 && lanesCount("ghost") === 0), [lanesCount("bar"), lanesCount("ghost")]);
check("the legend has no ghost when no bar has one", lanesParts() === "Build, Test, Deploy, Capacity, Over the capacity", lanesParts());
lanesAt(60);
check("the present comes back to 10:00", await until(() => text("#lanes-now-text") === "10:00" && lanesCount("ghost") === 5), [text("#lanes-now-text"), lanesCount("ghost")]);

// The table has the bars of the chart, and the row under the pointer is the bar of the chart.
const lanesData = $("#lanes-data") as HTMLDetailsElement | null;
if (lanesData !== null) lanesData.open = true;
check("the table has one row for each bar", lanesRows().length === 8 && $$("#lanes-table thead th").length === 7, [lanesRows().length, $$("#lanes-table thead th").length]);
check("a row has the texts of its bar", lanesRows()[5]?.textContent === "MemoryBuild docsBuild10:1010:456 GBPlanned", lanesRows()[5]?.textContent);
lanesRows()[2]?.dispatchEvent(new PointerEvent("pointerover", { pointerId: 1, pointerType: "mouse", isPrimary: true, bubbles: true }));
check("the row under the pointer is the bar of the chart", await until(() => text(`${LANES_READOUT} .visuals-lanes-name`) === "Build web: 8 GB" && lanesRows()[2]?.classList.contains("is-step") === true), text(LANES_READOUT));
$("#lanes-table")?.dispatchEvent(new PointerEvent("pointerleave", { pointerId: 1, pointerType: "mouse", isPrimary: true }));
check("the chart has no bar after the pointer leaves the table", await until(() => text(LANES_READOUT) === "" && $$("#lanes-table .is-step").length === 0), text(LANES_READOUT));

// A button gives the data of a second sample to the same chart: two lanes, each with its own unit, on one axis of the time.
click(lanesSample("host"));
check("a button changes the sample of the lanes", await until(() => pressed(lanesSample("host")) === "true" && pressed(lanesSample("memory")) === "false" && $(LANES)?.getAttribute("data-lanes") === "2"), $(LANES)?.getAttribute("data-lanes"));
check("the second sample has two lanes, and each lane has its head", await until(() => lanesCount("mark") === 16) && lanesHeads() === "Memory: 12 GB of 16 GB now | Processors: 6 of 8 now", [lanesCount("mark"), lanesHeads()]);
check("the lanes have the name of the second sample", text("#lanes-title").includes("processors") && $(LANES)?.getAttribute("aria-label") === text("#lanes-title"), text("#lanes-title"));
check("the table has the rows of the two lanes", lanesRows().length === 16 && lanesSlider?.max === "15", [lanesRows().length, lanesSlider?.max]);
{
  // A bar is at the same time in each lane, so its two marks have the same left side and the same width.
  const marks = $$(`${LANES_PICTURE} .visuals-lanes-mark`).map((mark) => mark.getBoundingClientRect());
  const same = marks.slice(0, 8).every((box, at) => Math.abs(box.left - (marks[at + 8]?.left ?? NaN)) < 0.5 && Math.abs(box.width - (marks[at + 8]?.width ?? NaN)) < 0.5);
  check("the two lanes have one axis of the time", marks.length === 16 && same, marks.map((box) => [Math.round(box.left), Math.round(box.width)]));
}
if (lanesSlider !== null) {
  lanesSlider.value = "13";
  lanesSlider.dispatchEvent(new Event("input", { bubbles: true }));
  check("a bar of the second lane tells its lane", await until(() => lanesFacts() === "10:10 to 10:45 | Planned | Build | Processors"), lanesFacts());
  check("a size of the second lane has the unit of that lane", lanesSlider.getAttribute("aria-valuetext") === "Processors. Build docs: 4. Build. 10:10 to 10:45. Planned.", lanesSlider.getAttribute("aria-valuetext"));
  lanesSlider.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
}
// The third sample has each part of a pool: nine kinds, the used part of a job, a marker and a capacity that changes.
click(lanesSample("pool"));
check("the third sample has nine kinds with three colors and three patterns", await until(() => new Set($$(`${LANES} .visuals-chart-entry`).slice(0, 9).map((entry) => `${entry.querySelector("[data-series]")?.getAttribute("data-series") ?? ""} ${entry.querySelector("[data-pattern]")?.getAttribute("data-pattern") ?? ""}`)).size === 9), lanesParts());
check("a bar shows the part that its job uses", lanesCount("used") === 7 && lanesParts().includes("Used"), [lanesCount("used"), lanesParts()]);
{
  const line = $(`${LANES_PICTURE} .visuals-lanes-capacity`)?.getAttribute("d") ?? "";
  check("the line of the capacity has a step at each change", line.split("L").length === 6, line);
  const names = $$(`${LANES_PICTURE} .visuals-lanes-at`).map((name) => name.textContent).join(", ");
  check("the marker has a line and its name", names === "Now, Release" && ($(`${LANES_PICTURE} .visuals-lanes-marker`)?.getAttribute("d") ?? "") !== "", names);
  const held = $(`${LANES_PICTURE} .visuals-lanes-bar[data-held]`);
  const used = $(`${LANES_PICTURE} .visuals-lanes-used`);
  check("the used part and the held part have different colors", held !== null && used !== null && getComputedStyle(held).fill !== getComputedStyle(used).fill, [held === null ? "" : getComputedStyle(held).fill, used === null ? "" : getComputedStyle(used).fill]);
}
{
  // A step of the present keeps the elements of the bars, and the chosen bar stays chosen.
  const before = $$(`${LANES_PICTURE} .visuals-lanes-mark`);
  if (lanesSlider !== null) {
    lanesSlider.value = "6";
    lanesSlider.dispatchEvent(new Event("input", { bubbles: true }));
  }
  lanesAt(65);
  await until(() => text("#lanes-now-text") === "10:05");
  const after = $$(`${LANES_PICTURE} .visuals-lanes-mark`);
  check("new data keeps the element of each bar with an id", before.length === 10 && before.every((mark, at) => mark === after[at]), [before.length, after.length]);
  check("new data keeps the chosen bar", text(`${LANES_READOUT} .visuals-lanes-name`) === "Fuzz 9:45: 2" && lanesFacts().startsWith("1 used") && lanesOn() === 1, text(LANES_READOUT));
  lanesSlider?.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
  lanesAt(60);
}
click(lanesSample("memory"));
check("the first sample of the lanes comes back", await until(() => lanesRows().length === 8 && $(LANES)?.getAttribute("data-lanes") === "1" && text(LANES_READOUT) === ""), [lanesRows().length, text(LANES_READOUT)]);


// The line chart: the chart of the entry `charts/line`. Its slider gives the times to a keyboard, and the pointer finds the nearest time.
$("#line")?.scrollIntoView();
const LINE = "#line .visuals-line";
const LINE_PICTURE = "#line .visuals-line-picture";
const LINE_READOUT = "#line .visuals-line-readout";
const LINE_AT = "#line .visuals-line-at";
const lineParts = (): string => $$("#line .visuals-chart-entry").map((part) => part.textContent).join(", ");
const lineValues = (): string => $$(`${LINE_READOUT} .visuals-line-item`).map((item) => item.textContent).join(" | ");
const lineSample = (id: string): string => `#line-views [data-sample="${id}"]`;
const lineCount = (name: string): number => $$(`${LINE_PICTURE} .visuals-line-${name}`).length;
const lineRows = (): HTMLElement[] => $$("#line-table tbody tr");
check("the page shows the line chart", await until(() => $(`${LINE}[data-state="ready"] .visuals-line-picture .visuals-line-line`) !== null, 8000), $(LINE)?.getAttribute("data-state"));
check("the line chart has two lines, the difference curve and no band", lineCount("line") === 3 && lineCount("band") === 0 && $(LINE)?.hasAttribute("data-difference") === true, [lineCount("line"), lineCount("band")]);
check("the legend names each line", lineParts() === "Plan, Real", lineParts());
check("the difference curve has its name above its plot", text(`${LINE_PICTURE} .visuals-line-head`) === "Real minus Plan", text(`${LINE_PICTURE} .visuals-line-head`));
check("the line chart has the name of its sample", text("#line-title") !== "" && $(LINE)?.getAttribute("aria-label") === text("#line-title"), [text("#line-title"), $(LINE)?.getAttribute("aria-label")]);
check("the first sample of the line chart is on", pressed(lineSample("plan")) === "true" && pressed(lineSample("forecast")) === "false", [pressed(lineSample("plan")), pressed(lineSample("forecast"))]);
{
  // Each text of the axis of the time is clear of the text before it, also on a phone. No mark is out of the picture.
  const row = $$(`${LINE_PICTURE} text[dy="0.8em"]`)
    .map((tick) => tick.getBoundingClientRect())
    .filter((box) => box.width > 0)
    .sort((a, b) => a.left - b.left);
  check("the axis of the time of the line chart has two texts or more", row.length >= 2, row.length);
  check("no text of that axis is on a different text", row.every((box, at) => at === 0 || box.left >= (row[at - 1]?.right ?? 0)), row.map((box) => [Math.round(box.left), Math.round(box.right)]));
  const frame = $("#line .visuals-line-plot")?.getBoundingClientRect();
  const boxes = $$(`${LINE_PICTURE} :is(text, .visuals-line-line)`).map((part) => part.getBoundingClientRect());
  const out = boxes.filter((box) => frame === undefined || box.left < frame.left - 2 || box.right > frame.right + 2 || box.top < frame.top - 8 || box.bottom > frame.bottom + 8);
  check("each line and each text is in the picture", out.length === 0, out.map((box) => [box.left, box.top, box.right, box.bottom].map(Math.round)));
}
check("the readout of the line chart is empty before a time", text(LINE_READOUT) === "", text(LINE_READOUT));

const lineSlider = $("#line .visuals-line-range") as HTMLInputElement | null;
check("the line chart has a slider for a keyboard, with one stop for each time", lineSlider?.max === "13" && lineSlider.getAttribute("aria-label") === text("#line-title"), [lineSlider?.max, lineSlider?.getAttribute("aria-label")]);
if (lineSlider !== null) {
  const slide = (index: number): void => {
    lineSlider.value = String(index);
    lineSlider.dispatchEvent(new Event("input", { bubbles: true }));
  };
  slide(5);
  check("the slider chooses a time, and the readout shows it", await until(() => text(LINE_AT) === "Dec 6, 2026"), text(LINE_READOUT));
  check("the readout has each line and the difference", lineValues() === "Plan 40 | Real 44 | Real minus Plan +4", lineValues());
  check("the slider tells the values of the time to a screen reader", lineSlider.getAttribute("aria-valuetext") === "Dec 6, 2026. Plan: 40. Real: 44. Real minus Plan: +4.", lineSlider.getAttribute("aria-valuetext"));
  check("the picture has a dot on each line and on the difference curve", $("#line .visuals-line-cross")?.hasAttribute("data-on") === true && lineCount("dot") === 3, lineCount("dot"));
  slide(4);
  check("the difference is zero where the two lines are equal", await until(() => lineValues() === "Plan 32 | Real 32 | Real minus Plan 0"), lineValues());
  const zeros = $$(`${LINE_PICTURE} .visuals-chart-zero`).map((line) => line.getBoundingClientRect().top);
  const dot = $(`${LINE_PICTURE} .visuals-line-dot[data-series="difference"]`)?.getBoundingClientRect();
  check("the dot of that time is on the line of zero", dot !== undefined && zeros.some((top) => Math.abs(top - (dot.top + dot.height / 2)) < 1.5), [dot?.top, zeros]);
  lineSlider.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
  check("the key Escape leaves the time", await until(() => text(LINE_READOUT) === "" && $("#line .visuals-line-cross")?.hasAttribute("data-on") === false), text(LINE_READOUT));
}

const linePlot = $("#line .visuals-line-plot");
if (linePlot !== null) {
  const point = (type: string, part: number): void => {
    const box = linePlot.getBoundingClientRect();
    linePlot.dispatchEvent(new PointerEvent(type, { pointerId: 1, pointerType: "mouse", isPrimary: true, bubbles: true, cancelable: true, clientX: box.left + box.width * part, clientY: box.top + box.height / 2, button: -1, buttons: 0 }));
  };
  point("pointermove", 0.999);
  check("the pointer finds the nearest time", await until(() => text(LINE_AT) === "Dec 14, 2026"), text(LINE_READOUT));
  check("a line that ended has no value and no dot", lineValues() === "Plan 80" && lineCount("dot") === 1, [lineValues(), lineCount("dot")]);
  point("pointerleave", 0.999);
  check("the readout is empty after the pointer leaves the line chart", await until(() => text(LINE_READOUT) === ""), text(LINE_READOUT));
  const box = linePlot.getBoundingClientRect();
  await pressKeeps("the line chart", linePlot, lineSlider, () => text(LINE_AT), "Dec 14, 2026", box.left + box.width * 0.999, box.top + box.height / 2);
}

// The table has the values of the chart, and the row under the pointer is the time of the chart.
const lineDetails = $("#line-data") as HTMLDetailsElement | null;
if (lineDetails !== null) lineDetails.open = true;
check("the table has one row for each time", lineRows().length === 14 && $$("#line-table thead th").length === 4, [lineRows().length, $$("#line-table thead th").length]);
check("a row has the values of its time", lineRows()[5]?.textContent === "Dec 6, 20264044+4", lineRows()[5]?.textContent);
lineRows()[2]?.dispatchEvent(new PointerEvent("pointerover", { pointerId: 1, pointerType: "mouse", isPrimary: true, bubbles: true }));
check("the row under the pointer is the time of the chart", await until(() => text(LINE_AT) === "Dec 3, 2026" && lineRows()[2]?.classList.contains("is-step") === true), text(LINE_READOUT));
$("#line-table")?.dispatchEvent(new PointerEvent("pointerleave", { pointerId: 1, pointerType: "mouse", isPrimary: true }));
check("the line chart has no time after the pointer leaves the table", await until(() => text(LINE_READOUT) === "" && $$("#line-table .is-step").length === 0), text(LINE_READOUT));

// A button gives the data of a second sample to the same chart: a measured line, and a forecast with its band.
click(lineSample("forecast"));
check("a button changes the sample of the line chart", await until(() => pressed(lineSample("forecast")) === "true" && lineParts() === "Measured, Forecast, Forecast range"), lineParts());
check("the second sample has one band and no difference curve", lineCount("band") === 1 && lineCount("line") === 2 && $(LINE)?.hasAttribute("data-difference") === false, [lineCount("band"), lineCount("line")]);
if (lineSlider !== null) {
  lineSlider.value = "30";
  lineSlider.dispatchEvent(new Event("input", { bubbles: true }));
  check("the readout has the range of the forecast", await until(() => text(LINE_AT) === "Dec 2, 2026, 06:00 UTC" && lineValues() === "Forecast 136 | Forecast range 87 to 199"), [text(LINE_AT), lineValues()]);
  lineSlider.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
}
click(lineSample("plan"));
check("the first sample of the line chart comes back", await until(() => lineRows().length === 14 && lineParts() === "Plan, Real" && text(LINE_READOUT) === ""), [lineRows().length, lineParts()]);

// The bar chart: the chart of the entry `charts/bars`. Its slider has one stop for each bar, and the bars are flat when the columns do not fit.
$("#bars")?.scrollIntoView();
const BARS = "#bars .visuals-bars";
const BARS_PICTURE = "#bars .visuals-bars-picture";
const BARS_READOUT = "#bars .visuals-bars-readout";
const barsSample = (id: string): string => `#bars-views [data-sample="${id}"]`;
const barsParts = (name: string): HTMLElement[] => $$(`${BARS_PICTURE} .visuals-bars-${name}`);
const barsRows = (): HTMLElement[] => $$("#bars-table tbody tr");
const barsFlat = (): boolean => $(BARS)?.getAttribute("data-direction") === "flat";
/** This function checks that each text of the picture is in the picture, and that no two texts overlap. */
const barsClear = (name: string): void => {
  const frame = $("#bars .visuals-bars-plot")?.getBoundingClientRect();
  const boxes = $$(`${BARS_PICTURE} text`)
    .map((part) => ({ text: part.textContent, box: part.getBoundingClientRect() }))
    .filter(({ box }) => box.width > 0);
  const out = boxes.filter(({ box }) => frame === undefined || box.left < frame.left - 2 || box.right > frame.right + 2 || box.top < frame.top - 4 || box.bottom > frame.bottom + 4);
  check(`each text of the bar chart is in the picture: ${name}`, boxes.length > 0 && out.length === 0, out.map((item) => item.text));
  // The box of a text in a browser is higher than its letters, so two lines can share two pixels.
  const on = boxes.flatMap((a, at) => boxes.slice(at + 1).filter((b) => a.box.left < b.box.right && b.box.left < a.box.right && a.box.top + 2 < b.box.bottom && b.box.top + 2 < a.box.bottom).map((b) => `${a.text} and ${b.text}`));
  check(`no text of the bar chart is on a different text: ${name}`, on.length === 0, on);
};
check("the page shows the bar chart", await until(() => $(`${BARS}[data-state="ready"] .visuals-bars-mark`) !== null && barsParts("mark").length > 0, 8000), $(BARS)?.getAttribute("data-state"));
check("the bar chart has one bar for each value of the sample", barsParts("mark").length === 10, barsParts("mark").length);
check("the legend names each series of the bars", $$("#bars .visuals-chart-entry").map((part) => part.textContent).join(", ") === "Linux, Windows, macOS", $$("#bars .visuals-chart-entry").map((part) => part.textContent));
check("the bar chart has the name of its sample", text("#bars-title") !== "" && $(BARS)?.getAttribute("aria-label") === text("#bars-title"), [text("#bars-title"), $(BARS)?.getAttribute("aria-label")]);
check("the first sample of the bar chart is on", pressed(barsSample("groups")) === "true" && pressed(barsSample("stacks")) === "false", [pressed(barsSample("groups")), pressed(barsSample("stacks"))]);
check("the bars of the first sample stay columns at each width, because the columns fit", !barsFlat(), [$(BARS)?.getAttribute("data-direction"), $("#bars .visuals-bars-plot")?.clientWidth]);
{
  // The longest bar is the largest value: the jobs of the step Test on Linux.
  const sizes = barsParts("mark").map((bar) => (barsFlat() ? bar.getBoundingClientRect().width : bar.getBoundingClientRect().height));
  check("the largest value has the longest bar", Math.max(...sizes) === sizes[3] && (sizes[3] ?? 0) > 60, sizes.map(Math.round));
}
barsClear("groups");
check("the readout of the bar chart is empty before a bar", text(BARS_READOUT) === "", text(BARS_READOUT));

const barsSlider = $("#bars .visuals-bars-range") as HTMLInputElement | null;
const barsSlide = (index: number): void => {
  if (barsSlider === null) return;
  barsSlider.value = String(index);
  barsSlider.dispatchEvent(new Event("input", { bubbles: true }));
};
check("the bar chart has a slider for a keyboard, with one stop for each bar", barsSlider?.max === "9" && barsSlider.getAttribute("aria-label") === text("#bars-title"), [barsSlider?.max, barsSlider?.getAttribute("aria-label")]);
barsSlide(4);
check("the slider chooses a bar, and the readout shows it", await until(() => text(BARS_READOUT) === "TestWindows 33"), text(BARS_READOUT));
check("the slider tells the bar to a screen reader", barsSlider?.getAttribute("aria-valuetext") === "Test. Windows: 33.", barsSlider?.getAttribute("aria-valuetext"));
check("the picture shows the chosen bar with a border", barsParts("mark").findIndex((bar) => bar.hasAttribute("data-on")) === 4 && $("#bars .visuals-bars-ring")?.hasAttribute("data-on") === true, barsParts("mark").map((bar) => bar.hasAttribute("data-on")));
barsSlider?.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
check("the key Escape leaves the bar", await until(() => text(BARS_READOUT) === "" && $("#bars .visuals-bars-ring")?.hasAttribute("data-on") === false), text(BARS_READOUT));

// The page of the options: this probe runs on the home page only, so it opens that page in a frame of the same width.
{
  const frame = document.createElement("iframe");
  frame.src = new URL("./charts/", location.href).href;
  frame.title = "The options of the charts";
  frame.style.cssText = "position:fixed;inset:0;width:100vw;height:100vh;border:0;z-index:9";
  document.body.append(frame);
  const example = (id: string, part: string): Element | null => frame.contentDocument?.querySelector(`#${id} ${part}`) ?? null;
  const drawn = (): readonly (string | null)[] => [...(frame.contentDocument?.querySelectorAll("#options-examples .visuals-chart") ?? [])].map((chart) => chart.getAttribute("data-state"));
  check("the page of the options draws each of its eight charts", await until(() => drawn().length === 8 && drawn().every((state) => state === "ready"), 8000), drawn());
  const direction = (id: string): string | null | undefined => example(id, ".visuals-bars")?.getAttribute("data-direction");
  check("a narrow chart keeps its columns when they fit, and has flat rows when they do not", direction("narrow-columns") === "up" && direction("narrow-rows") === "flat", [direction("narrow-columns"), direction("narrow-rows")]);
  const titles = [...(frame.contentDocument?.querySelectorAll("#axis-titles .visuals-chart-title") ?? [])].map((title) => title.textContent);
  check("a chart shows the titles of its axes", titles.join(" | ") === "Air temperature (°C) | Hour of the day (UTC)", titles);
  const counts = (): string => example("telemetry", '[role="status"]')?.textContent ?? "";
  const spans = (): number => Number(/Spans: (\d+)/.exec(counts())?.[1]);
  const before = spans();
  example("telemetry", "button")?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  check("new data gives one more span of the bar chart", before > 0 && spans() === before + 1 && counts().includes("Bars of the last render: 10."), [before, counts()]);
  frame.remove();
}

const barsPlot = $("#bars .visuals-bars-plot");
const testBar = barsParts("mark")[3]?.getBoundingClientRect();
if (barsPlot !== null && testBar !== undefined) {
  await pressKeeps("the bar chart", barsPlot, barsSlider, () => text(BARS_READOUT), "TestLinux 64", testBar.left + testBar.width / 2, testBar.top + testBar.height / 2);
}

// The table has each name of the data, and the row under the pointer is the bar of the chart.
const barsDetails = $("#bars-data") as HTMLDetailsElement | null;
if (barsDetails !== null) barsDetails.open = true;
check("the table has one row for each name", barsRows().length === 4 && $$("#bars-table thead th").length === 4, [barsRows().length, $$("#bars-table thead th").length]);
barsRows()[1]?.dispatchEvent(new PointerEvent("pointerover", { pointerId: 1, pointerType: "mouse", isPrimary: true, bubbles: true }));
check("the row under the pointer is the bar of the chart", await until(() => text(BARS_READOUT) === "TestLinux 64" && barsRows()[1]?.classList.contains("is-step") === true), text(BARS_READOUT));
$("#bars-table")?.dispatchEvent(new PointerEvent("pointerleave", { pointerId: 1, pointerType: "mouse", isPrimary: true }));
check("the bar chart has no bar after the pointer leaves the table", await until(() => text(BARS_READOUT) === "" && $$("#bars-table .is-step").length === 0), text(BARS_READOUT));

// Each button gives the data of a different sample to the same chart.
click(barsSample("stacks"));
check("a button puts the series one on top of the other", await until(() => pressed(barsSample("stacks")) === "true" && barsParts("value").map((value) => value.textContent).join(", ") === "77, 122, 52, 12"), barsParts("value").map((value) => value.textContent));
barsClear("stacks");
click(barsSample("names"));
check("a long list has flat bars, and one last bar for the other names", await until(() => barsFlat() && barsParts("mark").length === 8 && barsParts("name").at(-1)?.textContent === "Other (5)"), [barsFlat(), barsParts("name").map((name) => name.textContent)]);
check("the plot of flat bars has the height of its picture", Math.abs(($("#bars .visuals-bars-plot")?.clientHeight ?? 0) - Number($(BARS_PICTURE)?.getAttribute("height"))) <= 1, [$("#bars .visuals-bars-plot")?.clientHeight, $(BARS_PICTURE)?.getAttribute("height")]);
check("the table keeps each name of a long list", barsRows().length === 12, barsRows().length);
barsClear("names");
barsSlide(7);
check("the last bar marks the row of each of its names", await until(() => $$("#bars-table .is-step").length === 5), $$("#bars-table .is-step").length);
barsSlider?.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
click(barsSample("change"));
check("values on the two sides of zero have their bars on the two sides of its line", await until(() => barsParts("mark").length === 12), barsParts("mark").length);
{
  const line = $(`${BARS_PICTURE} .visuals-chart-zero`)?.getBoundingClientRect();
  const [up, down] = [barsParts("mark")[2]?.getBoundingClientRect(), barsParts("mark")[6]?.getBoundingClientRect()];
  const sides = line !== undefined && up !== undefined && down !== undefined && (barsFlat() ? up.left > line.left - 2 && down.right < line.right + 2 : up.bottom < line.bottom + 2 && down.top > line.top - 2);
  check("a value below zero has its bar on the other side", sides, [line?.top, up?.bottom, down?.top]);
}
barsClear("change");
click(barsSample("groups"));
check("the first sample of the bar chart comes back", await until(() => barsRows().length === 4 && barsParts("mark").length === 10 && text(BARS_READOUT) === ""), [barsRows().length, barsParts("mark").length]);

// The linked viewers: a bar chart, a line chart, a heat map and a table with one selection. A pick in one of them highlights the same jobs in the others.
$("#linked-steps")?.scrollIntoView();
const linkedMarks = (): readonly (string | null)[] => $$("#linked-steps .visuals-bars-picture .visuals-bars-mark").map((mark) => mark.getAttribute("data-selected"));
const linkedDots = (): readonly (string | null)[] => $$("#linked-hours .visuals-line-picked .visuals-line-dot").map((dot) => dot.getAttribute("data-selected"));
const linkedJobs = (): readonly string[] => $$("#linked-jobs .visuals-table-row[data-selected]").map((row) => row.querySelector("th")?.textContent ?? "");
const linkedKey = (element: Element | null, key: string, shiftKey = false): unknown => element?.dispatchEvent(new KeyboardEvent("keydown", { key, shiftKey, bubbles: true, cancelable: true }));
const linkedEmpty = (): boolean => linkedMarks().every((part) => part === null) && linkedDots().length === 0 && linkedJobs().length === 0 && text("#linked-count").startsWith("No job is selected.");
check("the page shows the linked viewers", await until(() => linkedMarks().length === 4 && $$("#linked-jobs .visuals-table-row").length === 12 && $("#linked-hours .visuals-line-line") !== null, 8000), [linkedMarks().length, $$("#linked-jobs .visuals-table-row").length]);
check("no job is selected before a pick", linkedEmpty(), text("#linked-count"));
{
  const plot = $("#linked-steps .visuals-bars-plot");
  const docs = $$("#linked-steps .visuals-bars-picture .visuals-bars-mark")[3]?.getBoundingClientRect();
  if (plot !== null && docs !== undefined) {
    const { left, top } = plot.getBoundingClientRect();
    await press(plot, "mouse", { x: docs.left + docs.width / 2 - left, y: docs.top + docs.height / 2 - top });
  }
  check("a click on a bar highlights its jobs in the line chart and in the table", await until(() => linkedDots().join() === "some,some" && linkedJobs().join() === "docs-10,docs-12"), [linkedMarks(), linkedDots(), linkedJobs()]);
  check("the page tells the count of the selected jobs", text("#linked-count") === "2 of 12 jobs selected, with 13 minutes.", text("#linked-count"));
  unfocus();
  const [on, off] = [3, 0].map((at) => $$("#linked-steps .visuals-bars-picture .visuals-bars-mark")[at]);
  check("a bar with no selected job has less color", await until(() => on !== undefined && off !== undefined && Number(getComputedStyle(off).opacity) < 0.5 && Number(getComputedStyle(on).opacity) > 0.9), [on, off].map((bar) => bar && getComputedStyle(bar).opacity));
}
linkedKey($("#linked-hours .visuals-line-range"), "Enter");
check("Enter on a time highlights its jobs in the bars and in the table", await until(() => linkedMarks().join() === "some,some,," && linkedJobs().join() === "build-8,test-8"), [linkedMarks(), linkedJobs()]);
{
  const rows = $$("#linked-jobs .visuals-table-row");
  rows[0]?.focus();
  linkedKey(rows[0] ?? null, "ArrowDown");
  check("the arrow keys go through the rows of the table", document.activeElement === rows[1], document.activeElement?.className);
  linkedKey(rows[2] ?? null, "Enter", true);
  check("Shift and Enter on a row add its job", await until(() => linkedJobs().join() === "build-8,test-8,build-9"), linkedJobs());
  linkedKey(rows[2] ?? null, "Escape");
  check("Escape clears the selection in each viewer", await until(linkedEmpty), [linkedMarks(), linkedDots(), linkedJobs()]);
  rows[1]?.click();
  check("a click on a row highlights its job", await until(() => linkedJobs().join() === "test-8" && linkedDots().join() === "some"), [linkedJobs(), linkedDots()]);
}
click("#linked-clear");
check("the button clears the selection in each viewer", await until(linkedEmpty), [linkedMarks(), linkedDots(), linkedJobs()]);
{
  const form = (name: string): HTMLElement | undefined => $$("#linked-cells .visuals-forms-button").find((button) => button.textContent === name);
  const cells = (): readonly string[] => $$("#linked-cells .visuals-table-row[data-selected] th, #linked-cells .visuals-table-row[data-selected] td").map((cell) => cell.textContent ?? "");
  check("the heat map starts as a picture with a switch", form("Chart")?.getAttribute("aria-pressed") === "true" && $$("#linked-cells .visuals-table-row").length === 0, $("#linked-cells")?.textContent?.slice(0, 80));
  $$("#linked-jobs .visuals-table-row")[1]?.click();
  check("a click on a row highlights its cell in the heat map", await until(() => $$("#linked-cells .visuals-forms-chart [data-selected]").length === 1), $$("#linked-cells .visuals-forms-chart [data-selected]").length);
  form("Table")?.click();
  check("the switch shows the cells as a table with the same selection", await until(() => $$("#linked-cells .visuals-table-row").length === 12 && cells().join() === "Test,08:00,14"), cells());
  form("Chart")?.click();
  check("the switch shows the picture again", await until(() => $("#linked-cells .visuals-forms-chart")?.hidden === false && $("#linked-cells .visuals-forms-table")?.hidden === true), form("Chart")?.getAttribute("aria-pressed"));
}
click("#linked-clear");

// The timeline: a pull over the picture makes a window, and the lanes, the line, the bars and the table show only the jobs of that window.
$("#timeline")?.scrollIntoView();
const windowJobs = (): number => $$("#timeline-jobs .visuals-table-row").length;
const windowBars = (): number => $$("#timeline-lanes .visuals-lanes-mark").length;
const windowAll = (): boolean => $("#timeline .visuals-timeline")?.getAttribute("data-window") === null && windowJobs() === 24 && windowBars() === 24;
check("the timeline and its viewers show all the jobs before a pull", await until(() => windowAll() && $("#timeline .visuals-timeline-line") !== null && $("#timeline-memory .visuals-line-line") !== null, 8000), [windowJobs(), windowBars()]);
{
  const plot = $("#timeline .visuals-timeline-plot");
  const box = plot?.getBoundingClientRect();
  const pull = (type: string, part: number): unknown =>
    box === undefined ? undefined : plot?.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 1, pointerType: "mouse", button: 0, buttons: 1, clientX: box.left + part * box.width, clientY: box.top + box.height / 2 }));
  pull("pointerdown", 0.4);
  pull("pointermove", 0.6);
  pull("pointerup", 0.6);
  check("a pull over the timeline filters the lanes and the table", await until(() => windowJobs() > 0 && windowJobs() < 24 && windowBars() === windowJobs()), [windowJobs(), windowBars()]);
  check("the page tells the count of the jobs in the window", text("#timeline-count").startsWith(`${String(windowJobs())} of 24 jobs`), text("#timeline-count"));
  $("#timeline .visuals-timeline-start")?.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
  check("Escape shows all the jobs again", await until(windowAll), [windowJobs(), windowBars()]);
}
{
  const query = $("#timeline-jobs .visuals-table-filter") as HTMLInputElement | null;
  const write = (words: string): void => {
    if (query === null) return;
    query.value = words;
    query.dispatchEvent(new Event("input", { bubbles: true }));
  };
  write("failed maple");
  check("the filter of the table keeps the rows with each word", await until(() => windowJobs() === 2), windowJobs());
  write("");
  check("an empty filter shows each row", await until(() => windowJobs() === 24), windowJobs());
}

// The rhythms of the entry `charts/rhythm`: 3 beats against 4, with the exact times, and a zoom that shows the subdivisions.
$("#rhythm")?.scrollIntoView();
{
  const RHYTHM = "#rhythm .visuals-rhythm";
  const count = (name: string): number => $$(`${RHYTHM}-picture .visuals-rhythm-${name}`).length;
  const cells = (at: number): string => $$(`${RHYTHM}-table tbody tr`).map((row) => row.children[at]?.textContent ?? "").join(" ");
  const click = (name: string): void => $(`${RHYTHM}-${name}`)?.click();
  check("the page shows the rhythms", await until(() => $(`${RHYTHM}[data-state="ready"]`) !== null && count("beat") > 0, 8000), $(RHYTHM)?.getAttribute("data-state"));
  check("3 beats against 4 share only the first beat", count("beat") === 7 && count("shared") === 1 && count("part") === 0, [count("beat"), count("shared"), count("part")]);
  check("the table gives the exact times of the beats", cells(2) === "0 1/3 2/3 0 1/4 1/2 3/4", cells(2));
  click("closer");
  click("closer");
  check("a zoom shows the subdivisions of the beats", await until(() => count("part") > 0), count("part"));
  click("all");
  check("the button of the full loop shows the beats again", await until(() => count("part") === 0 && count("beat") === 7), [count("part"), count("beat")]);
  $$("#rhythm-views button")[1]?.click();
  check("a second sample shows a different pair of rhythms", await until(() => count("beat") === 12), count("beat"));
}

// The towers of the graph section: the number opens a tower, and the slider reads the two ends of an edge.
$("#graph-towers")?.scrollIntoView();
{
  const number = (): HTMLElement | null => $("#graph-towers .visuals-tower");
  const state = (): string | null => number()?.getAttribute("aria-expanded") ?? null;
  check("the graph section shows the edges as towers", await until(() => state() === "false", 8000), text("#graph-towers"));
  check("the number names the count and the two groups", number()?.getAttribute("aria-label") === "48 edges between Shop and Orders", number()?.getAttribute("aria-label"));
  number()?.click();
  check("a press on the number opens the tower", await until(() => state() === "true"), state());
  number()?.click();
  check("a second press joins the edges again", await until(() => state() === "false"), state());
  const range = $("#graph-towers input[type=range]") as HTMLInputElement | null;
  if (range !== null) {
    range.value = "1";
    range.dispatchEvent(new Event("input", { bubbles: true }));
  }
  check("the slider reads the two ends of an edge", /^Call \d+: from \w+ to \w+$/.test(range?.getAttribute("aria-valuetext") ?? ""), range?.getAttribute("aria-valuetext"));
}

// The bubbles, of the entry `bubble-stage`: a tap and the key Enter fly in, Escape flies back, and a change of a document shows at once.
$("#bubble")?.scrollIntoView({ block: "center", behavior: "instant" });
{
  const trail = (): string | undefined => $("#bubble")?.dataset["trail"];
  const here = (): string => text("#bubble-trail [aria-current]");
  const named = (name: string): boolean => $$("#bubble .visuals-label").some((label) => label.textContent === name);
  const canvas = (): HTMLElement | null => $("#bubble canvas");
  const at = (x: number, y: number): ScreenPoint => {
    const box = canvas()!.getBoundingClientRect();
    return { x: box.left + box.width * x, y: box.top + box.height * y };
  };
  const key = (name: string): boolean => canvas()!.dispatchEvent(new KeyboardEvent("keydown", { key: name, bubbles: true, cancelable: true }));
  check("the shop has two bubbles, each with a button", await until(() => trail() === "" && $$("#bubble-trail .bubble-list button").length === 2, 8000), text("#bubble-trail"));
  await frames(20);
  await mouse.move(at(0.303, 0.444));
  check("a record in a bubble gives its own name to the page", await until(() => text("#bubble-readout").startsWith("Take the order: ")), text("#bubble-readout"));
  await mouse.click(at(0.38, 0.3));
  check("a tap on the glass flies into the bubble", await until(() => trail() === "/in-orders" && here() === "One order", 4000), trail());
  $("#bubble-card button")?.click();
  check("a change of the document shows in the bubble in one second", await until(() => named("Write a gift card"), 1000), $$("#bubble .visuals-label").map((label) => label.textContent));
  await mouse.move({ x: 0, y: 0 });
  key("Enter");
  check("Enter flies into the bubble in the bubble", await until(() => trail() === "/in-orders/in-pack", 4000), trail());
  key("Escape");
  check("Escape flies back by one level", await until(() => trail() === "/in-orders", 4000), trail());
  ($$("#bubble-trail button")[0] as HTMLButtonElement | undefined)?.click();
  check("the first name of the line goes back to the shop", await until(() => trail() === "" && here() === "The shop", 4000), trail());
}

// The beats of a graph, of the entry `graph/rhythm`: the layer on a flat stage, its switch and its pulse.
$("#beats")?.scrollIntoView();
{
  const canvas = $("#beats canvas") as HTMLCanvasElement | null;
  /** The count of the pixels with the color of a shared beat. */
  const shared = (): number => {
    const { data } = canvas!.getContext("2d")!.getImageData(0, 0, canvas!.width, canvas!.height);
    let count = 0;
    for (let at = 0; at < data.length; at += 4) if (data[at]! > 190 && data[at + 1]! > 60 && data[at + 1]! < 150 && data[at + 2]! < 60) count += 1;
    return count;
  };
  const toggle = $("#beats-toggle");
  check("the graph shows its beats", canvas !== null && (await until(() => shared() > 0, 8000)), canvas === null ? "no canvas" : shared());
  const counts: number[] = [];
  const end = performance.now() + 4400;
  while (performance.now() < end) {
    counts.push(shared());
    await new Promise((done) => setTimeout(done, 40));
  }
  check("a route lights at the shared beats, and it has no light between them", Math.max(...counts) > 3 * Math.min(...counts) && Math.min(...counts) > 0, [Math.min(...counts), Math.max(...counts)]);
  toggle?.click();
  check("the switch turns the beats off", toggle?.getAttribute("aria-pressed") === "false" && (await until(() => shared() === 0)), shared());
  toggle?.click();
  check("the switch turns the beats on again", toggle?.getAttribute("aria-pressed") === "true" && (await until(() => shared() > 0)), shared());
  $$("#beats-views button")[1]?.click();
  check("a button goes to a node", await until(() => $$("#beats-views button")[1]?.getAttribute("aria-pressed") === "true"));
  check("the beats are a text too", ($("#beats-text")?.textContent ?? "").includes("Light and Pump beat together at 0 of the loop."), $("#beats-text")?.textContent);
}

// The chart of a queue: the queue of the entry `charts/queue`. Its slider gives the jobs to a keyboard, and the pointer finds the chip below it.
$("#queue")?.scrollIntoView();
const QUEUE = "#queue .visuals-queue";
const QUEUE_PICTURE = "#queue .visuals-queue-picture";
const QUEUE_READOUT = "#queue .visuals-queue-readout";
const QUEUE_SUMMARY = "#queue .visuals-queue-summary";
const QUEUE_PARTS = "Build, Test, Deploy, Wait, full at 10 min, Aged";
const QUEUE_LINE = "20 waiting. Longest wait 12 min. 3 aged.";
const QUEUE_LEVELS = "L0 quick · 8 | L1 short · 9 | L2 batch · 3";
const queueParts = (): string => $$("#queue .visuals-chart-entry").map((part) => part.textContent).join(", ");
const queueSample = (id: string): string => `#queue-views [data-sample="${id}"]`;
const queueCount = (name: string): number => $$(`${QUEUE_PICTURE} .visuals-queue-${name}`).length;
/** The count of the jobs that have no chip: the number in the text at the end of the picture. */
const queueMore = (): number => Number(/^\+(\d+) more$/.exec(text(`${QUEUE_PICTURE} .visuals-queue-more`))?.[1] ?? 0);
const queueHeads = (): string => $$(`${QUEUE_PICTURE} .visuals-queue-head`).map((head) => head.textContent).join(" | ");
const queueFacts = (): string => $$(`${QUEUE_READOUT} .visuals-queue-fact`).map((fact) => fact.textContent).join(" | ");
const queueOn = (): number => $$(`${QUEUE_PICTURE} .visuals-queue-mark[data-on]`).length;
const queueRows = (): HTMLElement[] => $$("#queue-table tbody tr");
const queueName = (): string => text(`${QUEUE_READOUT} .visuals-queue-name`);
check("the page shows the chart of the queue", await until(() => $(`${QUEUE}[data-state="ready"] .visuals-queue-picture .visuals-queue-mark`) !== null, 8000), $(QUEUE)?.getAttribute("data-state"));
check("each job has a chip or is in the count at the end of the picture", queueCount("mark") + queueMore() === 20 && queueCount("mark") >= 10, [queueCount("mark"), queueMore()]);
check("the legend names each part of the queue", queueParts() === QUEUE_PARTS, queueParts());
check("the queue has the name of its sample", text("#queue-title") !== "" && $(QUEUE)?.getAttribute("aria-label") === text("#queue-title"), [text("#queue-title"), $(QUEUE)?.getAttribute("aria-label")]);
check("the first sample of the queue is on", pressed(queueSample("line")) === "true" && pressed(queueSample("levels")) === "false", [pressed(queueSample("line")), pressed(queueSample("levels"))]);
check("the chart tells its queue to a screen reader", text(QUEUE_SUMMARY) === QUEUE_LINE, text(QUEUE_SUMMARY));
check("each aged job has a full bar of the color of an alert", queueCount("age[data-aged]") === 3 && queueCount("mark[data-aged]") === 3, [queueCount("age[data-aged]"), queueCount("mark[data-aged]")]);
{
  // Each chip is in the plot, and no chip is on a different chip, also on a phone. A label stays only in a chip that holds it.
  const plot = $("#queue .visuals-queue-plot")?.getBoundingClientRect();
  const boxes = $$(`${QUEUE_PICTURE} .visuals-queue-chip`).map((chip) => chip.getBoundingClientRect());
  const out = boxes.filter((box) => plot === undefined || box.left < plot.left - 1 || box.top < plot.top - 1 || box.right > plot.right + 1 || box.bottom > plot.bottom + 1);
  check("each chip is in the plot of the queue", boxes.length > 0 && out.length === 0, out.map((box) => [Math.round(box.left), Math.round(box.top), Math.round(box.right), Math.round(box.bottom)]));
  const crossed = boxes.filter((box, at) => boxes.some((other, to) => to > at && box.left < other.right - 1 && other.left < box.right - 1 && box.top < other.bottom - 1 && other.top < box.bottom - 1));
  check("no chip of the queue is on a different chip", crossed.length === 0, crossed.length);
  const loose = $$(`${QUEUE_PICTURE} .visuals-queue-label`).filter((label) => {
    const box = label.getBoundingClientRect();
    const chip = label.parentElement?.querySelector(".visuals-queue-chip")?.getBoundingClientRect();
    return chip === undefined || box.left < chip.left || box.right > chip.right;
  });
  check("each label of a size is in its chip", queueCount("label") > 0 && loose.length === 0, [queueCount("label"), loose.map((label) => label.textContent)]);
}
check("the readout of the queue is empty before a job", text(QUEUE_READOUT) === "" && queueOn() === 0, text(QUEUE_READOUT));

const queueSlider = $("#queue .visuals-queue-range") as HTMLInputElement | null;
check("the queue has a slider for a keyboard, with one stop for each job", queueSlider?.max === "19" && queueSlider.getAttribute("aria-label") === text("#queue-title"), [queueSlider?.max, queueSlider?.getAttribute("aria-label")]);
if (queueSlider !== null) {
  queueSlider.value = "1";
  queueSlider.dispatchEvent(new Event("input", { bubbles: true }));
  check("the slider chooses a job, and the readout shows it", await until(() => queueName() === "Test api: 2 GB"), text(QUEUE_READOUT));
  check("the readout has the place, the wait, the state and the group of the job", queueFacts() === "2 of 20 | Waited 11 min | Aged | Test", queueFacts());
  check("the slider tells the job to a screen reader", queueSlider.getAttribute("aria-valuetext") === "2 of 20. Test api: 2 GB. Test. Waited 11 min. Aged.", queueSlider.getAttribute("aria-valuetext"));
  check("the picture and the table show the chosen job", queueOn() === 1 && queueRows()[1]?.classList.contains("is-step") === true, [queueOn(), queueRows()[1]?.className]);
  queueSlider.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
  check("the key Escape leaves the job", await until(() => text(QUEUE_READOUT) === "" && queueOn() === 0 && $$("#queue-table .is-step").length === 0), text(QUEUE_READOUT));
}

const queuePlot = $("#queue .visuals-queue-plot");
const queueFirst = $(`${QUEUE_PICTURE} .visuals-queue-chip`);
if (queuePlot !== null && queueFirst !== null) {
  // The middle of the first chip of the picture.
  const box = queueFirst.getBoundingClientRect();
  const point = (type: string): void => {
    queuePlot.dispatchEvent(new PointerEvent(type, { pointerId: 1, pointerType: "mouse", isPrimary: true, bubbles: true, cancelable: true, clientX: box.left + box.width / 2, clientY: box.top + box.height / 2, button: -1, buttons: 0 }));
  };
  point("pointermove");
  check("the pointer finds the chip below it", await until(() => queueName() === "Build api: 8 GB"), text(QUEUE_READOUT));
  point("pointerleave");
  check("the readout is empty after the pointer leaves the queue", await until(() => text(QUEUE_READOUT) === ""), text(QUEUE_READOUT));
  // A press on a chip: the job of the press stays in the readout after the press ends.
  await pressKeeps("the queue", queuePlot, queueSlider, queueName, "Build api: 8 GB", box.left + box.width / 2, box.top + box.height / 2);
}

// The slider of the time adds minutes to each wait: the aging bars fill.
const queueLater = $("#queue-later") as HTMLInputElement | null;
const queueLaterAt = (minutes: number): void => {
  if (queueLater === null) return;
  queueLater.value = String(minutes);
  queueLater.dispatchEvent(new Event("input", { bubbles: true }));
};
check("the slider of the time starts at +0 min", queueLater?.value === "0" && text("#queue-later-text") === "+0 min" && queueLater.getAttribute("aria-valuetext") === "+0 min", [queueLater?.value, text("#queue-later-text")]);
queueLaterAt(5);
check("a later time makes more jobs aged", await until(() => text("#queue-later-text") === "+5 min" && text(QUEUE_SUMMARY) === "20 waiting. Longest wait 17 min. 10 aged."), text(QUEUE_SUMMARY));
check("each aged job with a chip has a full bar", queueCount("age[data-aged]") === Math.min(10, queueCount("mark")), [queueCount("age[data-aged]"), queueCount("mark")]);
queueLaterAt(0);
check("the time comes back to +0 min", await until(() => text("#queue-later-text") === "+0 min" && text(QUEUE_SUMMARY) === QUEUE_LINE), text(QUEUE_SUMMARY));

// The table has the jobs of the chart, and the row under the pointer is the job of the chart.
const queueData = $("#queue-data") as HTMLDetailsElement | null;
if (queueData !== null) queueData.open = true;
check("the table has one row for each job", queueRows().length === 20 && $$("#queue-table thead th").length === 6, [queueRows().length, $$("#queue-table thead th").length]);
check("a row has the texts of its job", queueRows()[0]?.textContent === "1Build apiBuild8 GB12 minAged", queueRows()[0]?.textContent);
queueRows()[3]?.dispatchEvent(new PointerEvent("pointerover", { pointerId: 1, pointerType: "mouse", isPrimary: true, bubbles: true }));
check("the row under the pointer is the job of the chart", await until(() => queueName() === "Build web: 12 GB" && queueRows()[3]?.classList.contains("is-step") === true), text(QUEUE_READOUT));
$("#queue-table")?.dispatchEvent(new PointerEvent("pointerleave", { pointerId: 1, pointerType: "mouse", isPrimary: true }));
check("the chart has no job after the pointer leaves the table", await until(() => text(QUEUE_READOUT) === "" && $$("#queue-table .is-step").length === 0), text(QUEUE_READOUT));

// A button gives the data of a second sample to the same chart: the jobs in three levels, each level with its head.
click(queueSample("levels"));
check("a button changes the sample of the queue", await until(() => pressed(queueSample("levels")) === "true" && pressed(queueSample("line")) === "false" && text(QUEUE_SUMMARY) === `${QUEUE_LINE} L0 quick · 8. L1 short · 9. L2 batch · 3.`), text(QUEUE_SUMMARY));
// A run with no chip has no head. So a narrow picture can show the first heads only.
check("each run of a level with a chip has its head", queueHeads() !== "" && (queueMore() === 0 ? queueHeads() === QUEUE_LEVELS : QUEUE_LEVELS.startsWith(queueHeads())) && queueCount("mark") + queueMore() === 20, [queueHeads(), queueCount("mark"), queueMore()]);
check("the queue has the name of the second sample", text("#queue-title").includes("levels") && $(QUEUE)?.getAttribute("aria-label") === text("#queue-title"), text("#queue-title"));
check("the table has the column of the levels", queueRows()[0]?.textContent === "1Test apiTestL0 quick2 GB11 minAged" && $$("#queue-table thead th").length === 7, queueRows()[0]?.textContent);
{
  // Each head is above the first chip of its run.
  const heads = $$(`${QUEUE_PICTURE} .visuals-queue-head`).map((head) => head.getBoundingClientRect());
  const chips = $$(`${QUEUE_PICTURE} .visuals-queue-chip`).map((chip) => chip.getBoundingClientRect());
  check("no head of a level is on a chip", heads.length > 0 && heads.every((head) => chips.every((chip) => head.bottom <= chip.top + 1 || head.top >= chip.bottom - 1)), heads.map((head) => [Math.round(head.top), Math.round(head.bottom)]));
}
click(queueSample("line"));
check("the first sample of the queue comes back", await until(() => queueRows().length === 20 && queueHeads() === "" && text(QUEUE_SUMMARY) === QUEUE_LINE), [queueRows().length, queueHeads()]);

// The range cards: the cards of the entry `charts/ranges`. The cards share one axis for each measure, and the chosen card shows its bars in the other cards.
$("#ranges")?.scrollIntoView();
const RANGES = "#ranges .visuals-ranges";
const RANGES_READOUT = "#ranges .visuals-ranges-readout";
const RANGES_SUMMARY = "#ranges .visuals-ranges-summary";
const RANGES_LINE = "4 cards. Wait p50 from 1 s (L0 quick) to 90 s (L2 batch). Run p50 from 0.5 s (L0 quick) to 12 s (L3 heavy).";
const RANGES_ROUTES = "5 cards. Time p50 from 9 ms (GET /items/:id) to 180 ms (POST /upload). Size p50 from 0.6 KB (POST /items) to 25 KB (GET /search).";
const rangesSample = (id: string): string => `#ranges-views [data-sample="${id}"]`;
const rangesCards = (): HTMLElement[] => $$("#ranges .visuals-ranges-card");
// The legend has a sign of a bar and of a tick too, so a count of the parts of the cards looks only in the cards.
const rangesCount = (name: string): number => $$(`#ranges .visuals-ranges-card .visuals-ranges-${name}`).length;
const rangesParts = (): string => $$("#ranges .visuals-chart-entry").map((part) => part.textContent).join(", ");
const rangesName = (): string => text(`${RANGES_READOUT} .visuals-ranges-chosen`);
const rangesFacts = (): string => $$(`${RANGES_READOUT} .visuals-ranges-fact`).map((fact) => fact.textContent).join(" | ");
const rangesOn = (): string => rangesCards().filter((card) => card.hasAttribute("data-on")).map((card) => card.getAttribute("data-index") ?? "").join(",");
const rangesRows = (): HTMLElement[] => $$("#ranges-table tbody tr");
check("the page shows the range cards", await until(() => $(`${RANGES}[data-state="ready"] .visuals-ranges-card .visuals-ranges-bar`) !== null, 8000), $(RANGES)?.getAttribute("data-state"));
check("each level has a card, with a bar for each measure", rangesCards().length === 4 && rangesCount("bar") === 8 && rangesCount("mid") === 7, [rangesCards().length, rangesCount("bar"), rangesCount("mid")]);
check("the legend names the bar and the tick", rangesParts() === "p10 to p90, p50", rangesParts());
check("the cards have the name of their sample", text("#ranges-title") !== "" && $(RANGES)?.getAttribute("aria-label") === text("#ranges-title"), [text("#ranges-title"), $(RANGES)?.getAttribute("aria-label")]);
check("the first sample of the range cards is on", pressed(rangesSample("levels")) === "true" && pressed(rangesSample("routes")) === "false", [pressed(rangesSample("levels")), pressed(rangesSample("routes"))]);
check("the cards tell their spreads to a screen reader", text(RANGES_SUMMARY) === RANGES_LINE, text(RANGES_SUMMARY));
{
  // Each card is in the plot, and no card is on a different card, also on a phone. Each bar and each tick text is in the picture of its card.
  const plot = $("#ranges .visuals-ranges-plot")?.getBoundingClientRect();
  const boxes = rangesCards().map((card) => card.getBoundingClientRect());
  const out = boxes.filter((box) => plot === undefined || box.left < plot.left - 1 || box.right > plot.right + 1);
  check("each range card is in the plot", boxes.length > 0 && out.length === 0, out.map((box) => [Math.round(box.left), Math.round(box.right)]));
  const crossed = boxes.filter((box, at) => boxes.some((other, to) => to > at && box.left < other.right - 1 && other.left < box.right - 1 && box.top < other.bottom - 1 && other.top < box.bottom - 1));
  check("no range card is on a different card", crossed.length === 0, crossed.length);
  const loose = rangesCards().flatMap((card) => {
    const picture = card.querySelector(".visuals-ranges-picture")?.getBoundingClientRect();
    const marks = [...card.querySelectorAll(".visuals-ranges-bar, .visuals-ranges-mid, .visuals-ranges-value, .visuals-ranges-measure")].map((mark) => mark.getBoundingClientRect());
    return marks.filter((box) => picture === undefined || box.left < picture.left - 1 || box.right > picture.right + 1 || box.top < picture.top - 1 || box.bottom > picture.bottom + 1);
  });
  check("each bar, tick and text of a card is in its picture", loose.length === 0, loose.map((box) => [Math.round(box.left), Math.round(box.right)]));
}
check("the readout of the range cards is empty before a card", text(RANGES_READOUT) === "" && rangesOn() === "" && rangesCount("ghost[data-on]") === 0, text(RANGES_READOUT));

const rangesSlider = $("#ranges .visuals-ranges-range") as HTMLInputElement | null;
check("the range cards have a slider for a keyboard, with one stop for each card", rangesSlider?.max === "3" && rangesSlider.getAttribute("aria-label") === text("#ranges-title"), [rangesSlider?.max, rangesSlider?.getAttribute("aria-label")]);
if (rangesSlider !== null) {
  rangesSlider.value = "1";
  rangesSlider.dispatchEvent(new Event("input", { bubbles: true }));
  check("the slider chooses a card, and the readout shows it", await until(() => rangesName() === "L1 short"), text(RANGES_READOUT));
  check("the readout has the values of each measure", rangesFacts() === "Wait: p10 2 s, p50 12 s, p90 40 s | Run: p10 1 s, p50 2 s, p90 4.5 s", rangesFacts());
  check(
    "the slider tells the card to a screen reader",
    rangesSlider.getAttribute("aria-valuetext") === "2 of 4. L1 short. Wait: p10 2 s, p50 12 s, p90 40 s. Run: p10 1 s, p50 2 s, p90 4.5 s. Share: 24%. Jobs: 134.",
    rangesSlider.getAttribute("aria-valuetext"),
  );
  // Each of the 3 other cards shows the 2 bars of the chosen card as outlines.
  check("the other cards show the bars of the chosen card", rangesOn() === "1" && rangesCount("ghost[data-on]") === 6 && rangesRows()[1]?.classList.contains("is-step") === true, [rangesOn(), rangesCount("ghost[data-on]")]);
  rangesSlider.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
  check("the key Escape leaves the card", await until(() => text(RANGES_READOUT) === "" && rangesOn() === "" && rangesCount("ghost[data-on]") === 0 && $$("#ranges-table .is-step").length === 0), text(RANGES_READOUT));
}

const rangesPlot = $("#ranges .visuals-ranges-plot");
const rangesThird = rangesCards()[2];
if (rangesPlot !== null && rangesThird !== undefined) {
  // The middle of the third card.
  const box = rangesThird.getBoundingClientRect();
  const point = (type: string): void => {
    rangesThird.dispatchEvent(new PointerEvent(type, { pointerId: 1, pointerType: "mouse", isPrimary: true, bubbles: true, cancelable: true, clientX: box.left + box.width / 2, clientY: box.top + box.height / 2, button: -1, buttons: 0 }));
  };
  point("pointermove");
  check("the pointer finds the card below it", await until(() => rangesName() === "L2 batch" && rangesOn() === "2"), text(RANGES_READOUT));
  rangesPlot.dispatchEvent(new PointerEvent("pointerleave", { pointerId: 1, pointerType: "mouse", isPrimary: true, clientX: 0, clientY: 0 }));
  check("the readout is empty after the pointer leaves the cards", await until(() => text(RANGES_READOUT) === ""), text(RANGES_READOUT));
  // A press on a card: the card of the press stays in the readout after the press ends.
  await pressKeeps("the range cards", rangesPlot, rangesSlider, rangesName, "L2 batch", box.left + box.width / 2, box.top + box.height / 2);
}

// The table has the cards of the chart, and the row under the pointer is the card of the chart.
const rangesData = $("#ranges-data") as HTMLDetailsElement | null;
if (rangesData !== null) rangesData.open = true;
check("the table has one row for each card", rangesRows().length === 4 && $$("#ranges-table thead th").length === 9, [rangesRows().length, $$("#ranges-table thead th").length]);
check("a row has the texts of its card", rangesRows()[0]?.textContent === "L0 quick0 s1 s4 s0.2 s0.5 s0.9 s61%341", rangesRows()[0]?.textContent);
rangesRows()[3]?.dispatchEvent(new PointerEvent("pointerover", { pointerId: 1, pointerType: "mouse", isPrimary: true, bubbles: true }));
check("the row under the pointer is the card of the chart", await until(() => rangesName() === "L3 heavy" && rangesRows()[3]?.classList.contains("is-step") === true), text(RANGES_READOUT));
$("#ranges-table")?.dispatchEvent(new PointerEvent("pointerleave", { pointerId: 1, pointerType: "mouse", isPrimary: true }));
check("the chart has no card after the pointer leaves the table", await until(() => text(RANGES_READOUT) === "" && $$("#ranges-table .is-step").length === 0), text(RANGES_READOUT));

// A button gives the data of a second sample to the same chart: the routes of an API, one with no data of a measure.
click(rangesSample("routes"));
check("a button changes the sample of the range cards", await until(() => pressed(rangesSample("routes")) === "true" && pressed(rangesSample("levels")) === "false" && text(RANGES_SUMMARY) === RANGES_ROUTES), text(RANGES_SUMMARY));
check("a card with no data of a measure has no bar for it, and says so", rangesCards().length === 5 && rangesCount("bar") === 9 && rangesCount("value[data-none]") === 1, [rangesCards().length, rangesCount("bar"), rangesCount("value[data-none]")]);
check("the table has the cards of the second sample", rangesRows().length === 5 && rangesRows()[4]?.textContent === "POST /upload90 ms180 ms520 ms12/min", rangesRows()[4]?.textContent);
// The waits of the last sample go from a second to 40 minutes, so its measures have log axes.
click(rangesSample("waits"));
check("a measure with a log axis says so", await until(() => $$("#ranges .visuals-ranges-measure").slice(0, 2).map((name) => name.textContent).join() === "Wait (log),Run (log)"), $$("#ranges .visuals-ranges-measure").map((name) => name.textContent));
const rangesMiddles = $$("#ranges .visuals-ranges-card").map((card) => (card.querySelector(".visuals-ranges-mid")?.getBoundingClientRect().left ?? 0) - card.getBoundingClientRect().left);
// On a linear axis, the middle values of the first two waits have less than 2 pixels between them.
check("each middle value of the waits has its own place on the log axis", rangesMiddles.length === 4 && rangesMiddles.every((at, index) => index === 0 || at - (rangesMiddles[index - 1] ?? 0) > 15), rangesMiddles);
click(rangesSample("levels"));
check("the first sample of the range cards comes back", await until(() => rangesRows().length === 4 && text(RANGES_SUMMARY) === RANGES_LINE), [rangesRows().length, text(RANGES_SUMMARY)]);

/**
 * This function gives the controls of the page that have no name for a person who does not see them.
 * A name is an aria-label, the text of aria-labelledby, the text of a label, a title, or the text in the control.
 */
const nameless = (): string[] =>
  $$("a[href], button, input:not([type=hidden]), select, textarea, summary, [role=button], [role=slider], [role=checkbox], [role=switch], [role=tab]")
    .filter((control) => {
      const byId = (control.getAttribute("aria-labelledby") ?? "").split(/\s+/).map((id) => (id === "" ? "" : (document.getElementById(id)?.textContent ?? "")));
      const labels = [...((control as HTMLInputElement).labels ?? [])].map((each) => each.textContent);
      const images = [...control.querySelectorAll("img[alt], svg[aria-label]")].map((each) => each.getAttribute("alt") ?? each.getAttribute("aria-label") ?? "");
      const texts = control instanceof HTMLSelectElement ? [] : [control.textContent];
      return [control.getAttribute("aria-label") ?? "", control.title, ...byId, ...labels, ...images, ...texts].every((name) => name.trim() === "");
    })
    .map((control) => control.outerHTML.slice(0, 120));
check("each control of the page has a name", nameless().length === 0, nameless());

// The check above must find a control with no name: the probe takes the name from the button of the scrubber and gives it back.
const named = $(PLAY);
const itsName = named?.getAttribute("aria-label") ?? "";
named?.removeAttribute("aria-label");
check("the check of the names finds a button that lost its name", itsName !== "" && nameless().length === 1, nameless());
named?.setAttribute("aria-label", itsName);

/** The boxes of the tables of the demos. The title of each table is above its chart, so the table has it as its name. */
const TABLES = ["fan", "lanes", "line", "bars", "queue", "ranges"].map((name) => `#${name}-table table`);
const namelessTables = (): string[] => TABLES.filter((selector) => !$(selector)?.getAttribute("aria-label"));
check("each table of the demos has a name", namelessTables().length === 0, namelessTables());

// The check above must find a table with no name.
const firstTable = $(TABLES[0] ?? "");
const tableName = firstTable?.getAttribute("aria-label") ?? "";
firstTable?.removeAttribute("aria-label");
check("the check of the tables finds a table that lost its name", tableName !== "" && namelessTables().length === 1, namelessTables());
firstTable?.setAttribute("aria-label", tableName);

export {};
