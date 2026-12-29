import "../../buttonStyle.js";
import { installBixieDeferredReplyFeedback, buildBixieEmbed, BIXIE_COLORS } from "../../bixiePresentation.js";
import "dotenv/config";

import { getMatadorRuntime } from "../matador/state.js";

// =========================================================
// BIXIE · DISCORD PLATFORM ENTRY POINT
// Bootstrap, Discord events, command dispatch and web mount.
// =========================================================

import {
    Client,
    GatewayIntentBits,
    ActivityType,
    Events,
    Partials,
    ChannelType,
    PermissionFlagsBits,
    MessageFlags,
    EmbedBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle
} from "discord.js";

import express from "express";
import { normalizeSpanishCommandInteraction, normalizePrefixCommandName, normalizePrefixArguments } from "../../spanishCommands.js";
import { mountWebPortal, recordServerBump, recordServerMetric, recordServerRegistration, recordWebsiteVisit, flushWebMetrics } from "../../web/portal.js";

import { closeDatabase } from "../../database.js";
import { initializeCommandStats, recordCommandExecution, flushCommandStats } from "../../commandStats.js";
import { flushSocialStorage, refreshSocialStorage } from "../../socialFeatures.js";
import { flushLogicStorage } from "../../logic.js";
import { initializeEmbedStorage, flushEmbedStorage } from "../../embedStorage.js";
import { flushEngagementStorage } from "../../engagementFeatures.js";
import { flushCommunityStorage } from "../../communityFeatures.js";
import { initializeDatabase, isDatabaseReady, getStoredJson, setStoredJson, deleteStoredJson, recoverDeferredDiscordStoredJson, importLegacyJsonFilesToDiscord, isPostgresReady } from "../../database.js";
import { loadPrefixConfig, getGuildPrefix, handlePrefixSlash } from "../../prefixConfig.js";
import { handleSocialInteraction } from "../../socialFeatures.js";
import { handleAvatarCommand, handleAvatarPrefix } from "../../avatarFeatures.js";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

import {
    handleCommand,
    handleSlashCommand,
    handleButton,
    initializeProfiles,
    grantMessageXp,
    grantVoiceXp,
    setRankupCallback,
    setXpSystemEnabledCallback,
    clearAfkStatus,
    getAfkStatus,
    buildAfkEmbed,
    handleEmbedModalSubmit,
    openEmbedBuilderFromDashboard,
    recordExternalInteraction,
    stopLogicBackgroundTasks
} from "../../logic.js";

import { handleEconomyPrefix, handleEconomySlash, handleEconomyComponent, handleEconomyDashboardInteraction, initializeEconomyStorage, initializeEconomyVisualAssets, startEconomyEvents, stopEconomyEvents } from "../../economyFeatures.js";
import { birthdaySlashCommands, handleBirthdaySlash, handleBirthdayInteraction, initializeBirthdayStorage, startBirthdayEvents, stopBirthdayEvents, flushBirthdayStorage } from "../../birthdayFeatures.js";
import { handleTtsMessage, handleTtsPrefix, handleTtsSlash, handleTtsInteraction, ttsSlashCommands, initializeTts, stopTts } from "../../ttsFeatures.js";
import { handleTemporaryVoiceSlash, handleTemporaryVoiceInteraction, handleTemporaryVoiceStateUpdate, initializeTemporaryVoiceStorage } from "../../temporaryVoiceFeatures.js";
import { handleChannelCreatorInteraction } from "../../channelCreatorFeatures.js";
import { handleBabelTowerSlash, handleBabelTowerInteraction, initializeBabelTowerStorage } from "../../babelTowerFeatures.js";
import { handleScheduledRoleSlash, initializeScheduledRoleStorage, stopScheduledRoleEvents } from "../../scheduledRoleFeatures.js";
import { handleRaceSlash, handleRacePrefix, handleRaceInteraction, initializeRaceStorage } from "../../raceFeatures.js";
import { communityAutomationSlashCommands, handleCommunityAutomationSlash, handleCommunityAutomationMessage, initializeCommunityAutomationStorage } from "../../communityAutomationFeatures.js";

import {
    registerDashboard,
    isSlashCommandEnabled,
    getBumpReminderStatus,
    startCommunityFeatures,
    cleanupDiscordPublications,
    handleCommunityMessage,
    handleBumpMessage,
    handleDashboardInteraction,
    isDashboardEntryCommand,
    handleAutoReactInteraction,
    handleVerificationInteraction,
    handleGuildMemberAdd,
    handleGuildMemberRemove,
    handleGuildMemberUpdate,
    handleRoleNicknameUserUpdate,
    sendRankupMessage,
    isRankupEnabled,
    handleInteractionRoleReaction,
    createDashboardSavedEmbed,
    handleAutoModerationAction,
    stopCommunityFeatures,
    initializeCommunityStorage,
} from "../../communityFeatures.js";
import { handleTicketsInteraction, initializeTicketStorage, flushTicketStorage } from "../../ticketFeatures.js";
import { handleEngagementDashboardInteraction, initializeEngagementStorage } from "../../engagementFeatures.js";
import { startEngagementTracking, handleEngagementInteraction, handleEngagementMemberAdd, handleEngagementMemberRemove, recordEngagement } from "../../engagementFeatures.js";
import { handleModerationSlash, handleModerationComponent, openModerationPanel, initializeModerationStorage } from "../../moderationFeatures.js";
import { handleInteractionFeatureButton, handleInteractionLibraryMessage, handleInteractionCatalogText, handleInteractionPrefix, handleInteractionFeatures, interactionSlashCommands, initializeInteractionLibrary, backfillInteractionLibrary } from "../../interactionFeatures.js";
import { handleAutoModerationMessage, handleAutoModerationMemberAdd, handleAutoModerationBanChange, handleAutoModerationMemberRemove, handleAutoModerationMemberUpdate } from "../../automodFeatures.js";
import { handleServerToolsSlash, handleServerToolsPrefix, handleServerToolsMessage, hasActiveServerToolsTemplateSession, handleServerToolsMemberAdd, handleServerToolsMemberRemove, handleServerToolsMemberUpdate, handleServerToolsBanChange, initializeServerToolsStorage, startServerTools, stopServerTools, openServerToolsDashboardPanel, handleServerToolsDashboardInteraction } from "../../serverToolsFeatures.js";
import { initializeEmojiLibraryStorage, handleEmojiLibraryPrefix, getBixieSystemEmoji } from "../../emojiLibrary.js";
import { attachDiscordRestDiagnostics } from "../../discordRestDiagnostics.js";
// Multi-server community systems: anonymous messages, exact auto replies, museum and persistent roles.
import { handleMultiServerInteraction, handleMultiServerPrefix, handleMultiServerMessage, handleMultiServerMemberAdd, handleMultiServerMemberRemove, handleMuseumReactionAdd, handleMuseumReactionRemove, initializeMultiServerStorage } from "../../multiServerFeatures.js";
import { handleBotProfileSlash, handleBotProfileInteraction } from "../../botProfileFeatures.js";
import { handleBixieServerMemberAdd, refreshOfficialBixieStatusPanel } from "../../bixieServerSetup.js";
import { startDiscordStorageGuard } from "../../discordStorageGuard.js";
import { configureDiscordJsonStorage, getDiscordJsonStorageStatus, readDiscordStoredJson } from "../../discordJsonStorage.js";
import { handleInteractiveButtons, initializeInteractiveButtons, openInteractiveButtonManager, flushInteractiveButtonStorage } from "../../interactiveButtons.js";
import { runBixieMessageVisualMigration } from "../../bixieMessageVisualMigration.js";
import { applyGlobalBixieBranding } from "../../bixieBranding.js";
import { translateBixiePayload } from "../../bixieCopy.js";
import { runTasksWithDeadline, closeHttpServerWithin } from "../../shutdownUtils.js";


// =========================================================
// 🔐 VARIABLES DE ENTORNO
// =========================================================

const TOKEN = process.env.TOKEN;
const PORT = Number(process.env.PORT || process.env.SERVER_PORT) || 25263;
const OWNER_ID = process.env.OWNER_ID;
const BUILD_MARKER = "bixie-web-startup-isolation-flat-ui-0.59.7-2026-12-29";
const BIXIE_ADAPTED_MESSAGES = new WeakSet();
const BIXIE_ADAPTED_CHANNELS = new WeakSet();
const BIXIE_ADAPTED_MESSAGE_MANAGERS = new WeakSet();
const BIXIE_ADAPTED_CHANNEL_MANAGERS = new WeakSet();
const BIXIE_ADAPTED_RESPONSE_MANAGERS = new WeakSet();
const BIXIE_ADAPTED_GUILDS = new WeakSet();
const BIXIE_ADAPTED_CLIENTS = new WeakSet();
const BIXIE_ADAPTED_USERS = new WeakSet();

// Translate exact Bixie-owned response strings at the Discord boundary. This
// leaves administrator templates, member posts and other custom content alone.
function installBixieEnglishResponseAdapter(target, methods) {
    if (!target || typeof target !== "object") return;
    for (const method of methods) {
        const original = target[method];
        if (typeof original !== "function" || original.__bixieEnglishAdapter === true) continue;
        const wrapped = function (...args) {
            if (args.length && args[0] !== undefined) args[0] = translateBixiePayload(args[0]);
            return original.apply(this, args);
        };
        Object.defineProperty(wrapped, "__bixieEnglishAdapter", { value: true });
        target[method] = wrapped;
    }
}

function installBixieEnglishMessageAdapter(message) {
    if (!message || typeof message !== "object" || BIXIE_ADAPTED_MESSAGES.has(message)) return;
    BIXIE_ADAPTED_MESSAGES.add(message);
    installBixieEnglishResponseAdapter(message, ["reply", "edit"]);
    // Do not follow message.channel here: channel.messages.cache contains this
    // same message, so traversing back to the channel creates an endless cycle.
}

function installBixieEnglishMessageCollection(collection) {
    if (!collection || typeof collection.values !== "function") return;
    for (const message of collection.values()) installBixieEnglishMessageAdapter(message);
}

function installBixieEnglishMessageManager(manager) {
    if (!manager || typeof manager !== "object" || BIXIE_ADAPTED_MESSAGE_MANAGERS.has(manager)) return;
    BIXIE_ADAPTED_MESSAGE_MANAGERS.add(manager);
    installBixieEnglishMessageCollection(manager.cache);
    const originalFetch = manager.fetch;
    if (typeof originalFetch !== "function" || originalFetch.__bixieEnglishFetchAdapter === true) return;
    const wrappedFetch = async function (...args) {
        const result = await originalFetch.apply(this, args);
        if (result && typeof result.reply === "function") installBixieEnglishMessageAdapter(result);
        else installBixieEnglishMessageCollection(result);
        return result;
    };
    Object.defineProperty(wrappedFetch, "__bixieEnglishFetchAdapter", { value: true });
    manager.fetch = wrappedFetch;
}

