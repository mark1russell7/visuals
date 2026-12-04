// The entry `@mark1russell7/visuals/orbits`: the marks that move around a ball, and a rolling title. It imports three.js.
export type { OrbitAnchor, OrbitTheme } from "./orbits/anchor.ts";
export { createSatellites, type SatelliteContent, type SatelliteOptions } from "./orbits/satellites.ts";
export { createComets, type CometContent, type CometOptions } from "./orbits/comets.ts";
export { cometPath } from "./orbits/path.ts";
export { createCups, type CupContent, type CupOptions } from "./orbits/cups.ts";
export { startTitle, type Title, type TitleOptions, type TitleTheme } from "./orbits/title.ts";
export { DRAG_STEP, ROLL_TIME, SAY_HOLD, SAY_TIME, rollAngle, rollSteps } from "./orbits/roll.ts";
