import { setAttribute, type ChartElements } from "./dom.ts";
import { titleOf, type AxisTitles } from "./parts.ts";

/** This function makes the element of the title of an axis. It has no text yet, so it is hidden. */
export function axisTitle(make: ChartElements["make"]): HTMLParagraphElement {
  const title = make("p", "visuals-chart-title");
  title.hidden = true;
  return title;
}

/** This function shows the title of an axis in its element. An axis with no title has no space in the chart. */
export function showTitle(target: HTMLElement, axis: keyof AxisTitles, titles: AxisTitles | undefined): void {
  const text = titleOf(titles, axis);
  target.hidden = text === undefined;
  target.textContent = text ?? "";
  setAttribute(target, "data-axis", axis);
}
