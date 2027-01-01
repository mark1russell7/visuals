import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const page = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const entry = readFileSync(new URL("./index.ts", import.meta.url), "utf8");

/** This function reads a file from its path in the repository. */
const file = (path: string): string => readFileSync(new URL(`../../../${path}`, import.meta.url), "utf8");

describe("the shared site bar", () => {
  const site = JSON.parse(file(".github/site.json")) as Record<string, unknown>;

  it.each(["index.html", "catalog/index.html", "charts/index.html"])("is the one bar of %s: the header holds only the theme button, and the build moves it into the bar", (name) => {
    const header = /<header\b[^>]*>([\s\S]*?)<\/header>/.exec(file(`packages/site/${name}`))?.[1] ?? "";
    expect(header).toMatch(/^<button id="theme" [^>]*\bdata-site-bar-tool\b[^>]*><span [^>]*>[^<]*<\/span><\/button>$/);
  });

  it("is on, has a link to each page of the site, and a second bar fails the check of the site", () => {
    expect(site["site-bar"]).toBe(true);
    // The bar always has Releases and Status.
    const linked = String(site["site-bar-pages"]).split(",").map((entry) => `/${String(entry.split("=")[1])}`);
    expect(["/", ...linked, "/releases/", "/status/"]).toEqual(String(site["site-check-pages"]).split(","));
    expect(JSON.parse(file("package.json"))).toMatchObject({ sitePages: { oneBar: "fail" } });
  });

  it("leaves no style of its own for header links, and the name of a table needs no hidden caption", () => {
    const style = file("packages/site/src/style.css");
    expect(style).not.toMatch(/^\.brand\b|^nav\b|caption \{/m);
    expect(style).toMatch(/\.top:empty \{\s*display: none;/);
  });
});

describe("the home page", () => {
  it("names the package and gives the install command", () => {
    expect(page).toContain("<title>visuals</title>");
    expect(page).toContain("npm install @mark1russell7/visuals three");
  });

  it("links to the pages of site-pages", () => {
    expect(page).toContain('href="./releases/"');
    expect(page).toContain('href="./status/"');
  });

  it("has each element that the entry of the page uses", () => {
    const ids = [...entry.matchAll(/byId(?:<[^>]+>)?\("([^"]+)"\)/g)].map((match) => match[1]);
    expect(ids.length).toBeGreaterThanOrEqual(10);
    expect(ids).toContain("time");
    for (const id of ids) expect(page).toContain(`id="${id}"`);
  });

  it("shows how to put a scrubber in a page, with its style sheet", () => {
    expect(page).toContain('import { createScrubber } from "@mark1russell7/visuals/scrubber";');
    expect(page).toContain('import "@mark1russell7/visuals/scrubber.css";');
  });

  it("shows how to put labels on a stage, with their style sheet", () => {
    expect(page).toContain('import { createLabels } from "@mark1russell7/visuals/labels";');
    expect(page).toContain('import "@mark1russell7/visuals/labels.css";');
    expect(page).toContain("stackContents([globe, labels])");
  });

  it("has the marks of a capacity in space and flat, and tells that they are sample data", () => {
    const ids = [...entry.matchAll(/byId(?:<[^>]+>)?\("(capacity[^"]*)"\)/g)].map((match) => match[1]);
    expect(ids).toHaveLength(6);
    expect(page).toContain("Sample data. The computer and each value are made up.");
    expect(page).toContain('import { createCapacity } from "@mark1russell7/visuals/capacity-stage";');
  });

  it("has one fault as a stack in space and as a timeline, and tells that it is sample data", () => {
    const ids = [...entry.matchAll(/byId(?:<[^>]+>)?\("(lens[^"]*)"\)/g)].map((match) => match[1]);
    expect(ids).toHaveLength(9);
    expect(ids.filter((id) => !page.includes(`id="${String(id)}"`))).toEqual([]);
    expect(page).toContain("Sample data. The computers and each time are made up.");
  });

  it("has three levels of boxes in space and as a flat picture, and tells that they are sample data", () => {
    const ids = [...entry.matchAll(/byId(?:<[^>]+>)?\("(zoom[^"]*)"\)/g)].map((match) => match[1]);
    expect(ids).toHaveLength(6);
    expect(ids.filter((id) => !page.includes(`id="${String(id)}"`))).toEqual([]);
    expect(page).toContain("Sample data. The computers and each value are made up.");
  });

  it("has a scene in a bubble, and tells that it is sample data", () => {
    const ids = [...entry.matchAll(/byId(?:<[^>]+>)?\("(bubble[^"]*)"\)/g)].map((match) => match[1]);
    expect(ids).toHaveLength(5);
    expect(ids.filter((id) => !page.includes(`id="${String(id)}"`))).toEqual([]);
    expect(page).toContain("Sample data. The shop and its order are made up.");
  });

  it("shows how to put marks on a scene", () => {
    expect(page).toContain('import { createMarkers } from "@mark1russell7/visuals/markers";');
    expect(page).toContain("stackContents([room, markers])");
  });

  it("shows how to put a chart in a page, with its style sheet", () => {
    expect(page).toContain('import { checkFan, createFan } from "@mark1russell7/visuals/charts";');
    expect(page).toContain('import "@mark1russell7/visuals/charts.css";');
    expect(page).toContain("chart.setFan(next);");
    // A count, the name of a band and a path that grows.
    expect(page).toContain("floor: 0,");
    expect(page).toContain("whole: true,");
    expect(page).toContain("words: { band: (low, high) =>");
    expect(page).toContain("chart.setLine(0, ");
  });

  it("has the chart of a forecast, and tells that the chart is sample data", () => {
    const ids = [...entry.matchAll(/byId(?:<[^>]+>)?\("(fan[^"]*)"\)/g)].map((match) => match[1]);
    expect(ids).toHaveLength(8);
    expect(page).toContain("Sample data. Each value of the chart is made up.");
    // The check of the site needs the cue on the box of a table that scrolls to the side.
    expect(page).toMatch(/id="fan-table" class="[^"]*\bscroll-cue\b/);
  });

  it("shows how to put lanes in a page, from the entry of that chart", () => {
    expect(page).toContain('import { checkLanes, createLanes } from "@mark1russell7/visuals/charts/lanes";');
    expect(page).toContain("chart.setLanes(next);");
  });

  it("has the chart of the lanes, and tells that the chart is sample data", () => {
    const ids = [...entry.matchAll(/byId(?:<[^>]+>)?\("(lanes[^"]*)"\)/g)].map((match) => match[1]);
    expect(ids).toHaveLength(7);
    expect(page).toContain("Sample data. Each bar of the lanes is made up.");
    // The check of the site needs the cue on the box of a table that scrolls to the side.
    expect(page).toMatch(/id="lanes-table" class="[^"]*\bscroll-cue\b/);
  });

  it("has the flow chart, and tells that the chart is sample data", () => {
    const ids = [...entry.matchAll(/byId(?:<[^>]+>)?\("(flow[^"]*)"\)/g)].map((match) => match[1]);
    expect(ids).toHaveLength(4);
    for (const id of ids) expect(page).toContain(`id="${String(id)}"`);
    expect(page).toContain("Sample data. Each amount of the flow is made up.");
  });

  it("shows how to put a line chart in a page, from the entry of that chart", () => {
    expect(page).toContain('import { checkLine, createLine } from "@mark1russell7/visuals/charts/line";');
    expect(page).toContain("chart.setData(next);");
  });

  it("has the line chart, and tells that the chart is sample data", () => {
    const ids = [...entry.matchAll(/byId(?:<[^>]+>)?\("(line[^"]*)"\)/g)].map((match) => match[1]);
    expect(ids).toHaveLength(5);
    expect(page).toContain("Sample data. Each value of the lines is made up.");
    // The check of the site needs the cue on the box of a table that scrolls to the side.
    expect(page).toMatch(/id="line-table" class="[^"]*\bscroll-cue\b/);
  });

  it("shows how to put a bar chart in a page, from the entry of that chart", () => {
    expect(page).toContain('import { checkBars, createBars } from "@mark1russell7/visuals/charts/bars";');
    expect(page).toContain("const chart = createBars(");
  });

  it("has the bar chart, and tells that the chart is sample data", () => {
    const ids = [...entry.matchAll(/byId(?:<[^>]+>)?\("(bars[^"]*)"\)/g)].map((match) => match[1]);
    expect(ids).toHaveLength(5);
    expect(page).toContain("Sample data. Each value of the bars is made up.");
    // The check of the site needs the cue on the box of a table that scrolls to the side.
    expect(page).toMatch(/id="bars-table" class="[^"]*\bscroll-cue\b/);
  });

  it("has the heat map with its table view, and tells that the chart is sample data", () => {
    const ids = [...entry.matchAll(/byId(?:<[^>]+>)?\("(heat[^"]*)"\)/g)].map((match) => match[1]);
    expect(ids).toHaveLength(5);
    expect(page).toContain("Sample data. Each value of the cells is made up.");
    expect(page).toContain("<code>/charts/heat</code>");
    // The check of the site needs the cue on the box of a table that scrolls to the side.
    expect(page).toMatch(/id="heat-table" class="[^"]*\bscroll-cue\b/);
  });

  it("shows how to link the viewers of one page", () => {
    expect(page).toContain('import { createSelection } from "@mark1russell7/visuals/charts/core";');
    expect(page).toContain("const model = createSelection();");
  });

  it("has four linked viewers, tells their keys, and tells that the jobs are sample data", () => {
    const ids = [...entry.matchAll(/byId(?:<[^>]+>)?\("(linked[^"]*)"\)/g)].map((match) => match[1]);
    expect(ids).toHaveLength(6);
    expect(page).toContain("Press Enter to select it, Shift and Enter to add it, and Escape to clear.");
    expect(page).toContain("Sample data. Each job of the four viewers is made up.");
    expect(page).toMatch(/id="linked-count" class="linked-count" role="status"/);
  });

  it("has a timeline that filters four viewers, tells its keys, and tells that the jobs are sample data", () => {
    const ids = [...entry.matchAll(/byId(?:<[^>]+>)?\("(timeline[^"]*)"\)/g)].map((match) => match[1]);
    expect(ids).toHaveLength(6);
    expect(page).toContain("Press Escape to remove the window.");
    expect(page).toContain("Sample data. Each job of the timeline is made up.");
    expect(page).toMatch(/id="timeline-count" class="timeline-count" role="status"/);
  });

  it("has the chart of the rhythms, tells its keys, and tells that the chart is sample data", () => {
    const ids = [...entry.matchAll(/byId(?:<[^>]+>)?\("(rhythm[^"]*)"\)/g)].map((match) => match[1]);
    expect(ids).toEqual(["rhythm", "rhythm-title", "rhythm-views", "rhythm-read"]);
    expect(page).toContain("Press + to move closer, - to move away and 0 for the full loop.");
    expect(page).toContain("With less motion on your system, the player moves from beat to beat with no pulse.");
  });

  it("shows many edges between two groups as towers in the graph section, and tells how to open them", () => {
    expect(entry).toContain('startTowers(byId("graph-towers"));');
    const section = page.slice(page.indexOf('class="plate plate-graph"'), page.indexOf('class="plate plate-line"'));
    expect(section).toContain('id="graph-towers"');
    expect(section).toContain("Press its number to see the single edges, and press it again to join them.");
  });

  it("has the graph with beats, its switch, and the text for a person who asks for less motion", () => {
    const ids = [...entry.matchAll(/byId(?:<[^>]+>)?\("(beats[^"]*)"\)/g)].map((match) => match[1]);
    expect(ids).toEqual(["beats", "beats-views", "beats-toggle", "beats-text"]);
    expect(page).toContain('<button type="button" id="beats-toggle" aria-pressed="true">');
    expect(page).toContain("the graph shows the dots of the beats with no pulse.");
  });

  it("shows how to put a queue in a page, from the entry of that chart", () => {
    expect(page).toContain('import { checkQueue, createQueue } from "@mark1russell7/visuals/charts/queue";');
    expect(page).toContain("chart.setQueue(next);");
  });

  it("has the chart of the queue, and tells that the chart is sample data", () => {
    const ids = [...entry.matchAll(/byId(?:<[^>]+>)?\("(queue[^"]*)"\)/g)].map((match) => match[1]);
    expect(ids).toHaveLength(7);
    expect(page).toContain("Sample data. Each job of the queue is made up.");
    // The check of the site needs the cue on the box of a table that scrolls to the side.
    expect(page).toMatch(/id="queue-table" class="[^"]*\bscroll-cue\b/);
  });

  it("shows how to put range cards in a page, from the entry of that chart", () => {
    expect(page).toContain('import { checkRanges, createRangeCards } from "@mark1russell7/visuals/charts/ranges";');
    expect(page).toContain("const chart = createRangeCards(");
  });

  it("has the range cards, and tells that the cards are sample data", () => {
    const ids = [...entry.matchAll(/byId(?:<[^>]+>)?\("(ranges[^"]*)"\)/g)].map((match) => match[1]);
    expect(ids).toHaveLength(5);
    expect(page).toContain("Sample data. Each value of the cards is made up.");
    // The check of the site needs the cue on the box of a table that scrolls to the side.
    expect(page).toMatch(/id="ranges-table" class="[^"]*\bscroll-cue\b/);
  });

  it("has the room, and tells that the room is sample data", () => {
    const ids = [...entry.matchAll(/byId(?:<[^>]+>)?\("(room[^"]*)"\)/g)].map((match) => match[1]);
    expect(ids).toHaveLength(11);
    expect(page).toContain("Sample data. The room and each value are made up.");
  });

  it("tells that the records are sample data, and names the source of the land", () => {
    expect(page).toContain("Sample data. The warnings and the earthquakes are made up.");
    expect(page).toContain('href="https://www.naturalearthdata.com/"');
  });
});
