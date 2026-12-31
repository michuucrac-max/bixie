import "dotenv/config";
import { ensureRuntimeHttpListening, runtimeHttpServer } from "./runtimeHttpServer.js";

const bootStartedAt = Date.now();
const PORT = Number(process.env.PORT || process.env.SERVER_PORT) || 25263;

console.info("[BIXIE][BOOT] Launcher iniciado.", {
    node: process.version,
    pid: process.pid,
    port: PORT,
    startedAt: new Date(bootStartedAt).toISOString()
});

// Open the liveness listener before importing Bixie's feature graph. This makes
// the process visible to the host even if a feature module is slow to evaluate.
try {
    await ensureRuntimeHttpListening(PORT, "0.0.0.0");
    const address = runtimeHttpServer.address();
    console.info("[BIXIE][HTTP] Receptor de salud disponible antes de cargar Bixie.", {
        host: "0.0.0.0",
        port: address && typeof address === "object" ? address.port : PORT
    });
} catch (error) {
    console.error("[BIXIE][BOOT] No se pudo abrir el receptor HTTP inicial:", error?.stack || error);
    process.exit(1);
}

// Keep fatal errors visible in the host console without swallowing Node's exit.
process.on("uncaughtExceptionMonitor", (error, origin) => {
    console.error("[BIXIE][PROCESS] Excepción no recuperada; Node cerrará el proceso:", {
        origin,
        error: error?.stack || error?.message || String(error)
    });
});

// Static imports can still be waiting on a module-level asynchronous initializer.
// Emit a heartbeat so a stalled import is distinguishable from a silent process.
const bootHeartbeat = setInterval(() => {
    console.info("[BIXIE][BOOT] La carga del módulo principal continúa.", {
        elapsedMs: Date.now() - bootStartedAt,
        pid: process.pid
    });
}, 15_000);

try {
    await import("./index.js");
    console.info("[BIXIE][BOOT] Módulo principal cargado.", {
        durationMs: Date.now() - bootStartedAt,
        pid: process.pid
    });
} catch (error) {
    console.error("[BIXIE][BOOT] No se pudo cargar index.js:", error?.stack || error);
    process.exit(1);
} finally {
    clearInterval(bootHeartbeat);
}
