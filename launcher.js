// Print a boot marker before evaluating the main module and its dependencies.
console.info("[BIXIE][BOOT] Launcher iniciado.", {
    node: process.version,
    pid: process.pid,
    startedAt: new Date().toISOString()
});

try {
    await import("./index.js");
} catch (error) {
    console.error("[BIXIE][BOOT] No se pudo cargar index.js:", error?.stack || error);
    process.exit(1);
}
