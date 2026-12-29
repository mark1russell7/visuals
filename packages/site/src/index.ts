import { byId, copyText, setupTheme } from "@mark1russell7/site-pages/chrome";
import { startBars } from "./bars-demo.ts";
import { startBeats } from "./beats-demo.ts";
import { startBookings } from "./bookings-demo.ts";
import { startBubbles } from "./bubble-demo.ts";
import { startCapacity } from "./capacity-demo.ts";
import { startDemo } from "./demo.ts";
import { startFan } from "./fan-demo.ts";
import { startFlow } from "./flow-demo.ts";
import { startGraph } from "./graph-demo.ts";
import { startHeat } from "./heat-demo.ts";
import { startLanes } from "./lanes-demo.ts";
import { startLens } from "./lens-demo.ts";
import { startLine } from "./line-demo.ts";
import { startLinked } from "./linked-demo.ts";
import { startTimeline } from "./timeline-demo.ts";
import { startTowers } from "./tower-demo.ts";
import { startQueue } from "./queue-demo.ts";
import { startRhythm } from "./rhythm-demo.ts";
import { startRanges } from "./ranges-demo.ts";
import { startRoom } from "./room.ts";
import { startScheduler } from "./scheduler-demo.ts";
import { startZoom } from "./zoom-demo.ts";

setupTheme(byId<HTMLButtonElement>("theme"), "theme");

const copy = byId<HTMLButtonElement>("copy");
copy.addEventListener("click", () => {
  void copyText(copy, byId("install").textContent ?? "");
});

startDemo({
  picture: byId("globe"),
  readout: byId("readout"),
  time: byId("time"),
  views: byId("views"),
  hint: byId("hint"),
  legend: byId("legend"),
  records: byId("records"),
});

startRoom({
  picture: byId("room"),
  readout: byId("room-readout"),
  levels: byId("room-levels"),
  scale: byId("room-scale"),
  views: byId("room-views"),
  layouts: byId("room-layouts"),
  changes: byId("room-changes"),
  save: byId("room-save"),
  hint: byId("room-hint"),
  legend: byId("room-legend"),
  records: byId("room-records"),
});

startCapacity({
  picture: byId("capacity"),
  readout: byId("capacity-readout"),
  time: byId("capacity-time"),
  views: byId("capacity-views"),
  hint: byId("capacity-hint"),
  cards: byId("capacity-cards"),
});

startZoom({
  picture: byId("zoom"),
  flat: byId("zoom-flat"),
  path: byId("zoom-path"),
  stops: byId("zoom-stops"),
  readout: byId("zoom-readout"),
  hint: byId("zoom-hint"),
});

startBubbles({
  picture: byId("bubble"),
  trail: byId("bubble-trail"),
  card: byId("bubble-card"),
  readout: byId("bubble-readout"),
  hint: byId("bubble-hint"),
});

startLens({
  picture: byId("lens"),
  readout: byId("lens-readout"),
  time: byId("lens-time"),
  outages: byId("lens-outages"),
  tourOpen: byId<HTMLButtonElement>("lens-tour-open"),
  tour: byId("lens-tour"),
  lanes: byId("lens-lanes"),
  coverage: byId("lens-coverage"),
  hint: byId("lens-hint"),
});

startFan({
  picture: byId("fan"),
  title: byId("fan-title"),
  views: byId("fan-views"),
  clock: byId("fan-clock"),
  now: byId<HTMLInputElement>("fan-now"),
  nowText: byId("fan-now-text"),
  read: byId("fan-read"),
  table: byId("fan-table"),
});

startBookings(byId("bookings"));

startLanes({
  picture: byId("lanes"),
  title: byId("lanes-title"),
  views: byId("lanes-views"),
  now: byId<HTMLInputElement>("lanes-now"),
  nowText: byId("lanes-now-text"),
  read: byId("lanes-read"),
  table: byId("lanes-table"),
});

startGraph({
  picture: byId("graph"),
  title: byId("graph-title"),
  views: byId("graph-views"),
  read: byId("graph-read"),
  table: byId("graph-table"),
});

startTowers(byId("graph-towers"));

startLine({
  picture: byId("line"),
  title: byId("line-title"),
  views: byId("line-views"),
  read: byId("line-read"),
  table: byId("line-table"),
});

startBars({
  picture: byId("bars"),
  title: byId("bars-title"),
  views: byId("bars-views"),
  read: byId("bars-read"),
  table: byId("bars-table"),
});

startFlow({
  picture: byId("flow"),
  title: byId("flow-title"),
  views: byId("flow-views"),
  read: byId("flow-read"),
});

startHeat({
  picture: byId("heat"),
  title: byId("heat-title"),
  views: byId("heat-views"),
  read: byId("heat-read"),
  table: byId("heat-table"),
});

startLinked({
  steps: byId("linked-steps"),
  hours: byId("linked-hours"),
  cells: byId("linked-cells"),
  jobs: byId("linked-jobs"),
  count: byId("linked-count"),
  clear: byId("linked-clear"),
});

startTimeline({
  picture: byId("timeline"),
  lanes: byId("timeline-lanes"),
  memory: byId("timeline-memory"),
  states: byId("timeline-states"),
  jobs: byId("timeline-jobs"),
  count: byId("timeline-count"),
});

startQueue({
  picture: byId("queue"),
  title: byId("queue-title"),
  views: byId("queue-views"),
  later: byId<HTMLInputElement>("queue-later"),
  laterText: byId("queue-later-text"),
  read: byId("queue-read"),
  table: byId("queue-table"),
});

startRhythm({
  picture: byId("rhythm"),
  title: byId("rhythm-title"),
  views: byId("rhythm-views"),
  read: byId("rhythm-read"),
});

startBeats({
  picture: byId("beats"),
  views: byId("beats-views"),
  toggle: byId<HTMLButtonElement>("beats-toggle"),
  text: byId("beats-text"),
});

startRanges({
  picture: byId("ranges"),
  title: byId("ranges-title"),
  views: byId("ranges-views"),
  read: byId("ranges-read"),
  table: byId("ranges-table"),
});

startScheduler({
  lenses: byId("scheduler-lenses"),
  player: byId("scheduler-player"),
  queue: byId("scheduler-queue"),
  rollout: byId("scheduler-rollout"),
  dag: byId("scheduler-dag"),
});

// The conversation has its own layout engines. The page loads them after the two stages, so the globe does not wait.
void import("./thread-demo.ts").then(({ startThread }) => {
  startThread({ picture: byId("thread"), topics: byId("thread-topics"), group: byId<HTMLSelectElement>("thread-group"), router: byId<HTMLSelectElement>("thread-router"), curve: byId<HTMLSelectElement>("thread-curve"), lines: byId("thread-lines"), time: byId("thread-time"), form: byId<HTMLFormElement>("thread-form") });
});
