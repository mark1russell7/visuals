import { quantity, valueIn } from "@mark1russell7/quantity";
import { h } from "@mark1russell7/site-pages/chrome";
import { replayOf } from "@mark1russell7/visuals";
import { createLabels } from "@mark1russell7/visuals/labels";
import { createLensLanes, laneLine, laneTimes, lanesOf, lensCoverage, lensLabels, say, type LaneNames } from "@mark1russell7/visuals/lens";
import { createLensStack, type LensStackContent, type LensStackPick } from "@mark1russell7/visuals/lens-stage";
import { createScrubber } from "@mark1russell7/visuals/scrubber";
import { createStage, stackContents, type StageContent } from "@mark1russell7/visuals/three";
import { createTour } from "@mark1russell7/visuals/tour";
import { capacityTheme, onThemeChange, type CapacityDemoTheme } from "./colors.ts";
import { STORY_STOPS, STORY_VIEWS, TOUR_OUTAGE, type StoryStop } from "./lens-tour.ts";
import { STORY_CATALOG, STORY_LENSES, STORY_STACK, storyFault, storyTokens, type StorySettings } from "./lens-sample.ts";

/** The elements of the page that the lens demo uses. */
export interface LensElements {
  /** The box of the picture in space. */
  readonly picture: HTMLElement;
  /** The line that tells about the plane under the pointer, or about the selected plane. */
  readonly readout: HTMLElement;
  /** The box of the control of the time. */
  readonly time: HTMLElement;
  /** The box of the buttons of the outage. Each button has its time in seconds in `data-outage`, or `always`. */
  readonly outages: HTMLElement;
  /** The button that starts the tour of the story. */
  readonly tourOpen: HTMLButtonElement;
  /** The box of the tour. */
  readonly tour: HTMLElement;
  /** The box of the timeline of the lanes. */
  readonly lanes: HTMLElement;
  /** The box of the count of the parts with a lens. */
  readonly coverage: HTMLElement;
  /** The line that tells how to use the picture. */
  readonly hint: HTMLElement;
}

/** The time of one play of the story, in milliseconds. */
const PLAY = 12_000;

const namesOf = (id: string): LaneNames => STORY_LENSES.find((lens) => lens.id === id)?.names ?? { title: id, label: id, short: id, term: null };

/** This function shows how many parts of each level have a lens, and the name of each part with no lens. */
function showCoverage(box: HTMLElement): void {
  const { shown, parts, levels } = lensCoverage(STORY_CATALOG, STORY_LENSES.map(({ id }) => id));
  box.replaceChildren(
    h("p", { class: "lens-count" }, `${String(shown)} of ${String(parts)} parts have a lens.`),
    h(
      "ul",
      { class: "lens-levels" },
      ...[...levels].reverse().map((level) =>
        h(
          "li",
          {},
          h("span", { class: "lens-level" }, level.label),
          h("meter", { min: "0", max: String(level.parts), value: String(level.shown), "aria-label": `${level.label}: ${String(level.shown)} of ${String(level.parts)} parts have a lens` }),
          h("span", { class: "lens-gaps" }, level.gaps.length === 0 ? "No gap" : `Gap: ${level.gaps.map(({ label }) => label).join(", ")}`),
        ),
      ),
    ),
  );
}

/**
 * This function starts the lens demo: one fault on the way of a request, as a stack in space and as a timeline.
 * The two pictures have the same records and one time. A browser with no WebGL 2 gets the timeline and no stack.
 */