function installBixieEnglishChannelAdapter(channel) {
    if (!channel || typeof channel !== "object" || BIXIE_ADAPTED_CHANNELS.has(channel)) return;
    BIXIE_ADAPTED_CHANNELS.add(channel);
    installBixieEnglishResponseAdapter(channel, ["send"]);
    installBixieEnglishMessageManager(channel.messages);
}

function installBixieEnglishChannelCollection(collection) {
    if (!collection || typeof collection.values !== "function") return;
    for (const channel of collection.values()) installBixieEnglishChannelAdapter(channel);
}

function installBixieEnglishChannelManager(manager) {
    if (!manager || typeof manager !== "object" || BIXIE_ADAPTED_CHANNEL_MANAGERS.has(manager)) return;
    BIXIE_ADAPTED_CHANNEL_MANAGERS.add(manager);
    installBixieEnglishChannelCollection(manager.cache);
    for (const method of ["fetch", "create"]) {
        const original = manager[method];
        if (typeof original !== "function" || original.__bixieEnglishChannelAdapter === true) continue;
        const wrapped = async function (...args) {
            const result = await original.apply(this, args);
            if (result && typeof result.send === "function") installBixieEnglishChannelAdapter(result);
            else installBixieEnglishChannelCollection(result);
            return result;
        };
        Object.defineProperty(wrapped, "__bixieEnglishChannelAdapter", { value: true });
        manager[method] = wrapped;
    }
}

function installBixieEnglishResponseManager(manager, methods, adapt) {
    if (!manager || typeof manager !== "object" || BIXIE_ADAPTED_RESPONSE_MANAGERS.has(manager)) return;
    BIXIE_ADAPTED_RESPONSE_MANAGERS.add(manager);
    if (manager.cache) {
        if (typeof manager.cache.values === "function") {
            for (const item of manager.cache.values()) adapt(item);
        } else adapt(manager.cache);
    }
    for (const method of methods) {
        const original = manager[method];
        if (typeof original !== "function" || original.__bixieEnglishManagerAdapter === true) continue;
        const wrapped = async function (...args) {
            const result = await original.apply(this, args);
            if (result && typeof result.values === "function") {
                for (const item of result.values()) adapt(item);
            } else adapt(result);
            return result;
        };
        Object.defineProperty(wrapped, "__bixieEnglishManagerAdapter", { value: true });
        manager[method] = wrapped;
    }
}

function installBixieEnglishGuildAdapter(guild) {
    if (!guild || typeof guild !== "object" || BIXIE_ADAPTED_GUILDS.has(guild)) return;
    BIXIE_ADAPTED_GUILDS.add(guild);
    installBixieEnglishChannelManager(guild.channels);
    installBixieEnglishChannelCollection(guild.channels?.cache);
    installBixieEnglishResponseManager(guild.members, ["fetch"], installBixieEnglishUserAdapter);
}

function installBixieEnglishClientAdapter(discordClient) {
    if (!discordClient || typeof discordClient !== "object" || BIXIE_ADAPTED_CLIENTS.has(discordClient)) return;
    BIXIE_ADAPTED_CLIENTS.add(discordClient);
    installBixieEnglishChannelManager(discordClient.channels);
    installBixieEnglishResponseManager(discordClient.users, ["fetch"], installBixieEnglishUserAdapter);
    for (const guild of discordClient.guilds?.cache?.values?.() || []) {
        installBixieEnglishGuildAdapter(guild);
    }
}

function installBixieEnglishUserAdapter(userOrMember) {
    if (!userOrMember || typeof userOrMember !== "object" || BIXIE_ADAPTED_USERS.has(userOrMember)) return;
    BIXIE_ADAPTED_USERS.add(userOrMember);
    installBixieEnglishResponseAdapter(userOrMember, ["send"]);
    if (userOrMember.user && typeof userOrMember.user === "object") {
        installBixieEnglishResponseAdapter(userOrMember.user, ["send"]);
    }
}

const GLOBAL_INTERACTION_COMMAND_NAMES = new Set([...interactionSlashCommands, ...ttsSlashCommands].map(command => String(command.name).toLowerCase()).concat("afk-embed"));
const GIF_TOKEN = process.env.GIF_TOKEN;
const BIXIE_IMAGE_CHANNEL_ID = String(process.env.BIXIE_IMAGE_CHANNEL_ID || "1579210470450143403").trim();
let voiceXpInterval = null;
let statusRotationInterval = null;
let officialBixieStatusInterval = null;


// =========================================================
// ❌ COMPROBACIÓN DEL TOKEN
// =========================================================

if (!TOKEN) {
    // The public website must remain available even when Discord credentials
    // are temporarily missing. Discord-only features stay in a degraded state.
    console.error("[BIXIE][DISCORD] TOKEN is missing. Discord login is disabled; the public website will remain available.");
}


// =========================================================
// 📁 RUTAS DEL PROYECTO
// =========================================================

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.resolve(path.dirname(__filename), "../..");


// =========================================================
// 📊 STATUS.JSON
// =========================================================

const STATUS_PATH = path.join(__dirname, "status.json");

async function loadStatus() {
    try {
        if (!fs.existsSync(STATUS_PATH)) {
            console.warn("[BIXIE] No existe status.json.");
            return { version: 14, language: "es", interval: 30000, statuses: [] };
        }
        const data = JSON.parse(fs.readFileSync(STATUS_PATH, "utf8"));
        if (!Array.isArray(data.statuses)) throw new Error("status.json no contiene una lista válida de estados.");
        const stored = isDatabaseReady() ? await getStoredJson("status.json", null) : null;
        if (stored && Number(stored.version) >= 14 && stored.language === "es" && Array.isArray(stored.statuses)) {
            return stored;
        }
        if (isDatabaseReady()) {
            await setStoredJson("status.json", data);
            console.log("[BIXIE][STATUS] Estados anteriores migrados al catálogo en español.");
        }
        return data;
    } catch (error) {
        console.error("[BIXIE] Error leyendo status.json:", error.message);
        return { version: 14, language: "es", interval: 30000, statuses: [] };
    }
}

console.info("[BIXIE][BOOT] Feature modules loaded; preparing the local status configuration.");
let statusConfig = await loadStatus();
console.info("[BIXIE][BOOT] Local status configuration loaded; building the HTTP application.");


// =========================================================
// 🔄 ROTACIÓN DE ESTADOS
// =========================================================

function startStatusRotation(client) {

    if (statusRotationInterval) clearInterval(statusRotationInterval);
    const statuses = Array.isArray(statusConfig.statuses) ? [...statusConfig.statuses] : [];

    if (!statuses.length) {
        console.warn(
            "[BIXIE] ⚠️ No hay estados configurados."
        );

        return;
    }

    let currentIndex = 0;

    let streamUrlWarningShown = false;
    function updateStatus() {
        if (!client?.isReady?.() || !client.user) return;
        const rawStatus = statuses[currentIndex];
        const status = typeof rawStatus === "string" ? { text: rawStatus, type: "Watching", status: "online" } : rawStatus;
        const guildCount = client.guilds.cache.size;
        const memberCount = client.guilds.cache.reduce((sum, guild) => sum + (guild.memberCount || 0), 0);
        const storageStatus = getDiscordJsonStorageStatus();
        const primaryStorageReady = storageStatus.primary ? storageStatus.ready : isPostgresReady();
        const runtimeReady = Boolean(client.isReady() && primaryStorageReady);
        const configuredText = String(status?.text || "")
            .replaceAll("{servers}", String(guildCount))
            .replaceAll("{members}", String(memberCount))
            .replaceAll("{users}", String(memberCount))
            .replaceAll("{uptime}", String(Math.floor(process.uptime() / 60)));
        const text = !client.isReady()
            ? "Bixie · iniciando conexión"
            : !primaryStorageReady
                ? "Bixie · sincronizando almacenamiento"
                : configuredText;
        const allowedStatuses = new Set(["online", "idle", "dnd", "invisible"]);
        const presenceStatus = !runtimeReady
            ? "idle"
            : allowedStatuses.has(String(status?.status || "").toLowerCase())
                ? String(status.status).toLowerCase()
                : "online";
        const activityType = status?.type ? (ActivityType[status.type] ?? ActivityType.Watching) : null;
        const activities = [];
        if (activityType === ActivityType.Streaming) {
            const configuredStreamUrl = String(status.url || process.env.BIXIE_STREAM_URL || "").trim();
            const supportedStreamUrl = /^https:\/\/(www\.)?(twitch\.tv|youtube\.com)\//i.test(configuredStreamUrl);
            if (supportedStreamUrl) {
                activities.push({ name: text || "Bixie · En directo", type: ActivityType.Streaming, url: configuredStreamUrl });
            } else {
                activities.push({ name: text || "Bixie", type: ActivityType.Listening });
                if (!streamUrlWarningShown) {
                    console.warn("[BIXIE][STATUS] La actividad Transmitiendo requiere BIXIE_STREAM_URL con un enlace compatible de Twitch o YouTube.");
                    streamUrlWarningShown = true;
                }
            }
        } else if (activityType === ActivityType.Custom && text) {
            // Discord muestra state como globo de texto; name se conserva por el esquema de Activity.
            activities.push({
                name: String(status?.name || "custom"),
                type: ActivityType.Custom,
                state: text
            });
        } else if (activityType !== null && text) {
            activities.push({ name: text, type: activityType });
        }
        try {
            client.user.setPresence({ status: presenceStatus, activities });
        } catch (error) {
            console.warn("[BIXIE][STATUS] No se pudo actualizar la presencia:", error.message);
            return;
        }
        currentIndex = (currentIndex + 1) % statuses.length;
    }

    // Mostrar el primer estado inmediatamente
    updateStatus();

    const interval =
        Number(statusConfig.interval) || 30000;

    statusRotationInterval = setInterval(updateStatus, interval);
}


// =========================================================
// 🤖 CLIENTE DE DISCORD
// =========================================================

const client = new Client({

    intents: [

        GatewayIntentBits.Guilds,

        GatewayIntentBits.GuildMembers,

        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.DirectMessages,
        GatewayIntentBits.GuildInvites,

        GatewayIntentBits.GuildVoiceStates,
        GatewayIntentBits.GuildModeration,
        // Discord-native AutoMod execution events.
        GatewayIntentBits.AutoModerationExecution,
        GatewayIntentBits.AutoModerationConfiguration,

        GatewayIntentBits.MessageContent,

        GatewayIntentBits.GuildMessageReactions

    ],
    partials: [Partials.Message, Partials.Channel, Partials.Reaction]

});

// Matador runs from its own platform entry point and exposes only the runtime
// service needed by the web portal and the legacy announcement mirror.

// Diagnóstico seguro de solicitudes REST, con foco en la ruta de emojis.
attachDiscordRestDiagnostics(client.rest);


// =========================================================
// 🌐 SERVIDOR EXPRESS
// =========================================================

const app = express();
app.set("trust proxy", 1);
app.use(express.json({ limit: "10mb" }));

