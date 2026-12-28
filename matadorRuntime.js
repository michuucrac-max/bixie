import { MatadorClient } from "./matadorAdapter.js";
import { loadMatadorCommandCatalog, stripMatadorEmojis, toMatadorPayload } from "./matadorCommandBridge.js";
import { BIXIE_SERVER_SETUP_PLAN } from "./bixieServerSetup.js";

function normalizeMatadorDisplayName(value) {
    return stripMatadorEmojis(value).normalize("NFKC").replace(/[|¦│]/g, " ").replace(/\s+/g, " ").trim().slice(0, 90);
}

function matadorNameKey(value) {
    return normalizeMatadorDisplayName(value).normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

function listFrom(value) {
    if (Array.isArray(value)) return value;
    if (value && typeof value === "object") return Object.values(value);
    return [];
}

function returnedId(value) {
    const candidates = [value?.id, value?.channel?.id, value?.role?.id, value?.data?.id, value?.data?.channel?.id, value?.data?.role?.id];
    const found = candidates.find(item => item !== undefined && item !== null && String(item).trim());
    return found === undefined ? "" : String(found);
}

function serverFromReady(ready, serverId) {
    return listFrom(ready?.servers).find(server => String(server?.id || server?.server_id || "") === String(serverId)) || null;
}

function getInteractionCommandName(interaction) {
    const candidates = [
        interaction?.name,
        interaction?.command_name,
        interaction?.command?.name,
        interaction?.data?.name
    ];
    return String(candidates.find(value => typeof value === "string" && value.trim()) || "")
        .trim()
        .toLowerCase();
}

/**
 * Matador sidecar for the normal Bixie process.
 * Discord remains the source of truth for Bixie's command definitions; the
 * catalog is translated and synchronized to Matador after Discord is ready.
 */
export function createMatadorRuntime({
    env = process.env,
    logger = console,
    clientFactory = options => new MatadorClient(options),
    onInteraction = null,
    onComponentInteraction = null
} = {}) {
    const token = String(env.MATADOR_TOKEN || "").trim();
    if (!token) return null;

    const appId = String(env.MATADOR_APP_ID || "").trim();
    const matadorServerId = String(env.MATADOR_SERVER_ID || "130868429702823936").trim();
    const sourceGuildId = String(env.BIXIE_HOME_GUILD_ID || "1578155596480249927").trim();
    const syncCommands = String(env.MATADOR_SYNC_COMMANDS ?? "true").trim().toLowerCase() !== "false";
    const client = clientFactory({
        token,
        baseUrl: env.MATADOR_URL,
        appId
    });
    const commandRoutes = new Map();
    let started = false;

    client.on("gatewayOpen", () => {
        logger.info("[BIXIE][MATADOR] Gateway WebSocket conectado.");
    });

    client.on("ready", ready => {
        const botId = ready?.user?.id || ready?.bot?.id || client.bot?.id || "disponible";
        logger.info("[BIXIE][MATADOR] READY recibido. Bot:", String(botId));
    });

    client.on("gatewayClose", ({ code }) => {
        logger.warn("[BIXIE][MATADOR] Gateway desconectado (código " + code + ").");
    });

    client.on("reconnecting", ({ attempt, delay }) => {
        logger.warn("[BIXIE][MATADOR] Reconexión " + attempt + " en " + delay + " ms.");
    });

    client.on("gatewayError", error => {
        logger.error("[BIXIE][MATADOR] Error del Gateway:", error?.message || "Error desconocido.");
    });

    client.on("gatewayWarning", message => {
        logger.warn("[BIXIE][MATADOR] Aviso del Gateway:", message);
    });

    client.on("INTERACTION", async interaction => {
        const interactionType = String(interaction?.type || "").trim().toLowerCase();
        if (["button", "menu", "form"].includes(interactionType)) {
            if (typeof onComponentInteraction !== "function") return;
            try {
                await onComponentInteraction(interaction, null, client);
            } catch (error) {
                logger.error("[BIXIE][MATADOR] Error despachando componente:", error?.stack || error?.message || error);
                try {
                    await client.replyInteraction(interaction?.id, interaction?.token, {
                        content: "No pude completar esta acción. El error quedó registrado para revisión."
                    });
                } catch {}
            }
            return;
        }

        const name = getInteractionCommandName(interaction);
        if (!name) return;

        if (name === "ping" && !commandRoutes.has(name)) {
            try {
                await client.replyInteraction(interaction?.id, interaction?.token, {
                    content: "🌷 ¡Pong! Bixie está conectada correctamente a Matador."
                });
            } catch (error) {
                logger.error("[BIXIE][MATADOR] No se pudo responder a /ping:", error?.message || error);
            }
            return;
        }

        const route = commandRoutes.get(name);
        if (!route) {
            logger.warn("[BIXIE][MATADOR] Se recibió un comando sin ruta registrada:", name);
            try {
                await client.replyInteraction(interaction?.id, interaction?.token, {
                    content: "Este comando todavía no está sincronizado. Reinicia Bixie para actualizar el catálogo."
                });
            } catch (error) {
                logger.error("[BIXIE][MATADOR] No se pudo responder al comando no sincronizado:", error?.message || error);
            }
            return;
        }

        if (typeof onInteraction !== "function") {
            logger.warn("[BIXIE][MATADOR] No hay despachador disponible para:", name);
            return;
        }

        try {
            await onInteraction(interaction, route, client);
        } catch (error) {
            logger.error("[BIXIE][MATADOR] Error despachando /" + name + ":", error?.stack || error?.message || error);
            try {
                await client.replyInteraction(interaction?.id, interaction?.token, {
                    content: "No pude completar este comando. El error quedó registrado para revisión."
                });
            } catch {}
        }
    });

    async function start() {
        if (started) return client.bot;
        await client.start();
        started = true;
        logger.info("[BIXIE][MATADOR] Autenticación HTTP correcta. Esperando eventos del Gateway.");

        if (String(env.MATADOR_REGISTER_PING || "").trim().toLowerCase() === "true") {
            logger.warn("[BIXIE][MATADOR] MATADOR_REGISTER_PING ya no se utiliza: el catálogo completo se sincroniza desde Discord.");
        }
        return client.bot;
    }

    async function registerDiscordCommands(discordClient) {
        if (!syncCommands) {
            logger.info("[BIXIE][MATADOR] Sincronización automática de comandos desactivada por MATADOR_SYNC_COMMANDS=false.");
            return { skipped: true, count: commandRoutes.size };
        }
        if (!appId) {
            throw new Error("Falta MATADOR_APP_ID. No se puede registrar el catálogo completo de Matador.");
        }

        const catalog = await loadMatadorCommandCatalog(discordClient, { sourceGuildId });
        if (!catalog.commands.length) {
            throw new Error("El catálogo de Discord está vacío; se conserva la lista actual de comandos de Matador.");
        }

        // Matador's PUT replaces the entire command list. This Bixie app is
        // expected to be dedicated to Bixie; routes are swapped only on success.
        await client.registerCommands(catalog.commands, { appId, serverId: matadorServerId });
        commandRoutes.clear();
        for (const [name, route] of catalog.routes) commandRoutes.set(name, route);

        logger.info("[BIXIE][MATADOR] Catálogo sincronizado: " + catalog.commands.length + "/100 comandos en el servidor " + matadorServerId + ".");
        if (catalog.omittedCount > 0) {
            logger.warn("[BIXIE][MATADOR] Se omitieron " + catalog.omittedCount + " comandos secundarios por el límite de 100 de Matador.");
        }
        return { count: catalog.commands.length, routes: commandRoutes.size, serverId: matadorServerId };
    }

    return Object.freeze({
        client,
        start,
        registerDiscordCommands,
        get commandCount() { return commandRoutes.size; },
        stop() {
            started = false;
            client.stop();
        }
    });
}
