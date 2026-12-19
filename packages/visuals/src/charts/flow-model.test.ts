import { seedOf } from "@mark1russell7/rigor-generators";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  FLOW_FAULT_CODES,
  FLOW_INSET,
  checkFlow,
  flowBandAt,
  flowBandPath,
  flowLinkTexts,
  flowModel,
  flowNames,
  flowNodeAt,
  flowText,
  type FlowData,
  type FlowFaultCode,
  type FlowLink,
  type FlowModel,
} from "./flow-model.ts";

/** The first data of the flow chart: a budget by source and use. */
const BUDGET: FlowData = {
  links: [
    { source: "Taxes", target: "Budget", amount: 70 },
    { source: "Fees", target: "Budget", amount: 30 },
    { source: "Budget", target: "Schools", amount: 45 },
    { source: "Budget", target: "Roads", amount: 35 },
    { source: "Budget", target: "Parks", amount: 20 },
  ],
};

const SIZE = { width: 600, height: 300 };

/** This function gives the model of data with no fault, and fails the test for data with a fault. */
function modelOf(data: FlowData, options: Parameters<typeof flowModel>[1] = {}): FlowModel {
  const made = flowModel(data, { size: SIZE, ...options });
  if (made.tag !== "ok") throw new Error(`The data has a fault: ${made.error.map((fault) => fault.message).join("; ")}`);
  return made.value;
}

/** This function gives the codes of the faults of a flow, with the part of each fault. */
const faultsOf = (data: FlowData): readonly (readonly [FlowFaultCode, string])[] => checkFlow(data).map((fault) => [fault.code, fault.part] as const);

/** This function gives the sums of the amounts that come in and go out of each name, from the data and not from the model. */
function sumsOf(data: FlowData): Map<string, { in: number; out: number }> {
  const sums = new Map<string, { in: number; out: number }>();
  const of = (name: string): { in: number; out: number } => sums.get(name) ?? sums.set(name, { in: 0, out: 0 }).get(name)!;
  for (const link of data.links) {
    of(link.source).out += link.amount;
    of(link.target).in += link.amount;
  }
  return sums;
}

/** The names of the nodes of the generated data. */
const NAMES = ["A", "B", "C", "D", "E", "F", "G", "H"] as const;

/** Links with no loop: each link goes from a name to a later name. The amounts are 0 or more, also with decimals. */
const acyclic: fc.Arbitrary<FlowData> = fc
  .array(
    fc.record({
      from: fc.nat({ max: NAMES.length - 2 }),
      span: fc.integer({ min: 1, max: NAMES.length - 1 }),
      amount: fc.oneof(fc.nat({ max: 1000 }), fc.double({ min: 0, max: 1000, noNaN: true })),
    }),
    { minLength: 1, maxLength: 16 },
  )
  .map((items) => ({
    links: items.map(({ from, span, amount }): FlowLink => ({ source: NAMES[from] ?? "A", target: NAMES[Math.min(NAMES.length - 1, from + span)] ?? "H", amount })),
  }));

/** Data with a loop: links with no loop, and a path of new links that goes back to its start. The links are in a random sequence. */
const cyclic: fc.Arbitrary<FlowData> = fc
  .tuple(acyclic, fc.uniqueArray(fc.constantFrom(...NAMES), { minLength: 1, maxLength: 5 }), fc.nat({ max: 1000 }))
  .chain(([data, loop, amount]) => {
    const back = loop.map((name, at): FlowLink => ({ source: name, target: loop[(at + 1) % loop.length] ?? name, amount }));
    return fc.shuffledSubarray([...data.links, ...back], { minLength: data.links.length + back.length }).map((links) => ({ links }));
  });

const RUNS = { numRuns: 300 } as const;