// Count public HTML page views for the private developer dashboard (no IPs or personal identifiers stored).
app.use((req, _res, next) => {
    const acceptsHtml = Boolean(req.accepts("html"));
    const isPage = req.method === "GET" && acceptsHtml && !req.path.startsWith("/api/") && !/\.[a-z0-9]{2,8}$/i.test(req.path);
    if (isPage) recordWebsiteVisit(req.path).catch(error => console.error("[BIXIE][WEB-METRICS]", error.message));
    next();
});

// Bixie ya no ofrece creación, edición ni publicación de páginas web.
// Bloquea rutas antiguas, API, archivos del editor y dominios cortos que hubieran quedado configurados.
app.use((req, res, next) => {
    const requestPath = String(req.path || "").toLowerCase().replace(/\/+$/, "") || "/";
    const retiredPaths = new Set([
        "/builder", "/builder.html", "/builder.js", "/builder.css", "/builder-studio.js",
        "/builder-studio.css", "/builder-layout.js", "/builder-extensions.js"
    ]);
    const domain = String(process.env.BIXIE_SHORT_DOMAIN || "").trim().toLowerCase().replace(/^\.+|\.+$/g, "");
    const host = String(req.hostname || "").trim().toLowerCase();
    const retiredSubdomain = Boolean(domain && (host === domain || host.endsWith("." + domain)));
    const retiredRoute = retiredPaths.has(requestPath) ||
        requestPath.startsWith("/api/page-builder") ||
        (requestPath === "/api/public-sites" || requestPath.startsWith("/api/public-sites/")) ||
        requestPath === "/s" || requestPath.startsWith("/s/") ||
        requestPath === "/p" || requestPath.startsWith("/p/") ||
        retiredSubdomain;
    if (retiredRoute) {
        res.setHeader("Cache-Control", "no-store");
        return res.status(410).send("Bixie ya no ofrece el creador de páginas web. Consulta /help para descubrir las funciones disponibles.");
    }
    return next();
});

// Public website assets. Express serves public/index.html at /.
app.use(express.static(path.join(__dirname, "web", "public"), {
    etag: true,
    maxAge: "1h",
    setHeaders(res, filePath) {
        // HTML, CSS, JS and JSON must be revalidated so every page picks up fixes
        // immediately after a deployment. Images and other static media stay cached.
        const extension = path.extname(filePath).toLowerCase();
        if ([".html", ".css", ".js", ".json"].includes(extension)) {
            res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
            res.setHeader("Pragma", "no-cache");
            res.setHeader("Expires", "0");
        }
    }
}));

// Apply the same known Bixie copy catalogue to website API errors and status
// payloads. Exact known strings are translated; IDs, URLs and custom user data
// remain untouched by the payload translator's structural-field rules.
app.use((req, res, next) => {
    if (!String(req.path || "").startsWith("/api/")) return next();
    const originalJson = res.json;
    res.json = function (body) {
        return originalJson.call(this, translateBixiePayload(body));
    };
    const originalSend = res.send;
    res.send = function (body) {
        return originalSend.call(this, typeof body === "string"
            ? translateBixiePayload(body)
            : body);
    };
    return next();
});

mountWebPortal(app, client, { getStatus: () => getMatadorRuntime()?.getStatus?.() || { enabled: false, connected: false, status: "disabled" } });

// Public status exposes only service availability, never secrets or internal diagnostics.
let publicCommandsCache = [];
let publicCommandsCacheAt = 0;

async function getPublicCommands() {
    const now = Date.now();
    if (publicCommandsCache.length && now - publicCommandsCacheAt < 60_000) return publicCommandsCache;
    const commandsByName = new Map();
    const addCommands = collection => {
        for (const command of collection.values()) {
            const name = String(command.name || "").trim();
            if (!name) continue;
            commandsByName.set(name, {
                name: "/" + name,
                description: String(command.descriptionLocalizations?.es || command.description || "Comando de Bixie.")
            });
        }
    };
    const globalCommands = await client.application.commands.fetch();
    addCommands(globalCommands);
    // registerDashboard publica el mismo catálogo administrativo en cada servidor.
    // Basta consultar uno para incluir todos los comandos de servidor sin hacer una petición por guild.
    const sampleGuild = client.guilds.cache.first();
    if (sampleGuild) {
        try {
            addCommands(await sampleGuild.commands.fetch());
        } catch (error) {
            console.warn("[BIXIE][PUBLIC-COMMANDS] No se pudo consultar el catálogo administrativo:", error.message);
        }
    }
    publicCommandsCache = [...commandsByName.values()].sort((a, b) => a.name.localeCompare(b.name, "es"));
    publicCommandsCacheAt = now;
    return publicCommandsCache;
}

app.get("/api/public-status", async (req, res) => {
    const ready = client.isReady();
    const storageStatus = getDiscordJsonStorageStatus();
    const primaryStorageReady = storageStatus.primary ? storageStatus.ready : isPostgresReady();
    const online = ready && primaryStorageReady;
    const latencyMs = ready && Number.isFinite(client.ws.ping) ? Math.max(0, Math.round(client.ws.ping)) : null;
    const memberCount = ready
        ? client.guilds.cache.reduce((sum, guild) => sum + (Number(guild.memberCount) || 0), 0)
        : 0;
    let commands = [];
    if (ready) {
        try { commands = await getPublicCommands(); }
        catch (error) {
            console.error("[BIXIE][PUBLIC-COMMANDS] No se pudo cargar el catálogo:", error.message);
            commands = publicCommandsCache;
        }
    }
    const excludedCommand = String(req.query.exclude || "");
    const candidates = commands.filter(command => command.name !== excludedCommand);
    const featuredCommand = candidates.length ? candidates[Math.floor(Math.random() * candidates.length)] : (commands[0] || null);
    res.set("Cache-Control", "no-store, public");
    res.status(online ? 200 : 503).json({
        name: "Bixie",
        status: !ready ? "starting" : (primaryStorageReady ? "online" : "degraded"),
        version: JSON.parse(fs.readFileSync(path.join(__dirname, "package.json"), "utf8")).version,
        build: BUILD_MARKER,
        discordReady: ready,
        databaseReady: primaryStorageReady,
        primaryStorageReady,
        storageMode: storageStatus.mode,
        discordStorageReady: storageStatus.ready,
        postgresSecondaryReady: isPostgresReady(),
        pendingStorageDocuments: storageStatus.pendingDocuments,
        latencyMs,
        guildCount: ready ? client.guilds.cache.size : 0,
        memberCount,
        memberCountIsEstimate: true,
        uptimeSeconds: Math.floor(process.uptime()),
        avatarUrl: ready ? client.user.displayAvatarURL({ extension: client.user.avatar?.startsWith("a_") ? "gif" : "png", size: 256 }) : null,
        inviteUrl: ready ? `https://discord.com/oauth2/authorize?client_id=${client.user.id}&permissions=8796361722928&scope=bot%20applications.commands` : null,
        userInstallUrl: ready ? `https://discord.com/oauth2/authorize?client_id=${client.user.id}&integration_type=1&scope=applications.commands` : null,
        commandCount: commands.length,
        featuredCommand
    });
});

// Public release information drives the one-time update announcement in the website.
app.get("/api/public-release", (_req, res) => {
    try {
        const packageData = JSON.parse(fs.readFileSync(path.join(__dirname, "package.json"), "utf8"));
        const releases = JSON.parse(fs.readFileSync(path.join(__dirname, "release-notes.json"), "utf8"));
        const version = String(packageData.version || "0.0.0");
        const release = releases[version] || {};
        res.setHeader("Cache-Control", "no-store, public");
        res.json({
            version,
            title: String(release.title || "Bixie se ha actualizado"),
            description: String(release.description || "Hay mejoras nuevas disponibles en Bixie.")
        });
    } catch (error) {
        console.error("[BIXIE][RELEASE][PUBLIC]", error.message);
        res.status(503).json({ error: "Novedades no disponibles." });
    }
});

// The developer list is allowlisted in developers.json; visitors cannot self-assign badges.
app.get("/api/developers", async (_req, res) => {
    try {
        const configPath = path.join(__dirname, "developers.json");
        const config = JSON.parse(fs.readFileSync(configPath, "utf8"));
        const developers = await Promise.all((config.developers || []).map(async developer => {
            let name = "Desarrollador de Bixie";
            let avatar = null;
            if (client.isReady()) {
                try {
                    const user = await client.users.fetch(String(developer.id));
                    name = user.globalName || user.username;
                    avatar = user.displayAvatarURL({ extension: "png", size: 128 });
                } catch {
                    // Keep the verified entry visible even if Discord lookup is temporarily unavailable.
                }
            }
            return { name, avatar, badges: Array.isArray(developer.badges) ? developer.badges.filter(badge => ["verified","developer","security","bixie-worker"].includes(badge)) : ["verified","developer"] };
        }));
        res.set("Cache-Control", "public, max-age=300");
        res.json({ developers });
    } catch (error) {
        console.error("[BIXIE] Error cargando el equipo público:", error);
        res.status(500).json({ error: "No se pudo cargar el equipo." });
    }
});

// Liveness: always returns 200 while the HTTP process is responding.
app.get("/health", (_req, res) => {
    res.status(200).json({
        name: "Bixie",
        status: "alive",
        version: JSON.parse(fs.readFileSync(path.join(__dirname, "package.json"), "utf8")).version,
        build: BUILD_MARKER,
        discord: client.isReady() ? "connected" : "starting",
        database: isDatabaseReady() ? "discord-primary" : "starting",
        postgresSecondary: isPostgresReady() ? "connected" : "unavailable",
        uptime: Math.floor(process.uptime())
    });
});

// Readiness: use this endpoint when you need to verify Discord and PostgreSQL.
app.get("/ready", (_req, res) => {
    const discordReady = client.isReady();
    const databaseReady = isDatabaseReady();
    const postgresSecondary = isPostgresReady();
    const ready = discordReady && databaseReady;

    res.status(ready ? 200 : 503).json({
        name: "Bixie",
        status: ready ? "ready" : "starting",
        discord: discordReady,
        database: databaseReady,
        databaseBackend: "discord",
        postgresSecondary
    });
});

console.info(`[BIXIE][WEB] Binding HTTP listener on 0.0.0.0:${PORT}.`);
const httpServer = app.listen(PORT, "0.0.0.0", () => {
    const address = httpServer.address();
    const boundPort = address && typeof address === "object" ? address.port : PORT;
    console.info(`[BIXIE][WEB] Public website listening on 0.0.0.0:${boundPort}.`);
    console.info(`[BIXIE][WEB] Static root: ${path.join(__dirname, "web", "public")}`);
});
httpServer.on("error", error => {
    console.error(`[BIXIE][WEB] HTTP server could not listen on port ${PORT}:`, error?.stack || error?.message || error);
});


// =========================================================
// 🟢 BOT LISTO
// =========================================================

