import { MatadorClient } from "./adapter.js";
import { getMatadorInteractionKind, loadMatadorCommandCatalog, stripMatadorEmojis, toMatadorPayload } from "./command-bridge.js";
import { syncMatadorServerStructure } from "./server-sync.js";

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

function matadorServerIdFrom(server) {
    return String(server?.id || server?.server_id || server?.serverId || "").trim();
}

function matadorServersFromReady(ready) {
    const source = ready?.servers;
    if (Array.isArray(source)) return source.filter(item => item && typeof item === "object");
    if (source instanceof Map) {
        return [...source.entries()].map(([key, item]) =>
            item && typeof item === "object"
                ? { ...item, id: matadorServerIdFrom(item) || String(key) }
                : null
        ).filter(Boolean);
    }
    if (source && typeof source.values === "function" && typeof source.entries === "function") {
        return [...source.entries()].map(([key, item]) =>
            item && typeof item === "object"
                ? { ...item, id: matadorServerIdFrom(item) || String(key) }
                : null
        ).filter(Boolean);
    }
    if (source && typeof source === "object") {
        return Object.entries(source).map(([key, item]) =>
            item && typeof item === "object"
                ? { ...item, id: matadorServerIdFrom(item) || String(key) }
                : null
        ).filter(Boolean);
    }
    return listFrom(source).filter(item => item && typeof item === "object");
}

function serverFromReady(ready, serverId) {
    return matadorServersFromReady(ready).find(server => matadorServerIdFrom(server) === String(serverId)) || null;
}

function collectMatadorServerChannels(server) {
    const channels = [];
    const seenIds = new Set();
    const seenObjects = new Set();
    const add = (source, forcedKind = "") => {
        if (!source || typeof source !== "object") return;
        const id = String(source.id || source.channel_id || "").trim();
        if (id ? seenIds.has(id) : seenObjects.has(source)) return;
        if (id) seenIds.add(id);
        else seenObjects.add(source);
        const channel = forcedKind && source.kind == null && source.type == null
            ? { ...source, kind: forcedKind }
            : source;
        channels.push(channel);
        const children = source.channels ?? source.children;
        for (const child of listFrom(children)) add(child);
    };
    for (const category of listFrom(server?.categories)) add(category, "category");
    for (const channel of listFrom(server?.channels)) add(channel);
    return channels;
}

function isMatadorCategory(channel) {
    const kind = String(channel?.kind ?? channel?.type ?? "").trim().toLowerCase();
    return kind === "category" || kind === "guild_category" || kind === "4";
}