export function startLens(elements: LensElements): void {
  let settings: StorySettings = { limit: quantity(30, "s"), outage: quantity(5, "s") };
  let theme = capacityTheme();
  let time = 1;
  let hovered: string | undefined;
  let selected: string | undefined;
  let lanes = lanesOf(STORY_LENSES, settings);
  let stackContent: LensStackContent;

  const timeline = createLensLanes(elements.lanes, {
    label: "The lanes of the story",
    lanes,
    names: namesOf,
    fault: storyFault(settings),
    least: quantity(10, "ms"),
    time,
    onTime: (at) => {
      setTime(at);
      showReplay();
    },
    onLane: (id) => {
      select(id);
    },
  });

  /** This function makes the picture in space for the settings. The camera stays. */
  function content(): StageContent<LensStackPick, CapacityDemoTheme> {
    const axis = timeline.axis();
    stackContent = createLensStack(STORY_STACK, lanes, { fault: storyFault(settings), tokens: storyTokens(settings, axis.end), place: axis.place });
    stackContent.setTime(time);
    return stackContents<LensStackPick, CapacityDemoTheme>([stackContent, createLabels(elements.picture, { labels: lensLabels(STORY_STACK), edge: 2 })]);
  }
  const first = content();
  const stage = createStage<LensStackPick, CapacityDemoTheme>(elements.picture, {
    content: first,
    theme,
    label: "The levels of two computers and the wire between them",
    views: STORY_VIEWS,
    home: "all",
    onHover: (pick) => {
      hovered = pick?.record;
      paint();
    },
    onSelect: (pick) => {
      select(pick?.record);
    },
  });
  if (stage === undefined) {
    first.dispose();
    elements.picture.hidden = true;
    elements.hint.textContent = "This browser has no WebGL 2, so the page shows no picture in space. The timeline tells the same story.";
  }

  function lineOf(record: string | undefined): string {
    const lane = lanes.find(({ id }) => id === record);
    if (lane !== undefined) return laneLine(lane, namesOf(lane.id), time);
    if (record === "wire" || record === "wire!") return "The wire between the two computers. The fault is here.";
    if (record === undefined) return "";
    return record.includes("/") ? "This level has no lens." : (storyTokens(settings, time).find((token) => token.record === record)?.label ?? "");
  }

  function paint(): void {
    elements.readout.textContent = lineOf(hovered ?? selected);
  }

  function select(record: string | undefined): void {
    selected = record;
    stage?.select(record);
    timeline.setLane(record);
    paint();
  }

  function setTime(at: number): void {
    time = at;
    stackContent.setTime(at);
    stage?.refresh();
    paint();
  }

  // The scrubber has the place on the axis, so a play gives the first milliseconds and the last minutes the same space.
  const placeTimes = (): number[] => laneTimes(lanes).map((at) => timeline.axis().place(at)).filter((at) => at <= 1);
  const scrubber = createScrubber(elements.time, {
    label: "Time of the story",
    replay: replayOf({ from: 0, to: 1 }, timeline.axis().place(time)),
    duration: PLAY,
    times: placeTimes(),
    format: (at) => say(quantity(timeline.axis().time(at), "s")),
    onChange: (replay) => {
      setTime(timeline.axis().time(replay.at));
      timeline.setTime(time);
    },
  });
  function showReplay(): void {
    scrubber.setReplay(replayOf({ from: 0, to: 1 }, timeline.axis().place(time)));
  }

  const buttons = [...elements.outages.querySelectorAll<HTMLButtonElement>("button[data-outage]")];
  function setOutage(value: string): void {
    settings = { ...settings, outage: value === "always" ? null : quantity(Number(value), "s") };
    for (const each of buttons) each.setAttribute("aria-pressed", String(each.dataset["outage"] === value));
    lanes = lanesOf(STORY_LENSES, settings);
    timeline.setLanes(lanes, { fault: storyFault(settings) });
    time = timeline.time();
    stage?.setContent(content());
    scrubber.setTimes(placeTimes());
    showReplay();
    select(selected);
  }
  for (const button of buttons) {
    button.addEventListener("click", () => {
      setOutage(button.dataset["outage"] ?? "always");
    });
  }

  // The tour tells the story of an outage of 5 seconds, so it sets that outage first.
  elements.tourOpen.addEventListener("click", () => {
    setOutage(String(valueIn(TOUR_OUTAGE, "s")));
    elements.tourOpen.hidden = true;
    const tour = createTour<StoryStop>(elements.tour, {
      label: "A tour of one fault",
      stops: STORY_STOPS,
      onStop: (stop) => {
        select(stop.record);
        setTime(stop.time);
        timeline.setTime(time);
        showReplay();
        stage?.setView(stop.view);
      },
      onClose: () => {
        elements.tourOpen.hidden = false;
        elements.tourOpen.focus();
        stage?.setView("all");
      },
    });
    tour.element.querySelector<HTMLButtonElement>(".visuals-stepper-step")?.focus();
  });

  onThemeChange(() => {
    theme = capacityTheme();
    stage?.setTheme(theme);
  });
  showCoverage(elements.coverage);
  select("tcp");
}