async function ensureBixieGuildRole(guild) {
    const botMember = guild?.members?.me || await guild?.members?.fetchMe?.().catch(() => null);
    if (!botMember) {
        console.warn("[BIXIE][GUILD-ROLE] No pude obtener el miembro de Bixie en " + (guild?.id || "servidor desconocido") + ".");
        return false;
    }
    if (!botMember.permissions.has(PermissionFlagsBits.ManageRoles)) {
        console.warn("[BIXIE][GUILD-ROLE] Falta Gestionar roles en " + guild.name + " (" + guild.id + "). Reautoriza Bixie con ese permiso para que pueda crear y asignarse su rol.");
        return false;
    }

    const roles = await guild.roles.fetch().catch(error => {
        console.warn("[BIXIE][GUILD-ROLE] No pude consultar los roles de " + guild.id + ":", error.message);
        return null;
    });
    if (!roles) return false;

    // Solo reutilizamos un rol Bixie sin permieres propios: no elevamos al bot
    // mediante un rol preexistente que alguien haya configurado con privilegios.
    let role = roles.find(item =>
        !item.managed &&
        String(item.name || "").toLocaleLowerCase("es") === "bixie" &&
        item.permissions?.bitfield === 0n
    ) || null;

    if (!role) {
        try {
            role = await guild.roles.create({
                name: "Bixie",
                colors: { primaryColor: 0xE8A8D8 },
                permissions: [],
                hoist: false,
                mentionable: false,
                reason: "Crear el rol identificador de Bixie al entrar al servidor"
            });
        } catch (error) {
            console.warn("[BIXIE][GUILD-ROLE] No pude crear el rol Bixie en " + guild.name + " (" + guild.id + "):", error.message);
            return false;
        }
    }

    if (role.managed || role.id === guild.id || role.comparePositionTo(botMember.roles.highest) >= 0) {
        console.warn("[BIXIE][GUILD-ROLE] El rol Bixie existe, pero está gestionado o no queda debajo del rol más alto del bot en " + guild.id + ". No cambié la jerarquía del servidor.");
        return false;
    }
    if (!botMember.roles.cache.has(role.id)) {
        try {
            await botMember.roles.add(role, "Asignar automáticamente el rol identificador de Bixie");
        } catch (error) {
            console.warn("[BIXIE][GUILD-ROLE] No pude asignar el rol Bixie en " + guild.id + ":", error.message);
            return false;
        }
    }
    return true;
}

// La configuración de servidores se realiza con comandos Slash independientes.

client.on(Events.GuildCreate, async guild => {
    installBixieEnglishGuildAdapter(guild);
    // Durante el arranque inicial, ClientReady recorrerá todos los servidores.
    // Este evento cubre las incorporaciones posteriores sin volver a sincronizar
    // los comandos globales ni modificar los otros servidores.
    if (!client.isReady()) return;
    try {
        await ensureBixieGuildRole(guild);
    } catch (error) {
        console.error("[BIXIE][GUILD-ROLE] Error preparando el rol de Bixie:", error);
    }
    try {
        await registerDashboard(client, { guildIds: [guild.id], syncGlobal: false });
    } catch (error) {
        console.error("[BIXIE][SLASH] Error publicando comandos administrativos en el servidor nuevo " + guild.id + ":", error);
    }
});

client.once(
    Events.ClientReady,
    async readyClient => { // Initialize Discord-primary JSON storage before starting feature services.
        installBixieEnglishClientAdapter(readyClient);
        // Discord is the authoritative JSON document store. PostgreSQL is retained
        // only as an optional compatibility cache and migration source.
        configureDiscordJsonStorage(readyClient);
        console.info("[BIXIE][DISCORD-DB] Estado del espejo runtime:", getDiscordJsonStorageStatus());

        // Read-only startup probe: prove that an existing encrypted JSON document
        // can be found, downloaded, authenticated, decrypted and parsed from Discord.
        // It deliberately does not write to PostgreSQL or modify Discord messages.
        try {
            const probe = await readDiscordStoredJson("interaction-links.json");
            if (probe.found) {
                const value = probe.value;
                const shape = Array.isArray(value)
                    ? `array(${value.length})`
                    : value && typeof value === "object"
                        ? `object(${Object.keys(value).length} keys)`
                        : typeof value;
                console.info("[BIXIE][DISCORD-DB][READ-CHECK] Lectura verificada desde #storage-backups:", {
                    key: "interaction-links.json",
                    messageId: probe.messageId,
                    shape
                });
            } else {
                console.warn("[BIXIE][DISCORD-DB][READ-CHECK] No se encontró interaction-links.json en #storage-backups.");
            }
        } catch (error) {
            console.error("[BIXIE][DISCORD-DB][READ-CHECK] Falló la lectura de interaction-links.json:", error.message);
        }

        await initializeDatabase();

        // Retire legacy web-adventure saves so the removed game leaves no active data behind.
        if (isDatabaseReady()) {
            for (const retiredKey of [
                "bixie-web-adventure-v1.json",
                "bixie-web-adventure-v2.json",
                "bixie-web-adventure-v3.json"
            ]) {
                try {
                    const removed = await deleteStoredJson(retiredKey);
                    if (removed) console.info("[BIXIE][CLEANUP] Datos del juego retirados:", retiredKey);
                } catch (error) {
                    console.warn("[BIXIE][CLEANUP] No se pudieron retirar datos antiguos:", retiredKey, error.message);
                }
            }
        }
        await applyGlobalBixieBranding(readyClient).catch(error =>
            console.warn("[BIXIE][BRANDING] No se pudo aplicar la identidad visual:", error?.message || error)
        );
        await importLegacyJsonFilesToDiscord().catch(error => {
            console.error("[BIXIE][DISCORD-DB] No se pudo completar la migración inicial de documentos:", error.message);
        });
        const deferredRecovery = await recoverDeferredDiscordStoredJson();
        if (deferredRecovery.queued) {
            console.info("[BIXIE][DISCORD-DB][RECOVERY] Resultado de la recuperación diferida:", deferredRecovery);
        }
        await startDiscordStorageGuard(readyClient).catch(error => console.error("[BIXIE][STORAGE-GUARD] No se pudo activar la protección:", error.message));
        await initializeEmbedStorage(readyClient).catch(error => console.error("[BIXIE][EMBEDS] No se pudo recuperar la biblioteca de plantillas:", error.message));
        await initializeCommandStats().catch(error => console.error("[BIXIE][COMMAND-STATS] No se pudieron cargar los contadores:", error.message));
        // Reload the status catalogue after Discord's primary documents are available.
        statusConfig = await loadStatus();
        await initializeRaceStorage().catch(error => console.error("[BIXIE][RACES] No se pudo inicializar el almacenamiento:", error.message));
        await initializeCommunityAutomationStorage().catch(error => console.error("[BIXIE][COMMUNITY] No se pudo inicializar la automatización:", error.message));
        // Los comandos Slash se sincronizan una sola vez desde registerDashboard como comandos globales.
        await initializeInteractionLibrary().catch(error => console.warn("[BIXIE][GIF] No se pudo cargar la biblioteca desde la base de datos:", error.message));
        try {
            const gifLibraryChannel = await readyClient.channels.fetch(BIXIE_IMAGE_CHANNEL_ID);
            const permissions = gifLibraryChannel?.permissionsFor?.(readyClient.user);
            const requiredPermissions = ["ViewChannel", "ReadMessageHistory", "SendMessages"];
            const missingPermissions = requiredPermissions.filter(permission => !permissions?.has(permission));
            if (missingPermissions.length) {
                console.warn("[BIXIE][GIF] Faltan permieres en el canal de biblioteca:", missingPermissions.join(", "));
            }
            const result = await backfillInteractionLibrary(gifLibraryChannel);
            console.info("[BIXIE][GIF] Revisión de biblioteca completada:", {
                scannedMessages: result.scanned,
                addedGifs: result.added,
                actions: result.counts || {}
            });
            if (result.added > 0) {
                console.info("[BIXIE][GIF] Se incorporaron " + result.added + " GIF nuevos a la biblioteca.");
            }
        } catch (error) {
            console.warn("[BIXIE][GIF] No se pudo revisar el historial de la biblioteca:", error.message);
        }
        // =====================================================
        // 💾 CARGAR PERFILES
        // =====================================================

        const primaryStorageInitializers = [
            ["perfiles e interacciones", initializeProfiles],
            ["moderación", initializeModerationStorage],
            ["comunidad", initializeCommunityStorage],
            ["economía", initializeEconomyStorage],
            ["configuración multi-servidor", initializeMultiServerStorage],
            ["herramientas del servidor", initializeServerToolsStorage],
            ["botones independientes", initializeInteractiveButtons],
            ["biblioteca de emojis", initializeEmojiLibraryStorage],
            ["tickets", initializeTicketStorage],
            ["Social", refreshSocialStorage],
            ["formularios e invitaciones", initializeEngagementStorage],
            ["prefijos", loadPrefixConfig],
            ["salas de voz temporales", () => initializeTemporaryVoiceStorage(readyClient)],
            ["Torre de Babel global", () => initializeBabelTowerStorage(readyClient)],
            ["entregas programadas de roles", () => initializeScheduledRoleStorage(readyClient)]
        ];
        for (const [label, initialize] of primaryStorageInitializers) {
            try {
                await initialize();
            } catch (error) {
                console.error("[BIXIE][DISCORD-DB] No se pudo hidratar " + label + " desde la base principal:", error.message);
            }
        }

        // =====================================================
        // 🔄 INICIAR ESTADOS
        // =====================================================

        startStatusRotation(readyClient);

        const refreshOfficialStatus = async () => {
            const homeGuildId = String(process.env.BIXIE_HOME_GUILD_ID || "1578155596480249927");
            const homeGuild = readyClient.guilds.cache.get(homeGuildId);
            if (!homeGuild) return;
            await refreshOfficialBixieStatusPanel(homeGuild).catch(error =>
                console.warn("[BIXIE][STATUS-PANEL] No se pudo actualizar el panel oficial:", error.message)
            );
        };
        await refreshOfficialStatus();
        if (officialBixieStatusInterval) clearInterval(officialBixieStatusInterval);
        officialBixieStatusInterval = setInterval(refreshOfficialStatus, 5 * 60 * 1000);

        await initializeTts(readyClient);
        await initializeBirthdayStorage();
        startBirthdayEvents(readyClient);

        const guildRoleResults = await Promise.allSettled(
            [...readyClient.guilds.cache.values()].map(guild => ensureBixieGuildRole(guild))
        );
        console.info("[BIXIE][GUILD-ROLE] Revisión completada en " + guildRoleResults.length + " servidores.");
        await initializeEconomyVisualAssets(readyClient).catch(error => console.warn("[BIXIE][ECONOMY] No se pudieron preparar los banners:", error.message));
        await registerDashboard(readyClient);
        const matadorRuntime = getMatadorRuntime();
        if (matadorRuntime) {
            try {
                await matadorRuntime.registerDiscordCommands(readyClient);
            } catch (error) {
                console.error("[BIXIE][MATADOR][COMPAT] No se pudo importar el catálogo de compatibilidad:", error?.message || error);
            }
            // Transitional catalogue importer only. Matador still owns its own
            // runtime and route map; Discord structure and permissions are untouched.
        }
        setXpSystemEnabledCallback(isRankupEnabled);
        setRankupCallback(sendRankupMessage);
        startCommunityFeatures(readyClient);
        startEconomyEvents(readyClient);
        startServerTools(readyClient);
        await startEngagementTracking(readyClient);

        // Actualiza una sola vez los embeds propios identificados por el pie de Bixie.
        // Omite los canales de almacenamiento y no lee ni modifica la base de datos.
        void runBixieMessageVisualMigration(readyClient).catch(error =>
            console.warn("[BIXIE][VISUAL-MIGRATION] No se pudo completar la actualización visual:", error.message)
        );

        // Retirar las publicaciones antiguas de documentación y novedades de Discord.
        // La documentación y el historial de versiones permanecen exclusivamente en la web.
        await cleanupDiscordPublications(readyClient).catch(error =>
            console.warn("[BIXIE][PUBLICATIONS] No se pudo completar la limpieza inicial:", error.message)
        );

        if (voiceXpInterval) clearInterval(voiceXpInterval);
        voiceXpInterval = setInterval(async () => {
            for (const guild of readyClient.guilds.cache.values()) {
                for (const member of guild.members.cache.values()) {
                    if (!member.user.bot && member.voice.channelId) {
                        try {
                            const xp = grantVoiceXp(member);
                            if (xp?.leveledUp) await sendRankupMessage(guild, member, xp);
                        } catch (error) { console.error("[BIXIE] Error otorgando XP de voz:", error); }
                    }
                }
            }
        }, 60_000);

    }
);


