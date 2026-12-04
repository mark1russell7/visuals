/** The sizes of a rolling title in its container. One unit is one CSS pixel at the axis of the tube. */
export interface TitleLayout {
  /** The radius of the tube. */
  readonly radius: number;
  /** The length of the tube, without its two round ends. */
  readonly length: number;
  /** The distance of the camera from the axis of the tube. */
  readonly distance: number;
  /** The vertical angle of the picture, in degrees. */
  readonly fieldOfView: number;
}

/** The size of the picture of the words, in pixels. `around` goes around the tube and is an even number. `along` goes along the tube. */
export interface TitlePicture {
  readonly around: number;
  readonly along: number;
}

/** Half of the horizontal angle of the picture of a title, in radians. The angle is constant, so each width shows the same shape of tube. */
export const TITLE_HALF_ANGLE: number = (12 * Math.PI) / 180;

/** The radius of the ring at an end of the tube, as a part of the radius of the tube. It is the widest part of a title. */
export const RIM_REACH = 1.11;

/** The length of a round end of the tube, as a part of the radius of the tube. */
export const CAP_REACH = 0.315;

/** The size of the letters of a word, as a part of the length around the tube. */
export const WORD_SIZE = 0.2;

/** The largest part of the length of the tube that a word fills. A longer word gets smaller letters. */
export const WORD_FIT = 0.8;

/** The largest size of the picture of the words around the tube, in pixels. */
const MOST_AROUND = 1024;

/** The largest size of the picture of the words along the tube, in pixels. */
const MOST_ALONG = 2048;

/**
 * This function gives the sizes of a rolling title for a container of `width` and `height` CSS pixels.
 *
 * - The tube fills the width of the container. A small space stays at each side.
 * - The radius comes from the height. A container that is not wide gets a thinner tube, so the tube stays longer than its width.
 * - The rings at the two ends stay in the picture.
 */
export function titleLayout(width: number, height: number): TitleLayout {
  const distance = width / 2 / Math.tan(TITLE_HALF_ANGLE);
  const radius = Math.min(height * 0.42, width / 7);
  const edge = width / 2 - Math.max(2, width * 0.01);
  // A round end goes past the end of the tube. A ring comes nearer to the camera than the axis, so it looks farther from the middle.
  const half = Math.min(edge - radius * CAP_REACH, (edge * (distance - radius * RIM_REACH)) / distance - radius * 0.06);
  return { radius, length: Math.max(half, radius / 2) * 2, distance, fieldOfView: (Math.atan(height / 2 / distance) * 360) / Math.PI };
}

/**
 * This function gives the size of the picture of the words for a layout. `ratio` is the count of device pixels in one CSS pixel.
 * The picture has more pixels than the screen shows, so a word stays sharp on the round surface. Each size has a limit.
 */
export function titlePicture(layout: TitleLayout, ratio: number): TitlePicture {
  const around = 2 * Math.PI * layout.radius;
  const density = Math.min(Math.max(ratio, 1) * 1.5, MOST_AROUND / around, MOST_ALONG / layout.length);
  return { around: Math.max(Math.round((around * density) / 2), 1) * 2, along: Math.max(Math.round(layout.length * density), 1) };
}

/**
 * This function gives the scale of a word on the tube. `wide` is the width of the word at the full size of the letters.
 * `along` is the length of the tube, in the same unit. A word that fits has the scale 1.
 */
export function wordScale(wide: number, along: number): number {
  return wide > 0 ? Math.min(1, (along * WORD_FIT) / wide) : 1;
}
