import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { fillCard, type FillNode, type FillParent } from "./card-fill.ts";
import { THREAD_FEATURES } from "./nest.ts";

/** A fake node with a name, and a fake card that keeps its children in order. */
class FakeNode implements FillNode {
  parentNode: FakeCard | null = null;
  removed = 0;
  readonly name: string;
  constructor(name: string) {
    this.name = name;
  }
  remove(): void {
    if (this.parentNode === null) return;
    this.parentNode.list.splice(this.parentNode.list.indexOf(this), 1);
    this.parentNode = null;
    this.removed += 1;
  }
  before(...nodes: FakeNode[]): void {
    const card = this.parentNode;
    if (card === null) throw new Error("not in a card");
    for (const node of nodes) node.remove();
    card.list.splice(card.list.indexOf(this), 0, ...nodes);
    for (const node of nodes) node.parentNode = card;
  }
}

class FakeCard implements FillParent<FakeNode> {
  list: FakeNode[] = [];
  get childNodes(): Iterable<FakeNode> {
    return this.list;
  }
  append(...nodes: FakeNode[]): void {
    for (const node of nodes) {
      node.remove();
      this.list.push(node);
      node.parentNode = this;
    }
  }
}

const names = (card: FakeCard): string[] => card.list.map((node) => node.name);

describe("fillCard", () => {
  it("puts the rows into the card, with no node of the page", () => {
    const card = new FakeCard();
    card.append(new FakeNode("old"));
    fillCard(card, [new FakeNode("a"), new FakeNode("b")], undefined);
    expect(names(card)).toEqual(["a", "b"]);
  });

  it("adds the node of the page after the rows the first time", () => {
    const card = new FakeCard();
    fillCard(card, [new FakeNode("a")], new FakeNode("more"));
    expect(names(card)).toEqual(["a", "more"]);
  });

  it("keeps the node of the page in the card when the rows change, and does not remove it", () => {
    const card = new FakeCard();
    const more = new FakeNode("more");
    fillCard(card, [new FakeNode("a"), new FakeNode("b")], more);
    fillCard(card, [new FakeNode("c")], more);
    expect(names(card)).toEqual(["c", "more"]);
    expect(more.removed).toBe(0);
  });

  it("removes the node of the page when the next card has none", () => {
    const card = new FakeCard();
    const more = new FakeNode("more");
    fillCard(card, [new FakeNode("a")], more);
    fillCard(card, [new FakeNode("b")], undefined);
    expect(names(card)).toEqual(["b"]);
    expect(more.parentNode).toBeNull();
  });
});

describe("the option cardMore", () => {
  it("tells a page that the build has it, and each card branch keeps the node of the page", () => {
    // A page gives its node only to a build with the feature. Each branch of drawCard must fill the card with fillCard.
    expect(THREAD_FEATURES).toContain("card-more");
    const mount = fs.readFileSync(new URL("./mount.ts", import.meta.url), "utf8");
    const body = mount.slice(mount.indexOf("const drawCard = (): void => {"), mount.indexOf("This function shows what depends on the document"));
    expect(body.length).toBeGreaterThan(0);
    expect(body).toContain("options.cardMore?.(source)");
    expect(body.split("fillCard<ChildNode>(card, rows, extra);").length - 1).toBe(2);
    expect(body).not.toContain("card.replaceChildren(close");
  });
});
