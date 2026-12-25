import { describe, expect, it } from "vitest";
import { treeMarkup, type DomTree } from "../dom.ts";

const node = (tag: string, attrs: Readonly<Record<string, string>> = {}, ...kids: (DomTree | string)[]): DomTree => ({ tag, attrs, kids });

describe("treeMarkup", () => {
  it("gives the text of a tree, with each text and each value escaped", () => {
    expect(treeMarkup(node("p", { title: 'a "b" <c>' }, "1 < 2 & 3", node("b", {}, "x")))).toBe('<p title="a &quot;b&quot; &lt;c&gt;">1 &lt; 2 &amp; 3<b>x</b></p>');
    expect(treeMarkup("<script>")).toBe("&lt;script&gt;");
  });

  it("gives no end tag to a void tag of HTML, and an end tag to each tag of a picture", () => {
    expect(treeMarkup(node("div", {}, node("br"), node("INPUT", { type: "range" })))).toBe('<div><br><INPUT type="range"></div>');
    expect(treeMarkup(node("svg", {}, node("circle"), node("link")))).toBe("<svg><circle></circle><link></link></svg>");
    expect(treeMarkup(node("svg", {}, node("foreignObject", {}, node("br"))))).toBe("<svg><foreignObject><br></foreignObject></svg>");
  });

  it("refuses a tag with raw text. A title is correct only in a picture", () => {
    for (const tag of ["script", "STYLE", "title", "textarea"]) expect(() => treeMarkup(node(tag, {}, "</script>")), tag).toThrow("no escape");
    expect(treeMarkup(node("svg", {}, node("title", {}, "A & B")))).toBe("<svg><title>A &amp; B</title></svg>");
    expect(() => treeMarkup(node("svg", {}, node("style")))).toThrow("no escape");
    expect(() => treeMarkup(node("svg", {}, node("foreignObject", {}, node("title"))))).toThrow("no escape");
  });

  it("refuses a name that is not a name", () => {
    for (const tag of ["", "a b", "1a", "a>"]) expect(() => treeMarkup(node(tag)), tag).toThrow("the name of a tag");
    for (const name of ["", "a b", "on=x", 'a"', "a>", "a/b"]) expect(() => treeMarkup(node("p", { [name]: "" })), name).toThrow("the name of an attribute");
  });
});
