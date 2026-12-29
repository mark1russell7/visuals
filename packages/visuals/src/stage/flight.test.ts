import { afterEach, describe, expect, it, vi } from "vitest";
import { openPage, send } from "../../test/bubble-scenes.ts";
import { moveAt } from "../motion.ts";
import { placeBetween, type Place } from "../view.ts";
import { createStage, type FlyingStage } from "./stage.ts";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const HOME: Place = { target: { x: 0, y: 0, z: 0 }, polar: 1, azimuth: 0, distance: 10 };
const TOP: Place = { ...HOME, polar: 0.4 };

describe("moveAt with a way of its own", () => {
  it("gives the places of the way, and the exact end", () => {
    const parts: number[] = [];
    const path = (from: Place, to: Place, part: number): Place => {
      parts.push(part);
      return { ...placeBetween(from, to, part), distance: 99 };
    };
    const move = { from: HOME, to: TOP, start: 0, duration: 100, path };
    expect(moveAt(move, 50).place.distance).toBe(99);
    expect(parts).toEqual([0.5]);
    expect(moveAt(move, 100)).toEqual({ place: TOP, done: true });
  });
});

describe("a flight of a stage", () => {
  const open = (less = false) => {
    const page = openPage(() => less);
    const log: string[] = [];
    const stage = createStage(page.host as unknown as HTMLElement, {
      content: { objects: [], extent: { center: HOME.target, corners: [{ x: -4, y: -4, z: -4 }, { x: 4, y: 4, z: 4 }] }, has: () => false, pick: () => undefined, paint: () => undefined, dispose: () => undefined },
      theme: { sky: "#ffffff", ground: "#808080" },
      label: "A test stage",
      views: { home: () => HOME },
      home: "home",
    }) as FlyingStage<unknown>;
    page.frame(2);
    const fly = (name: string): void => stage.flyTo(() => TOP, { time: 160, onEnd: () => log.push(`${name} end`), onStop: () => log.push(`${name} stop`) });
    return { page, log, stage, fly };
  };

  it("has its own time, and tells of its end one time", () => {
    const { page, log, stage, fly } = open();
    fly("first");
    page.frame(9);
    expect(log).toEqual([]);
    page.frame(5);
    expect(log).toEqual(["first end"]);
    expect(stage.place().polar).toBeCloseTo(TOP.polar);
    stage.dispose();
  });

  it("is at its end after a new size of the container, for example of a phone that a person turns", () => {
    const { page, log, stage, fly } = open();
    fly("one");
    page.frame(3);
    page.resize(320);
    expect(log).toEqual(["one end"]);
    expect(stage.place().polar).toBeCloseTo(TOP.polar);
    page.frame(20);
    expect(log).toEqual(["one end"]);
    stage.dispose();
  });

  it("tells of a key, a drag or a new view that ends it early, and not of its end", () => {
    const { page, log, stage, fly } = open();
    fly("key");
    page.frame(3);
    send(stage.canvas, "keydown", { key: "ArrowLeft" });
    page.frame(20);
    fly("drag");
    page.frame(3);
    send(stage.canvas, "pointerdown", { buttons: 1 });
    send(stage.canvas, "pointerup");
    page.frame(20);
    fly("view");
    stage.setView("home", false);
    page.frame(20);
    fly("other");
    fly("last");
    page.frame(20);
    expect(log).toEqual(["key stop", "drag stop", "view stop", "other stop", "last end"]);
    stage.dispose();
  });

  it("is at its end immediately for a person who asks for less motion", () => {
    const { log, stage, fly } = open(true);
    fly("one");
    expect(log).toEqual(["one end"]);
    expect(stage.place().polar).toBeCloseTo(TOP.polar);
    stage.dispose();
  });
});