// =========================================================
// Acepta el prefijo configurable, la invocaciones literales «bix» y «bixie» y la mención del bot.
function resolveBixiePrefix(message) {
    const raw = String(message.content || "");
    // Las formas explícitas tienen prioridad para evitar conflictos con prefijos
    // personalizados cortos, por ejemplo "b", que también coincide con "bixie".
    const botId = message.client.user?.id;
    if (botId) {
        const mention = raw.match(new RegExp("^<@!?" + botId + ">\\s*", "i"));
        if (mention) return { prefix: mention[0], content: raw.slice(mention[0].length), kind: "mention" };
    }
    const literal = raw.match(/^(?:bixie|bix)(?:\s+|$)/i);
    if (literal) return { prefix: literal[0], content: raw.slice(literal[0].length), kind: "bixie" };
    const prefixAlias = ["b;", "b!"].find(alias => raw.startsWith(alias));
    if (prefixAlias) return { prefix: prefixAlias, content: raw.slice(prefixAlias.length), kind: "bixie-alias" };
    const configured = message.guild ? getGuildPrefix(message.guild.id) : "b;";
    if (configured && raw.startsWith(configured)) return { prefix: configured, content: raw.slice(configured.length), kind: "configured" };
    return null;
}

// 💬 MENSAJES CON PREFIJO
// =========================================================

// Mirror only Bixie's own public announcements from the official Discord server.
client.on(Events.MessageCreate, message => {
    const matadorRuntime = getMatadorRuntime();
    if (!matadorRuntime) return;
    matadorRuntime.mirrorDiscordMessage(message).catch(error => {
        console.warn("[BIXIE][MATADOR] No se pudo replicar una publicación oficial:", error?.message || error);
    });
});
client.on(
    Events.MessageCreate,
    async message => {
        installBixieEnglishResponseAdapter(message, ["reply"]);
        installBixieEnglishChannelAdapter(message.channel);
        installBixieEnglishGuildAdapter(message.guild);
        installBixieEnglishUserAdapter(message.author);

        if (message.channelId === BIXIE_IMAGE_CHANNEL_ID) {
            if (!message.author.bot) {
                try { if (await handleInteractionCatalogText(message)) return; }
                catch (error) { console.error("[BIXIE][GIF] Error mostrando el catálogo:", error); }
            }
            console.info("[BIXIE][GIF] Mensaje recibido en biblioteca:", {
                authorIsBot: Boolean(message.author?.bot),
                channelId: message.channelId,
                contentLength: String(message.content || "").length,
                attachments: message.attachments?.size || 0
            });
            try { if (await handleInteractionLibraryMessage(message)) return; }
            catch (error) {
                console.error("[BIXIE][GIF] Error registrando GIF de la biblioteca:", error);
                await message.reply("No pude guardar ese GIF. Revisa los registros de Bixie e inténtalo de nuevo.").catch(() => {});
                return;
            }
        }

        // Active bulk-edit sessions take priority over AutoMod and other message
        // routers so template lines, CDN links and the finalizer reach their owner.
        if (message.guild && hasActiveServerToolsTemplateSession(message)) {
            try { if (await handleServerToolsMessage(message)) return; }
            catch (error) {
                console.error("[BIXIE][TOOLS] Error procesando una plantilla activa:", error);
                return;
            }
        }

        if (message.guild) {
            try { if (await handleAutoModerationMessage(message)) return; }
            catch (error) { console.error("[BIXIE][AUTOMOD] Error procesando mensaje:", error); }
        }

        // Cierre común de respuestas para comandos de texto con prefijo.
        if (!message.author.bot && !message.webhookId) {
            const prefixInput = resolveBixiePrefix(message);
            if (prefixInput) {
                const prefixParts = prefixInput.content.trim().split(/\s+/);
                const prefixCommand = normalizePrefixCommandName(prefixParts.shift()?.toLowerCase() || "");
                const socialCommands = new Set(interactionSlashCommands.map(command => String(command.name || "").toLowerCase()));
                for (const name of ["afk", "back", "backafk", "volver", "interactions", "interaction", "interacciones", "join", "voice", "voz", "unirse", "entrar", "leave", "salir", "desconectar"]) socialCommands.add(name);
                if (prefixCommand && !socialCommands.has(prefixCommand)) {
                    const originalReply = message.reply.bind(message);
                    message.reply = (payload, ...replyArgs) => {
                        const embedPayload = payload instanceof EmbedBuilder ? { embeds: [payload.toJSON()] } : payload;
                        if (embedPayload && typeof embedPayload === "object" && typeof embedPayload.toJSON === "function") return originalReply(embedPayload, ...replyArgs);
                        const options = typeof embedPayload === "string" ? { content: embedPayload } : Array.isArray(embedPayload) ? { embeds: embedPayload } : embedPayload && typeof embedPayload === "object" ? { ...embedPayload } : { content: String(embedPayload ?? "") };
                        const rows = Array.isArray(options.components) ? [...options.components] : [];
                        const exitId = "molly_prefix_exit:" + message.author.id;
                        const hasExit = rows.some(row => (row.components || []).some(component => {
                            const customId = String(component.customId ?? component.data?.custom_id ?? component.custom_id ?? "").toLowerCase();
                            const label = String(component.data?.label ?? component.label ?? "").replace(/^[^\p{L}\p{N}]+/u, "").trim().toLocaleLowerCase("es");
                            return customId === exitId || /(?:^|[:_-])(close|exit|cerrar|salir|bagexit)(?:$|[:_-])/.test(customId) || ["cerrar","salir","close","exit"].some(action => label.startsWith(action));
                        }));
                        if (!hasExit) {
                            const button = new ButtonBuilder().setCustomId(exitId).setLabel("Salir").setStyle(ButtonStyle.Secondary);
                            const compatibleRow = rows.find(row => typeof row.addComponents === "function" && Array.isArray(row.components) && row.components.length < 5 && row.components.every(component => (component.data?.type ?? component.type) === 2));
                            if (compatibleRow) compatibleRow.addComponents(button);
                            else if (rows.length < 5) rows.push(new ActionRowBuilder().addComponents(button));
                        }
                        if (rows.length) options.components = rows;
                        return originalReply(options, ...replyArgs);
                    };
                }
            }
        }

        // El TTS personal se procesa antes que las automatizaciones que pueden finalizar el evento.
        try {
            const messagePrefixInput = resolveBixiePrefix(message);
            if (await handleTtsMessage(message, messagePrefixInput?.prefix || (message.guild ? getGuildPrefix(message.guild.id) : "b;"))) return;
        } catch (error) {
            console.error("[BIXIE][TTS] Error procesando el mensaje:", error);
            await message.reply("No pude procesar tu mensaje de TTS. Inténtalo nuevamente.").catch(() => {});
            return;
        }

        // Resolver TTS por prefijo antes de las automatizaciones generales del servidor.
        if (!message.author.bot && !message.webhookId) {
            const ttsPrefixInput = resolveBixiePrefix(message);
            if (ttsPrefixInput) {
                const ttsParts = ttsPrefixInput.content.trim().split(/\s+/).filter(Boolean);
                const ttsCommand = normalizePrefixCommandName(ttsParts.shift()?.toLowerCase());
                if (ttsCommand === "tts") {
                    recordCommandExecution(message.guild?.id || null, ttsCommand, "prefix");
                    const ttsArgs = normalizePrefixArguments(ttsCommand, ttsParts);
                    try {
                        await handleTtsPrefix(message, ttsCommand, ttsArgs);
                    } catch (error) {
                        console.error("[BIXIE][TTS] Error ejecutando los ajustes personales:", error);
                        await message.reply("No pude actualizar tu configuración de TTS. Inténtalo nuevamente.").catch(() => {});
                    }
                    return;
                }
            }
        }

        // Registrar interacciones publicadas por otros bots antes de ignorar sus mensajes.
        if (message.author.bot) {
            try { recordExternalInteraction(message); }
            catch (error) { console.error("[BIXIE] Error registrando interacción externa:", error); }
        }

        // Funciones de comunidad: actividad y confirmaciones de bump.
        try {
            // Exact-match automatic replies are processed independently for each server.
            await handleCommunityAutomationMessage(message);
            const multiServerHandled = await handleMultiServerMessage(message);
            if (multiServerHandled) return;
            const serverToolsHandled = await handleServerToolsMessage(message);
            if (serverToolsHandled) return;
            const communityMessageHandled = await handleCommunityMessage(message);
            if (communityMessageHandled) return;
            await handleBumpMessage(message, recordServerBump);
        } catch (error) {
            console.error("[BIXIE] Error en funciones de comunidad:", error);
        }

        if (!message.author.bot && message.guild) {
            try {
                recordServerMetric(message.guild.id, "messages").catch(error => console.error("[BIXIE] Error registrando estadística de mensajes:", error));
                recordEngagement(message.guild.id, message.author.id, "message");
                if (resolveBixiePrefix(message)) recordEngagement(message.guild.id, message.author.id, "command");
                const xp = grantMessageXp(message);
                if (xp?.leveledUp) {
                    await sendRankupMessage(message.guild, message.member || await message.guild.members.fetch(message.author.id), xp);
                }
            } catch (error) { console.error("[BIXIE] Error otorgando XP:", error); }
        }
        if (!message.author.bot && message.guild) {
            const prefixInput = resolveBixiePrefix(message);
            const prefixParts = prefixInput ? prefixInput.content.trim().split(/\s+/) : [];
            const prefixCommand = normalizePrefixCommandName(prefixParts[0]?.toLowerCase() || "");
            if (prefixCommand) recordCommandExecution(message.guild.id, prefixCommand, "prefix");

            if (["mod","automod"].includes(prefixCommand)) {
                await message.reply("La configuración de Bixie se administra con **/ajustes-moderacion** o **/ajustes-seguridad**.").catch(()=>{});
                return;
            }
            if (prefixCommand === "bump-reminder" || prefixCommand === "recordatorio") {
                const status = getBumpReminderStatus(message.guild.id);
                const reply = !status.enabled
                    ? "Los recordatorios de bump están desactivados."
                    : !status.lastBumpAt
                        ? "Todavía no tengo un bump confirmado para este servidor."
                        : status.remainingMs > 0
                        ? "🔔 El próximo recordatorio llegará <t:" + Math.floor(status.dueAt / 1000) + ":R>."
                        : "🌷 Ya corresponde el recordatorio de bump. Si DISBOARD todavía no permite hacerlo, esperá a que confirme el próximo bump.";
                await message.reply(reply);
                return;
            }
            if (prefixCommand === "bump") {
                const result = await recordServerBump(message.guild.id, message.author.id, "discord");
                if (result.ok) {
                    await message.reply("🚀 **Bump #"+result.bumpCount+" registrado.** Tu servidor quedó destacado en **Bixie Servers**. Próximo bump disponible en 2 horas.");
                } else if (result.remainingMs) {
                    await message.reply("⏳ Este servidor ya hizo bump. Puedes volver a hacerlo en " + Math.ceil(result.remainingMs / 60000) + " minutos.");
                } else if (result.error === "not_registered") {
                    await message.reply("🌷 Primero registrá este servidor en https://bixie.go.altare.global/servers y después usa el bump.");
                } else {
                    await message.reply("Ups, no pude registrar el bump. Intenta de nuevo en un momento.");
                }
                return;
            }
            const previousAfk = ["afk","back","backafk","volver"].includes(prefixCommand) ? null : clearAfkStatus(message.guild.id, message.author.id);
            if (previousAfk) {
                if (message.member?.manageable) await message.member.setNickname(previousAfk.originalNickname ?? null, "Regresó de su estado AFK").catch(() => {});
                const awayMs = Math.max(0, Date.now() - Number(previousAfk.since || Date.now()));
                                const totalMinutes = Math.floor(awayMs / 60000);
                                const days = Math.floor(totalMinutes / 1440);
                                const hours = Math.floor((totalMinutes % 1440) / 60);
                                const minutes = totalMinutes % 60;
                                const duration = [days ? `${days} día${days === 1 ? "" : "s"}` : null, hours ? `${hours} h` : null, minutes ? `${minutes} min` : null].filter(Boolean).join(" y ") || "menos de un minuto";
                                await message.reply({
                                    content: `👋 ${message.author}, volviste. Estuviste AFK durante **${duration}**. Ya retiré tu estado AFK.` ,
                                    allowedMentions: { users: [message.author.id], repliedUser: false }
                                }).catch(() => {});
            }
            for (const user of message.mentions.users.values()) {
                if (user.bot || user.id === message.author.id) continue;
                const afk = getAfkStatus(message.guild.id, user.id);
                if (afk) {
                    const elapsed = Math.max(1, Math.floor((Date.now() - Number(afk.since || Date.now())) / 60000));
                    const afkMember = await message.guild.members.fetch(user.id).catch(() => null);
                    const embed = buildAfkEmbed({ guild: message.guild, user, member: afkMember, afk, elapsedMinutes: elapsed });
                    await message.reply({ embeds: [embed], allowedMentions: { parse: [] } }).catch(() => {});
                }
            }
        }

        // Economía: comandos propios, separados del sistema de lógica general.
        const economyPrefixInput = resolveBixiePrefix(message);
        if (!message.author.bot && message.guild && economyPrefixInput) {
            const economyContent = economyPrefixInput.content.trim().split(/\s+/).filter(Boolean);
            const economyCommand = normalizePrefixCommandName((economyContent.shift() || "").toLowerCase());
            const economyArgs = normalizePrefixArguments(economyCommand, economyContent);
            if (["prefix","prefijo"].includes(economyCommand)) { await message.reply("⚙️ Para cambiar el prefijo usa **/prefijo**."); return; }
            try { if (await handleRacePrefix(message, economyCommand, economyArgs)) return; if (await handleEconomyPrefix(message, economyCommand, economyArgs)) return; }
            catch (error) { console.error("[BIXIE] Error en economía con prefijo:", error); await message.reply("❌ No pude completar esa acción económica.").catch(() => {}); return; }
        }

        // Ignorar otros bots para los comandos con prefijo.
        if (message.author.bot) return;

        const prefixInput = resolveBixiePrefix(message);
        if (!prefixInput) return;
        const PREFIX = prefixInput.prefix;

        // =====================================================
        // ✂️ SEPARAR COMANDO Y ARGUMENTOS
        // =====================================================

        const content = prefixInput.content.trim();

        if (!content) return;

        const parts =
            content.split(/\s+/);

        const commandName = normalizePrefixCommandName(parts.shift()?.toLowerCase());

        const args = normalizePrefixArguments(commandName, parts);

        if (!commandName) return;
        // Registrar todos los comandos con prefijo en servidores y mensajes directos.
        // El punto único de registro evita que los handlers especializados queden fuera.
        recordCommandExecution(message.guild?.id || null, commandName, "prefix");
        try {
            if (await handleTtsPrefix(message, commandName, args)) return;
            if (await handleAvatarPrefix(message, commandName, args)) return;
            if (await handleMultiServerPrefix(message, commandName, args)) return;
            if (await handleEmojiLibraryPrefix(client, message, commandName, args)) return;
            if (await handleServerToolsPrefix(message, commandName, args)) return;
            if (await handleInteractionPrefix(message, commandName, args)) return;
        } catch (error) {
            console.error("[BIXIE][PREFIX] Error ejecutando interacción o gestión de roles:", error);
            await message.reply("No pude completar ese comando. Revisa los permieres e inténtalo de nuevo.").catch(() => {});
            return;
        }
        if (!message.guild) {
            if (["market","mercado"].includes(commandName)) {
                await message.reply("El mercado nocturno necesita un servidor configurado.");
                return;
            }
            try {
                if (await handleRacePrefix(message, commandName, args)) return;
                if (await handleEconomyPrefix(message, commandName, args)) return;
                const dmSafeCommands = new Set([
                    "help","ayuda","profile","perfil","tip","thought","consejo",
                    "fileurl","upload","uploadfile","imageurl","imagen","img",
                    "placeholders","placeholder","variables","social","profile-customize","afk-embed"
                ]);
                if (!dmSafeCommands.has(commandName)) {
                    await message.reply("En mensajes directos están disponibles ayuda, perfil, actividades económicas y razas. Usa b;ayuda para empezar.");
                    return;
                }
                await handleCommand(message, commandName, args);
            } catch (error) {
                console.error("[BIXIE][DM][PREFIX] Error ejecutando comando:", error);
                await message.reply("No pude completar ese comando. Prueba b;ayuda para ver las opciones disponibles.").catch(() => {});
            }
            return;
        }
        if (["tickets", "ticket"].includes(commandName)) { await message.reply("🎟️ Para administrar tickets ejecuta **/ajustes-tickets**."); return; }
        if (["prefix", "prefijo"].includes(commandName)) { await message.reply("⚙️ Para administrar el prefijo ejecuta **/prefijo**."); return; }

        // =====================================================
        // ⚙️ EJECUTAR COMANDO
        // =====================================================

        try {

            await handleCommand(
                message,
                commandName,
                args
            );

        } catch (error) {

            console.error(
                "[BIXIE] ❌ Error ejecutando comando:",
                error
            );

        }

    }
);


