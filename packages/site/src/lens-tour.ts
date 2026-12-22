import { quantity, type Quantity } from "@mark1russell7/quantity";
import { fitView, type StageView } from "@mark1russell7/visuals";
import { lensPlanes, type LensSpot } from "@mark1russell7/visuals/lens";
import type { TourStop } from "@mark1russell7/visuals/tour";
import { STORY_STACK, type StorySettings } from "./lens-sample.ts";

/** A stop of the tour of the story: the view of the camera, the record to select and the time. */
export interface StoryStop extends TourStop {
  readonly view: keyof typeof STORY_VIEWS;
  readonly record: string;
  /** The time of the story in seconds. */
  readonly time: number;
}

/** This function makes a view that goes near one plane of the stack. */
function near({ host, level }: LensSpot, azimuth: number): StageView {
  const { center } = lensPlanes(STORY_STACK).find((plane) => plane.host === host && plane.level === level)!;
  const all = fitView({ polar: 1.25, azimuth });
  return (frame) => {
    const place = all(frame);
    return { ...place, target: center, distance: place.distance * 0.6 };
  };
}

/** The views of the picture of the story. */
export const STORY_VIEWS = {
  all: fitView({ polar: 1.2, azimuth: 0.3 }, 1.15) as StageView,
  link: near({ host: "client", level: "link" }, 0.45),
  kernel: near({ host: "client", level: "tcp" }, 0.5),
  server: near({ host: "server", level: "tcp" }, -0.2),
};

/** The settings of the tour. Its texts tell the times of an outage of 5 seconds. */
export const TOUR_OUTAGE: NonNullable<StorySettings["outage"]> = quantity(5, "s") satisfies Quantity;

/** The stops of the tour of the story, in the order of the time. */
export const STORY_STOPS: readonly StoryStop[] = [
  { id: "start", title: "Two computers and one wire", text: "Each plane is one level of a computer, from the network card at the bottom to the program at the top. The wire between them goes out.", view: "all", record: "wire", time: 0 },
  { id: "card", title: "The network card finds it first", text: "The card loses the signal of the wire in 2 to 40 milliseconds. It tells no one above it.", view: "link", record: "link", time: 0.04 },
  { id: "kernel", title: "The kernel sends the packet again", text: "The connection gets no answer. The kernel sends the packet again, and the wait gets two times longer after each retry.", view: "kernel", record: "tcp", time: 1.5 },
  { id: "server", title: "The server does not know", text: "The server waits for data. A connection with no traffic gives it no sign of the fault.", view: "server", record: "server", time: 4 },
  { id: "end", title: "The wire is back, and the request waits", text: "The wire works again after 5 seconds. The request goes through only with the next retry, at 6.2 seconds.", view: "all", record: "tcp", time: 6.3 },
];
