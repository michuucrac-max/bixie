import { isBixieDeveloper } from "../bixieDevelopers.js";
import { startBixieWeb } from "../bixieWebRepositoryManager.js";
import { startCommandsProcess } from "../commandsProcessManager.js";
import { startBridgeProcess } from "../bridgeProcessManager.js";
import { startMatatorProcess } from "../matatorProcessManager.js";

export const GITBOT_INSTALL_TARGETS = Object.freeze([
    { id: "web", label: "Bixie Web", description: "Páginas públicas y portal web de Bixie." },
    { id: "commands", label: "Bixie Commands", description: "Catálogo y worker independiente de comandos." },
    { id: "bridge", label: "Bixie Bridge", description: "Traductor web de proyectos y su API." },
    { id: "matator", label: "Matator", description: "Bot y dashboard independiente de Matator." }
]);

const INSTALL_ORDER = Object.freeze(["web", "commands", "bridge", "matator"]);
const TARGET_IDS = new Set(GITBOT_INSTALL_TARGETS.map(item => item.id));
let installationPromise = null;

export function resolveGitbotInstallRequest(commandName, args = []) {
    const command = String(commandName || "").trim().toLowerCase();
    const target = String(args[0] || "").trim().toLowerCase();

    if (command === "gitbot") {
        return target === "list" ? { action: "list" } : { action: "help" };
    }
    if (!["iniciar", "ejecutar"].includes(command)) return null;
    if (target === "all" || target === "todo") return { action: "install", target: "all" };
    if (TARGET_IDS.has(target)) return { action: "install", target };
    return null;
}

export function formatGitbotInstallList(prefix = "b;") {
    const rows = GITBOT_INSTALL_TARGETS.map(item =>
        "**" + item.label + "** · " + String.fromCharCode(96) + prefix + "iniciar " + item.id + String.fromCharCode(96) + "\n" + item.description
    );
    const tick = String.fromCharCode(96);
    return [
        "**Gitbot · instalaciones disponibles**",
        "",
        ...rows,
        "",
        "**Instalar todo** · " + tick + prefix + "iniciar all" + tick,
        "**Ver esta lista** · " + tick + prefix + "gitbot list" + tick,
        "",
        "La instalación se ejecuta en procesos separados. Bixie Discord no se reinicia."
    ].join("\n");
}

export async function runGitbotInstallPlan({
    target = "all",
    services,
    onProgress = async () => {},
    onCommandsCatalog = async () => {}
}) {
    const selected = target === "all" ? INSTALL_ORDER : [target];
    if (selected.some(name => !TARGET_IDS.has(name))) {
        throw new Error("Selecciona una instalación disponible en gitbot list.");
    }

    const results = [];
    for (const name of selected) {
        const metadata = GITBOT_INSTALL_TARGETS.find(item => item.id === name);
        await onProgress({ name, label: metadata.label, phase: "starting" });
        try {
            const result = await services[name]();
            if (name === "commands" && result?.catalog) {
                await onCommandsCatalog(result.catalog);
            }
            results.push({
                name,
                label: metadata.label,
                status: String(result?.status || "unknown")
            });
            await onProgress({
                name,
                label: metadata.label,
                phase: "finished",
                status: String(result?.status || "unknown")
            });
        } catch (error) {
            const detail = String(error?.message || error || "Error desconocido.").slice(0, 260);
            results.push({ name, label: metadata.label, status: "failed", error: detail });
            await onProgress({ name, label: metadata.label, phase: "failed", error: detail });
        }
    }
    return results;
}

function formatInstallResults(results) {
    const lines = results.map(item => {
        if (item.status === "failed") return "❌ **" + item.label + "** · " + item.error;
        const label = item.status === "started" ? "iniciado" :
            item.status === "already-running" ? "ya estaba activo" :
            item.status === "preparing" ? "ya se estaba preparando" :
            item.status === "shutting-down" ? "Bixie se está apagando" :
            item.status;
        return "✅ **" + item.label + "** · " + label;
    });
    const failures = results.filter(item => item.status === "failed").length;
    return [
        "**Gitbot · resultado de instalación**",
        ...lines,
        "",
        failures === 0
            ? "Proceso completado. Los servicios ya activos se conservaron sin reiniciarlos."
            : failures + " instalación(es) no pudieron completarse; el resto continuó sin reiniciar Bixie."
    ].join("\n");
}

export async function handleGitbotInstallPrefix(message, commandName, args = [], context = {}) {
    const request = resolveGitbotInstallRequest(commandName, args);
    if (!request) return false;

    if (!isBixieDeveloper(message?.author?.id)) {
        await message.reply("Este comando está reservado para desarrolladores verificados de Bixie.").catch(() => {});
        return true;
    }

    if (request.action === "list") {
        await message.reply(formatGitbotInstallList()).catch(() => {});
        return true;
    }

    if (request.action === "help") {
        await message.reply("Usa " + String.fromCharCode(96) + "b;gitbot list" + String.fromCharCode(96) + " para ver los componentes o " + String.fromCharCode(96) + "b;iniciar all" + String.fromCharCode(96) + " para instalarlos y arrancarlos.").catch(() => {});
        return true;
    }

    if (installationPromise) {
        await message.reply("Gitbot ya está ejecutando una instalación. Espera a que termine antes de iniciar otra.").catch(() => {});
        return true;
    }

    // Reserve the installation slot before the first network await to avoid concurrent plans.
    installationPromise = Promise.resolve(true);
    let statusMessage = null;
    const services = {
        web: () => startBixieWeb({ allowCachedOnError: true }),
        commands: () => startCommandsProcess(),
        bridge: () => startBridgeProcess(),
        matator: () => startMatatorProcess()
    };

    try {
        statusMessage = await message.reply(
            request.target === "all"
                ? "Gitbot está preparando todas las instalaciones en orden. Bixie Discord seguirá funcionando…"
                : "Gitbot está preparando " + request.target + " en su proceso independiente…"
        );

        const operation = runGitbotInstallPlan({
            target: request.target,
            services,
            onProgress: async progress => {
                const text = progress.phase === "starting"
                    ? "Gitbot · preparando **" + progress.label + "**…"
                    : progress.phase === "failed"
                        ? "Gitbot · **" + progress.label + "** no pudo iniciarse. Continuando con el siguiente componente…"
                        : "Gitbot · **" + progress.label + "**: " + progress.status + ".";
                await statusMessage.edit(text).catch(() => {});
            },
            onCommandsCatalog: async catalog => {
                if (typeof context.applyExternalCommandsCatalog === "function") {
                    context.applyExternalCommandsCatalog(catalog);
                }
                if (context.client && typeof context.registerDashboard === "function") {
                    await context.registerDashboard(context.client);
                }
            }
        });

        const results = await operation;
        await statusMessage.edit(formatInstallResults(results)).catch(() => {});
    } catch (error) {
        console.error("[BIXIE][GITBOT] Installation plan failed:", error);
        const detail = String(error?.message || error).slice(0, 250);
        const response = "Gitbot no pudo completar la operación: " + detail;
        if (statusMessage) await statusMessage.edit(response).catch(() => {});
        else await message.reply(response).catch(() => {});
    } finally {
        installationPromise = null;
    }

    return true;
}
