// Standalone Matador entry point. The platform module owns its Gateway lifecycle.
import { matadorRuntime } from "./platforms/matador/index.js";

if (!matadorRuntime) {
    console.error("[BIXIE][MATADOR] Falta MATADOR_TOKEN.");
    process.exitCode = 1;
}

export { matadorRuntime };
