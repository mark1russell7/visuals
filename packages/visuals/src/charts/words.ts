/** The words that each chart has. The words of a chart start from them. */
export interface ChartWords {
  /** This function gives the text of a range, from the texts of its two ends. */
  readonly span: (from: string, to: string) => string;
  /** This function gives the text of one value with its name, for a person who does not see the chart. */
  readonly item: (name: string, value: string) => string;
  /** The text of a chart with no data. */
  readonly empty: string;
  /** This function gives the text of a chart that has a fault, from the message of its first fault. */
  readonly fault: (message: string) => string;
}

/** The English words that each chart has. */
export const CHART_WORDS: ChartWords = {
  span: (from, to) => `${from} to ${to}`,
  item: (name, value) => `${name}: ${value}`,
  empty: "No data",
  fault: (message) => `The chart has no picture: ${message}.`,
};
