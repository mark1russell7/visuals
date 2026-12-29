// The entry `@mark1russell7/visuals/capacity`: the marks of a capacity and of its work, as plain data and as flat pictures. It imports no three.js.
export { CAPACITY_FAULT_CODES, checkCapacity, type CapacityFault, type CapacityFaultCode } from "./capacity/check.ts";
export { beltGate, lanePaths, spreadValues, type GateParts, type LaneInput, type LanePath, type LanesOptions } from "./capacity/lanes.ts";
export {
  CAPACITY_STATES,
  CAPACITY_TYPES,
  slotStates,
  transformCapacity,
  type BeamMark,
  type BeltItem,
  type BeltMark,
  type BlockMark,
  type CapacityMark,
  type CapacityState,
  type CapacityType,
  type DialMark,
  type SlotsMark,
} from "./capacity/mark.ts";
export {
  BLOCK_GAP,
  DIAL_START,
  DIAL_SWEEP,
  PULSE_RATE_MOST,
  PULSE_TIME,
  beamPulses,
  beltCounts,
  beltLeave,
  beltPlaces,
  beltTrack,
  blockFill,
  blockParts,
  dialAngle,
  slotCenter,
  slotCounts,
  slotRows,
  type BeltCounts,
  type BeltPlace,
  type BeltTrack,
  type BlockFill,
  type BlockPart,
} from "./capacity/model.ts";
export {
  deepestNested,
  flatNest,
  nestBox,
  nestLevels,
  nestMark,
  nestParents,
  sliceRect,
  type FloorRect,
  type NestBox,
  type NestMarkParts,
  type NestNode,
  type NestOptions,
  type NestParents,
  type NestPlace,
} from "./capacity/nest.ts";
export { PART_WORDS, drawPart, partBlock, type PartPicture, type PartPictureOptions, type PartWords } from "./capacity/part.ts";
export { PART_GLYPHS, drawPartChip, type PartChip, type PartChipColors, type PartChipMark, type PartChipOptions, type PartGlyph } from "./capacity/part-chip.ts";
export { drawCapacity, type CapacityColors, type CapacityPicture, type CapacityPictureOptions } from "./capacity/picture.ts";
export { capacityAnchor, capacityExtent, capacityHull, capacitySigns, capacitySolids, capacityView, type Solid, type SolidOptions, type SolidRole } from "./capacity/solids.ts";
export { TOKEN_WORDS, drawTokens, tokenLine, type TokensPictureOptions, type TokenWords } from "./capacity/tokens.ts";
export { CAPACITY_WORDS, capacityText, type CapacityText, type CapacityTextOptions, type CapacityWords } from "./capacity/words.ts";
