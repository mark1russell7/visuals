import { quantity, valueIn } from "@mark1russell7/quantity";
import { lanesOf } from "@mark1russell7/visuals/lens";
import { checkTour } from "@mark1russell7/visuals/tour";
import { expect, it } from "vitest";
import { STORY_LENSES } from "./lens-sample.ts";
import { STORY_STOPS, STORY_VIEWS, TOUR_OUTAGE } from "./lens-tour.ts";

const lanes = lanesOf(STORY_LENSES, { limit: quantity(30, "s"), outage: TOUR_OUTAGE });

it("has no fault, goes forward in time, and selects a record of the story at each stop", () => {
  expect(checkTour(STORY_STOPS)).toEqual([]);
  const times = STORY_STOPS.map(({ time }) => time);
  expect(times).toEqual([...times].sort((a, b) => a - b));
  const records = new Set(["wire", ...lanes.map(({ id }) => id)]);
  expect(STORY_STOPS.filter(({ record }) => !records.has(record))).toEqual([]);
});

it("tells the times of the model in its texts", () => {
  const band = (id: string) => lanes.find((lane) => lane.id === id)!.band!;
  const text = (id: string): string => STORY_STOPS.find((stop) => stop.id === id)!.text;
  const [low, high] = [band("link").low, band("link").high].map((time) => String(Math.round(valueIn(time, "ms"))));
  expect(text("card")).toContain(`${low!} to ${high!} milliseconds`);
  expect(text("end")).toContain(`at ${valueIn(band("tcp").low, "s").toFixed(1)} seconds`);
  expect(text("end")).toContain(`after ${String(valueIn(TOUR_OUTAGE, "s"))} seconds`);
});

it("goes nearer to a plane than the view of all", () => {
  const frame = { extent: { corners: [{ x: -4, y: 0, z: -1 }, { x: 4, y: 4, z: 1 }], center: { x: 0, y: 2, z: 0 } }, fieldOfView: 40, aspect: 4 / 3 };
  const all = STORY_VIEWS.all(frame).distance;
  for (const name of ["link", "kernel", "server"] as const) {
    const { target, distance } = STORY_VIEWS[name](frame);
    expect(distance).toBeLessThan(all);
    expect([target.x, target.y, target.z].every(Number.isFinite)).toBe(true);
  }
});
