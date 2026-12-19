import type { FlowData } from "@mark1russell7/visuals/charts/flow";

/** One sample of the flow chart of the page: its data, its texts and its name. */
export interface FlowSample {
  /** The name of the sample in the attribute `data-sample` of its button. */
  readonly id: string;
  /** The quantity of the chart and its unit. It is the title above the chart, and the name of the chart for a screen reader. */
  readonly title: string;
  /** The text of the button of the sample. */
  readonly name: string;
  /** The sentences that tell a person how to read the picture. */
  readonly read: string;
  readonly data: FlowData;
  /** This function gives the text of an amount of the sample. */
  readonly format: (amount: number) => string;
}

/** This function gives the text of an amount in millions of dollars, for example "$42M". */
const millions = (amount: number): string => `$${String(Math.round(amount * 10) / 10)}M`;

/**
 * The samples of the flow chart. The first sample is the budget of a small city by source and use. It has a grant that goes across the fund.
 * The second sample has a loop, so the chart shows the fault and the table of the links.
 */
export const FLOW_SAMPLES: readonly FlowSample[] = [
  {
    id: "budget",
    title: "The budget of a city by source and use, in millions of dollars",
    name: "Budget",
    read: "Each band is an amount from a source to a use, and its width is the amount. The grant of the state goes to the schools, not through the general fund.",
    format: millions,
    data: {
      links: [
        { source: "Property tax", target: "General fund", amount: 42 },
        { source: "Sales tax", target: "General fund", amount: 26 },
        { source: "Fees", target: "General fund", amount: 12 },
        { source: "State aid", target: "General fund", amount: 10 },
        { source: "State aid", target: "Schools", amount: 10 },
        { source: "General fund", target: "Schools", amount: 28 },
        { source: "General fund", target: "Safety", amount: 24 },
        { source: "General fund", target: "Public works", amount: 24 },
        { source: "General fund", target: "Debt", amount: 14 },
        { source: "Public works", target: "Roads", amount: 16 },
        { source: "Public works", target: "Water", amount: 8 },
      ],
    },
  },
  {
    id: "loop",
    title: "Transfers between three funds, in millions of dollars",
    name: "A loop",
    read: "The transfers make a loop, so an amount comes back to a fund. The chart has no picture of a loop: it tells the fault and shows the table of the transfers.",
    format: millions,
    data: {
      links: [
        { source: "Fund A", target: "Fund B", amount: 5 },
        { source: "Fund B", target: "Fund C", amount: 3 },
        { source: "Fund C", target: "Fund A", amount: 2 },
      ],
    },
  },
];
