import { FIELD_OF_VIEW, cameraPosition, viewAxes, type StageView } from "@mark1russell7/visuals";
import { globeExtent, inSight } from "@mark1russell7/visuals/globe";
import { placeLabels, type StageLabel } from "@mark1russell7/visuals/labels";
import { describe, expect, it } from "vitest";
import { GLOBE_VIEWS, namesOf } from "./names.ts";
import { AREAS, HISTORY, VERSIONS, recordsAt } from "./sample.ts";

/** The pictures of the test: the width of the globe and the size of its names, in CSS pixels. The first two are a phone of 360 pixels. */
const PICTURES = [
  { page: "360 px", size: 313, font: 13 },
  { page: "360 px with no scroll bar", size: 328, font: 13 },
  { page: "1280 px on a low screen", size: 446, font: 15 },
  { page: "1280 px", size: 558, font: 15 },
];

/** The width of a letter as a part of the size of the font. The fonts of a browser are in this range. */
const LETTERS = [0.38, 0.42, 0.46, 0.5];

/** This function gives the texts of the areas that a view shows, and of the areas that it has no place for. */
function areasIn(view: StageView, size: number, font: number, letter: number, labels: readonly StageLabel[]): { readonly named: string[]; readonly lost: string[] } {
  const camera = view({ extent: globeExtent(), fieldOfView: FIELD_OF_VIEW, aspect: 1 });
  const eye = cameraPosition(camera.target, camera, camera.distance);
  const { back, right, up } = viewAxes(camera);
  const tan = Math.tan((FIELD_OF_VIEW * Math.PI) / 360);
  const along = (at: StageLabel["at"], axis: StageLabel["at"]): number => (at.x - eye.x) * axis.x + (at.y - eye.y) * axis.y + (at.z - eye.z) * axis.z;
  const seen = labels.filter((label) => inSight(label.at, eye, 1)).sort((a, b) => (b.rank ?? 0) - (a.rank ?? 0));
  const anchors = seen.map((label) => {
    const depth = -along(label.at, back) * tan;
    const x = (size / 2) * (1 + along(label.at, right) / depth);
    const y = (size / 2) * (1 - along(label.at, up) / depth);
    return { x, y, width: label.text.length * font * letter + 8, height: font * 1.25 + 2, clear: label.clear, sides: label.sides };
  });
  const places = placeLabels(anchors, { width: size, height: size, edge: 2 });
  const inPicture = seen.flatMap((label, at) => {
    const { x = -1, y = -1 } = anchors[at] ?? {};
    return label.kind !== "quake" && x >= 0 && y >= 0 && x <= size && y <= size ? [{ text: label.text, on: places[at] !== undefined }] : [];
  });
  return { named: inPicture.filter((one) => one.on).map((one) => one.text), lost: inPicture.filter((one) => !one.on).map((one) => one.text) };
}

describe("the names on the globe", () => {
  const names = namesOf(VERSIONS);

  it("has one name for each version of a record: its place, with the kind of the version", () => {
    expect([...names.values()]).toEqual(VERSIONS);
    for (const [label, version] of names) expect([label.record, label.text, label.kind]).toEqual([version.record.record, version.record.place, version.kind]);
  });

  it("moves the name of a storm with its area", () => {
    const storm = AREAS.find((area) => area.states.some((state) => state.moved !== undefined));
    const points = [...names.keys()].filter((label) => label.record === storm?.record).map((label) => JSON.stringify(label.at));
    expect(points.length).toBeGreaterThan(1);
    expect(new Set(points).size).toBe(points.length);
  });

  it("puts each earthquake before each area, and a higher level before a lower level", () => {
    const ranks = (kind: string): number[] => [...names.keys()].filter((label) => label.kind === kind).map((label) => label.rank ?? 0);
    expect(Math.min(...ranks("quake"))).toBeGreaterThan(Math.max(...ranks("warning")));
    expect(Math.min(...ranks("warning"))).toBeGreaterThan(Math.max(...ranks("watch")));
    expect(Math.min(...ranks("watch"))).toBeGreaterThan(Math.max(...ranks("advisory")));
  });

  const present = new Set(recordsAt(HISTORY.to));
  const labels = [...names].filter(([, version]) => present.has(version)).map(([label]) => label);
  const areas = labels.filter((label) => label.kind !== "quake").map((label) => label.text);

  describe.each(PICTURES)("on a page of $page", ({ size, font }) => {
    it.each(LETTERS)("shows the name of each area of the present, with letters of %f of the font size", (letter) => {
      const views = Object.values(GLOBE_VIEWS).map((view) => areasIn(view, size, font, letter, labels));
      expect(views.flatMap((view) => view.lost)).toEqual([]);
      expect(new Set(views.flatMap((view) => view.named))).toEqual(new Set(areas));
    });
  });
});
