import type { StageView } from "../extent.ts";
import { createStage, type FlyingStage, type StageContent, type StageOptions } from "../stage/stage.ts";
import { stackContents } from "../stage/stack.ts";
import type { Place } from "../view.ts";
import { BUBBLE_HOME, createBubbles, type BubbleContent, type BubblePick, type BubbleScene, type BubbleTheme } from "./content.ts";
import { FLIGHT_TIME, flightPlace, outerPlace, sameEye, type BubbleSpace } from "./fit.ts";
import { createGlass } from "./glass.ts";
import type { LiveLimits } from "./level.ts";
import { findScene, type SceneBubble, type BubbleFault, type BubbleRef, type BubbleSources } from "./model.ts";
import { createTrailNav } from "./nav.ts";
import { watchBubbles, type BubbleEnd, type BubbleWay } from "./telemetry.ts";
import { NO_TRAIL, backBubble, openBubble, sameTrail, type BubbleTrail } from "./trail.ts";

/** The options of a stage with bubbles. The other options are the options of `createStage`. */
export interface BubbleStageOptions<P, T extends BubbleTheme = BubbleTheme> extends Omit<StageOptions<P, T>, "content" | "views" | "home" | "onHover" | "onSelect">, LiveLimits {
  /** The source of the scenes of each kind. */
  readonly sources: BubbleSources<BubbleScene<P, T>>;
  /** The reference of the first scene. */
  readonly root: BubbleRef;
  /** The name of the first scene, for the line of the open bubbles. */
  readonly rootLabel: string;
  /** The open bubbles at the start, for example from the address of the page. The stage opens the longest part of it that the scenes have. */
  readonly trail?: BubbleTrail | undefined;
  /** More views of each scene, each with a name for `keys`. The view `home` of a scene is always there. */
  readonly views?: Readonly<Record<string, StageView>> | undefined;
  /** The element that gets the line of the open bubbles. With no element, the page has no such line. */
  readonly nav?: HTMLElement | undefined;
  /**
   * The stage starts this function when the pointer goes to a different record, or to no record. The value is the value that the content gives on a stage of its own.
   * `trail` has each bubble around the record.
   */
  readonly onHover?: ((pick: P | undefined, trail: BubbleTrail) => void) | undefined;
  /** The stage starts this function when a person selects a record, or no record. It has the arguments of `onHover`. A bubble does not start it. */
  readonly onSelect?: ((pick: P | undefined, trail: BubbleTrail) => void) | undefined;
  /** The stage starts this function with the new open bubbles when it shows a different scene. This is the end of a flight in, or the start of a flight back. */
  readonly onTrail?: ((trail: BubbleTrail) => void) | undefined;
  /** The stage starts this function for a bubble that has no scene. For a fault of the first scene after a change, `bubble` is `undefined`, and the picture keeps the last scene. */
  readonly onFault?: ((fault: BubbleFault, bubble: SceneBubble | undefined) => void) | undefined;
}

/** A stage with a scene, and with bubbles that a person can fly into. */
export interface BubbleStage<P, T extends BubbleTheme = BubbleTheme> {
  /** The stage with its camera, its theme and its highlights. Do not give it a content. */
  readonly stage: Omit<FlyingStage<BubblePick<P>, T>, "setContent" | "dispose">;
  /** This function gives the open bubbles, from the outside to the inside. */
  trail(): BubbleTrail;
  /** This function flies into a bubble of the open scene. It gives false for a bubble that has no scene. */
  open(record: string): boolean;
  /** This function flies back by a count of levels. The default is 1. */
  back(levels?: number): void;
  /** This function goes to a trail, and flies if the way is only in or only back. It gives false for a trail that the scenes do not have. */
  go(trail: BubbleTrail): boolean;
  /**
   * This function asks the sources again for a scene, and shows it. With no reference, it asks for each scene.
   * A source with `watch` needs no call of it. During a flight, the stage asks at the end of the flight.
   */
  refresh(ref?: BubbleRef): void;
  dispose(): void;
}

/** One open scene: the scene with its bubbles, its name, and its place in the scene around it. */
interface Level<P, T extends BubbleTheme> {
  readonly record: string;
  readonly label: string;
  readonly content: BubbleContent<P, T>;
  readonly space: BubbleSpace | undefined;
}

