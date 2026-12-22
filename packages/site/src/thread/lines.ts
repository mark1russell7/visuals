import { ALL_STRATEGIES, CURVE_TYPES, ROUTERS, type CurveType, type Router } from "@mark1russell7/highways";

/**
 * The strategy of the lines of a picture, as data. It is a router of the catalog of `highways` and the curve through the points of each route.
 * A page keeps it as JSON, and a race compares two of them.
 */
export interface LineStrategy {
  /** The name of a router of `LINE_ROUTERS`. */
  readonly router: string;
  readonly curve: CurveType;
}

/** One choice of a picker. */
export interface LineChoice {
  readonly name: string;
  /** The text that tells what the choice does. */
  readonly describe: string;
}

/** Each router of the catalog of `highways` that a picker offers: the built-in routers, then the opt-in routers. */
export const LINE_ROUTERS: readonly LineChoice[] = ALL_STRATEGIES.router.map(({ name, describe }) => ({ name, describe }));

/** Each curve of the catalog of `highways` that a picker offers. */
export const LINE_CURVES: readonly CurveType[] = CURVE_TYPES;

/**
 * The strategy of the main lines of a picture with no choice. It wins the race of `raceLines` among the built-in routers on the boards of the page. A test holds that.
 * With `spline`, each line of a bundle has its own curve. Thus a trunk shows as several lines on 28 % to 64 % of its length.
 * With `smooth`, the lines of a bundle show as more than one line on 4 % of it at most.
 */
export const DEFAULT_LINES: LineStrategy = { router: "shared", curve: "smooth" };

/**
 * This function gives the router of a name of the catalog. A name that is not a router gives the first router.
 * A built-in router comes with its session, which keeps the work that reads only the boxes. An opt-in router has no session.
 */
export function lineRouter(name: string): Router {
  const known = ROUTERS.find((router) => router.name === name);
  if (known !== undefined) return known;
  const strategy = ALL_STRATEGIES.router.find((entry) => entry.name === name) ?? ALL_STRATEGIES.router[0];
  if (strategy === undefined) throw new RangeError("The catalog of the routers is empty.");
  return { name: strategy.name, route: (graph) => strategy.run(graph) };
}

/**
 * This function reads a strategy from the values of a picker or a file. A value that is not in the catalog gives the value of `other`.
 * Thus a page with an old choice shows the default lines, not an error.
 */
export function readLines(router: unknown, curve: unknown, other: LineStrategy = DEFAULT_LINES): LineStrategy {
  return {
    router: LINE_ROUTERS.find((entry) => entry.name === router)?.name ?? other.router,
    curve: LINE_CURVES.find((entry) => entry === curve) ?? other.curve,
  };
}