client.on(Events.MessageReactionAdd, async (reaction, user) => {
    try { await handleInteractionRoleReaction(reaction, user, true); await handleMuseumReactionAdd(reaction, user); }
    catch (error) { console.error("[BIXIE] Error asignando interaction role:", error); }
});
client.on(Events.MessageReactionRemove, async (reaction, user) => {
    try { await handleInteractionRoleReaction(reaction, user, false); await handleMuseumReactionRemove(reaction, user); }
    catch (error) { console.error("[BIXIE] Error retirando interaction role:", error); }
});

client.on(Events.GuildMemberAdd, async member => {
    recordServerMetric(member.guild.id, "joins").catch(error => console.error("[BIXIE] Error registrando entrada:", error));
    try { await handleAutoModerationMemberAdd(member); }
    catch (error) { console.error("[BIXIE][ANTIRAID] Error al revisar entrada:", error); }
    // Cada módulo se ejecuta de forma independiente: un fallo en seguridad,
    // engagement o funciones multiservidor no debe impedir la bienvenida.
    const handlers = [
        ["roles automáticos del servidor", handleBixieServerMemberAdd],
        ["bienvenida", handleGuildMemberAdd],
        ["herramientas del servidor", handleServerToolsMemberAdd],
        ["engagement", handleEngagementMemberAdd],
        ["funciones comunitarias", handleMultiServerMemberAdd]
    ];
    for (const [name, handler] of handlers) {
        try {
            await handler(member);
        } catch (error) {
            console.error(`[BIXIE] Error en ${name} al entrar ${member.user?.tag || member.id} en ${member.guild.name} (${member.guild.id}):`, error);
        }
    }
});
client.on(Events.GuildMemberRemove, async member => {
    recordServerMetric(member.guild.id, "leaves").catch(error => console.error("[BIXIE] Error registrando salida:", error));
    try { await handleAutoModerationMemberRemove(member); }
    catch (error) { console.error("[BIXIE][ANTIRAID] Error revisando una posible ola de expulsiones:", error); }
    try { await handleServerToolsMemberRemove(member); await handleGuildMemberRemove(member); await handleEngagementMemberRemove(member); await handleMultiServerMemberRemove(member); }
    catch (error) { console.error("[BIXIE] Error en despedida:", error); }
});
client.on(Events.GuildBanAdd, async ban => {
    try { await handleServerToolsBanChange(ban.guild); } catch (error) { console.error("[BIXIE] Error actualizando contador de baneos:", error); }
    try { await handleAutoModerationBanChange(ban.guild, ban.user.id, "ban"); } catch (error) { console.error("[BIXIE][ANTIRAID] Error revisando ola de baneos:", error); }
});
client.on(Events.AutoModerationActionExecution, async execution => {
    try { await handleAutoModerationAction(execution); }
    catch (error) { console.error("[BIXIE] Error registrando una acción de AutoMod:", error); }
});

