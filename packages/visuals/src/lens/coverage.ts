import type { Lane } from "./contract.ts";

/** A level of a stack, for example a layer of a network. The catalog of the page gives the levels, so this package has no list of its own. */
export interface LensLevel {
  readonly id: string;
  readonly label: string;
}

/** A part of a system in a catalog, for example a queue of a network card. */
export interface LensPart extends LensLevel {
  /** The name of the level of the part. */
  readonly level: string;
  /** The names of the lenses that show the part. A part with no lens is a gap. */
  readonly lenses: readonly string[];
}

/** A catalog of a system: its levels, from the bottom to the top, and its parts. */
export interface LensCatalog {
  readonly levels: readonly LensLevel[];
  readonly parts: readonly LensPart[];
}

/** The sources of the lanes of a lens. A complete lens has the three sources. */
export interface LensSources {
  /** The count of the lanes with a computed band. */
  readonly bands: number;
  /** The count of the measured medians. */
  readonly measured: number;
  /** The count of the facts of a diagnosis. */
  readonly diagnosis: number;
}

/** This function counts the sources of a list of lanes: the computed bands, the measured medians and the facts of a diagnosis. */
export function lensSources(lanes: readonly Lane[]): LensSources {
  return {
    bands: lanes.filter((lane) => lane.band !== null).length,
    measured: lanes.reduce((sum, lane) => sum + lane.measured.filter((each) => each.at !== null).length, 0),
    diagnosis: lanes.reduce((sum, lane) => sum + lane.facts.filter((fact) => fact.source === "diagnosis").length, 0),
  };
}

/** The codes of the faults of a catalog. A `twice` is a second level or part with one name, and `unknown` is a name with no record. */
export type LensCatalogFaultCode = "twice" | "unknown";

/** One fault of a catalog. */
export interface LensCatalogFault {
  readonly code: LensCatalogFaultCode;
  /** The field with the fault, for example `parts[2].level`. */
  readonly part: string;
  readonly message: string;
}

/** The coverage of one level, or of the full catalog. */
export interface LensCount {
  /** The count of the parts with a lens. */
  readonly shown: number;
  readonly parts: number;
}

/** The coverage of a catalog by lenses. */
export interface LensCoverage extends LensCount {
  /** The coverage of each level, in the order of the catalog, with the parts that have no lens. */
  readonly levels: readonly (LensLevel & LensCount & { readonly gaps: readonly LensLevel[] })[];
  /** The names of the lenses that no part has. */
  readonly spare: readonly string[];
  readonly faults: readonly LensCatalogFault[];
}

/**
 * This function gives the coverage of a catalog: how many parts of each level have a lens, and each gap.
 * A part has a lens only when the list `lenses` has the name. So a lens that goes away opens its gap again.
 * A part of a level that the catalog does not have is a fault. The total counts it, and no level does.
 */
export function lensCoverage(catalog: LensCatalog, lenses: readonly string[]): LensCoverage {
  const faults: LensCatalogFault[] = [];
  const known = new Set(lenses);
  const twice = (list: readonly { readonly id: string }[], name: string): void => {
    const seen = new Set<string>();
    list.forEach(({ id }, index) => {
      if (seen.has(id)) faults.push({ code: "twice", part: `${name}[${String(index)}].id`, message: `two records have the name ${id}` });
      seen.add(id);
    });
  };
  twice(catalog.levels, "levels");
  twice(catalog.parts, "parts");
  const levels = new Set(catalog.levels.map(({ id }) => id));
  const used = new Set<string>();
  catalog.parts.forEach((part, index) => {
    if (!levels.has(part.level)) faults.push({ code: "unknown", part: `parts[${String(index)}].level`, message: `no level has the name ${part.level}` });
    part.lenses.forEach((lens, at) => {
      used.add(lens);
      if (!known.has(lens)) faults.push({ code: "unknown", part: `parts[${String(index)}].lenses[${String(at)}]`, message: `no lens has the name ${lens}` });
    });
  });
  const shows = (part: LensPart): boolean => part.lenses.some((lens) => known.has(lens));
  return {
    shown: catalog.parts.filter(shows).length,
    parts: catalog.parts.length,
    levels: catalog.levels.map(({ id, label }) => {
      const own = catalog.parts.filter((part) => part.level === id);
      const gaps = own.filter((part) => !shows(part)).map((part) => ({ id: part.id, label: part.label }));
      return { id, label, shown: own.length - gaps.length, parts: own.length, gaps };
    }),
    spare: [...known].filter((lens) => !used.has(lens)),
    faults,
  };
}
