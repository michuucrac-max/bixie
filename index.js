// Altare production entry point.
// Start Discord and the public website first; Matador is an optional, isolated sidecar.
import { client, OWNER_ID, GIF_TOKEN } from "./platforms/discord/index.js";

export { client, OWNER_ID, GIF_TOKEN };
export let matadorRuntime = null;

try {
    const matador = await import("./platforms/matador/index.js");
    matadorRuntime = matador.matadorRuntime || null;
    console.info(matadorRuntime
        ? "[BIXIE][BOOT] Matador sidecar loaded."
        : "[BIXIE][BOOT] Matador sidecar disabled (MATADOR_TOKEN is not configured).");
} catch (error) {
    console.error(
        "[BIXIE][BOOT] Matador sidecar failed to load; Discord and the website will remain available:",
        error?.stack || error?.message || error
    );
}
