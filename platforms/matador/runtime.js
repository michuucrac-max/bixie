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
    onMessageCreate = null,
    onMemberEvent = null
} = {}) {
    const token = String(env.MATADOR_TOKEN || "").trim();
    if (!token) return null;

    const appId = String(env.MATADOR_APP_ID || "").trim();
    // MATADOR_SERVER_ID identifies Bixie home server only; it is not a server allowlist.
    const primaryMatadorServerId = String(env.MATADOR_SERVER_ID || "130869014535602177").trim();
    if (primaryMatadorServerId.startsWith("https://") || primaryMatadorServerId.startsWith("http://")) {
        logger.warn("[BIXIE][MATADOR] MATADOR_SERVER_ID appears to contain a link rather than a server ID. Copy the server ID; the invite link is only used to install the app.");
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
        const botId = ready?.user?.id || ready?.bot?.id || client.bot?.id || "available";
        const servers = matadorServersFromReady(ready);
        const keys = ready && typeof ready === "object" ? Object.keys(ready).slice(0, 30) : [];
        logger.info("[BIXIE][MATADOR] READY snapshot received:", {
            botId: String(botId),
            serverCount: servers.length,
            serverCollectionType: Array.isArray(ready?.servers) ? "array"
                : ready?.servers instanceof Map ? "map"
                    : ready?.servers && typeof ready.servers === "object" ? "object" : "missing",
            readyPayloadKeys: keys
        });
        if (!servers.length) {
            logger.warn("[BIXIE][MATADOR] READY arrived without a readable server collection. The status page will show the snapshot fields for diagnosis.");
        }
    });

    client.on("gatewayClose", ({ code }) => {
        logger.warn("[BIXIE][MATADOR] Gateway disconnected (code " + code + ").");
    });

    client.on("reconnecting", ({ attempt, delay }) => {
        logger.warn("[BIXIE][MATADOR] Reconnecting " + attempt + " in " + delay + " ms.");
    });

    client.on("gatewayError", error => {
        logger.error("[BIXIE][MATADOR] Error del Gateway:", error?.message || "Error unknown.");
    });

    client.on("gatewayWarning", message => {
        logger.warn("[BIXIE][MATADOR] Aviso del Gateway:", message);
    });

    client.on("resourceCacheUpdate", update => {
        logger.info(
            "[BIXIE][MATADOR][CACHE] Recurso actualizado:",
            String(update?.kind || "recurso"),
            String(update?.action || "cambio"),
            "server=" + String(update?.serverId || "unknown"),
            "recurso=" + String(update?.resourceId || "unknown"),
            "origen=" + String(update?.source || "gateway")
        );
    });

    client.on("resourceCacheWarning", warning => {
        logger.warn("[BIXIE][MATADOR][CACHE] Could not apply a structure event:",
            String(warning?.type || "evento"),
            String(warning?.reason || "datos incompletos"),
            "server=" + String(warning?.serverId || "not supplied"),
            "recurso=" + String(warning?.kind || "unknown")
        );
    });

    // These member events and payload fields are documented by Matador's
    // Bot/Core Gateway contract. The adapter updates its per-server snapshot
    // before emitting memberCacheUpdate, so leave events retain the old member.
    client.on("memberCacheUpdate", async update => {
        if (typeof onMemberEvent !== "function") return;
        try {
            await onMemberEvent(update, client, logger);
        } catch (error) {
            logger.error("[BIXIE][MATADOR][COMMUNITY] Member event handler failed:", error?.stack || error?.message || error);
        }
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
                logger.error("[BIXIE][MATADOR] Could not return command suggestions:", error?.message || error);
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
                        content: "Bixie could not complete that action. The error has been logged."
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
            logger.warn("[BIXIE][MATADOR] Received an interaction without a command name; it cannot be dispatched:", {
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
                    content: "Pong. Bixie is connected to Matador."
                });
            } catch (error) {
                logger.error("[BIXIE][MATADOR] Could not reply to /ping:", error?.message || error);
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
                logger.info("[BIXIE][MATADOR] Handled the legacy /dashboard command through the current /tools route.");
            }
        }
        if (!route) {
            logger.warn("[BIXIE][MATADOR] Received a command without a registered route:", name);
            try {
                const credentials = getInteractionCredentials(interaction);
                await client.replyInteraction(credentials.id, credentials.token, {
                    content: "This command is not registered yet. Restart Bixie to refresh the catalogue."
                });
            } catch (error) {
                logger.error("[BIXIE][MATADOR] Could not reply to the unregistered command:", error?.message || error);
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
                    content: "Bixie could not complete this command. The error has been logged."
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
        logger.info("[BIXIE][MATADOR] HTTP authentication succeeded. Waiting for Gateway events.");

        if (String(env.MATADOR_REGISTER_PING || "").trim().toLowerCase() === "true") {
            logger.warn("[BIXIE][MATADOR] MATADOR_REGISTER_PING is obsolete. The Matador command manifest is the catalogue source.");
        }
        return client.bot;
    }

    async function registerMatadorCommands(discordClient) {
        // Discord remains the source of shared Bixie media, including interaction GIFs.
        if (discordClient) client.discordClient = discordClient;
        if (!syncCommands) {
            logger.info("[BIXIE][MATADOR] Automatic command synchronisation is disabled by MATADOR_SYNC_COMMANDS=false.");
            return { skipped: true, count: commandRoutes.size };
        }
        if (!appId) {
            throw new Error("MATADOR_APP_ID is missing. The complete Matador command catalogue cannot be registered.");
        }
        if (testServerId) {
            logger.warn("[BIXIE][MATADOR] MATADOR_TEST_SERVER_ID is set. The catalogue will be registered only in test server " +
                testServerId + ". Remove it from Altare to publish commands globally to every server where the app is installed.");
        }

        const catalog = await loadMatadorCommandCatalog();
        if (!catalog.commands.length) {
            throw new Error("The native Matador command catalogue is empty. No registrations were changed.");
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
                    logger.warn("[BIXIE][MATADOR] Could not clear the old server-scoped catalogue for server " +
                        serverId + ": " + (error?.message || error));
                }
            }
            if (clearedLegacyServerScopes) {
                logger.info("[BIXIE][MATADOR] Removed legacy server-scoped catalogues: " +
                    clearedLegacyServerScopes + ". The global catalogue remains in place.");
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

        logger.info("[BIXIE][MATADOR] Global catalogue synchronised: " + catalog.commands.length + "/100 comandos; " +
            (Number(catalog.directCount) || 0) + " native commands covering " + coveredCommandCount + " Bixie routes.");
        if (overflowCommandCount > 0) {
            logger.info("[BIXIE][MATADOR] " + overflowCommandCount + " additional routes are available through /" + catalog.overflowCommandName + " with search.");
        }
        if (catalog.duplicateCount > 0) {
            logger.info("[BIXIE][MATADOR] Consolidated " + catalog.duplicateCount + " duplicate definitions from the Matador command sources.");
        }
        if (catalog.unsupportedContextCount > 0) {
            logger.warn("[BIXIE][MATADOR] Skipped " + catalog.unsupportedContextCount + " context-menu commands: Matador does not yet provide a compatible target for those actions.");
        }
        if (clearedGlobalCommands > 0) {
            logger.info("[BIXIE][MATADOR] Removed " + clearedGlobalCommands + " old global commands to prevent duplicates.");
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
                reject(new Error("Matador did not send READY within the permitted time."));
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
            logger.warn("[BIXIE][MATADOR] The official server structure was not synchronised. Configured ID: " + targetId +
                ". IDs visibles in READY: " + (readyIds.join(", ") || "(ninguno)") +
                ". Forma de READY: " + readyServerShape + ". Campos superiores: " + (readyDataKeys.join(", ") || "(ninguno)") +
                ". Check that the application is installed in that server and that MATADOR_SERVER_ID contains the server ID, not an invite code.");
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
                " private channels: MATADOR_PERMISSION_MAP or a valid Matador permission_map is missing. " +
                "For safety, those channels remain pending and are not created as public channels.");
        }
        logger.info("[BIXIE][MATADOR] Official server structure reconciled: " +
            result.sourceRoles + " roles (" + result.createdRoles + " creados, " + result.updatedRoles + " actualizados), " +
            (result.sourceCategories + result.sourceChannels) + " channels/categories (" +
            (result.createdCategories + result.createdChannels) + " creados, " +
            (result.updatedCategories + result.updatedChannels) + " actualizados), " +
            result.appliedRoleOverwrites + " permisos aplicados, " +
            result.duplicatesRemoved + " duplicados retirados, " +
            result.restrictedChannelsSkipped + " canales privados pendientes.");
        if (result.warnings?.length) {
            logger.warn("[BIXIE][MATADOR] Official server synchronisation finished with " + result.warnings.length + " warnings.");
        }
        logger.info("[BIXIE][MATADOR] Other Matador servers keep their own structure and are managed through Bixie's global commands.");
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
        const gateway = client.getGatewayStatus?.() || {
            connected: false,
            ready: Boolean(ready),
            serverCount: matadorServersFromReady(ready).length,
            serverCollectionType: "unknown",
            readyPayloadKeys: ready && typeof ready === "object" ? Object.keys(ready).slice(0, 30) : []
        };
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
                name: stripMatadorEmojis(item?.name || "Matador server"),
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
            name: homeStats?.name || "Bixie's official server",
            present: Boolean(homeStats),
            stats: homeStats
        };
        const connected = Boolean(gateway.connected && gateway.ready);
        const connectionStage = !gateway.connected ? "gateway-disconnected"
            : !gateway.ready ? "awaiting-ready"
                : servers.length ? "ready" : "ready-without-servers";
        return {
            enabled: true,
            connected,
            gatewayConnected: Boolean(gateway.connected),
            gatewayReady: Boolean(gateway.ready),
            connectionStage,
            status: connected ? "online" : gateway.connected ? "waiting-ready" : "offline",
            gatewayOpenedAt: gateway.openedAt || null,
            gatewayReadyAt: gateway.readyAt || null,
            lastGatewayEventType: gateway.lastEventType || null,
            lastGatewayWarning: gateway.lastWarning || null,
            lastGatewayError: gateway.lastError || null,
            lastGatewayClose: gateway.lastClose || null,
            readyServerCount: servers.length,
            readyServerCollectionType: gateway.serverCollectionType || "missing",
            readyPayloadKeys: Array.isArray(gateway.readyPayloadKeys) ? gateway.readyPayloadKeys : [],
            botName: stripMatadorEmojis(client.bot?.name || client.bot?.username || "Bixie"),
            latencyMs: Number.isFinite(Number(client.lastLatencyMs)) ? Math.max(0, Math.round(Number(client.lastLatencyMs))) : null,
            uptimeSeconds: startedAt ? Math.max(0, Math.floor((Date.now() - startedAt) / 1000)) : 0,
            guildCount: servers.length,
            memberCount: totals.members,
            serverId: primaryMatadorServerId,
            serverName: homeStats?.name || (homeStats ? "Bixie's official server" : "Official server not connected"),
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
                ? "The structure was changed by an explicit operation."
                : "Automatic structure synchronisation is disabled. Bixie does not change roles, channels or permissions at startup."
        };
    }

    return Object.freeze({
        client,
        start,
        registerMatadorCommands,
        registerDiscordCommands: registerMatadorCommands,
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
