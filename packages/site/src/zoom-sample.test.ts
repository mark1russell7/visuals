import { flatNest } from "@mark1russell7/visuals/capacity";
import { expect, it } from "vitest";
import { ZOOM_BOXES, ZOOM_BY_RECORD, ZOOM_STOPS, zoomItem } from "./zoom-sample.ts";

it("has three levels, a different record for each box and a text for each record", () => {
  const boxes = flatNest(ZOOM_BOXES);
  expect(new Set(boxes.map(({ depth }) => depth))).toEqual(new Set([0, 1, 2]));
  expect(ZOOM_BY_RECORD.size).toBe(boxes.length);
  expect(boxes.filter(({ record }) => zoomItem(record).label === record || zoomItem(record).text === undefined)).toEqual([]);
});

it("has a button for a box of the first level and for two boxes of the second level", () => {
  expect(ZOOM_STOPS.map((record) => [ZOOM_BY_RECORD.get(record)?.depth, (ZOOM_BY_RECORD.get(record)?.children.length ?? 0) > 0])).toEqual([[0, true], [1, true], [1, true]]);
});