function countFromServer(server, keys, fallback = 0) {
    for (const key of keys) {
        const value = server?.[key];
        if (value !== undefined && value !== null && value !== "") {
            const number = Number(value);
            if (Number.isFinite(number) && number >= 0) return Math.floor(number);
        }
    }
    return Math.max(0, Math.floor(Number(fallback) || 0));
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

function getInteractionCredentials(interaction) {
    const data = interaction?.data && typeof interaction.data === "object" ? interaction.data : {};
    const nested = interaction?.interaction && typeof interaction.interaction === "object"
        ? interaction.interaction
        : data.interaction && typeof data.interaction === "object" ? data.interaction : {};
    return {
        id: String(interaction?.id || data.id || nested.id || interaction?.interaction_id || data.interaction_id || nested.interaction_id || ""),
        token: String(interaction?.token || data.token || nested.token || interaction?.interaction_token || data.interaction_token || nested.interaction_token || "")
    };
}

function getInteractionCommandName(interaction) {
    const data = interaction?.data && typeof interaction.data === "object" ? interaction.data : {};
    const nested = interaction?.interaction && typeof interaction.interaction === "object"
        ? interaction.interaction
        : data.interaction && typeof data.interaction === "object" ? data.interaction
        : interaction?.payload?.interaction && typeof interaction.payload.interaction === "object"
            ? interaction.payload.interaction
            : {};
    const nestedData = nested?.data && typeof nested.data === "object" ? nested.data : {};
    const candidates = [
        interaction?.name,
        interaction?.command_name,
        interaction?.commandName,
        interaction?.command?.name,
        data.name,
        data.command_name,
        data.commandName,
        data.command?.name,
        nested.name,
        nested.command_name,
        nested.commandName,
        nested.command?.name,
        nestedData.name,
        nestedData.command_name,
        nestedData.commandName,
        nestedData.command?.name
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
    onComponentInteraction = null,
    onMessageCreate = null
} = {}) {
    const token = String(env.MATADOR_TOKEN || "").trim();
    if (!token) return null;

    const appId = String(env.MATADOR_APP_ID || "").trim();
    // MATADOR_SERVER_ID identifies Bixie home server only; it is not a server allowlist.
    const primaryMatadorServerId = String(env.MATADOR_SERVER_ID || "130869014535602177").trim();
    if (primaryMatadorServerId.startsWith("https://") || primaryMatadorServerId.startsWith("http://")) {
        logger.warn("[BIXIE][MATADOR] MATADOR_SERVER_ID parece contener un enlace, no un ID de servidor. Copia el ID del servidor; el enlace de invitación solo sirve para instalar la app.");
    }
    // Only use a server-scoped command list when explicitly testing. Production
    // commands are app-global and therefore available in every server Bixie joins.
    const testServerId = String(env.MATADOR_TEST_SERVER_ID || "").trim();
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
    const discordChannelToMatador = new Map();
    const mirroredMessageIds = new Set();
    let mirroredMessageCount = 0;
    let coveredCommandCount = 0;
    let overflowCommandCount = 0;
    let lastStructureSync = null;
    let structureSyncSummary = null;
    let started = false;
    let startedAt = null;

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

    client.on("resourceCacheUpdate", update => {
        logger.info(
            "[BIXIE][MATADOR][CACHE] Recurso actualizado:",
            String(update?.kind || "recurso"),
            String(update?.action || "cambio"),
            "servidor=" + String(update?.serverId || "desconocido"),
            "recurso=" + String(update?.resourceId || "desconocido"),
            "origen=" + String(update?.source || "gateway")
        );
    });

    client.on("resourceCacheWarning", warning => {
        logger.warn("[BIXIE][MATADOR][CACHE] No se pudo aplicar un evento de estructura:",
            String(warning?.type || "evento"),
            String(warning?.reason || "datos incompletos"),
            "servidor=" + String(warning?.serverId || "no indicado"),
            "recurso=" + String(warning?.kind || "desconocido")
        );
    });

    // Matador's current SDK reference does not enumerate member lifecycle
    // event names/payloads. Observe candidate event types safely until their
    // native contract is confirmed; do not assume Discord event names here.
    client.on("event", packet => {
        const type = String(packet?.type || "").toUpperCase();
        if (!/(MEMBER|BOOST|PREMIUM)/.test(type)) return;
        const data = packet?.data && typeof packet.data === "object" ? packet.data : {};
        logger.info("[BIXIE][MATADOR][COMMUNITY-EVENT-CANDIDATE]", {
            type,
            serverId: String(data.server_id || data.serverId || data.guild_id || data.guildId || ""),
            keys: Object.keys(data).slice(0, 24)
        });
    });

    const handleInteractionEvent = async interaction => {
        const interactionType = getMatadorInteractionKind(interaction);
        if (interactionType === "suggest") {
            const name = getInteractionCommandName(interaction);
            const route = commandRoutes.get(name);
            const credentials = getInteractionCredentials(interaction);
            const suggestionRoutes = route?.categoryRouter ? route.categoryRoutes : route?.overflowRoutes;
            if (!suggestionRoutes || !credentials.id || !credentials.token) return;
            const rawOptions = interaction?.options ?? interaction?.data?.options ?? interaction?.data?.fields ?? {};
            const query = focusedSuggestionValue(rawOptions).trim().toLowerCase();
            const seenSuggestionRoutes = new Set();
            const choices = [...suggestionRoutes.entries()]
                .filter(([actionName, actionRoute]) => {
                    const label = String(actionRoute.actionName || actionName);
                    const matches = !query || actionName.includes(query) || label.toLowerCase().includes(query) ||
                        String(actionRoute.commandName || "").toLowerCase().includes(query);
                    if (!matches || seenSuggestionRoutes.has(actionRoute)) return false;
                    seenSuggestionRoutes.add(actionRoute);
                    return true;
                })
                .slice(0, 25)
                .map(([value]) => String(value));
            try {
                await client.replyInteraction(credentials.id, credentials.token, { choices });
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
                    const credentials = getInteractionCredentials(interaction);
                await client.replyInteraction(credentials.id, credentials.token, {
                        content: "No pude completar esta acción. El error quedó registrado para revisión."
                    });
                } catch {}
            }
            return;
        }

        const name = getInteractionCommandName(interaction);
        if (!name) {
            const data = interaction?.data && typeof interaction.data === "object" ? interaction.data : {};
            const nested = interaction?.interaction && typeof interaction.interaction === "object"
                ? interaction.interaction
                : data.interaction && typeof data.interaction === "object" ? data.interaction : {};
            logger.warn("[BIXIE][MATADOR] Interacción recibida sin nombre de comando; no se puede despachar:", {
                kind: interactionType || "(sin tipo)",
                eventKeys: Object.keys(interaction || {}).slice(0, 20),
                dataKeys: Object.keys(data).slice(0, 20),
                nestedKeys: Object.keys(nested).slice(0, 20),
                serverId: String(interaction?.server_id || data.server_id || nested.server_id || "")
            });
            return;
        }
        logger.info("[BIXIE][MATADOR] Comando recibido:", name);

        if (name === "ping" && !commandRoutes.has(name)) {
            try {
                const credentials = getInteractionCredentials(interaction);
                await client.replyInteraction(credentials.id, credentials.token, {
                    content: "🌷 ¡Pong! Bixie está conectada correctamente a Matador."
                });
            } catch (error) {
                logger.error("[BIXIE][MATADOR] No se pudo responder a /ping:", error?.message || error);
            }
            return;
        }

        let route = commandRoutes.get(name);
        if (!route && name === "dashboard") {
            // /dashboard was a standalone Matador command in older catalogs.
            // It now lives inside /tools, but keep an internal compatibility
            // route so stale Matador command caches still open the same panel.
            const toolsRoute = commandRoutes.get("tools");
            const dashboardAction = toolsRoute?.categoryRoutes?.get?.("dashboard");
            if (toolsRoute?.categoryRouter && dashboardAction) {
                route = {
                    ...toolsRoute,
                    commandName: "dashboard",
                    matadorName: "dashboard",
                    defaultRoute: dashboardAction,
                    compatibilityAlias: true
                };
                logger.info("[BIXIE][MATADOR] Se atendió /dashboard antiguo mediante la ruta actual de /tools.");
            }
        }
        if (!route) {
            logger.warn("[BIXIE][MATADOR] Se recibió un comando sin ruta registrada:", name);
            try {
                const credentials = getInteractionCredentials(interaction);
                await client.replyInteraction(credentials.id, credentials.token, {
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
                const credentials = getInteractionCredentials(interaction);
                await client.replyInteraction(credentials.id, credentials.token, {
                    content: "No pude completar este comando. El error quedó registrado para revisión."
                });
            } catch {}
        }
    };
    client.on("INTERACTION", handleInteractionEvent);
    client.on("INTERACTION_CREATE", handleInteractionEvent);

    client.on("MESSAGE_CREATE", async rawMessage => {
        if (typeof onMessageCreate !== "function") return;
        try {
            await onMessageCreate(rawMessage, null, client);
        } catch (error) {
            logger.error("[BIXIE][MATADOR] Error procesando MESSAGE_CREATE:", error?.stack || error?.message || error);
        }
    });

    async function start() {
        if (started) return client.bot;
        await client.start();
        started = true;
        if (!startedAt) startedAt = Date.now();
        logger.info("[BIXIE][MATADOR] Autenticación HTTP correcta. Esperando eventos del Gateway.");

        if (String(env.MATADOR_REGISTER_PING || "").trim().toLowerCase() === "true") {
            logger.warn("[BIXIE][MATADOR] MATADOR_REGISTER_PING ya no se utiliza: el catálogo completo se sincroniza desde Discord.");
        }
        return client.bot;
    }

    async function registerDiscordCommands(discordClient) {
        // Discord remains the source of shared Bixie media, including interaction GIFs.
        if (discordClient) client.discordClient = discordClient;
        if (!syncCommands) {
            logger.info("[BIXIE][MATADOR] Sincronización automática de comandos desactivada por MATADOR_SYNC_COMMANDS=false.");
            return { skipped: true, count: commandRoutes.size };
        }
        if (!appId) {
            throw new Error("Falta MATADOR_APP_ID. No se puede registrar el catálogo completo de Matador.");
        }
        if (testServerId) {
            logger.warn("[BIXIE][MATADOR] MATADOR_TEST_SERVER_ID está definido: el catálogo se registra solo en el servidor de pruebas " +
                testServerId + ". Elimínalo de Altare para publicar comandos globales en todos los servidores donde esté instalada la app.");
        }

        const catalog = await loadMatadorCommandCatalog(discordClient, { sourceGuildId });
        if (!catalog.commands.length) {
            throw new Error("El catálogo de Discord está vacío; se conserva la lista actual de comandos de Matador.");
        }

        // Matador commands belong to the application, not to one server.
        // The API's optional ?server= scope is only for isolated test installs.
        // A single global PUT makes the commands available wherever the app is
        // installed and replaces the app catalogue exactly once.
        await client.registerCommands(catalog.commands, {
            appId,
            ...(testServerId ? { serverId: testServerId } : {})
        });
        const registrationResults = testServerId ? [testServerId] : ["global"];
        let clearedLegacyServerScopes = 0;
        if (!testServerId) {
            // Older Bixie versions could have registered a server-scoped test
            // catalogue. Those overrides can appear beside the new global
            // catalogue in Matador. Production uses one global catalogue, so
            // remove only Bixie's own application-level per-server overrides;
            // an explicit MATADOR_TEST_SERVER_ID keeps test scope untouched.
            const legacyScopeIds = new Set([
                ...matadorServersFromReady(client.readyData).map(matadorServerIdFrom),
                primaryMatadorServerId
            ].filter(Boolean));
            for (const serverId of legacyScopeIds) {
                try {
                    await client.registerCommands([], { appId, serverId });
                    clearedLegacyServerScopes += 1;
                } catch (error) {
                    logger.warn("[BIXIE][MATADOR] No se pudo limpiar el catálogo antiguo limitado al servidor " +
                        serverId + ": " + (error?.message || error));
                }
            }
            if (clearedLegacyServerScopes) {
                logger.info("[BIXIE][MATADOR] Catálogos antiguos limitados por servidor retirados: " +
                    clearedLegacyServerScopes + ". Se conserva el catálogo global.");
            }
        }
        const registrationErrors = [];
        commandCatalogByServer.clear();
        for (const server of matadorServersFromReady(client.readyData)) {
            const serverId = matadorServerIdFrom(server);
            if (serverId) commandCatalogByServer.set(serverId, catalog.commands.length);
        }
        const clearedGlobalCommands = 0;
        commandRoutes.clear();
        for (const [name, route] of catalog.routes) commandRoutes.set(name, route);
        coveredCommandCount = Number(catalog.availableCount) || catalog.commands.length;
        overflowCommandCount = Number(catalog.overflowCount) || 0;

        logger.info("[BIXIE][MATADOR] Catálogo global sincronizado: " + catalog.commands.length + "/100 comandos; " +
            (Number(catalog.directCount) || 0) + " comandos nativos directos para " + coveredCommandCount + " rutas de Bixie.");
        if (overflowCommandCount > 0) {
            logger.info("[BIXIE][MATADOR] " + overflowCommandCount + " rutas adicionales disponibles mediante /" + catalog.overflowCommandName + " con búsqueda.");
        }
        if (catalog.duplicateCount > 0) {
            logger.info("[BIXIE][MATADOR] Se consolidaron " + catalog.duplicateCount + " definiciones duplicadas del catálogo de Discord.");
        }
        if (catalog.unsupportedContextCount > 0) {
            logger.warn("[BIXIE][MATADOR] Se omitieron " + catalog.unsupportedContextCount + " comandos de menú contextual: Matador aún no entrega un objetivo compatible para esas acciones.");
        }
        if (clearedGlobalCommands > 0) {
            logger.info("[BIXIE][MATADOR] Se retiraron " + clearedGlobalCommands + " comandos globales antiguos para evitar duplicados.");
        }
        return {
            count: catalog.commands.length,
            routes: commandRoutes.size,
            covered: coveredCommandCount,
            direct: Number(catalog.directCount) || 0,
            overflow: overflowCommandCount,
            scope: testServerId ? "server" : "global",
            serverIds: registrationResults,
            failedServerIds: registrationErrors,
            serverId: primaryMatadorServerId,
            clearedGlobalCommands,
            clearedLegacyServerScopes
        };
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

        // The source of truth is Bixie's official Discord server and the only
        // Matador server whose structure Bixie provisions automatically is
        // Bixie's own official Matador server. Other Matador servers use the
        // same global commands, but keep their own roles/channels and are
        // configured by their administrators with those commands.
        const targetId = primaryMatadorServerId;
        const readyServerIds = new Set(matadorServersFromReady(client.readyData).map(matadorServerIdFrom).filter(Boolean));
        if (!readyServerIds.has(targetId)) {
            lastStructureSync = new Date().toISOString();
            const readyIds = [...readyServerIds];
            const noServersInReady = readyIds.length === 0;
            const readyServerSource = client.readyData?.servers;
            const readyServerShape = Array.isArray(readyServerSource) ? "array"
                : readyServerSource instanceof Map ? "map"
                : readyServerSource && typeof readyServerSource === "object" ? "object"
                : "missing";
            const readyDataKeys = client.readyData && typeof client.readyData === "object"
                ? Object.keys(client.readyData).slice(0, 40)
                : [];
            structureSyncSummary = {
                serverCount: 0,
                servers: [],
                primary: null,
                skipped: true,
                reason: noServersInReady
                    ? "Matador READY did not include a server list; the target cannot be verified safely."
                    : "The configured official Matador server is not present in the current READY snapshot.",
                targetServerId: targetId,
                readyServerIds: readyIds,
                readyServerShape,
                readyDataKeys
            };
            logger.warn("[BIXIE][MATADOR] No se sincronizó la estructura del servidor oficial. ID configurado: " + targetId +
                ". IDs visibles en READY: " + (readyIds.join(", ") || "(ninguno)") +
                ". Forma de READY: " + readyServerShape + ". Campos superiores: " + (readyDataKeys.join(", ") || "(ninguno)") +
                ". Comprueba que la aplicación esté instalada en ese servidor y que MATADOR_SERVER_ID sea el ID del servidor, no el código del enlace.");
            return structureSyncSummary;
        }

        const result = await syncMatadorServerStructure({
            discordClient,
            matadorClient: client,
            sourceGuildId,
            matadorServerId: targetId,
            logger,
            permissionMap: env.MATADOR_PERMISSION_MAP ||
                serverFromReady(client.readyData, targetId)?.permission_map ||
                serverFromReady(client.readyData, targetId)?.permissionMap ||
                serverFromReady(client.readyData, targetId)?.permissions_map ||
                client.readyData?.permission_map ||
                client.readyData?.permissionMap ||
                client.readyData?.permissions_map ||
                client.bot?.permission_map ||
                null,
            deduplicate: String(env.MATADOR_DEDUPLICATE ?? "true").trim().toLowerCase() !== "false"
        });

        discordChannelToMatador.clear();
        for (const [sourceId, targetChannelId] of result.publicChannelMappings || []) {
            discordChannelToMatador.set(String(sourceId), String(targetChannelId));
        }

        lastStructureSync = result.syncedAt || new Date().toISOString();
        structureSyncSummary = {
            serverCount: 1,
            targetServerId: targetId,
            sourceGuildId,
            servers: [{
                serverId: targetId,
                sourceGuildId,
                sourceRoles: result.sourceRoles,
                createdRoles: result.createdRoles,
                updatedRoles: result.updatedRoles,
                createdChannels: result.createdChannels,
                updatedChannels: result.updatedChannels,
                appliedRoleOverwrites: result.appliedRoleOverwrites,
                privateChannelCount: result.privateChannelCount,
                restrictedChannelsSkipped: result.restrictedChannelsSkipped,
                duplicatesFound: result.duplicatesFound,
                duplicatesRemoved: result.duplicatesRemoved,
                warnings: result.warnings
            }],
            primary: { ...result, channelMappings: undefined, publicChannelMappings: undefined }
        };

        if (result.privateChannelCount > 0 && !result.permissionMapConfigured) {
            logger.warn("[BIXIE][MATADOR] No se trasladaron los permisos de " + result.privateChannelCount +
                " canales privados: falta MATADOR_PERMISSION_MAP o un permission_map válido de Matador. " +
                "Por seguridad, esos canales quedan pendientes y no se crean como públicos.");
        }
        logger.info("[BIXIE][MATADOR] Estructura del servidor oficial reconciliada: " +
            result.sourceRoles + " roles (" + result.createdRoles + " creados, " + result.updatedRoles + " actualizados), " +
            (result.sourceCategories + result.sourceChannels) + " canales/categorías (" +
            (result.createdCategories + result.createdChannels) + " creados, " +
            (result.updatedCategories + result.updatedChannels) + " actualizados), " +
            result.appliedRoleOverwrites + " permisos aplicados, " +
            result.duplicatesRemoved + " duplicados retirados, " +
            result.restrictedChannelsSkipped + " canales privados pendientes.");
        if (result.warnings?.length) {
            logger.warn("[BIXIE][MATADOR] La sincronización del servidor oficial terminó con " + result.warnings.length + " avisos.");
        }
        logger.info("[BIXIE][MATADOR] Los demás servidores Matador conservan su estructura propia y se administran mediante los comandos globales de Bixie.");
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

        const attachments = listFrom(message.attachments);
        const attachmentUrls = attachments.map(item => item?.url).filter(Boolean);
        const imageAttachments = attachments.filter(item =>
            String(item?.contentType || item?.content_type || "").startsWith("image/") ||
            /\.(?:gif|png|jpe?g|webp)(?:$|\?)/i.test(String(item?.name || item?.filename || ""))
        );
        const payload = toMatadorPayload({
            content: message.content || "",
            embeds: Array.isArray(message.embeds) ? message.embeds : [],
            components: Array.isArray(message.components) ? message.components : []
        }, { attachments });
        // Keep image/GIF attachments as real Matador cards as well as resolving
        // attachment:// references embedded in Discord cards.
        for (const attachment of imageAttachments.slice(0, 10)) {
            if (attachment?.url && !payload.cards?.some(card => card.image === attachment.url)) {
                payload.cards ||= [];
                if (payload.cards.length < 10) payload.cards.push({ image: attachment.url });
            }
        }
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
        const servers = matadorServersFromReady(ready);
        const serverStats = servers.map(item => {
            const id = String(item?.id || item?.server_id || "").trim();
            const channels = collectMatadorServerChannels(item);
            const categoryObjects = channels.filter(isMatadorCategory);
            const regularChannels = channels.filter(channel => !isMatadorCategory(channel));
            const members = listFrom(item?.members);
            const roles = listFrom(item?.roles);
            return {
                id,
                name: stripMatadorEmojis(item?.name || "Servidor Matador"),
                isHomeServer: id === primaryMatadorServerId,
                members: countFromServer(item, ["member_count", "memberCount", "members_count", "membersCount"], members.length),
                channels: regularChannels.length,
                categories: categoryObjects.length,
                roles: countFromServer(item, ["role_count", "roleCount", "roles_count", "rolesCount"], roles.length),
                privateChannels: regularChannels.filter(channel =>
                    listFrom(channel?.overwrites || channel?.permission_overwrites).length > 0
                ).length,
                commands: commandRoutes.size || commandCatalogByServer.get(id) || 0
            };
        });
        const homeStats = serverStats.find(item => item.isHomeServer) || null;
        const totals = serverStats.reduce((sum, item) => ({
            members: sum.members + item.members,
            channels: sum.channels + item.channels,
            categories: sum.categories + item.categories,
            roles: sum.roles + item.roles,
            privateChannels: sum.privateChannels + item.privateChannels
        }), { members: 0, channels: 0, categories: 0, roles: 0, privateChannels: 0 });
        const structureSyncStatus = Number(structureSyncSummary?.serverCount) > 0
            ? "synced"
            : "disabled";
        const homeServer = {
            id: primaryMatadorServerId,
            name: homeStats?.name || "Servidor oficial de Bixie",
            present: Boolean(homeStats),
            stats: homeStats
        };
        return {
            enabled: true,
            connected: Boolean(ready),
            status: ready ? "online" : "offline",
            botName: stripMatadorEmojis(client.bot?.name || client.bot?.username || "Bixie"),
            latencyMs: Number.isFinite(Number(client.lastLatencyMs)) ? Math.max(0, Math.round(Number(client.lastLatencyMs))) : null,
            uptimeSeconds: startedAt ? Math.max(0, Math.floor((Date.now() - startedAt) / 1000)) : 0,
            guildCount: servers.length,
            memberCount: totals.members,
            serverId: primaryMatadorServerId,
            serverName: homeStats?.name || (homeStats ? "Servidor oficial de Bixie" : "Servidor oficial no conectado"),
            homeServer,
            guildCount: servers.length,
            serverCount: servers.length,
            members: totals.members,
            channels: totals.channels,
            categories: totals.categories,
            roles: totals.roles,
            privateChannels: totals.privateChannels,
            servers: serverStats,
            commands: commandRoutes.size,
            coveredCommands: coveredCommandCount || commandRoutes.size,
            overflowCommands: overflowCommandCount,
            commandScope: testServerId ? "server" : "global",
            mirroredMessages: mirroredMessageCount,
            lastStructureSync,
            structureSync: structureSyncSummary,
            structureSyncStatus,
            structureSyncMessage: structureSyncStatus === "synced"
                ? "La estructura se modificó mediante una operación explícita."
                : "La sincronización automática de estructura está desactivada; Bixie no modifica roles, canales ni permisos al iniciar."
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