client.on(Events.GuildBanRemove, async ban => {
    try { await handleServerToolsBanChange(ban.guild); } catch (error) { console.error("[BIXIE] Error actualizando contador de baneos:", error); }
    try { await handleAutoModerationBanChange(ban.guild, ban.user.id, "unban"); } catch (error) { console.error("[BIXIE][ANTIRAID] Error revisando ola de desbaneos:", error); }
});
client.on(Events.GuildMemberUpdate, async (oldMember, newMember) => {
    try { await handleAutoModerationMemberUpdate(oldMember, newMember); }
    catch (error) { console.error("[BIXIE][ANTIRAID] Error revisando una ola de timeouts:", error); }
    // Keep the role nickname formatter independent: a failure updating
    // channel counters must never prevent a member's name/role format refresh.
    try { await handleServerToolsMemberUpdate(oldMember, newMember); }
    catch (error) { console.error("[BIXIE] Error actualizando herramientas del servidor tras un cambio de miembro:", error); }
    try { await handleGuildMemberUpdate(oldMember, newMember); }
    catch (error) { console.error("[BIXIE] Error actualizando roles y formato de apodo:", error); }
});

client.on(Events.VoiceStateUpdate, async (oldState, newState) => {
    try { await handleTemporaryVoiceStateUpdate(oldState, newState); }
    catch (error) { console.error("[BIXIE][TEMP-VOICE] Error procesando un cambio de canal de voz:", error); }
});

client.on(Events.UserUpdate, async (oldUser, newUser) => {
    try {
        await handleRoleNicknameUserUpdate(oldUser, newUser, client);
    } catch (error) {
        console.error("[BIXIE] Error actualizando {user} tras un cambio de nombre de Discord:", error);
    }
});

// =========================================================
// 🔘 INTERACCIONES DE DISCORD
// =========================================================

client.on(
    Events.InteractionCreate,
    async interaction => {
        installBixieEnglishResponseAdapter(interaction, ["reply", "editReply", "followUp", "update", "showModal"]);
        installBixieEnglishChannelAdapter(interaction.channel);
        installBixieEnglishGuildAdapter(interaction.guild);
        installBixieEnglishUserAdapter(interaction.user);
        installBixieEnglishUserAdapter(interaction.member);

        try {
            if (interaction.isButton() && interaction.customId?.startsWith("molly_prefix_exit:")) {
                const ownerId = interaction.customId.slice("molly_prefix_exit:".length);
                if (interaction.user.id !== ownerId) {
                    await interaction.reply({ content: "Solo quien ejecutó este comando puede cerrar esta respuesta.", flags: MessageFlags.Ephemeral });
                    return;
                }
                await interaction.deferUpdate().catch(() => {});
                await interaction.message.delete().catch(async () => {
                    await interaction.message.edit({ content: "Respuesta cerrada.", embeds: [], components: [] }).catch(() => {});
                });
                return;
            }
            if (interaction.isChatInputCommand() || interaction.isAutocomplete()) normalizeSpanishCommandInteraction(interaction);
            installBixieDeferredReplyFeedback(interaction);
            if (interaction.isButton() || interaction.isStringSelectMenu() || interaction.isModalSubmit()) {
                if (await handleTtsInteraction(interaction)) return;
            }
            if (interaction.isChatInputCommand()) recordCommandExecution(interaction.guildId || null, interaction.commandName, "slash");
            if (interaction.isStringSelectMenu() && interaction.customId === "molly_dashboard_tools_action") {
                const action = String(interaction.values?.[0] || "");
                if (action === "embed") { await openEmbedBuilderFromDashboard(interaction); return; }
                if (action === "counters") { await openServerToolsDashboardPanel(interaction, "counters"); return; }
                if (action === "counting") { await openServerToolsDashboardPanel(interaction, "counting"); return; }
                if (action === "buttons") { await openInteractiveButtonManager(interaction); return; }
                await interaction.reply({ content: "Selecciona una herramienta válida.", flags: MessageFlags.Ephemeral });
                return;
            }
            if (interaction.isButton() && interaction.customId === "molly_dashboard_open_mod") { await openModerationPanel(interaction); return; }
            if (interaction.isButton() && interaction.customId === "molly_dashboard_open_embed") { await openEmbedBuilderFromDashboard(interaction); return; }
            if (interaction.isButton() && interaction.customId === "molly_dashboard_open_counters") { await openServerToolsDashboardPanel(interaction, "counters"); return; }
            if (interaction.isButton() && interaction.customId === "molly_dashboard_open_counting") { await openServerToolsDashboardPanel(interaction, "counting"); return; }
            if (interaction.isChatInputCommand() && interaction.commandName === "register") {
                if (!interaction.guild) {
                    await interaction.reply({ content: "Este comando funciona dentro de un servidor.", flags: MessageFlags.Ephemeral });
                    return;
                }
                const canManage = interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild) || interaction.memberPermissions?.has(PermissionFlagsBits.Administrator) || interaction.guild.ownerId === interaction.user.id;
                if (!canManage) {
                    await interaction.reply({ content: "Necesitas el permiso **Administrar servidor** para añadirlo a Bixie Servers.", flags: MessageFlags.Ephemeral });
                    return;
                }
                const result = await recordServerRegistration(interaction.guild.id, interaction.user.id);
                if (result.ok) {
                    await interaction.reply({ content: result.alreadyRegistered ? "Este servidor ya estaba registrado en **Bixie Servers**. Abre el dashboard web de Bixie para personalizar su ficha." : "🌷 ¡Servidor añadido a **Bixie Servers**! Abre el dashboard web de Bixie para completar su información y personalizar la página.", flags: MessageFlags.Ephemeral });
                } else {
                    const message = result.error === "bot_not_in_server" ? "Bixie no está disponible en este servidor." : result.error === "database_unavailable" ? "El directorio no está disponible temporalmente. Intenta más tarde." : "No se pudo registrar el servidor. Intenta de nuevo.";
                    await interaction.reply({ content: message, flags: MessageFlags.Ephemeral });
                }
                return;
            }
            if (interaction.isChatInputCommand() && ["bump", "recordatorio", "bump-reminder"].includes(interaction.commandName)) {
                if (!interaction.guild) {
                    await interaction.reply({ content: "Este comando funciona dentro de un servidor.", flags: MessageFlags.Ephemeral });
                    return;
                }
                if (!isSlashCommandEnabled(interaction.guild.id, interaction.commandName)) {
                    await interaction.reply({ content: "Este comando está desactivado en este servidor.", flags: MessageFlags.Ephemeral });
                    return;
                }
                if (["recordatorio","bump-reminder"].includes(interaction.commandName)) {
                    const status = getBumpReminderStatus(interaction.guild.id);
                    const reply = !status.enabled
                        ? "Los recordatorios de bump están desactivados."
                        : !status.lastBumpAt
                            ? "Todavía no tengo un bump confirmado para este servidor."
                            : status.remainingMs > 0
                            ? "🔔 El próximo recordatorio llegará <t:" + Math.floor(status.dueAt / 1000) + ":R>."
                            : "🌷 Ya corresponde el recordatorio de bump. Esperá la confirmación del servicio de bump para actualizarlo.";
                    await interaction.reply({ content: reply, flags: MessageFlags.Ephemeral });
                    return;
                }
                const result = await recordServerBump(interaction.guild.id, interaction.user.id, "discord");
                if (result.ok) {
                    await interaction.reply({ content: "🚀 **Bump #"+result.bumpCount+" registrado.** Tu servidor quedó destacado en **Bixie Servers**. Próximo bump disponible en 2 horas." });
                } else if (result.remainingMs) {
                    await interaction.reply({ content: "⏳ Este servidor ya hizo bump. Puedes volver a hacerlo en " + Math.ceil(result.remainingMs / 60000) + " minutos." });
                } else if (result.error === "not_registered") {
                    await interaction.reply({ content: "🌷 Primero registrá este servidor en https://bixie.go.altare.global/servers y después usa el bump." });
                } else {
                    await interaction.reply({ content: "Ups, no pudimos registrar el bump. Intenta de nuevo en un momento.", flags: MessageFlags.Ephemeral });
                }
                return;
            }
        } catch (error) {
            console.error("[BIXIE] Error en comando bump/recordatorio:", error);
            if (!interaction.replied && !interaction.deferred) await interaction.reply({ content: "Ups, parece que hubo algunos fallos. Intenta de nuevo.", flags: MessageFlags.Ephemeral }).catch(() => {});
            return;
        }

        const handlerErrors = [];
        const runInteractionHandler = async (label, handler) => {
            try {
                const handled = await handler(interaction);
                if (handled || interaction.replied || interaction.deferred) return true;
                return false;
            } catch (error) {
                handlerErrors.push({ label, error });
                console.error(`[BIXIE][INTERACTION][${label}] Error procesando ${interaction.isChatInputCommand() ? "/" + interaction.commandName : "componente"}:`, error);
                if (interaction.deferred && !interaction.replied) {
                    const failed = buildBixieEmbed({
                        title: getBixieSystemEmoji("error", "🙈") + " No pude terminar esta vez",
                        description: "Algo se trabó mientras preparaba esto. Puedes volver a intentarlo; ya dejé el error registrado para revisarlo.",
                        color: BIXIE_COLORS.error,
                        footer: "Bixie · Revisa los permieres si vuelve a pasar"
                    });
                    await interaction.editReply({
                        embeds: [failed],
                        components: [],
                        allowedMentions: { parse: [] }
                    }).catch(() => {});
                }
                // Si el módulo ya respondió o aplazó la interacción, no se debe
                // permitir que otro módulo intente responderla por segunda vez.
                return Boolean(interaction.replied || interaction.deferred);
            }
        };

        // /embed es un acceso directo administrativo independiente:
        // no debe depender del interruptor por servidor del dashboard.
        if (interaction.isChatInputCommand() && interaction.commandName === "embed") {
            try {
                await openEmbedBuilderFromDashboard(interaction);
            } catch (error) {
                console.error("[BIXIE][EMBEDS] No se pudo abrir /embed:", error);
                const payload = {
                    content: "No se pudo abrir el editor de embeds. El error quedó registrado para diagnóstico.",
                    embeds: [],
                    components: []
                };
                if (interaction.deferred || interaction.replied) {
                    await interaction.editReply(payload).catch(() => {});
                } else {
                    await interaction.reply({ ...payload, flags: MessageFlags.Ephemeral }).catch(() => {});
                }
            }
            return;
        }

        if (interaction.isChatInputCommand() && interaction.guildId &&
            !["dashboard","help","ping","invite"].includes(interaction.commandName) &&
            !GLOBAL_INTERACTION_COMMAND_NAMES.has(interaction.commandName) &&
            !isSlashCommandEnabled(interaction.guildId, interaction.commandName)) {
            await interaction.reply({ content: "⚙️ Este comando está desactivado en este servidor. Un administrador puede revisar su disponibilidad desde el dashboard web.", flags: MessageFlags.Ephemeral });
            return;
        }
        if (interaction.isChatInputCommand() && interaction.guild) {
            try { recordEngagement(interaction.guild.id, interaction.user.id, "command"); } catch {}
        }

        const customId = String(interaction.customId || "");

        // Verification buttons must be acknowledged before unrelated component
        // handlers run; this path performs a member fetch and may send a DM.
        if (interaction.isButton() && /^molly_verify_(?:start|choice)(?::|$)/.test(customId)) {
            if (await runInteractionHandler("verification-components", handleVerificationInteraction)) return;
        }

        if (interaction.isButton() && customId.startsWith("molly_dashboard_open_event_embed:")) {
            const eventPrefix = customId.split(":")[1];
            if (!["welcome","welcomeDm","goodbye","boost","rankup"].includes(eventPrefix) && !/^rankupLevel_\d{1,5}$/.test(eventPrefix)) {
                await interaction.reply({ content: "El evento seleccionado no es válido.", flags: MessageFlags.Ephemeral });
                return;
            }
            await createDashboardSavedEmbed(interaction, eventPrefix);
            return;
        }
        if (interaction.isStringSelectMenu() &&
            interaction.customId === "molly_dash_server_action" &&
            interaction.values?.[0] === "create_channel") {
            await handleChannelCreatorInteraction(interaction);
            return;
        }
        const isDashboardComponent =
            (interaction.isButton() || interaction.isStringSelectMenu() || interaction.isChannelSelectMenu() || interaction.isRoleSelectMenu() || interaction.isModalSubmit()) &&
            (customId.startsWith("molly_dash_") || customId.startsWith("molly_dashboard_") ||
             customId.startsWith("molly_security_view:") ||
             (interaction.isButton() && (customId.startsWith("molly:embed:") || customId.startsWith("molly_giveaway_join:"))));
        // Los acceeres generales abren el dashboard al principio. Los comandos
        // agrupados y las acciones con subcomandos pasan primero por su controlador
        // funcional y solo después llegan al enrutador de categorías del dashboard.
        const isDashboardCommand = isDashboardEntryCommand(interaction);

        if (isDashboardComponent || isDashboardCommand) {
            if (await runInteractionHandler("dashboard", handleDashboardInteraction)) return;
        }

        // Slash commands only pass through slash-capable handlers. A failure in an
        // unrelated feature module must not prevent the command's own handler.
        if (interaction.isChatInputCommand()) {
            const slashHandlers = [
                ["bot-profile", handleBotProfileSlash],
                ["multiserver", handleMultiServerInteraction],
                ["engagement", handleEngagementInteraction],
                ["moderation", handleModerationSlash],
                ["server-tools", handleServerToolsSlash],
                ["tickets", handleTicketsInteraction],
                ["prefix", handlePrefixSlash],
                ["social", handleSocialInteraction],
                ["avatar", handleAvatarCommand],
                ["race", handleRaceSlash],
                ["verification", handleVerificationInteraction],
                ["autorreactions", handleAutoReactInteraction],
                ["community-automation", handleCommunityAutomationSlash],
                ["tts", handleTtsSlash],
                ["temporary-voice", handleTemporaryVoiceSlash],
                ["babel-tower", handleBabelTowerSlash],
                ["scheduled-roles", handleScheduledRoleSlash],
                ["birthday", handleBirthdaySlash],
                ["interactions", handleInteractionFeatures],
                ["community-dashboard", handleDashboardInteraction],
                ["economy", handleEconomySlash],
                ["core", handleSlashCommand]
            ];
            for (const [label, handler] of slashHandlers) {
                if (await runInteractionHandler(label, handler)) return;
            }
            const message = handlerErrors.length
                ? "No se pudo completar /" + interaction.commandName + " por un error interno. El fallo quedó registrado para diagnóstico."
                : "Este comando todavía no tiene un controlador de ejecución disponible.";
            await interaction.reply({ content: message, flags: MessageFlags.Ephemeral }).catch(() => {});
            return;
        }

        // Component handlers are kept separate from slash command execution.
        if (interaction.isButton() || interaction.isStringSelectMenu() ||
            interaction.isChannelSelectMenu() || interaction.isRoleSelectMenu() ||
            interaction.isUserSelectMenu() || interaction.isModalSubmit()) {
            const componentHandlers = [
                ["interaction-buttons", handleInteractionFeatureButton],
                ["moderation-components", handleModerationComponent],
                ["server-tools-dashboard", handleServerToolsDashboardInteraction],
                ["interactive-buttons", handleInteractiveButtons],
                ["temporary-voice-dashboard", handleTemporaryVoiceInteraction],
                ["channel-creator", handleChannelCreatorInteraction],
                ["babel-tower-components", handleBabelTowerInteraction],
                // El dashboard ya se enruta arriba para evitar procesar dos veces la misma interacción.
                ["bot-profile-components", handleBotProfileInteraction],
                ["multiserver-components", handleMultiServerInteraction],
                ["engagement-components", handleEngagementInteraction],
                ["engagement-dashboard", handleEngagementDashboardInteraction],
                ["economy-dashboard", handleEconomyDashboardInteraction],
                ["social-components", handleSocialInteraction],
                ["embed-modal", handleEmbedModalSubmit],
                ["verification-components", handleVerificationInteraction],
                ["tickets-components", handleTicketsInteraction],
                ["race-components", handleRaceInteraction],
                ["economy-components", handleEconomyComponent],
                ["birthday-components", handleBirthdayInteraction]
            ];
            for (const [label, handler] of componentHandlers) {
                if (await runInteractionHandler(label, handler)) return;
            }
            if (interaction.isButton() || interaction.isStringSelectMenu()) {
                if (await runInteractionHandler("core-buttons", handleButton)) return;
            }
            if (handlerErrors.length && !interaction.replied && !interaction.deferred) {
                await interaction.reply({ content: "No se pudo procesar esta interacción. El error quedó registrado para diagnóstico.", flags: MessageFlags.Ephemeral }).catch(() => {});
            }
        }

    }
);


