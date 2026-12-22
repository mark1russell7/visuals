import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const STYLES = new URL("../styles/", import.meta.url);

/** One rule of a style sheet with the media queries around it. */
interface Rule {
  readonly around: string;
  readonly selectors: readonly string[];
  readonly body: string;
}

/** This function gives the rules of a style sheet. The sheets have no rule in a rule, and no brace in a text. */
function rulesOf(css: string): readonly Rule[] {
  const rules: Rule[] = [];
  const open: string[] = [];
  const plain = css.replace(/\/\*[\s\S]*?\*\//g, "");
  let from = 0;
  for (const { 0: brace, index } of plain.matchAll(/[{}]/g)) {
    const before = plain.slice(from, index).trim();
    if (brace === "{") open.push(before);
    else {
      const head = open.pop() ?? "";
      if (!head.startsWith("@")) rules.push({ around: open.join(" "), selectors: head.split(",").map((each) => each.trim()), body: before });
    }
    from = index + 1;
  }
  return rules;
}

/** This function tells if a rule has a transition or an animation that a person sees. A color of 1 ms only starts an event of the page. */
const moves = (body: string): boolean => [...body.matchAll(/(?:^|;)\s*(?:transition|animation)\s*:([^;]*)/g)].some(([, value = ""]) => !/^\s*(?:none|[\w-]+ 1ms)\s*$/.test(value));
const stops = (body: string): boolean => /(?:transition|animation)\s*:\s*none/.test(body);

/** This function gives the selectors that move for a person who asks for less motion. */
function movingSelectors(css: string): readonly string[] {
  const rules = rulesOf(css);
  const still = new Set(rules.filter(({ around, body }) => around.includes("prefers-reduced-motion: reduce") && stops(body)).flatMap(({ selectors }) => selectors));
  return rules.filter(({ around, body }) => !around.includes("prefers-reduced-motion: no-preference") && moves(body)).flatMap(({ selectors }) => selectors.filter((each) => !still.has(each)));
}

describe("the style sheets for a person who asks for less motion", () => {
  const files = readdirSync(STYLES).filter((name) => name.endsWith(".css"));

  it.each(files)("%s moves nothing", (name) => {
    expect(movingSelectors(readFileSync(new URL(name, STYLES), "utf8"))).toEqual([]);
  });

  it("finds a rule that moves", () => {
    const rule = ".a, .b { color: red; transition: opacity 120ms ease-out; }";
    expect(movingSelectors(rule)).toEqual([".a", ".b"]);
    expect(movingSelectors(`${rule} @media (prefers-reduced-motion: reduce) { .a { transition: none; } }`)).toEqual([".b"]);
    expect(movingSelectors(`@media (prefers-reduced-motion: no-preference) { ${rule} }`)).toEqual([]);
  });
});
