/** The model of the scenes of a lens: the stack, the lanes and the fault from the rows. It needs no browser and no three.js. */
import { quantity } from "@mark1russell7/quantity";
import type { LensFault } from "../lens/axis.ts";
import { bandOf, type Lane, type LaneEvent, type LaneNames } from "../lens/contract.ts";
import { lensPlanes, spotRecord, type LensSpot, type LensStack, type LensWire } from "../lens/stack.ts";
import { laneLine } from "../lens/state.ts";
import { rowFault } from "./marks-model.ts";
import { keyIn, numberIn, rowsBy, textIn } from "./row-values.ts";
import type { SceneFault, SceneRead, SceneRow } from "./rows.ts";
import { recordName, type SceneItem, type SceneModel } from "./shell.ts";

/** The model of the scenes of a lens. */
export interface LensSceneModel {
  readonly stack: LensStack;
  readonly lanes: readonly Lane[];
  /** This function gives the names of a lane by its record. */
  readonly names: (record: string) => LaneNames;
  readonly fault: LensFault | undefined;
}

const seconds = (value: number): ReturnType<typeof quantity> => quantity(value, "s");

/** This function gives the time of a scene from its prop, in seconds. A time that is not a finite number of 0 or more is 0. */
export const lensTime = (time: number | undefined): number => (typeof time === "number" && Number.isFinite(time) && time > 0 ? time : 0);

/** This function makes the model of a stack of lenses from its rows. The items have the state of each lane at a time in seconds. */
export function lensSceneModel(parts: SceneRead["parts"], time: number): SceneModel<LensSceneModel> {
  const { levels = [], hosts = [], events = [], wires = [], faults: outages = [] } = parts;
  const faults: SceneFault[] = [];
  const spotOf = (row: SceneRow, host: string, level: string): LensSpot => ({ host: recordName("hosts", keyIn(row, host)), level: recordName("levels", keyIn(row, level)) });
  const eventsOf = rowsBy(events, "lane");
  const names = new Map<string, LaneNames>();
  const spots: Record<string, LensSpot> = {};
  const ids = new Map<string, string | number>();
  const lanes: Lane[] = [];
  for (const row of parts["lanes"] ?? []) {
    const verdict = textIn(row, "verdict") as Lane["verdict"];
    const answers = verdict === "detects" || verdict === "recovers";
    const from = row.values["from"] === undefined ? undefined : numberIn(row, "from");
    const to = numberIn(row, "to", from);
    if (answers !== (from !== undefined)) {
      faults.push(rowFault("lanes", row, answers ? "a lane that detects or recovers needs the time from" : "a silent lane and a blind lane have no time from"));
      continue;
    }
    if (from !== undefined && to < from) {
      faults.push(rowFault("lanes", row, "the time to is before the time from"));
      continue;
    }
    const id = keyIn(row);
    const record = recordName("lanes", id);
    const label = textIn(row, "label");
    ids.set(record, id);
    names.set(record, { title: label, label, short: textIn(row, "short") || label, term: null });
    spots[record] = spotOf(row, "host", "level");
    lanes.push({
      id: record,
      verdict,
      band: from === undefined ? null : bandOf(seconds(from), seconds(to)),
      summary: textIn(row, "summary"),
      facts: [],
      marks: (eventsOf.get(id) ?? []).map((event): LaneEvent => ({ t: seconds(numberIn(event, "at")), label: textIn(event, "label"), kind: textIn(event, "kind") as LaneEvent["kind"] })),
      measured: [],
      warning: null,
    });
  }
  const links = wires.flatMap((row): LensWire[] => {
    const [from, to] = [spotOf(row, "from", "fromLevel"), spotOf(row, "to", "toLevel")];
    if (spotRecord(from) === spotRecord(to)) {
      faults.push(rowFault("wires", row, "the wire needs two different places"));
      return [];
    }
    const id = keyIn(row);
    const record = recordName("wires", id);
    ids.set(record, id);
    return [{ id: record, label: textIn(row, "label"), from, to, cut: textIn(row, "state") === "cut" }];
  });
  // The picture has one fault. Each other row of the part is a fault of the data.
  const [outage, ...rest] = outages;
  for (const row of rest) faults.push(rowFault("faults", row, "the story has a fault already"));
  const start = outage === undefined ? 0 : numberIn(outage, "start");
  const late = outage !== undefined && outage.values["end"] !== undefined && numberIn(outage, "end") < start;
  if (late) faults.push(rowFault("faults", outage, "the end is before the start"));
  const fault: LensFault | undefined = outage === undefined || late ? undefined : { label: textIn(outage, "label"), start: seconds(start), end: outage.values["end"] === undefined ? null : seconds(numberIn(outage, "end")) };
  const stack: LensStack = {
    levels: levels.map((row) => ({ id: recordName("levels", keyIn(row)), label: textIn(row, "label") })),
    hosts: hosts.map((row) => ({ id: recordName("hosts", keyIn(row)), label: textIn(row, "label") })),
    lanes: spots,
    wires: links,
  };
  const other = (record: string): LaneNames => ({ title: record, label: record, short: record, term: null });
  const namesOf = (record: string): LaneNames => names.get(record) ?? other(record);
  const planes = lensPlanes(stack);
  const items: SceneItem[] = [
    ...lanes.map((lane) => ({ record: lane.id, id: ids.get(lane.id) ?? "", text: laneLine(lane, namesOf(lane.id), time) })),
    ...links.map((wire) => ({ record: wire.id, id: ids.get(wire.id) ?? "", text: wire.cut === true && fault !== undefined ? `${wire.label}: ${fault.label}` : wire.label })),
    ...planes.filter((plane) => plane.lanes.length === 0).map((plane) => ({ record: plane.record, id: plane.label, text: `${plane.label}: no lens` })),
  ];
  return { model: { stack, lanes, names: namesOf, fault }, items, marks: planes.length, faults };
}