// =========================================================
// 🔐 INICIAR SESIÓN
// =========================================================

let shutdownStarted = false;
const SHUTDOWN_HARD_DEADLINE_MS = 25_000;
const SHUTDOWN_FLUSH_DEADLINE_MS = 18_000;

async function gracefulShutdown(signal) {
    if (shutdownStarted) return;
    shutdownStarted = true;
    console.info(`[BIXIE][SHUTDOWN] Señal ${signal} recibida; iniciando cierre controlado.`);

    // The panel must regain control of the container even if a storage request stalls.
    const hardStopTimer = setTimeout(() => {
        console.error("[BIXIE][SHUTDOWN] Se agotó el plazo máximo de cierre; saliendo para liberar el contenedor.");
        process.exit(1);
    }, SHUTDOWN_HARD_DEADLINE_MS);
    hardStopTimer.unref?.();

    const stopTasks = [
        ["rotación de estados", () => {
            if (statusRotationInterval) clearInterval(statusRotationInterval);
            statusRotationInterval = null;
        }],
        ["panel oficial", () => {
            if (officialBixieStatusInterval) clearInterval(officialBixieStatusInterval);
            officialBixieStatusInterval = null;
        }],
        ["XP de voz", () => {
            if (voiceXpInterval) clearInterval(voiceXpInterval);
            voiceXpInterval = null;
        }],
        ["tareas de lógica", stopLogicBackgroundTasks],
        ["economía", stopEconomyEvents],
        ["cumpleaños", stopBirthdayEvents],
        ["roles programados", stopScheduledRoleEvents],
        ["comunidad", stopCommunityFeatures],
        ["herramientas del servidor", stopServerTools],
        ["TTS", stopTts]
    ];
    for (const [name, stop] of stopTasks) {
        try {
            stop();
        } catch (error) {
            console.error(`[BIXIE][SHUTDOWN] No se pudo detener ${name}:`, error?.message || error);
        }
    }

    const flushTasks = [
        ["perfiles e interacciones", flushLogicStorage],
        ["perfiles sociales y borradores", flushSocialStorage],
        ["embeds guardados", flushEmbedStorage],
        ["botones independientes", flushInteractiveButtonStorage],
        ["actividad de comunidad", flushEngagementStorage],
        ["configuración y estado de comunidad", flushCommunityStorage],
        ["tickets", flushTicketStorage],
        ["cumpleaños", flushBirthdayStorage],
        ["contadores de comandos", flushCommandStats],
        ["métricas de la web y servidores", flushWebMetrics]
    ];

    console.info("[BIXIE][SHUTDOWN] Guardando datos pendientes.");
    const flushResult = await runTasksWithDeadline(flushTasks, SHUTDOWN_FLUSH_DEADLINE_MS);
    for (const result of flushResult.results) {
        if (result.status === "rejected") {
            console.error(`[BIXIE][SHUTDOWN] Error guardando ${result.name}:`, result.reason?.message || result.reason);
        }
    }
    if (flushResult.timedOut) {
        console.error("[BIXIE][SHUTDOWN] Tiempo agotado al guardar. Tareas pendientes:", flushResult.pending.join(", ") || "sin identificar");
    } else {
        console.info("[BIXIE][SHUTDOWN] Guardado finalizado:", flushResult.results.length + " tareas procesadas.");
    }

    const httpResult = await closeHttpServerWithin(httpServer, 3000);
    if (httpResult.timedOut) {
        console.warn("[BIXIE][SHUTDOWN] El servidor HTTP tardó demasiado; se cerraron las conexiones restantes.");
    } else if (httpResult.error) {
        console.warn("[BIXIE][SHUTDOWN] No se pudo cerrar el servidor HTTP limpiamente:", httpResult.error);
    } else {
        console.info("[BIXIE][SHUTDOWN] Servidor HTTP cerrado.");
    }

    const databaseResult = await runTasksWithDeadline([["base de datos", closeDatabase]], 2500);
    if (databaseResult.timedOut) {
        console.warn("[BIXIE][SHUTDOWN] La base de datos no terminó de cerrar dentro del plazo.");
    }
    for (const result of databaseResult.results) {
        if (result.status === "rejected") {
            console.error("[BIXIE][SHUTDOWN] Error cerrando la base de datos:", result.reason?.message || result.reason);
        }
    }

    try {
        client.destroy();
        console.info("[BIXIE][SHUTDOWN] Conexión de Discord cerrada; cierre controlado completado.");
    } catch (error) {
        console.error("[BIXIE][SHUTDOWN] Error cerrando Discord:", error?.message || error);
    }
}

process.once("SIGTERM", () => { void gracefulShutdown("SIGTERM"); });
process.once("SIGINT", () => { void gracefulShutdown("SIGINT"); });

if (TOKEN) {
    client.login(TOKEN).catch(error => {
        // Discord authentication must not take down the public website or the Matador sidecar.
        console.error("[BIXIE][DISCORD] Login failed; the HTTP website will remain available:", error?.stack || error?.message || error);
    });
} else {
    console.warn("[BIXIE][DISCORD] Skipping Discord login because TOKEN is not configured.");
}



// =========================================================
// 📤 EXPORTACIONES
// =========================================================

export {
    client,
    OWNER_ID,
    GIF_TOKEN
};
