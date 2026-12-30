import { isBixieDeveloper } from "../bixieDevelopers.js";
import {
    startCommandsProcess,
    stopCommandsProcess,
    reloadCommandsProcess,
    getCommandsProcessStatus
} from "../commandsProcessManager.js";

const ACTIONS = new Map([
    ["ejecutar", "start"],
    ["start", "start"],
    ["reload", "reload"],
    ["apagar", "stop"],
    ["stop", "stop"],
    ["shutdown", "stop"],
    ["estado", "status"],
    ["status", "status"]
]);

export async function handleCommandsControlPrefix(message, commandName, args = [], context = {}) {
    const action = ACTIONS.get(String(commandName || "").trim().toLowerCase());
    if (!action) return false;

    const target = String(args[0] || "").trim().toLowerCase();
    if (!["commands", "command", "comandos"].includes(target)) return false;

    if (!isBixieDeveloper(message?.author?.id)) {
        await message.reply("Este comando está reservado para desarrolladores verificados de Bixie.").catch(() => {});
        return true;
    }

    let statusMessage = null;
    try {
        if (action === "status") {
            const status = getCommandsProcessStatus();
            await message.reply([
                "**Bixie Commands**",
                "Proceso: " + (status.running ? "activo" : "detenido"),
                "Versión: " + (status.version || "sin catálogo cargado"),
                status.pid ? "PID: " + status.pid : null,
                status.stats ? "Comandos base: " + status.stats.baseCommands + " · Secciones: " + status.stats.sections : null
            ].filter(Boolean).join("\n"));
            return true;
        }

        statusMessage = await message.reply(
            action === "start"
                ? "Iniciando el proceso independiente del catálogo de comandos…"
                : action === "reload"
                    ? "Actualizando bixie-cmds desde main y validando el nuevo catálogo…"
                    : "Deteniendo únicamente el proceso del catálogo de comandos…"
        );

        const result = action === "start"
            ? await startCommandsProcess()
            : action === "reload"
                ? await reloadCommandsProcess()
                : await stopCommandsProcess();

        if (action !== "stop" && result.catalog) {
            context.applyExternalCommandsCatalog?.(result.catalog);
            if (context.client && typeof context.registerDashboard === "function") {
                await context.registerDashboard(context.client);
            }
        }

        const responses = {
            started: "El proceso de comandos se inició y el catálogo fue aplicado. Bixie, voz y Matator siguieron conectados.",
            "already-running": "El proceso de comandos ya estaba activo.",
            preparing: "El proceso de comandos ya se está preparando.",
            stopping: "El proceso de comandos ya se está deteniendo.",
            reloading: "El proceso de comandos ya se está recargando.",
            reloaded: "Catálogo actualizado y comandos Slash sincronizados. No reinicié Bixie ni Matator.",
            stopped: "El worker de comandos se detuvo. Bixie conserva la última versión cargada y sigue funcionando.",
            "not-running": "El proceso de comandos ya estaba detenido.",
            "shutting-down": "Bixie se está apagando; no se iniciará el worker."
        };

        await statusMessage.edit(
            responses[result.status] || "El worker devolvió un estado inesperado. Revisa la consola de Altare."
        ).catch(() => {});
    } catch (error) {
        console.error("[BIXIE][COMMANDS] Control command failed:", error);
        const detail = String(error?.message || error).slice(0, 250);
        if (statusMessage) {
            await statusMessage.edit(
                "No pude actualizar el catálogo de comandos. La versión anterior sigue activa.\n" + detail
            ).catch(() => {});
        } else {
            await message.reply("No pude completar la operación de comandos: " + detail).catch(() => {});
        }
    }
    return true;
}
