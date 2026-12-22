/**
 * The model of a guided tour: the stops of a picture in their order, as plain data. The model has no page.
 * A page adds its own fields to a stop, for example the name of a view, a record to select and a time.
 */

/** One stop of a tour: what the reader sees there, in words. */
export interface TourStop {
  /** The key of the stop. */
  readonly id: string;
  /** The name of the stop, for example "The queue is full". */
  readonly title: string;
  /** One to three sentences about the picture at this stop. */
  readonly text: string;
}

/** The kind of a fault of a tour. */
export type TourFaultCode = "empty" | "id" | "duplicate" | "title" | "text";

/** One fault of the stops of a tour. */
export interface TourFault {
  readonly code: TourFaultCode;
  /** The part with the fault, for example `stops[2]`. */
  readonly part: string;
  /** The fault in plain words. */
  readonly message: string;
}

/** This function gives the faults of the stops of a tour. A tour with a fault shows the first fault and no stop. */
export function checkTour(stops: readonly TourStop[]): readonly TourFault[] {
  if (stops.length === 0) return [{ code: "empty", part: "stops", message: "the tour has no stop" }];
  const faults: TourFault[] = [];
  const seen = new Set<string>();
  stops.forEach(({ id, title, text }, at) => {
    const part = `stops[${String(at)}]`;
    if (id === "") faults.push({ code: "id", part, message: `${part} has an empty id` });
    else if (seen.has(id)) faults.push({ code: "duplicate", part, message: `${part} has the id ${id} of a stop before it` });
    seen.add(id);
    if (title.trim() === "") faults.push({ code: "title", part, message: `${part} has an empty title` });
    if (text.trim() === "") faults.push({ code: "text", part, message: `${part} has an empty text` });
  });
  return faults;
}
