import { quantity, valueIn } from "@mark1russell7/quantity";
import { checkLensStack, controlsOf, lanesOf, lensCoverage } from "@mark1russell7/visuals/lens";
import { checkTokens } from "@mark1russell7/visuals/marks";
import { expect, it } from "vitest";
import { STORY_CATALOG, STORY_LENSES, STORY_STACK, storyTokens, type StorySettings } from "./lens-sample.ts";

const settings = (outage: number | null): StorySettings => ({ limit: quantity(30, "s"), outage: outage === null ? null : quantity(outage, "s") });
const story = (outage: number | null) => new Map(lanesOf(STORY_LENSES, settings(outage)).map((lane) => [lane.id, lane]));

it("has a correct stack, correct tokens and a catalog with no fault", () => {
  expect(checkLensStack(STORY_STACK)).toEqual([]);
  expect(Object.keys(STORY_STACK.lanes).sort()).toEqual([...story(5).keys()].sort());
  for (const outage of [5, 45, null]) expect(checkTokens(storyTokens(settings(outage), 2000))).toEqual([]);
  expect(lensCoverage(STORY_CATALOG, STORY_LENSES.map(({ id }) => id))).toMatchObject({ shown: 6, parts: 9, faults: [], spare: [] });
  expect(controlsOf(STORY_LENSES).get("tcp")).toEqual(["outage"]);
});

it("tells three different stories for the three outages", () => {
  expect([5, 45, null].map((outage) => [story(outage).get("program")?.verdict, story(outage).get("tcp")?.verdict])).toEqual([["recovers", "recovers"], ["detects", "recovers"], ["detects", "detects"]]);
  // The kernel waits 0.2 s, and each next wait is two times longer, up to 120 s.
  expect(valueIn(story(null).get("tcp")!.band!.low, "s")).toBeCloseTo(924.6, 6);
});
