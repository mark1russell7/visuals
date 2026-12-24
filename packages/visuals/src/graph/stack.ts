import type { PictureContent, PicturePick } from "./stage.ts";

/**
 * This function makes one content from a list of contents, for a flat stage that shows them together.
 * An example is a layer of boxes below a layer of routes and a layer of labels.
 *
 * - The first content gives the bounds: the views and the limits of the camera come from it.
 * - The stack draws the contents in their sequence, so the last content is on top.
 * - A pick asks the last content first. The first record that a content gives is the record.
 * - A record that two contents have is one record: each of them gets its highlight.
 * - A content does not get the state of the canvas of an earlier content: the stack restores it.
 * - Of the times that the contents ask for with `wait`, the shortest one has the effect.
 * - The stage disposes the stack, and the stack disposes each content.
 */
export function stackPictureContents<P, T>(contents: readonly [PictureContent<P, T>, ...PictureContent<P, T>[]]): PictureContent<P, T> {
  const [first] = contents;
  return {
    get bounds() {
      return first.bounds;
    },
    has: (record) => contents.some((content) => content.has(record)),
    pick(at): PicturePick<P> | undefined {
      for (let index = contents.length - 1; index >= 0; index -= 1) {
        const pick = contents[index]?.pick(at);
        if (pick !== undefined) return pick;
      }
      return undefined;
    },
    draw(context, frame, theme, highlight): boolean {
      let active = false;
      const { wait } = frame;
      // In one content the last call has the effect. Between the contents the shortest time has it, so no content is late.
      const waits: number[] = [];
      // Each content has its picture, also after a content that continues to change.
      contents.forEach((content, index) => {
        const own = wait === undefined ? frame : { ...frame, wait: (ms: number): void => void (waits[index] = ms) };
        context.save();
        active = content.draw(context, own, theme, highlight) || active;
        context.restore();
      });
      const asked = waits.filter(Number.isFinite);
      if (asked.length > 0) wait?.(Math.min(...asked));
      return active;
    },
    dispose(): void {
      for (const content of contents) content.dispose?.();
    },
  };
}
