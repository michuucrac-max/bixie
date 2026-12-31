// Print boot markers before evaluating the main module and its dependencies.
const bootStartedAt = Date.now();
console.info("[BIXIE][BOOT] Launcher iniciado.", {
    node: process.version,
    pid: process.pid,
    startedAt: new Date(bootStartedAt).toISOString()
});

// Keep fatal errors visible in the host console without swallowing Node's exit.
process.on("uncaughtExceptionMonitor", (error, origin) => {
    console.error("[BIXIE][PROCESS] Excepción no recuperada; Node cerrará el proceso:", {
        origin,
        error: error?.stack || error?.message || String(error)
    });
});

// Static imports can be waiting on a module-level asynchronous initializer.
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
