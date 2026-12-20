import { describe, expect, it } from "vitest";
import { fakeHost } from "../../test/fake-page.ts";
import { mountRollout, rolloutOfOptions, type RolloutRows } from "./rollout-mount.ts";

const ROWS: RolloutRows = {
  options: [
    { id: "now", title: "Start now" },
    { id: 7, title: "Start later" },
  ],
  measures: [
    { option: "now", name: "delay", value: 0 },
    { option: 7, name: "delay", value: 4 },
    { option: "now", name: "wait", value: 9 },
    { option: "now", name: "delay", value: 1 },
    { option: 7, name: "wait", value: 2 },
    { option: "now", name: "wait", value: 12 },
    { option: 7, name: "delay", value: 6 },
    { option: 7, name: "wait", value: 3 },
  ],
};

describe("mountRollout", () => {
  it("gives one policy for each option, with its delays and waits in the sequence of the rows", () => {
    expect(rolloutOfOptions(ROWS)).toEqual({
      rollout: {
        policies: [
          { id: "now", name: "Start now", delay: [0, 1], wait: [9, 12] },
          { id: "7", name: "Start later", delay: [4, 6], wait: [2, 3] },
        ],
      },
      omissions: [],
    });
    expect(rolloutOfOptions(null)).toEqual({ rollout: { policies: [] }, omissions: [] });
  });

  it("omits the other measures, and tells their names", () => {
    const { rollout, omissions } = rolloutOfOptions({ options: [{ id: "a", title: "A" }], measures: [{ option: "a", name: "price", value: 3 }, { option: "a", name: "delay", value: 1 }, { option: "a", name: "fuel", value: 2 }] });
    expect(rollout.policies[0]).toMatchObject({ delay: [1], wait: [] });
    expect(omissions).toEqual([{ part: "measures", message: "the chart reads only the measures delay and wait, not fuel, price" }]);
  });

  it("draws a ridge for each policy, logs the omitted measures, and makes one chart for new rows", () => {
    const host = fakeHost(640);
    const warnings: string[] = [];
    const mount = mountRollout(host as unknown as HTMLElement, {
      rows: { ...ROWS, measures: [...(ROWS.measures ?? []), { option: "now", name: "price", value: 1 }] },
      props: { label: "The cost", weight: 2 },
      logger: { warn: (_, attributes) => warnings.push(attributes["visuals.chart.reason"] ?? "") },
    });
    const chart = host.all("visuals-rollout")[0]!;
    expect([chart.getAttribute("aria-label"), chart.getAttribute("data-state"), host.all("visuals-rollout-ridge").length]).toEqual(["The cost", "ready", 2]);
    expect(warnings.filter((reason) => reason.includes("price"))).toHaveLength(1);
    mount.update(ROWS, { label: "The cost", weight: 3 });
    expect(host.all("visuals-rollout")).toHaveLength(1);
    mount.destroy();
    expect(host.all("visuals-rollout")).toHaveLength(0);
  });
});