/** This function makes the glass and the floor that a person sees around an open scene. The glass gets no pick. */
function shellContent<P, T extends BubbleTheme>({ inner, radius }: BubbleSpace): StageContent<P, T> {
  const glass = createGlass(1);
  return {
    objects: glass.objects,
    extent: { corners: [], center: inner },
    has: () => false,
    pick: () => undefined,
    paint(theme): void {
      glass.paint(theme.bubble);
      glass.write([{ center: inner, radius, highlight: 0 }]);
    },
    dispose: glass.dispose,
  };
}

/** This function gives a content that the stage does not release: the scene stays in its bubble after the stage shows a different scene. */
function keptContent<P, T extends BubbleTheme>(content: BubbleContent<P, T>): StageContent<BubblePick<P>, T> {
  return {
    objects: content.objects,
    get extent() {
      return content.extent;
    },
    get camera() {
      return content.camera;
    },
    has: content.has,
    pick: content.pick,
    paint: content.paint,
    ...(content.step === undefined ? {} : { step: content.step }),
    dispose: () => undefined,
  };
}

/**
 * This function makes a stage with a scene in a container of a page, and a person can fly into each bubble of the scene.
 *
 * - A tap on a bubble flies into it. With the keyboard, `Enter` flies into the bubble under the pointer, or into the bubble nearest to the middle.
 * - `Escape` flies back by one level, to the place where the person was. On the way in, it goes back too.
 * - For a person who asks for less motion, the camera does not fly: the next picture has the new scene.
 * - A tap on a record in a live bubble gives the same value to `onSelect` as in the open scene.
 *
 * The function gives `undefined` when the browser has no WebGL 2, as `createStage`. It throws for a first scene that no source has.
 */
