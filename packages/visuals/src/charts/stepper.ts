// The entry `./charts/stepper`: the player of a pure tick function, and no chart.
export { tickBack, tickForward, tickStart, type TickPlace, type TickProcess } from "./stepper-model.ts";
export { STEPPER_INTERVAL, STEPPER_WORDS, createStepper, type StepperOptions, type StepperView, type StepperWords } from "./stepper-view.ts";
export { mountStepper, type StepperMount, type StepperMountInput, type StepperPicked, type StepperProps, type StepperRow, type StepperRows } from "./stepper-mount.ts";
