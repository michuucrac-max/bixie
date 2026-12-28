import "dotenv/config";
import { createMatadorRuntime } from "./matadorRuntime.js";

const runtime = createMatadorRuntime();

if (!runtime) {
    console.error("[BIXIE][MATADOR] Falta MATADOR_TOKEN.");
    process.exitCode = 1;
} else {
    process.once("SIGTERM", () => {
        console.log("[BIXIE][MATADOR] Cerrando por SIGTERM...");
        runtime.stop();
    });
    process.once("SIGINT", () => {
        console.log("[BIXIE][MATADOR] Cerrando por SIGINT...");
        runtime.stop();
    });

    runtime.start().catch(error => {
        console.error("[BIXIE][MATADOR] No se pudo iniciar:", error.message);
        runtime.stop();
        process.exitCode = 1;
    });
}
