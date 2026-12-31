export async function runShutdownStep(name, operation, { timeoutMs = 8_000, logger = console } = {}) {
    const label = String(name || "tarea").trim() || "tarea";
    const configuredTimeout = Number(timeoutMs);
    const limit = Number.isFinite(configuredTimeout) ? Math.max(1, configuredTimeout) : 8_000;
    const startedAt = Date.now();

    logger?.info?.("[BIXIE][SHUTDOWN] Iniciando: " + label + ".");

    let timeoutHandle = null;
    const operationResult = Promise.resolve()
        .then(() => operation())
        .then(
            value => ({ status: "completed", value }),
            error => ({ status: "failed", error })
        );
    const timeoutResult = new Promise(resolve => {
        timeoutHandle = setTimeout(() => resolve({ status: "timed-out" }), limit);
    });

    const result = await Promise.race([operationResult, timeoutResult]);
    if (timeoutHandle) clearTimeout(timeoutHandle);

    const elapsedMs = Date.now() - startedAt;
    if (result.status === "completed") {
        logger?.info?.("[BIXIE][SHUTDOWN] Completado: " + label + " (" + elapsedMs + " ms).");
        return { ...result, elapsedMs };
    }

    if (result.status === "timed-out") {
        logger?.error?.("[BIXIE][SHUTDOWN] Tiempo agotado: " + label + " (" + limit + " ms).");
        return { ...result, elapsedMs, timeoutMs: limit };
    }

    logger?.error?.("[BIXIE][SHUTDOWN] Falló: " + label + ".", result.error);
    return { ...result, elapsedMs };
}
