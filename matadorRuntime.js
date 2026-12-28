import { MatadorClient } from "./matadorAdapter.js";
import { loadMatadorCommandCatalog, stripMatadorEmojis, toMatadorPayload } from "./matadorCommandBridge.js";
import { syncMatadorServerStructure } from "./matadorServerSync.js";

function normalizeMatadorDisplayName(value) {
    return stripMatadorEmojis(value).normalize("NFKC").replace(/[|¦│]/g, " ").replace(/\s+/g, " ").trim().slice(0, 90);
}

function matadorNameKey(value) {
    return normalizeMatadorDisplayName(value).normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

function listFrom(value) {
    if (Array.isArray(value)) return value;
    if (value && typeof value.values === "function") return [...value.values()];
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

function focusedSuggestionValue(source, depth = 0) {
    if (depth > 6 || source == null) return "";
    if (Array.isArray(source)) {
        for (const item of source) {
            if (item && typeof item === "object" && item.focused === true && item.value !== undefined) return String(item.value);
            const nested = focusedSuggestionValue(item, depth + 1);
            if (nested) return nested;
        }
        return "";
    }
    if (typeof source !== "object") return "";
    if (source.focused === true && source.value !== undefined) return String(source.value);
    for (const value of Object.values(source)) {
        const nested = focusedSuggestionValue(value, depth + 1);
        if (nested) return nested;
    }
    return "";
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
    // MATADOR_SERVER_ID identifies Bixie home server only; it is not a server allowlist.
    const primaryMatadorServerId = String(env.MATADOR_SERVER_ID || "130869014535602177").trim();
    const configuredMatadorServerIds = String(env.MATADOR_SERVER_IDS || "").split(",").map(value => value.trim()).filter(Boolean);
    const sourceGuildId = String(env.BIXIE_HOME_GUILD_ID || "1578155596480249927").trim();
    const syncCommands = String(env.MATADOR_SYNC_COMMANDS ?? "true").trim().toLowerCase() !== "false";
    const client = clientFactory({
        token,
        baseUrl: env.MATADOR_URL,
        appId,
        permissionMap: env.MATADOR_PERMISSION_MAP || null
    });
    const commandRoutes = new Map();
    const commandCatalogByServer = new Map();
    const serverSyncById = new Map();
    const discordChannelToMatador = new Map();
    const mirroredMessageIds = new Set();
    let mirroredMessageCount = 0;
    let coveredCommandCount = 0;
    let overflowCommandCount = 0;
    let lastStructureSync = null;
    let structureSyncSummary = null;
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
        const interactionType = String(interaction?.kind || interaction?.type || "").trim().toLowerCase();
        if (interactionType === "suggest") {
            const name = getInteractionCommandName(interaction);
            const route = commandRoutes.get(name);
            if (!route?.overflowRoutes || !interaction?.id || !interaction?.token) return;
            const rawOptions = interaction?.options ?? interaction?.data?.options ?? {};
            const query = focusedSuggestionValue(rawOptions).trim().toLowerCase();
            const choices = [...route.overflowRoutes.entries()]
                .filter(([commandName]) => !query || commandName.includes(query))
                .slice(0, 25)
                .map(([value, commandRoute]) => ({
                    name: stripMatadorEmojis(value + " — " + String(commandRoute.about || "Comando de Bixie.")).slice(0, 100),
                    value
                }));
            try {
                await client.replyInteraction(interaction.id, interaction.token, { choices });
            } catch (error) {
                logger.error("[BIXIE][MATADOR] No se pudieron sugerir comandos:", error?.message || error);
            }
            return;
        }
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

        // Publish the same native catalogue in every server visible to the bot.
        // Keep the primary server as a fallback, never delete global/foreign commands.
        const readyServers = listFrom(client.readyData?.servers);
        const serverIds = [...new Set([
            ...readyServers.map(server => String(server?.id || server?.server_id || "").trim()).filter(Boolean),
            ...configuredMatadorServerIds,
            primaryMatadorServerId
        ])];
        if (!serverIds.length) throw new Error("Matador no devolvió ningún servidor donde registrar los comandos.");
        const registrationResults = [];
        const registrationErrors = [];
        for (const serverId of serverIds) {
            try {
                await client.registerCommands(catalog.commands, { appId, serverId });
                registrationResults.push(serverId);
                commandCatalogByServer.set(serverId, catalog.commands.length);
            } catch (error) {
                registrationErrors.push({ serverId, message: error?.message || String(error) });
                logger.error("[BIXIE][MATADOR] No se pudo publicar el catálogo en " + serverId + ": " + (error?.message || error));
            }
        }
        if (!registrationResults.length) {
            throw new Error("No se pudo registrar el catálogo en ningún servidor Matador: " + registrationErrors.map(item => item.serverId + " (" + item.message + ")").join("; "));
        }
        const clearedGlobalCommands = 0;
        commandRoutes.clear();
        for (const [name, route] of catalog.routes) commandRoutes.set(name, route);
        coveredCommandCount = Number(catalog.availableCount) || catalog.commands.length;
        overflowCommandCount = Number(catalog.overflowCount) || 0;

        logger.info("[BIXIE][MATADOR] Catálogo sincronizado: " + catalog.commands.length + "/100 comandos nativos; " + coveredCommandCount + " comandos de Bixie cubiertos.");
        if (overflowCommandCount > 0) {
            logger.info("[BIXIE][MATADOR] " + overflowCommandCount + " comandos adicionales disponibles mediante /" + catalog.overflowCommandName + " con búsqueda y opciones JSON.");
        }
        if (catalog.duplicateCount > 0) {
            logger.info("[BIXIE][MATADOR] Se evitaron " + catalog.duplicateCount + " definiciones duplicadas del catálogo de Discord.");
        }
        if (clearedGlobalCommands > 0) {
            logger.info("[BIXIE][MATADOR] Se retiraron " + clearedGlobalCommands + " comandos globales antiguos para evitar duplicados.");
        }
        return { count: catalog.commands.length, routes: commandRoutes.size, covered: coveredCommandCount, overflow: overflowCommandCount, serverIds: registrationResults, failedServerIds: registrationErrors, serverId: primaryMatadorServerId, clearedGlobalCommands };
    }


    async function waitForGatewayReady(timeoutMs = 20000) {
        if (client.readyData?.servers) return client.readyData;
        return new Promise((resolve, reject) => {
            let timer;
            const onReady = ready => {
                clearTimeout(timer);
                resolve(ready);
            };
            client.once("ready", onReady);
            timer = setTimeout(() => {
                client.off("ready", onReady);
                reject(new Error("Matador no entregó READY dentro del tiempo permitido."));
            }, timeoutMs);
            timer.unref?.();
        });
    }

    async function syncOfficialServerStructure(discordClient, options = {}) {
        await waitForGatewayReady(Number(options.timeoutMs) || 20000);
        // Optional map: Matador server ID -> source Discord guild ID.
        // The bot home server gets the default source; other Matador servers
        // remain independent unless explicitly linked to a Discord guild.
        let serverMap = {};
        try {
            const parsed = JSON.parse(String(env.MATADOR_SERVER_MAP || "{}"));
            if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) serverMap = parsed;
        } catch {
            throw new Error("MATADOR_SERVER_MAP debe ser JSON con IDs Matador como claves e IDs Discord como valores.");
        }
        if (!serverMap[primaryMatadorServerId]) serverMap[primaryMatadorServerId] = sourceGuildId;
        const readyIds = new Set(listFrom(client.readyData?.servers).map(server => String(server?.id || server?.server_id || "")).filter(Boolean));
        const mappedEntries = Object.entries(serverMap).filter(([targetId, discordId]) =>
            String(targetId).trim() && String(discordId).trim() && (readyIds.size === 0 || readyIds.has(String(targetId)))
        );
        const syncResults = [];
        for (const [targetId, discordId] of mappedEntries) {
            const result = await syncMatadorServerStructure({
                discordClient,
                matadorClient: client,
                sourceGuildId: String(discordId),
                matadorServerId: String(targetId),
                logger,
                permissionMap: env.MATADOR_PERMISSION_MAP || null,
                deduplicate: String(env.MATADOR_DEDUPLICATE || "true").trim().toLowerCase() === "true" && String(targetId) === primaryMatadorServerId
            });
            syncResults.push({ targetId: String(targetId), sourceGuildId: String(discordId), ...result });
            serverSyncById.set(String(targetId), { ...result, channelMappings: undefined });
            if (String(targetId) === primaryMatadorServerId) {
                discordChannelToMatador.clear();
                for (const [sourceId, targetChannelId] of result.publicChannelMappings || []) {
                    discordChannelToMatador.set(String(sourceId), String(targetChannelId));
                }
            }
            logger.info("[BIXIE][MATADOR] Estructura sincronizada para " + targetId + ": " +
                result.sourceRoles + " roles, " + result.createdChannels + " canales creados, " +
                result.appliedRoleOverwrites + " permisos de canal aplicados, " +
                result.restrictedChannelsSkipped + " canales privados pendientes.");
            if (result.warnings?.length) logger.warn("[BIXIE][MATADOR] " + targetId + ": " + result.warnings.length + " avisos.");
        }
        const primary = syncResults.find(item => item.targetId === primaryMatadorServerId) || syncResults[0] || null;
        lastStructureSync = new Date().toISOString();
        structureSyncSummary = {
            serverCount: syncResults.length,
            servers: syncResults.map(item => ({
                serverId: item.targetId, sourceGuildId: item.sourceGuildId,
                sourceRoles: item.sourceRoles, createdRoles: item.createdRoles,
                createdChannels: item.createdChannels, appliedRoleOverwrites: item.appliedRoleOverwrites,
                restrictedChannelsSkipped: item.restrictedChannelsSkipped, warnings: item.warnings
            })),
            primary: primary ? { ...primary, channelMappings: undefined, publicChannelMappings: undefined } : null
        };
        if (!syncResults.length) logger.warn("[BIXIE][MATADOR] No hay servidores vinculados en MATADOR_SERVER_MAP; el catálogo de comandos sí funciona en todos.");
        return structureSyncSummary;
    }

    async function mirrorDiscordMessage(message) {
        if (!message || !message.guild || String(message.guild.id) !== sourceGuildId) return false;
        const authorId = String(message.author?.id || "");
        const botId = String(message.client?.user?.id || "");
        if (!authorId || authorId !== botId || !message.channel?.name) return false;

        const targetChannelId = discordChannelToMatador.get(String(message.channelId || message.channel.id || ""));
        if (!targetChannelId) return false;
        const messageId = String(message.id || "");
        if (messageId && mirroredMessageIds.has(messageId)) return false;

        const payload = toMatadorPayload({
            content: message.content || "",
            embeds: Array.isArray(message.embeds) ? message.embeds : [],
            components: Array.isArray(message.components) ? message.components : []
        });
        const attachmentUrls = listFrom(message.attachments).map(item => item?.url).filter(Boolean);
        if (attachmentUrls.length) {
            payload.content = [payload.content || "", ...attachmentUrls].filter(Boolean).join("\n").slice(0, 1900);
        }
        if (!payload.content && !payload.cards?.length && !payload.buttons?.length && !payload.menus?.length) return false;

        await client.request("channels/" + encodeURIComponent(targetChannelId) + "/messages", {
            method: "POST",
            body: payload
        });
        if (messageId) {
            mirroredMessageIds.add(messageId);
            if (mirroredMessageIds.size > 5000) {
                mirroredMessageIds.delete(mirroredMessageIds.values().next().value);
            }
        }
        mirroredMessageCount += 1;
        return true;
    }

    function getStatus() {
        const ready = client.readyData;
        const servers = listFrom(ready?.servers);
        const server = serverFromReady(ready, primaryMatadorServerId);
        const serverStats = servers.map(item => {
            const channels = listFrom(item?.channels);
            const members = listFrom(item?.members);
            return {
                id: String(item?.id || item?.server_id || ""),
                name: stripMatadorEmojis(item?.name || "Servidor Matador"),
                members: Number(item?.member_count ?? item?.memberCount ?? item?.members_count ?? item?.membersCount ?? members.length) || 0,
                channels: channels.length,
                privateChannels: channels.filter(channel => listFrom(channel?.overwrites || channel?.permission_overwrites).length > 0).length,
                categories: channels.filter(channel => String(channel?.kind || channel?.type || "").toLowerCase() === "category").length,
                roles: listFrom(item?.roles).length,
                commands: commandCatalogByServer.get(String(item?.id || item?.server_id || "")) || 0
            };
        });
        const homeStats = serverStats.find(item => item.id === primaryMatadorServerId) || null;
        return {
            enabled: true,
            connected: Boolean(ready),
            status: ready ? "online" : "offline",
            botName: stripMatadorEmojis(client.bot?.name || client.bot?.username || "Bixie"),
            serverId: primaryMatadorServerId,
            serverName: stripMatadorEmojis(server?.name || "Servidor principal de Bixie"),
            guildCount: servers.length,
            members: homeStats?.members ?? serverStats.reduce((sum, item) => sum + item.members, 0),
            channels: homeStats?.channels ?? serverStats.reduce((sum, item) => sum + item.channels, 0),
            categories: homeStats?.categories ?? serverStats.reduce((sum, item) => sum + item.categories, 0),
            roles: homeStats?.roles ?? serverStats.reduce((sum, item) => sum + item.roles, 0),
            servers: serverStats,
            commands: commandRoutes.size,
            coveredCommands: coveredCommandCount || commandRoutes.size,
            overflowCommands: overflowCommandCount,
            mirroredMessages: mirroredMessageCount,
            lastStructureSync,
            structureSync: structureSyncSummary
        };
    }

    return Object.freeze({
        client,
        start,
        registerDiscordCommands,
        syncOfficialServerStructure,
        mirrorDiscordMessage,
        getStatus,
        get commandCount() { return commandRoutes.size; },
        stop() {
            started = false;
            client.stop();
        }
    });
}
