/** The test of the registration: the import of the package registers nothing, and the import of `register` registers each procedure. */
import { PROCEDURE_REGISTRY } from "@procedures/client";
import { expect, it } from "vitest";

const registered = (): string[] =>
  PROCEDURE_REGISTRY.getAll()
    .map((procedure) => procedure.path.join("."))
    .filter((path) => /^(?:bubble|camera|capacity|charts|colors|graph|lens|marks|scene|tokens|tour|zoom)\./.test(path))
    .sort();

it("registers the procedures only with the import of register", async () => {
  await import("./index.ts");
  expect(registered()).toEqual([]);
  await import("./register.ts");
  expect(registered()).toEqual(["bubble.trail", "camera.fill", "camera.move", "capacity.check", "capacity.partChip", "capacity.picture", "capacity.text", "charts.dag", "charts.dagSpread", "charts.dots", "charts.edgeTower", "charts.fan", "charts.fit", "charts.flow", "charts.heat", "charts.held", "charts.lanes", "charts.line", "charts.queue", "charts.rhythm", "charts.rollout", "charts.table", "charts.terrain", "charts.waves", "charts.window", "charts.workGraph", "charts.workLanes", "colors.mix", "colors.sheet", "graph.rhythm", "lens.coverage", "lens.states", "marks.cubes", "scene.compare", "tokens.check", "tokens.place", "tour.check", "zoom.boxes"]);
});
