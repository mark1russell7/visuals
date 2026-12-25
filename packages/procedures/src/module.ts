/** The module of the procedures. A host gives it to `createRegistry`. The import registers nothing. */
import { definePackage, type PackageDefinition, type ProcedureModule } from "@procedures/client/browser";
import { cameraProcedures } from "./camera.ts";
import { capacityProcedures } from "./capacity.ts";
import { colorsProcedures } from "./colors.ts";
import { graphProcedures } from "./graph.ts";
import { lensProcedures } from "./lens.ts";
import { chartsProcedures } from "./procedures.ts";
import { tokensProcedures } from "./tokens.ts";
import { tourProcedures } from "./tour.ts";
import { zoomProcedures } from "./zoom.ts";

const definition: PackageDefinition = definePackage("@procedures/visuals", [...cameraProcedures, ...capacityProcedures, ...chartsProcedures, ...colorsProcedures, ...graphProcedures, ...lensProcedures, ...tokensProcedures, ...tourProcedures, ...zoomProcedures]);

/** The module with the procedures of the charts, the camera, the capacity marks, the colors of a page and the beats of a graph. It also has the lenses, the tokens, the tours and the zoom levels. */
export const chartsModule: ProcedureModule = definition.module;

/** This function registers the procedures in a registry. The default is the global registry. */
export const registerChartsProcedures: PackageDefinition["register"] = definition.register;

export default chartsModule;