export function createBubbleStage<P, T extends BubbleTheme = BubbleTheme>(container: HTMLElement, options: BubbleStageOptions<P, T>): BubbleStage<P, T> | undefined {
  const { sources, root: rootRef, rootLabel, trail: firstTrail = NO_TRAIL, views = {}, nav: navBox, onHover, onSelect, onTrail, onFault, thresholds, most, ...rest } = options;
  const watch = watchBubbles(options.telemetry);
  const tell = (fault: BubbleFault, bubble?: SceneBubble): void => {
    watch.fault(fault);
    onFault?.(fault, bubble);
  };
  const contentOptions = {
    sources,
    thresholds,
    most,
    onFault: tell,
    onChange: (ref: BubbleRef): void => changed(ref),
  };
  const first = findScene(sources, rootRef);
  if (first.fault !== undefined) {
    watch.fault(first.fault);
    throw new Error(first.fault.message, { cause: first.fault.error });
  }

  let root = createBubbles(first.scene, contentOptions);
  let levels: readonly Level<P, T>[] = [{ record: "", label: rootLabel, content: root, space: undefined }];
  let disposed = false;
  let hovered: BubblePick<P> | undefined;
  /** The place of the camera in each scene before the flight into its bubble, from the first scene. A scene that opened with no flight has none. */
  let places: readonly (Place | undefined)[] = [];
  /** The trail at the end of the flight that goes on. */
  let goal: { readonly trail: BubbleTrail; readonly end: (end: BubbleEnd, depth: number) => void } | undefined;

  const here = (): Level<P, T> => levels[levels.length - 1]!;
  const trailNow = (): BubbleTrail => levels.slice(1).map(({ record }) => record);
  /** This function gives the levels of a trail, or `undefined` if a bubble of it has no scene. `short` gives the levels to the last scene that is there. */
  const levelsOf = (trail: BubbleTrail, short: boolean = false): readonly Level<P, T>[] | undefined => {
    const found: Level<P, T>[] = [{ record: "", label: rootLabel, content: root, space: undefined }];
    for (const record of trail) {
      const around = found[found.length - 1]!.content;
      const bubble = around.scene.bubbles?.find((one) => one.record === record);
      const inner = bubble === undefined ? undefined : around.inner(record);
      if (bubble === undefined || inner === undefined) return short ? found : undefined;
      found.push({ record, label: bubble.label, content: inner.content, space: inner.space });
    }
    return found;
  };
  const homeOf = ({ content }: Level<P, T>): StageView => content.scene.home ?? BUBBLE_HOME;
  const stageContent = ({ content, space }: Level<P, T>): StageContent<BubblePick<P>, T> => {
    const kept = keptContent(content);
    return space === undefined ? kept : stackContents([kept, shellContent(space)]);
  };

  // The flights and the first scene use these functions after the stage is there.
  const fullTrail = (pick: BubblePick<P> | undefined): BubbleTrail => [...trailNow(), ...(pick?.trail ?? [])];
  levels = levelsOf(firstTrail, true)!;
  const stage = createStage<BubblePick<P>, T>(container, {
    ...rest,
    content: stageContent(here()),
    views: { ...views, home: (frame) => homeOf(here())(frame) },
    home: "home",
    onHover(pick) {
      hovered = pick;
      onHover?.(pick?.type === "record" ? pick.value : undefined, fullTrail(pick));
    },
    onSelect(pick) {
      if (pick?.type === "bubble") go(openBubble(fullTrail(pick), pick.bubble.record));
      else onSelect?.(pick?.value, fullTrail(pick));
    },
  });
  if (stage === undefined) {
    root.dispose();
    return undefined;
  }

  const nav = navBox === undefined ? undefined : createTrailNav(container.ownerDocument, "Open bubbles", (trail) => void go(trail));
  if (nav !== undefined) navBox!.append(nav.element);
  const writeNav = (): void => nav?.write({ names: levels.map(({ label }) => label), trail: trailNow(), bubbles: here().content.scene.bubbles ?? [] });

  /** This function shows the scene of some levels. The camera goes to the current view of the stage. */
  const show = (next: readonly Level<P, T>[]): void => {
    const [from, to] = [trailNow(), next.slice(1).map(({ record }) => record)];
    levels = next;
    hovered = undefined;
    // Two scenes can have a record with the same name, so the selection does not go to a different scene.
    if (!sameTrail(from, to)) stage.select(undefined);
    stage.setContent(stageContent(here()));
    writeNav();
    if (!sameTrail(from, to)) onTrail?.(to);
  };
  const stop = (): void => {
    if (goal === undefined) return;
    goal.end("stopped", levels.length - 1);
    goal = undefined;
    // The changes during the flight waited for its end.
    if (changes.length > 0) queueMicrotask(flush);
  };
  const arrive = (): void => {
    const at = goal;
    goal = undefined;
    if (at === undefined) return;
    if (changes.length > 0) flush();
    // A flight through many levels goes on to its next level.
    if (sameTrail(trailNow(), at.trail)) at.end("arrived", levels.length - 1);
    else if (!step(at)) at.end("stopped", levels.length - 1);
  };

  /** This function flies from the open scene into the next bubble of a trail. */
  const flyIn = (next: Level<P, T>, onStop: () => void): void => {
    const depth = levels.length;
    const space = next.space!;
    places = [...levels.slice(1).map((_level, at) => places[at]), stage.place()];
    const home = homeOf(next);
    // Before the end of the flight, the view is a place in the scene around the bubble. After it, the view is the same place in the scene in the bubble.
    stage.flyTo(
      (frame) => {
        if (levels.length === depth) return outerPlace(space, home({ ...frame, extent: next.content.extent }));
        // The document can change after the flight, so the view uses the scene that is open.
        return homeOf(here())({ ...frame, extent: here().content.extent });
      },
      {
        time: FLIGHT_TIME,
        path: flightPlace,
        onEnd: () => {
          // A scene can fail during the flight. Then the person stays in the scene around the bubble.
          const now = levelsOf([...trailNow(), next.record]);
          if (now === undefined) {
            stop();
            stage.setView(() => places[depth - 1]!, false);
            return;
          }
          show(now);
          arrive();
        },
        onStop,
      },
    );
  };
  /** This function flies from the open scene to the scene around its bubble. */
  const flyBack = (onStop: () => void): void => {
    const start = outerPlace(here().space!, stage.place());
    const back = places[levels.length - 2];
    show(levels.slice(0, -1));
    stage.setView(() => start, false);
    // The limits of the scene around the bubble can hold the camera farther away. A target that is farther gives the same picture.
    const { distance } = stage.place();
    if (distance > start.distance) stage.setView(() => sameEye(start, distance), false);
    stage.flyTo(back === undefined ? homeOf(here()) : () => back, { time: FLIGHT_TIME, path: flightPlace, onEnd: arrive, onStop });
  };
  /** This function starts the next flight on the way to a trail. It gives false if a bubble on the way has no scene any more. */
  const step = (to: NonNullable<typeof goal>): boolean => {
    const depth = levels.length - 1;
    const next = to.trail.length > depth ? levelsOf(to.trail.slice(0, depth + 1)) : undefined;
    if (to.trail.length > depth && next === undefined) return false;
    goal = to;
    // A flight that a newer flight replaced has a different goal.
    const onStop = (): void => {
      if (goal === to) stop();
    };
    if (next === undefined) flyBack(onStop);
    else flyIn(next[next.length - 1]!, onStop);
    return true;
  };

  function go(trail: BubbleTrail): boolean {
    // After the end of the stage, a scene must not load again.
    if (disposed) return false;
    const now = trailNow();
    const found = levelsOf(trail);
    if (found === undefined) return false;
    const flies = goal !== undefined;
    stop();
    if (sameTrail(now, trail)) {
      // A person who changes the mind on the way in goes back to the place of the start.
      const back = places[levels.length - 1];
      if (flies) stage!.flyTo(back === undefined ? homeOf(here()) : () => back, { time: FLIGHT_TIME / 2, path: flightPlace });
      return true;
    }
    const shared = now.findIndex((record, at) => record !== trail[at]);
    const same = shared === -1 ? now.length : shared;
    const way: BubbleWay = same === now.length ? "in" : same === trail.length ? "back" : "jump";
    const end = watch.flight(way);
    if (way === "jump") {
      places = [];
      show(found);
      stage!.setView("home", false);
      end("arrived", trail.length);
    } else {
      step({ trail, end });
    }
    return true;
  }
  const back = (count: number = 1): void => void go(backBubble(goal?.trail ?? trailNow(), count));

  const listeners = new AbortController();
  stage.canvas.addEventListener(
    "keydown",
    (event) => {
      if (event.altKey || event.ctrlKey || event.metaKey || (event.key !== "Enter" && event.key !== "Escape")) return;
      if (event.key === "Escape") {
        // With no open bubble, the key belongs to the page, for example to a dialog around the stage.
        if (levels.length === 1 && goal === undefined) return;
        event.preventDefault();
        event.stopPropagation();
        back();
        return;
      }
      const record = here().content.middle();
      const target = hovered?.type === "bubble" ? openBubble(fullTrail(hovered), hovered.bubble.record) : record === undefined ? undefined : openBubble(trailNow(), record);
      if (target === undefined || goal !== undefined) return;
      event.preventDefault();
      go(target);
    },
    { signal: listeners.signal },
  );

  /** The references of the documents that changed. One task of the browser asks for each of them one time. */
  let changes: (BubbleRef | undefined)[] = [];
  function changed(ref: BubbleRef | undefined): void {
    changes.push(ref);
    if (changes.length === 1) queueMicrotask(flush);
  }
  function flush(): void {
    // A new content ends a move of the camera, so the changes wait for the end of the flight.
    if (disposed || stage === undefined || goal !== undefined) return;
    const refs = changes;
    changes = [];
    for (const ref of refs.includes(undefined) ? [undefined] : refs.filter((one, at) => refs.findIndex((other) => other!.kind === one!.kind && other!.id === one!.id) === at)) refreshRoot(ref);
    const next = levelsOf(trailNow(), true)!;
    const shorter = next.length < levels.length;
    if (next[next.length - 1]!.content !== here().content) {
      show(next);
      // The bubble around the person is not there any more.
      if (shorter) stage.setView("home", false);
    } else {
      levels = next;
      writeNav();
    }
    stage.refresh();
  }
  /** This function asks for the first scene again if the reference is its reference, and then for each scene in a bubble. */
  function refreshRoot(ref: BubbleRef | undefined): void {
    if (ref === undefined || (ref.kind === rootRef.kind && ref.id === rootRef.id)) {
      const found = findScene(sources, rootRef);
      // The page keeps the last scene when the source has none now.
      if (found.fault !== undefined) tell(found.fault);
      else if (found.scene !== root.scene) {
        const before = root;
        root = createBubbles(found.scene, contentOptions, before);
        before.dispose();
      }
    }
    root.refresh(ref);
  }
  let stopRoot: (() => void) | undefined;
  try {
    stopRoot = sources[rootRef.kind]?.watch?.(rootRef.id, () => changed(rootRef));
  } catch (error) {
    // The first scene is there, so the stage goes on without its changes.
    tell({ code: "failed", message: `The source ${JSON.stringify(rootRef.kind)} cannot watch the scene ${JSON.stringify(rootRef.id)}.`, error });
  }

  writeNav();
  const { setContent: _setContent, dispose: disposeStage, ...open } = stage;
  return {
    stage: open,
    trail: trailNow,
    open: (record) => go(openBubble(trailNow(), record)),
    back,
    go,
    refresh(ref): void {
      changes.push(ref);
      flush();
    },
    dispose(): void {
      if (disposed) return;
      stop();
      disposed = true;
      listeners.abort();
      stopRoot?.();
      nav?.element.remove();
      disposeStage();
      root.dispose();
    },
  };
}
