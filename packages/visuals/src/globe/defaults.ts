/**
 * The defaults of a globe. The globe of a stage and the still of a globe use them, so a still agrees with the first picture of a stage.
 * Each width is in CSS pixels.
 */
export const GLOBE_DEFAULTS = {
  radius: 1,
  step: 1,
  grid: 15,
  nearest: 0.005,
  lineWidth: 1.25,
  highlightWidth: 2.5,
  gridWidth: 1,
  pointSize: 9,
  shade: 0.4,
} as const;

/** The width of the ring around a point, in CSS pixels. */
export const RING_WIDTH = 1.5;

/** The exponent of the shade at the rim. A large value keeps the shade near the rim. */
export const SHADE_POWER = 2.6;

/**
 * This function gives the opacity of the shade at a point of the ball, from 0 to 1.
 * `strength` is the option `shade` of the globe. `facing` is the cosine of the angle between the normal of the surface and the line to the camera.
 */
export function shadeOpacity(strength: number, facing: number): number {
  const clamped = Math.min(Math.max(facing, 0), 1);
  return Math.min(Math.max(strength, 0), 1) * Math.pow(1 - clamped, SHADE_POWER);
}
