// The entry `./charts/dots`: the dot plot, and no other chart. A page that shows only the runs of a measurement loads this entry.
export { dotsStill, type DotsStillOptions } from "./dots-draw.ts";
export {
  DOTS_FAULT_CODES,
  DOTS_INSET,
  DOTS_SIZES,
  DOTS_TRACK_LIMIT,
  DOTS_WORDS,
  checkDots,
  dotAt,
  dotHref,
  dotsAxis,
  dotsFormat,
  dotsItemText,
  dotsItems,
  dotsLanes,
  dotsOmissions,
  dotsOrder,
  dotsPicture,
  dotsRows,
  dotsTable,
  dotsText,
  type Dots,
  type DotsAxisOptions,
  type DotsFault,
  type DotsFaultCode,
  type DotsFormat,
  type DotsItem,
  type DotsItemTexts,
  type DotsPicture,
  type DotsRow,
  type DotsRowPicture,
  type DotsTable,
  type DotsWords,
} from "./dots-model.ts";
export { createDots, type DotsLook, type DotsOptions, type DotsView } from "./dots-view.ts";
export { mountDots, type DotsMount, type DotsMountInput, type DotsPicked, type DotsProps, type DotsRowProps, type DotsRunRow, type DotsRunRows } from "./dots-mount.ts";
export { SELECTION_WORDS, createSelection, type ChartSelection, type Selection, type SelectionWords } from "./selection.ts";
