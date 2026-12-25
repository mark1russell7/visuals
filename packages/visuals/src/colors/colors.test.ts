import { seedOf } from "@mark1russell7/rigor-generators";
import fc from "fast-check";
import { Color } from "three";
import { describe, expect, it } from "vitest";
import { colorOfLight, lightOf, mixed, NO_COLOR, pageColors, sheetReader, sheetTokens, type Scheme } from "../colors.ts";

const SCHEMES: readonly Scheme[] = ["light", "dark"];
const both = (css: string, value: string): readonly string[] => SCHEMES.map((scheme) => pageColors(css, scheme)(value));
const hex = fc.integer({ min: 0, max: 0xffffff }).map((value) => `#${value.toString(16).padStart(6, "0")}`);

describe("pageColors", () => {
  const css = ':root { --a: #ffffff; --b: var(--a); --c: var(--none, #0000ff); --loop: var(--loop) } /* :root { --a: #123456; } */ @media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) { --a: #111111; } }';

  it("reads a token through another token, with its fallback", () => {
    expect(["var(--a)", "var( --b )", "var(--c)", "var(--none, #00ff00)", " #abcdef "].map(pageColors(css, "light"))).toEqual(["#ffffff", "#ffffff", "#0000ff", "#00ff00", "#abcdef"]);
  });

  it("gives a grey for a token that the sheet does not have, and for a token that uses itself", () => {
    expect(["var(--none)", "var(--loop)", "var()", ""].map(pageColors(css, "light"))).toEqual([NO_COLOR, NO_COLOR, NO_COLOR, NO_COLOR]);
    expect(["var(--none)", "var(--a)"].map(sheetReader(css, "light"))).toEqual([undefined, "#ffffff"]);
  });

  it.each([
    ["the block of the dark scheme", ":root{--a:white}@media (prefers-color-scheme:dark){:root:not([data-theme='light']){--a:black}}"],
    ["the plain root in the dark scheme", ":root{--a:white}@media screen and (prefers-color-scheme: dark){:root{--a:black}}"],
    ["the theme of the root, before the light values", ":root[data-theme=dark]{--a:black}:root{--a:white}"],
    ["a dark page with a light theme", ':root{--a:black}:root[data-theme="light"]{--a:white}'],
    ["a list of selectors", ":root, :host{--a:white}\n:host([a,b]),\n:root[data-theme=\"dark\"]{--a:black}"],
    ["the two themes in one value", ":root{--ink:black;--a:light-dark(var(--none, white), var(--ink))}"],
  ])("gives the light and the dark color of %s", (_name, sheet) => {
    expect(both(sheet, "var(--a)")).toEqual(["white", "black"]);
  });

  it("keeps a color with commas in a fallback and in a pair", () => {
    expect(both(":root{--a:light-dark(rgb(1, 2, 3), rgb(4, 5, 6))}", "var(--none, var(--a))")).toEqual(["rgb(1, 2, 3)", "rgb(4, 5, 6)"]);
    expect(pageColors("", "light")("var(--none, rgb(1, 2, 3))")).toBe("rgb(1, 2, 3)");
    expect(pageColors("", "light")("light-dark(red)")).toBe(NO_COLOR);
  });

  it("does not read the values of a printed page", () => {
    expect(both(":root{--a:red}@media print{:root{--a:black}}", "var(--a)")).toEqual(["red", "red"]);
  });

  it("gives no color to the names of a loop, also with a fallback, and a color to a name outside the loop", () => {
    const loop = ":root{--a:var(--b, red);--b:var(--a, blue);--c:var(--a, green)}";
    expect(["var(--a)", "var(--b)", "var(--c)"].map(sheetReader(loop, "light"))).toEqual([undefined, undefined, "green"]);
    expect(["var(--c)", "var(--b)", "var(--a)"].map(sheetReader(loop, "light"))).toEqual(["green", undefined, undefined]);
  });

  it("reads each name one time, so nested names do not multiply the reads", () => {
    // Each name uses the next name 40 times. A reader with no memory reads the last name 40 to the power of 9 times.
    const nest = (name: string): string => Array.from({ length: 40 }).reduce<string>((inner) => `var(${name}${inner === "" ? "" : `, ${inner}`})`, "");
    const css = `:root{${Array.from({ length: 10 }, (_, at) => `--n${String(at)}:${nest(`--n${String(at + 1)}`)}`).join(";")}}`;
    expect(sheetReader(css, "light")("var(--n0)")).toBeUndefined();
  });

  it("gives no color for a value that is too long, and for a chain of names that is too long", () => {
    const chain = `:root{${Array.from({ length: 5000 }, (_, at) => `--n${String(at)}:var(--n${String(at + 1)})`).join(";")};--n5000:red}`;
    expect(["var(--n0)", "var(--n4950)", `url(${"a".repeat(1000)})`].map(sheetReader(chain, "light"))).toEqual([undefined, "red", undefined]);
  });

  it("puts the names of the page over the sheet", () => {
    expect(pageColors(css, "dark", { "--sky": "var(--a)", "--c": "red" })("var(--sky)")).toBe("#111111");
    expect(pageColors(css, "dark", { "--c": "red" })("var(--c)")).toBe("red");
  });
});

