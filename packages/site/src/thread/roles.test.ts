import { describe, expect, it } from "vitest";
import { fakeAdvance } from "./advance.test-util.ts";
import { cardOf } from "./card.ts";
import { isLandmark, isTopicBox, tagOf, threadKinds, type ThreadBox, type ThreadDocument } from "./document.ts";
import { FAR_RANK, LIGHT_THREAD_THEME, threadLooks } from "./looks.ts";
import { labelId, threadPicture } from "./picture.ts";

describe("the role `landmark` of a box", () => {
  const box = (id: string, data: Record<string, unknown>, parent?: string): ThreadBox => ({ id, ...(parent === undefined ? {} : { parent }), data: { label: id, ...data } });
  const document: ThreadDocument = {
    id: "roles",
    boxes: [
      box("shed", { kinds: ["product"], role: "landmark" }),
      box("tools", { kinds: ["product"] }),
      box("pond", { kinds: ["topic"] }),
      box("note", { kinds: ["entry"] }),
      box("beds", { kinds: ["product"], role: "landmark" }),
      box("north", { kinds: ["entry"] }, "beds"),
      box("odd", { kinds: ["product"], role: "not a role" }),
    ],
    edges: [{ id: "t", source: "note", target: "shed", data: { kind: "touches", choice: "note", state: "chosen" } }],
  };

  it("gives a box of a different kind the look of a topic, and a box with no role stays an entry", () => {
    const kinds = threadKinds(document);
    expect(kinds.get("shed")).toBe("topic");
    expect(kinds.get("pond")).toBe("topic");
    expect(kinds.get("tools")).toBe("entry");
    expect(kinds.get("odd")).toBe("entry");
    // The place in the tree comes first: a container stays a group.
    expect(kinds.get("beds")).toBe("group");
  });

  it("keeps the kind of the box: a landmark is not a topic that a part can have", () => {
    const shed = document.boxes[0]!;
    expect(isLandmark(shed)).toBe(true);
    expect(isTopicBox(shed)).toBe(false);
    expect(tagOf(shed)).toBe("product");
    expect(isLandmark(document.boxes[1]!)).toBe(false);
  });

  it("shows the parts of a landmark in its card, and offers only topics to an entry", () => {
    const thread = threadPicture(document, fakeAdvance);
    const shed = cardOf(thread, "shed");
    expect(shed?.title).toBe("product");
    expect(shed?.parts.map((part) => part.id)).toEqual(["note"]);
    expect(cardOf(thread, "note")?.others.map((other) => other.id)).toEqual(["pond"]);
  });

  it("gives a landmark the first choice of a place for its name in a far view", () => {
    const thread = threadPicture(document, fakeAdvance);
    const looks = threadLooks(() => ({ thread, proposals: false }));
    const rankOf = (id: string): number | undefined => {
      const of = thread.picture.boxes.find((entry) => entry.id === id)!;
      const label = thread.picture.labels.find((entry) => entry.id === labelId("text", id))!;
      return looks.label?.(label, { zoom: 0.2, highlight: 0, focus: "none" } as never, LIGHT_THREAD_THEME, { type: "box", id, box: of } as never)?.rank;
    };
    expect(rankOf("shed")).toBe(FAR_RANK.topic);
    expect(rankOf("beds")).toBe(FAR_RANK.topic);
    const plain = threadPicture({ ...document, boxes: document.boxes.map((entry) => (entry.id === "beds" ? box("beds", { kinds: ["product"] }) : entry)) }, fakeAdvance);
    const label = plain.picture.labels.find((entry) => entry.id === labelId("text", "beds"))!;
    const look = threadLooks(() => ({ thread: plain, proposals: false })).label?.(label, { zoom: 0.2, highlight: 0, focus: "none" } as never, LIGHT_THREAD_THEME, { type: "box", id: "beds", box: plain.picture.boxes.find((entry) => entry.id === "beds")! } as never);
    expect(look?.rank).toBe(FAR_RANK.group);
  });

  it("keeps a landmark with boxes in it in the flat view, as a topic", () => {
    expect(threadPicture(document, fakeAdvance, { flat: true }).kinds.get("beds")).toBe("topic");
  });
});
