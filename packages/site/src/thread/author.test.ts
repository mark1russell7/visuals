import type { PictureLabel } from "@mark1russell7/layout-contract";
import type { RecordState } from "@mark1russell7/visuals/graph";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { fakeAdvance } from "./advance.test-util.ts";
import { AUTHOR_KINDS, authorOf, UNKNOWN_AUTHOR } from "./author.ts";
import { cardOf } from "./card.ts";
import type { ThreadBox, ThreadLegend } from "./document.ts";
import { DARK_THREAD_THEME, LIGHT_THREAD_THEME, TEXT_ZOOM, threadLooks } from "./looks.ts";
import { AUTHOR_LEAST, HEADER_GAP, labelId, threadPicture } from "./picture.ts";

const LEGEND: ThreadLegend = { authors: [{ id: "owner", title: "The owner" }] };
const AT = "2026-09-03T11:40:00Z";
const entry = (id: string, data: Readonly<Record<string, unknown>>): ThreadBox => ({ id, data: { kinds: ["entry", "ask"], label: id, ...data } });
const pictureOf = (...boxes: readonly ThreadBox[]) => threadPicture({ id: "d", boxes }, fakeAdvance, { legend: LEGEND, timeZone: "UTC" });
const labelsOf = (thread: ReturnType<typeof pictureOf>, box: string): Map<unknown, PictureLabel> => new Map(thread.picture.labels.filter((label) => label.box === box).map((label) => [label.data?.["role"], label]));
const near: RecordState = { highlight: 0, focus: "all", zoom: 1, container: false };

describe("authorOf", () => {
  it("gives the name of a person or a session, and the name of the legend for a kind that the legend names", () => {
    expect(authorOf({ data: { authorKind: "person", author: " Ana " } }, LEGEND)).toEqual({ text: "Ana", known: true, named: false });
    expect(authorOf({ data: { authorKind: "session", author: "garden" } }, LEGEND)).toEqual({ text: "garden", known: true, named: false });
    expect(authorOf({ data: { authorKind: "owner", author: "Ana" } }, LEGEND)).toEqual({ text: "The owner", known: true, named: true });
  });

  it("gives no badge for a box with no kind, and for a kind that nobody names", () => {
    expect(authorOf({}, LEGEND)).toBeUndefined();
    expect(authorOf({ data: { author: "Ana" } }, LEGEND)).toBeUndefined();
    expect(authorOf({ data: { authorKind: 3 } }, LEGEND)).toBeUndefined();
    expect(authorOf({ data: { authorKind: "owner" } })).toBeUndefined();
  });

  it("never gives an unknown author a name", () => {
    const names = fc.oneof(fc.string(), fc.constantFrom("The owner", "owner", "Ana", undefined));
    fc.assert(
      fc.property(names, fc.boolean(), (author, legend) => {
        const read = authorOf({ data: { authorKind: "unknown", author } }, legend ? { authors: [...(LEGEND.authors ?? []), { id: "unknown", title: "The owner" }] } : undefined);
        expect(read).toEqual({ text: UNKNOWN_AUTHOR, known: false, named: false });
      }),
    );
    for (const authorKind of AUTHOR_KINDS) expect(authorOf({ data: { authorKind, author: "  " } }, LEGEND)?.text).toBe(UNKNOWN_AUTHOR);
  });
});

describe("the badge of a card", () => {
  it("is in the header of an entry, after its tag and before its date", () => {
    const labels = labelsOf(pictureOf(entry("e", { at: AT, authorKind: "person", author: "Ana" })), "e");
    const [tag, author, date] = [labels.get("tag")!, labels.get("author")!, labels.get("date")!];
    expect(author.lines).toEqual(["Ana"]);
    expect(author.id).toBe(labelId("author", "e"));
    expect(author.x).toBeGreaterThan(tag.x);
    expect(date.lines).toEqual(["Sep 3, 11:40"]);
    expect([...labelsOf(pictureOf(entry("e", { at: AT })), "e").keys()]).toEqual(["tag", "date", "text"]);
  });

  it("is shorter than its room, and a long name does not take the date away", () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 120 }), fc.option(fc.constantFrom("reader", "the board of the garden"), { nil: undefined }), (length, waits) => {
        const labels = labelsOf(pictureOf(entry("e", { at: AT, authorKind: "person", author: "n".repeat(length), ...(waits === undefined ? {} : { waits }) })), "e");
        const author = labels.get("author");
        const date = labels.get("date");
        if (waits === undefined) expect(date).toBeDefined();
        if (author === undefined) return;
        const end = author.x + fakeAdvance(author.lines[0] ?? "", author.font);
        const limit = author.x + author.w;
        expect(author.w).toBeGreaterThanOrEqual(AUTHOR_LEAST);
        expect(end).toBeLessThanOrEqual(date === undefined ? limit : limit - fakeAdvance(date.lines[0] ?? "", date.font) - HEADER_GAP);
      }),
    );
  });

  it("is in the header of a thread and of a message", () => {
    const thread = pictureOf(
      { id: "t", data: { kinds: ["thread"], label: "t", authorKind: "owner" } },
      { ...entry("e", {}), parent: "t" },
      { id: "m", data: { kinds: ["message"], label: "m", authorKind: "unknown", author: "The owner" } },
      { id: "p", parent: "m", data: { label: "p" } },
    );
    expect(labelsOf(thread, "t").get("author")).toMatchObject({ lines: ["The owner"], align: "right", data: { named: true } });
    expect(labelsOf(thread, "m").get("author")).toMatchObject({ lines: [UNKNOWN_AUTHOR], data: { known: false, named: false } });
    expect(cardOf(thread, "t", { legend: LEGEND })?.author?.text).toBe("The owner");
    expect(cardOf(thread, "m", { legend: LEGEND })?.author?.text).toBe(UNKNOWN_AUTHOR);
    expect(cardOf(thread, "p", { legend: LEGEND })?.author).toBeUndefined();
  });

  it("gives an unknown author a color that no known author has, and no badge in a far view", () => {
    const thread = pictureOf(entry("a", { authorKind: "owner" }), entry("b", { authorKind: "person", author: "Ana" }), entry("c", { authorKind: "unknown" }));
    const looks = threadLooks(() => ({ thread, proposals: false }));
    for (const theme of [LIGHT_THREAD_THEME, DARK_THREAD_THEME]) {
      const look = (id: string, zoom = 1) => looks.label(labelsOf(thread, id).get("author")!, { ...near, zoom }, theme, { type: "box", id, box: thread.picture.boxes.find((box) => box.id === id)! });
      expect(["a", "b", "c"].map((id) => look(id)?.color)).toEqual([theme.accent, theme.text, theme.muted]);
      expect(look("a", TEXT_ZOOM / 2)).toBeUndefined();
    }
  });
});