describe("sheetTokens", () => {
  it("gives the properties of one selector, and the last value wins", () => {
    const css = '.es { --a: 1; color: red; --b: "}"; --c: url(data:image/png;base64,AA) } .es .es { --a: 3 } .es { --a: 2 }';
    expect([...sheetTokens(css, ".es")]).toEqual([["--a", "2"], ["--b", '"}"'], ["--c", "url(data:image/png;base64,AA)"]]);
    expect([...sheetTokens(css, " .es   .es ")]).toEqual([["--a", "3"]]);
    expect(sheetTokens(css, ".no").size).toBe(0);
  });

  it("reads a block with a block in it, and a last value with no semicolon", () => {
    expect([...sheetTokens(".a{--x:1;.b{--y:2}--z:3}", ".a")]).toEqual([["--x", "1"], ["--z", "3"]]);
  });

  it("stops at the end of a sheet with an open comment, string or block", () => {
    for (const tail of ["/* no end", '.b{--x:"no end', ".b{--x:2", "}}}", ".b{--x:url(("]) expect([...sheetTokens(`.a{--x:1}${tail}`, ".a")], tail).toEqual([["--x", "1"]]);
  });

  it("reads each sheet that it writes", () => {
    const name = fc.stringMatching(/^--[a-z][a-z\d-]{0,8}$/);
    fc.assert(
      fc.property(fc.dictionary(name, hex, { maxKeys: 12 }), fc.constantFrom("", " ", "/* } ; { */"), (tokens, gap) => {
        const css = `.x{color:red}:root${gap}{${Object.entries(tokens).map(([key, value]) => `${gap}${key}:${gap}${value}`).join(";")}${gap}}`;
        expect(Object.fromEntries(sheetTokens(css, ":root"))).toEqual({ ...tokens });
      }),
      { seed: seedOf("visuals/colors"), numRuns: 200 },
    );
  });

  it("reads a long sheet that no closing sign ends in a time that grows with its length only", () => {
    // Each of these texts made the search start again at each character. With 2 million characters, such a search does not end in the time of this test.
    for (const part of ["/*", "a", "--a:", "(", "a,"]) expect(sheetTokens(part.repeat(1_000_000), ":root").size).toBe(0);
  }, 20_000);
});

describe("mixed", () => {
  it("gives its two colors at its two ends, and a round trip keeps a color", () => {
    fc.assert(
      fc.property(hex, hex, (a, b) => {
        expect([mixed(a, b, 0), mixed(a, b, 1), colorOfLight(lightOf(a))]).toEqual([a, b, a]);
      }),
      { seed: seedOf("visuals/mix-ends"), numRuns: 300 },
    );
  });

  it("gives the color of three.js for each mix and each strength", () => {
    fc.assert(
      fc.property(hex, hex, fc.double({ min: 0, max: 1, noNaN: true }), fc.double({ min: 0, max: 2, noNaN: true }), (a, b, part, strength) => {
        const own = lightOf(mixed(a, b, part, strength));
        const theirs = lightOf(`#${new Color(a).lerp(new Color(b), part).multiplyScalar(strength).getHexString()}`);
        // The two libraries can round a channel to the next step of 255.
        own.forEach((value, at) => expect(Math.abs(value - theirs[at]!)).toBeLessThan(0.01));
      }),
      { seed: seedOf("visuals/mix-three"), numRuns: 300 },
    );
    expect(mixed("#000", "#fff", 0.5)).toBe("#bcbcbc");
  });

  it("does not go above white", () => {
    expect([mixed("#ffffff", "#ffffff", 0, 1.35), mixed("#ffffff", "#ffffff", 0, -1)]).toEqual(["#ffffff", "#000000"]);
  });

  it("refuses a color with no hexadecimal form", () => {
    for (const color of ["red", "#ff", "#12345678", ""]) expect(() => mixed(color, "#ffffff", 0.5)).toThrow(RangeError);
  });
});
