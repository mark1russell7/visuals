/** An ISO 8601 date, or an ISO 8601 date and time with a zone. A time with no zone is not one instant. */
const ISO_TIME = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2}))?$/;

/**
 * This function reads an instant of a row: a finite number of milliseconds, or an ISO 8601 text. It gives milliseconds after 1970-01-01, 00:00 UTC.
 * A date with no time is the start of that day in UTC. A value of a different form gives `undefined`, for example a time with no zone.
 */
export function instantOf(value: unknown): number | undefined {
  if (typeof value === "number") return Number.isFinite(value) ? value : undefined;
  if (typeof value !== "string" || !ISO_TIME.test(value)) return undefined;
  const time = Date.parse(value);
  return Number.isNaN(time) ? undefined : time;
}
