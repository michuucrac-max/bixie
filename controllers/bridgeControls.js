import { isBixieDeveloper } from "../bixieDevelopers.js";
import {
    startBridgeProcess,
    stopBridgeProcess,
    restartBridgeProcess,
    getBridgeProcessStatus
} from "../bridgeProcessManager.js";

const BRIDGE_CONTROL_ACTIONS = new Map([
    ["iniciar", "start"],
    ["ejecutar", "start"],
    ["start", "start"],
    ["apagar", "stop"],
    ["shutdown", "stop"],
    ["stop", "stop"],
    ["estado", "status"],
    ["status", "status"],
    ["restart", "restart"],
    ["reestart", "restart"],
    ["reiniciar", "restart"],
    ["recargar", "restart"],
    ["reload", "restart"]
]);

export function resolveBridgeControlAction(commandName) {
    return BRIDGE_CONTROL_ACTIONS.get(String(commandName || "").trim().toLowerCase()) || null;
}

export async function handleBridgeControlPrefix(message, commandName, args = []) {
    const action = resolveBridgeControlAction(commandName);
    if (!action) return false;

    const target = String(args[0] || "").trim().toLowerCase();
    if (!["bridge", "bixie-bridge"].includes(target)) return false;

    if (!isBixieDeveloper(message?.author?.id)) {
        await message.reply("Este comando está reservado para desarrolladores verificados de Bixie.").catch(() => {});
        return true;
    }

    if (action === "status") {
        const status = getBridgeProcessStatus();
        await message.reply([
            "**Bixie Bridge · proceso independiente**",
            "Estado: " + (status.restarting ? "reiniciándose" : status.running ? "activo" : status.preparing ? "preparándose" : status.stopping ? "deteniéndose" : "detenido"),
            status.pid ? "PID: " + status.pid : null,
            "Puerto interno: " + status.port,
            "Dominio: " + (process.env.BIXIE_BRIDGE_PUBLIC_HOST || "bixie-bridge.go.altare.global")
        ].filter(Boolean).join("\n")).catch(() => {});
        return true;
    }

    let statusMessage = null;
    try {
        statusMessage = await message.reply(
            action === "start"
                ? "Preparando Bixie Bridge en un proceso independiente…"
                : action === "restart"
                    ? "Reiniciando Bixie Bridge: deteniendo el proceso anterior y preparando la versión actualizada…"
                    : "Deteniendo únicamente el proceso web de Bixie Bridge…"
        );

        const result = action === "start"
            ? await startBridgeProcess()
            : action === "restart"
                ? await restartBridgeProcess()
                : await stopBridgeProcess();

        const responses = {
            started: "Bixie Bridge está iniciado y respondió correctamente en su puerto interno. El proceso seguirá activo después de este comando.",
            restarted: "Bixie Bridge se reinició correctamente, actualizó su repositorio y respondió al chequeo de salud. El proceso seguirá activo después de este comando.",
            restarting: "Bixie Bridge ya está en proceso de reinicio.",

            "already-running": "Bixie Bridge ya está activo.",
            preparing: "Bixie Bridge ya se está preparando.",
            stopping: "Bixie Bridge ya se está deteniendo.",
            stopped: "Bixie Bridge se detuvo. Bixie, Matator y la web principal siguen funcionando.",
            "not-running": "Bixie Bridge ya estaba detenido.",
            "shutting-down": "Bixie se está apagando; no iniciaré Bixie Bridge."
        };
        await statusMessage.edit(
            responses[result.status] || "Bixie Bridge devolvió un estado inesperado. Revisa la consola de Altare."
        ).catch(() => {});
    } catch (error) {
        console.error("[BIXIE][BRIDGE] Control command failed:", error);
        const detail = String(error?.message || error).slice(0, 220);
        const response = action === "stop"
            ? "No pude detener Bixie Bridge de forma limpia. Revisa la consola de Altare.\n" + detail
            : action === "restart"
                ? "No pude completar el reinicio de Bixie Bridge. Revisa la consola de Altare.\n" + detail
                : "No pude iniciar Bixie Bridge. Revisa la instalación de dependencias y la consola de Altare.\n" + detail;
        if (statusMessage) await statusMessage.edit(response).catch(() => {});
        else await message.reply(response).catch(() => {});
    }
    return true;
}
