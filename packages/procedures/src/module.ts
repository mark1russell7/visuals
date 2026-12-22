/** The module of the procedures. A host gives it to `createRegistry`. The import registers nothing. */
import { definePackage, type PackageDefinition, type ProcedureModule } from "@procedures/client/browser";
import { capacityProcedures } from "./capacity.ts";
import { chartsProcedures } from "./procedures.ts";

const definition: PackageDefinition = definePackage("@procedures/visuals", [...capacityProcedures, ...chartsProcedures]);

/** The module with the procedures of the charts and of the capacity marks. */
export const chartsModule: ProcedureModule = definition.module;

/** This function registers the procedures in a registry. The default is the global registry. */
export const registerChartsProcedures: PackageDefinition["register"] = definition.register;

export default chartsModule;