describe("checkFlow", () => {
  it("gives no fault for the budget", () => {
    expect(checkFlow(BUDGET)).toEqual([]);
  });

  it("gives a fault for an amount that is not finite, an amount below 0 and an empty name", () => {
    const data: FlowData = {
      links: [
        { source: "A", target: "B", amount: Number.NaN },
        { source: "A", target: "C", amount: -1 },
        { source: " ", target: "D", amount: 1 },
      ],
    };
    expect(faultsOf(data)).toEqual([
      ["number", "links[0].amount"],
      ["amount", "links[1].amount"],
      ["name", "links[2].source"],
    ]);
  });

  it("gives a cycle for a link to the same node, and for a loop through more nodes", () => {
    expect(faultsOf({ links: [{ source: "A", target: "A", amount: 1 }] })).toEqual([["cycle", "links[0]"]]);
    const loop = checkFlow({ links: [{ source: "A", target: "B", amount: 1 }, { source: "B", target: "C", amount: 1 }, { source: "C", target: "A", amount: 1 }] });
    expect(loop.map((fault) => fault.code)).toEqual(["cycle"]);
    expect(loop[0]?.message).toMatch(/loop through/);
  });

  it("has a code for each fault that it gives", () => {
    const codes = new Set<string>(FLOW_FAULT_CODES);
    fc.assert(
      fc.property(fc.oneof(acyclic, cyclic), (data) => checkFlow(data).every((fault) => codes.has(fault.code))),
      { seed: seedOf("charts/flow-codes"), numRuns: 100 },
    );
  });
});

describe("flowModel", () => {
  it("puts the budget in three columns, with the sources first and the uses last", () => {
    const model = modelOf(BUDGET);
    expect(model.columns.map((column) => column.map((node) => model.nodes[node]?.name).sort())).toEqual([["Fees", "Taxes"], ["Budget"], ["Parks", "Roads", "Schools"]]);
    const budget = model.nodes.find((node) => node.name === "Budget");
    expect(budget).toMatchObject({ in: 100, out: 100, value: 100, column: 1 });
    expect(model.crossings).toBe(0);
  });

  it("puts a node with no link out in the last column", () => {
    const model = modelOf({ links: [{ source: "A", target: "B", amount: 1 }, { source: "B", target: "C", amount: 1 }, { source: "A", target: "D", amount: 1 }] });
    expect(model.nodes.map((node) => [node.name, node.column])).toEqual([["A", 0], ["B", 1], ["C", 2], ["D", 2]]);
  });

  it("gives no model and the cycle for data with a loop", () => {
    const made = flowModel({ links: [{ source: "A", target: "B", amount: 1 }, { source: "B", target: "A", amount: 1 }] });
    expect(made.tag).toBe("err");
    expect(made.tag === "err" ? made.error.map((fault) => fault.code) : []).toEqual(["cycle"]);
  });

  it("gives a model with no node for data with no link", () => {
    expect(modelOf({ links: [] })).toMatchObject({ nodes: [], bands: [], crossings: 0 });
  });

  it("changes the sequence of a column to remove a crossing", () => {
    // In the sequence of the data, C is below B, and the band from C to P crosses the band from B to Q.
    const data: FlowData = { links: [{ source: "A", target: "P", amount: 1 }, { source: "B", target: "Q", amount: 1 }, { source: "C", target: "P", amount: 1 }] };
    expect(modelOf(data, { sweeps: 0 }).crossings).toBe(1);
    expect(modelOf(data).crossings).toBe(0);
  });

  // The gate of the item: the height of each node is the larger of its in and out amounts.
  it("gives each node the height of the larger of its in and out amounts, with one scale", () => {
    fc.assert(
      fc.property(acyclic, (data) => {
        const model = modelOf(data);
        const sums = sumsOf(data);
        expect(model.nodes.map((node) => node.name)).toEqual([...sums.keys()]);
        for (const node of model.nodes) {
          const sum = sums.get(node.name) ?? { in: 0, out: 0 };
          const value = Math.max(sum.in, sum.out);
          expect(node.in).toBeCloseTo(sum.in, 6);
          expect(node.out).toBeCloseTo(sum.out, 6);
          expect(node.value).toBeCloseTo(value, 6);
          expect(node.box.h).toBeCloseTo(value * model.scale, 6);
        }
      }),
      { seed: seedOf("charts/flow-heights"), ...RUNS },
    );
  });

  // The gate of the item: data with a loop ends with a problem, and does not hang.
  it("ends with a cycle for each data with a loop", () => {
    fc.assert(
      fc.property(cyclic, (data) => {
        const made = flowModel(data, { size: SIZE });
        expect(made.tag).toBe("err");
        expect(made.tag === "err" && made.error.some((fault) => fault.code === "cycle")).toBe(true);
      }),
      { seed: seedOf("charts/flow-cycles"), ...RUNS },
    );
  });

  it("puts each band from an earlier column to a later column, with its amount as its width, in the boxes of its two nodes", () => {
    fc.assert(
      fc.property(acyclic, (data) => {
        const model = modelOf(data);
        const near = 1e-6;
        for (const band of model.bands) {
          const source = model.nodes[band.source]!;
          const target = model.nodes[band.target]!;
          expect(source.column).toBeLessThan(target.column);
          expect(band.width).toBeCloseTo(band.amount * model.scale, 6);
          expect(band.y0).toBeGreaterThanOrEqual(source.box.y - near);
          expect(band.y0 + band.width).toBeLessThanOrEqual(source.box.y + source.box.h + near);
          expect(band.y1).toBeGreaterThanOrEqual(target.box.y - near);
          expect(band.y1 + band.width).toBeLessThanOrEqual(target.box.y + target.box.h + near);
        }
      }),
      { seed: seedOf("charts/flow-bands"), ...RUNS },
    );
  });

  it("keeps each node in the plot, and the nodes of a column do not overlap", () => {
    fc.assert(
      fc.property(acyclic, (data) => {
        const model = modelOf(data);
        const near = 1e-6;
        for (const column of model.columns) {
          let bottom = -Infinity;
          for (const node of column) {
            const { box } = model.nodes[node]!;
            expect(box.x).toBeGreaterThanOrEqual(FLOW_INSET.left - near);
            expect(box.x + box.w).toBeLessThanOrEqual(SIZE.width - FLOW_INSET.right + near);
            expect(box.y).toBeGreaterThanOrEqual(Math.max(FLOW_INSET.top, bottom) - near);
            expect(box.y + box.h).toBeLessThanOrEqual(SIZE.height - FLOW_INSET.bottom + near);
            bottom = box.y + box.h;
          }
        }
      }),
      { seed: seedOf("charts/flow-plot"), ...RUNS },
    );
  });

  it("has no more crossings than the sequence of the data", () => {
    fc.assert(
      fc.property(acyclic, (data) => {
        expect(modelOf(data).crossings).toBeLessThanOrEqual(modelOf(data, { sweeps: 0 }).crossings);
      }),
      { seed: seedOf("charts/flow-crossings"), ...RUNS },
    );
  });
});

