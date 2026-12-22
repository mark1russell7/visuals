import { describe, expect, it } from "vitest";
import { LEVELS } from "../marks/levels.ts";
import { tokenHops, type TokenMark, type TokenPlace } from "../marks/tokens.ts";
import { drawTokens, tokenLine } from "./tokens.ts";

const colors = { levels: { unknown: "#55677a", ok: "#1f5fa8", near: "#c9740a", over: "#b81d3a" } };
const packet = (record: string, start: number, rest: Partial<TokenMark> = {}): TokenMark => ({
  type: "token",
  record,
  kind: "packet",
  level: "ok",
  label: "Packet <1>",
  hops: tokenHops([{ link: "wire", points: [{ x: 0, y: 0, z: 0 }, { x: 10, y: 0, z: 4 }] }, { link: "bus", points: [{ x: 10, y: 0, z: 4 }, { x: 10, y: 0, z: 8 }] }], { times: [{ leave: start, arrive: start + 2 }, { leave: start + 3, arrive: start + 4 }] }),
  ...rest,
});
const to = ({ x, z }: { readonly x: number; readonly z: number }): { x: number; y: number } => ({ x, y: z });

describe("tokenLine", () => {
  it.each([
    [-1, "Packet <1>: not started. OK."],
    [1, "Packet <1>: 50% of wire. OK."],
    [2.5, "Packet <1>: waits after wire. OK."],
    [4, "Packet <1>: arrived. OK."],
  ])("tells the state at the time %d", (time, line) => {
    expect(tokenLine(packet("a", 0), time)).toBe(line);
  });

  it("uses the words of the page", () => {
    expect(tokenLine(packet("a", 0), -1, { later: "wartet" })).toBe("Packet <1>: wartet. OK.");
  });
});

describe("drawTokens", () => {
  it("draws each token of the time, and no other token", () => {
    const tokens = [packet("a", 0), packet("b", 1), packet("c", 5)];
    const svg = drawTokens(tokens, 1.5, { colors, to });
    expect(svg).toContain('<g data-tokens="2">');
    expect([...svg.matchAll(/data-record="([^"]*)"/gu)].map(([, record]) => record)).toEqual(["a", "b"]);
    expect(svg).toContain("<title>Packet &lt;1&gt;: 75% of wire. OK.</title>");
    expect(drawTokens(tokens, 2.5, { colors, to })).toContain('data-record="a" data-token="waits"');
    expect(drawTokens([], 0, { colors, to })).toBe('<g data-tokens="0"></g>');
  });

  it("gives the page the point and the place of each token, so that the page can use its own way for a link", () => {
    const places: TokenPlace[] = [];
    drawTokens([packet("a", 0)], 1, {
      colors,
      to: (at, place) => {
        places.push(place);
        expect(at).toEqual({ x: 5, y: 0, z: 2 });
        return to(at);
      },
    });
    expect(places.map(({ link, part }) => [link, part])).toEqual([["wire", 0.5]]);
  });

  it("shows each level with its own form, also with one color, and puts the worst level on top", () => {
    const gray = { levels: { unknown: "#777", ok: "#777", near: "#777", over: "#777" } };
    const one = LEVELS.map((level) => drawTokens([packet("a", 0, { level, label: "" })], 1, { colors: gray, to }).replace(/<title>.*<\/title>/u, ""));
    expect(new Set(one).size).toBe(LEVELS.length);
    const mixed = drawTokens([packet("bad", 0, { level: "over" }), packet("good", 0)], 1, { colors, to });
    expect(mixed.indexOf('"good"')).toBeLessThan(mixed.indexOf('"bad"'));
  });

  it("escapes a record name, and refuses a color that is not safe", () => {
    expect(drawTokens([packet('"><script>', 0)], 1, { colors, to })).not.toContain("<script>");
    expect(() => drawTokens([packet("a", 0)], 1, { colors: { levels: { ...colors.levels, ok: 'red"><script>' } }, to })).toThrow(RangeError);
  });
});
