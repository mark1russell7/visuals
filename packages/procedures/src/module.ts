/** The module of the procedures. A host gives it to `createRegistry`. The import registers nothing. */
import { definePackage, type PackageDefinition, type ProcedureModule } from "@procedures/client/browser";
import { capacityProcedures } from "./capacity.ts";
import { lensProcedures } from "./lens.ts";
import { chartsProcedures } from "./procedures.ts";
import { tokensProcedures } from "./tokens.ts";
import { zoomProcedures } from "./zoom.ts";

const definition: PackageDefinition = definePackage("@procedures/visuals", [...capacityProcedures, ...chartsProcedures, ...lensProcedures, ...tokensProcedures, ...zoomProcedures]);

/** The module with the procedures of the charts, of the capacity marks, of the lenses, of the tokens and of the zoom levels. */
export const chartsModule: ProcedureModule = definition.module;

/** This function registers the procedures in a registry. The default is the global registry. */
export const registerChartsProcedures: PackageDefinition["register"] = definition.register;

export default chartsModule;