describe("the parts of the picture of a flow", () => {
  const model = modelOf(BUDGET);

  it("finds the band and the node at a point", () => {
    const band = model.bands[2]!;
    const x = (band.x0 + band.x1) / 2;
    const y = (band.y0 + band.y1) / 2 + band.width / 2;
    expect(flowBandAt(model, { x, y })).toBe(2);
    expect(flowBandAt(model, { x, y: -50 })).toBeUndefined();
    const budget = model.nodes.findIndex((node) => node.name === "Budget");
    const box = model.nodes[budget]!.box;
    expect(flowNodeAt(model, { x: box.x + 1, y: box.y + box.h / 2 })).toBe(budget);
    expect(flowNodeAt(model, { x: 0, y: 0 })).toBeUndefined();
  });

  it("gives the path of a band from its source to its target", () => {
    const band = model.bands[0]!;
    expect(flowBandPath(band)).toMatch(new RegExp(`^M${String(Math.round(band.x0 * 10) / 10)} `));
    expect(flowBandPath(band).endsWith("Z")).toBe(true);
  });

  it("names the source, the target and the amount of each link, and tells the chart in one text", () => {
    expect(flowLinkTexts(BUDGET)).toEqual(["Taxes to Budget: 70", "Fees to Budget: 30", "Budget to Schools: 45", "Budget to Roads: 35", "Budget to Parks: 20"]);
    expect(flowLinkTexts(BUDGET, (amount) => `$${String(amount)}M`)[0]).toBe("Taxes to Budget: $70M");
    expect(flowText(model, String)).toBe("100 goes from 2 sources to 3 targets.");
    expect(flowNames(BUDGET)).toEqual(["Taxes", "Budget", "Fees", "Schools", "Roads", "Parks"]);
  });
});
