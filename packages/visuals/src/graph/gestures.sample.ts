// The events and the meter of the tests of the gestures. No entry of the package imports this file.
import type { ChartAttributes, ChartMeter } from "../charts/telemetry.ts";

/** This function sends an event with the fields of a pointer, a wheel or a key to a target. Node.js has no class for these events. */
export function fire(target: EventTarget, type: string, fields: object = {}): Event {
  const event = new Event(type, { cancelable: true });
  for (const [name, value] of Object.entries(fields)) Object.defineProperty(event, name, { value });
  target.dispatchEvent(event);
  return event;
}

/** One point that a counter got. */
export interface FakePoint {
  readonly name: string;
  readonly value: number;
  readonly attributes: ChartAttributes | undefined;
}

/** This function gives a meter that keeps each point of its counters. */
export function fakeMeter(): { readonly meter: ChartMeter; readonly points: FakePoint[] } {
  const points: FakePoint[] = [];
  const meter: ChartMeter = {
    createCounter: (name) => ({ add: (value, attributes) => void points.push({ name, value, attributes }) }),
    createHistogram: () => ({ record: () => undefined }),
  };
  return { meter, points };
}
