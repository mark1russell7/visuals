import { describe, expect, it } from "vitest";
import { CAP_REACH, RIM_REACH, TITLE_HALF_ANGLE, WORD_FIT, WORD_SIZE, titleLayout, titlePicture, wordScale, type TitleLayout } from "./tube.ts";

/** The containers of a title: a phone and a desktop. */
const CONTAINERS = [
  { width: 360, height: 96 },
  { width: 360, height: 120 },
  { width: 1280, height: 160 },
  { width: 1280, height: 220 },
] as const;

/** This function gives the largest distance of a part of the title from the middle of the picture, in CSS pixels. */
function halfWidth(layout: TitleLayout): number {
  const half = layout.length / 2;
  // A round end is at the depth of the axis. The nearest point of a ring is nearer to the camera, so the picture shows it larger.
  const cap = half + layout.radius * CAP_REACH;
  const rim = ((half + layout.radius * 0.06) * layout.distance) / (layout.distance - layout.radius * RIM_REACH);
  return Math.max(cap, rim);
}

/** This function gives the height of the letters of a word on the tube, in CSS pixels. */
function letterHeight(layout: TitleLayout): number {
  return 2 * Math.PI * layout.radius * WORD_SIZE;
}

describe("titleLayout", () => {
  it("fills the width of the container, and stays in the picture", () => {
    for (const { width, height } of CONTAINERS) {
      const wide = halfWidth(titleLayout(width, height));
      expect(wide).toBeLessThanOrEqual(width / 2);
      expect(wide).toBeGreaterThan((width / 2) * 0.95);
    }
  });

  it("keeps the rings in the height of the container", () => {
    for (const { width, height } of CONTAINERS) {
      const layout = titleLayout(width, height);
      // A point of a ring that is nearer to the camera than the axis shows larger. This value is the highest point of a ring in the picture.
      const ring = layout.radius * RIM_REACH;
      const tall = ring / Math.sqrt(1 - (ring / layout.distance) ** 2);
      expect(tall).toBeLessThanOrEqual(height / 2);
    }
  });

  it("keeps the letters of a word legible at 360 and at 1280 CSS pixels", () => {
    for (const { width, height } of CONTAINERS) expect(letterHeight(titleLayout(width, height))).toBeGreaterThanOrEqual(40);
  });

  it("keeps a word of 9 letters legible: a long word gets smaller letters of 24 CSS pixels or more", () => {
    for (const { width, height } of CONTAINERS) {
      const layout = titleLayout(width, height);
      // A bold letter with its space is about 0.8 times as wide as the letters are high.
      const word = 9 * 0.8 * letterHeight(layout);
      expect(wordScale(word, layout.length) * letterHeight(layout)).toBeGreaterThanOrEqual(24);
    }
  });

  it("keeps the shape of a tube in a container that is high and not wide", () => {
    const layout = titleLayout(360, 400);
    expect(layout.radius).toBeCloseTo(360 / 7, 9);
    expect(layout.length).toBeGreaterThan(layout.radius * 5);
  });

  it("shows the same horizontal angle at each width", () => {
    for (const { width, height } of CONTAINERS) {
      const layout = titleLayout(width, height);
      expect(Math.atan(width / 2 / layout.distance)).toBeCloseTo(TITLE_HALF_ANGLE, 12);
      expect(Math.tan((layout.fieldOfView * Math.PI) / 360)).toBeCloseTo(height / 2 / layout.distance, 12);
    }
  });

  it("gives the same shape for a container of 2 times the size", () => {
    const small = titleLayout(640, 100);
    const large = titleLayout(1280, 200);
    expect(large.radius).toBeCloseTo(small.radius * 2, 9);
    expect(large.length).toBeCloseTo(small.length * 2, 9);
    expect(large.fieldOfView).toBeCloseTo(small.fieldOfView, 9);
  });
});

describe("titlePicture", () => {
  it("has an even count of pixels around the tube, so each half has whole pixels", () => {
    for (const { width, height } of CONTAINERS) {
      for (const ratio of [1, 1.5, 2]) expect(titlePicture(titleLayout(width, height), ratio).around % 2).toBe(0);
    }
  });

  it("has more pixels than the screen shows", () => {
    for (const { width, height } of CONTAINERS) {
      const layout = titleLayout(width, height);
      const picture = titlePicture(layout, 1);
      expect(picture.around).toBeGreaterThanOrEqual(2 * Math.PI * layout.radius);
      expect(picture.along).toBeGreaterThanOrEqual(layout.length);
    }
  });

  it("has more pixels on a screen with more device pixels", () => {
    const layout = titleLayout(360, 120);
    expect(titlePicture(layout, 2).around).toBeGreaterThan(titlePicture(layout, 1).around);
  });

  it("stays in its limits for a large container", () => {
    const picture = titlePicture(titleLayout(3840, 600), 2);
    expect(picture.around).toBeLessThanOrEqual(1024);
    expect(picture.along).toBeLessThanOrEqual(2048);
    expect(picture.along).toBeGreaterThan(1900);
  });

  it("keeps the shape of the tube: a pixel has the same size around and along", () => {
    const layout = titleLayout(1280, 200);
    const picture = titlePicture(layout, 2);
    expect(picture.around / (2 * Math.PI * layout.radius)).toBeCloseTo(picture.along / layout.length, 2);
  });
});

describe("wordScale", () => {
  it("is 1 for a word that fits", () => {
    expect(wordScale(100, 200)).toBe(1);
    expect(wordScale(200 * WORD_FIT, 200)).toBe(1);
  });

  it("makes a long word smaller, so it fills a constant part of the tube", () => {
    expect(wordScale(400, 200)).toBeCloseTo(0.4, 12);
    expect(wordScale(400, 200) * 400).toBeCloseTo(200 * WORD_FIT, 9);
  });

  it("is 1 for a word with no width", () => {
    expect(wordScale(0, 200)).toBe(1);
  });
});
