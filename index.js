import "./buttonStyle.js";
import { installBixieDeferredReplyFeedback, buildBixieEmbed, BIXIE_COLORS } from "./bixiePresentation.js";
import "dotenv/config";

// =========================================================
// BIXIE · MAIN ENTRY POINT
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
import { ensureRuntimeHttpListening, runtimeHttpServer, setRuntimeHttpHandler } from "./runtimeHttpServer.js";
import { normalizeSpanishCommandInteraction, normalizePrefixCommandName, normalizePrefixArguments } from "./spanishCommands.js";
import { mountWebPortal, recordServerBump, recordServerMetric, recordServerRegistration, recordWebsiteVisit, flushWebMetrics } from "./controllers/webPortal.js";

import { closeDatabase } from "./database.js";
import { initializeCommandStats, recordCommandExecution, flushCommandStats } from "./commandStats.js";
import { flushSocialStorage, refreshSocialStorage } from "./socialFeatures.js";
import { flushLogicStorage } from "./logic.js";
import { initializeEmbedStorage, flushEmbedStorage } from "./embedStorage.js";
import { flushEngagementStorage } from "./engagementFeatures.js";
import { flushCommunityStorage } from "./communityFeatures.js";
import { initializeDatabase, isDatabaseReady, getStoredJson, setStoredJson, deleteStoredJson, recoverDeferredDiscordStoredJson, importLegacyJsonFilesToDiscord, isPostgresReady } from "./database.js";
import { loadPrefixConfig, getGuildPrefix, handlePrefixSlash, handlePrefixCommand } from "./prefixConfig.js";
import { handleSocialInteraction } from "./socialFeatures.js";
import { handleAvatarCommand, handleAvatarPrefix } from "./avatarFeatures.js";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { startBixieWeb, reloadBixieWeb, stopBixieWeb, isBixieWebEnabled, getBixieWebPublicDirectory, getBixieWebRepositoryStatus } from "./bixieWebRepositoryManager.js";
import { handleGitbotInstallPrefix } from "./controllers/gitbotInstallControls.js";
import { handleMatatorControlPrefix } from "./controllers/matatorControls.js";
import { handleBridgeControlPrefix } from "./controllers/bridgeControls.js";
import { mountBridgeWebProxy } from "./controllers/bridgeWebProxy.js";
import { mountMatatorWebProxy } from "./controllers/matatorWebProxy.js";
import { handleBixieWebControlPrefix } from "./controllers/webControls.js";
import { stopBridgeProcess } from "./bridgeProcessManager.js";
import { stopMatatorProcess } from "./matatorProcessManager.js";
import { startCommandsProcess, stopCommandsProcess } from "./commandsProcessManager.js";
import { runShutdownStep } from "./shutdownCoordinator.js";
import { handleCommandsControlPrefix } from "./controllers/commandsControls.js";
import { startMatatorDiscordImportBridge, stopMatatorDiscordImportBridge } from "./controllers/matatorDiscordImportBridge.js";
import { startMatatorRelayBridge, stopMatatorRelayBridge, initializeMatatorRelayStore, handleDiscordBridgeCommand, handleDiscordBridgeMessage } from "./controllers/matatorRelayBridge.js";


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
} from "./logic.js";

import { handleEconomyPrefix, handleEconomySlash, handleEconomyComponent, handleEconomyDashboardInteraction, initializeEconomyStorage, initializeEconomyVisualAssets, startEconomyEvents, stopEconomyEvents } from "./economyFeatures.js";
import { birthdaySlashCommands, handleBirthdaySlash, handleBirthdayInteraction, initializeBirthdayStorage, startBirthdayEvents, stopBirthdayEvents, flushBirthdayStorage } from "./birthdayFeatures.js";
import { handleTtsMessage, handleTtsPrefix, handleTtsSlash, handleTtsInteraction, ttsSlashCommands, initializeTts, stopTts } from "./ttsFeatures.js";
import { handleTemporaryVoiceSlash, handleTemporaryVoiceInteraction, handleTemporaryVoiceStateUpdate, initializeTemporaryVoiceStorage } from "./temporaryVoiceFeatures.js";
import { handleChannelCreatorInteraction } from "./channelCreatorFeatures.js";
import { handleBabelTowerSlash, handleBabelTowerInteraction, initializeBabelTowerStorage } from "./babelTowerFeatures.js";
import { handleScheduledRoleSlash, initializeScheduledRoleStorage, stopScheduledRoleEvents } from "./scheduledRoleFeatures.js";
import { handleRaceSlash, handleRacePrefix, handleRaceInteraction, initializeRaceStorage } from "./raceFeatures.js";
import { communityAutomationSlashCommands, handleCommunityAutomationSlash, handleCommunityAutomationMessage, initializeCommunityAutomationStorage } from "./communityAutomationFeatures.js";

import {
    registerDashboard,
    applyExternalCommandsCatalog,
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
} from "./communityFeatures.js";
import { handleTicketsInteraction, initializeTicketStorage, flushTicketStorage } from "./ticketFeatures.js";
import { handleEngagementDashboardInteraction, initializeEngagementStorage } from "./engagementFeatures.js";
import { startEngagementTracking, handleEngagementInteraction, handleEngagementMemberAdd, handleEngagementMemberRemove, recordEngagement } from "./engagementFeatures.js";
import { handleModerationSlash, handleModerationComponent, handleModerationPrefix, openModerationPanel, initializeModerationStorage } from "./moderationFeatures.js";
import { handleInteractionFeatureButton, handleInteractionLibraryMessage, handleInteractionCatalogText, handleInteractionPrefix, handleInteractionFeatures, interactionSlashCommands, initializeInteractionLibrary, backfillInteractionLibrary } from "./interactionFeatures.js";
import { handleAutoModerationMessage, handleAutoModerationMemberAdd, handleAutoModerationBanChange, handleAutoModerationMemberRemove, handleAutoModerationMemberUpdate } from "./automodFeatures.js";
import { handleServerToolsSlash, handleServerToolsPrefix, handleServerToolsMessage, hasActiveServerToolsTemplateSession, handleServerToolsMemberAdd, handleServerToolsMemberRemove, handleServerToolsMemberUpdate, handleServerToolsBanChange, initializeServerToolsStorage, startServerTools, stopServerTools, openServerToolsDashboardPanel, handleServerToolsDashboardInteraction } from "./serverToolsFeatures.js";
import { initializeEmojiLibraryStorage, handleEmojiLibraryPrefix, getBixieSystemEmoji } from "./emojiLibrary.js";
import { attachDiscordRestDiagnostics } from "./discordRestDiagnostics.js";
// Multi-server community systems: anonymous messages, exact auto replies, museum and persistent roles.
import { handleMultiServerInteraction, handleMultiServerPrefix, handleMultiServerMessage, handleMultiServerMemberAdd, handleMultiServerMemberRemove, handleMuseumReactionAdd, handleMuseumReactionRemove, initializeMultiServerStorage } from "./multiServerFeatures.js";
import { handleBotProfileSlash, handleBotProfileInteraction } from "./botProfileFeatures.js";
import { handleBixieServerMemberAdd, refreshOfficialBixieStatusPanel } from "./bixieServerSetup.js";
import { startDiscordStorageGuard } from "./discordStorageGuard.js";
import { configureDiscordJsonStorage, getDiscordJsonStorageStatus, readDiscordStoredJson } from "./discordJsonStorage.js";
import { handleInteractiveButtons, initializeInteractiveButtons, openInteractiveButtonManager, flushInteractiveButtonStorage } from "./interactiveButtons.js";
import { runBixieMessageVisualMigration } from "./bixieMessageVisualMigration.js";
import { applyGlobalBixieBranding } from "./bixieBranding.js";


// =========================================================
// 🔐 VARIABLES DE ENTORNO
// =========================================================

const TOKEN = process.env.TOKEN;
const PORT = Number(process.env.PORT || process.env.SERVER_PORT) || 25263;
const OWNER_ID = process.env.OWNER_ID;
const BUILD_MARKER = String(process.env.BIXIE_BUILD_SHA || "unknown").slice(0, 12);
const BUILD_COMMIT_DATE = String(process.env.BIXIE_BUILD_COMMIT_DATE || "unknown").slice(0, 40);
const TTS_LOGS_ENABLED = /^(1|true|yes|on)$/i.test(String(process.env.BIXIE_TTS_LOGS || "").trim());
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
    console.error("[BIXIE] ❌ Falta la variable de entorno TOKEN.");
    process.exit(1);
}


// =========================================================
// 📁 RUTAS DEL PROYECTO
// =========================================================

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);


// =========================================================
// 📊 STATUS.JSON
// =========================================================

const STATUS_PATH = path.join(__dirname, "status.json");

async function loadStatus() {
    try {
        if (!fs.existsSync(STATUS_PATH)) {
            console.warn("[BIXIE] No existe status.json.");
            return { version: 15, language: "es", interval: 30000, statuses: [] };
        }
        const data = JSON.parse(fs.readFileSync(STATUS_PATH, "utf8"));
        if (!Array.isArray(data.statuses)) throw new Error("status.json no contiene una lista válida de estados.");
        const stored = isDatabaseReady() ? await getStoredJson("status.json", null) : null;
        const requiredVersion = Math.max(15, Number(data.version) || 15);
        if (stored && Number(stored.version) >= requiredVersion && stored.language === "es" && Array.isArray(stored.statuses)) {
            return stored;
        }
        if (isDatabaseReady()) {
            await setStoredJson("status.json", data);
            console.log("[BIXIE][STATUS] Catálogo de presencia actualizado a la versión " + requiredVersion + ".");
        }
        return data;
    } catch (error) {
        console.error("[BIXIE] Error leyendo status.json:", error.message);
        return { version: 15, language: "es", interval: 30000, statuses: [] };
    }
}

let statusConfig = await loadStatus();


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
        const text = (!client.isReady()
            ? "Bixie · iniciando conexión"
            : !primaryStorageReady
                ? "Bixie · sincronizando almacenamiento"
                : configuredText).slice(0, 128);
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
                name: String(status?.name || "custom").slice(0, 128),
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

// Diagnóstico seguro de solicitudes REST, con foco en la ruta de emojis.
attachDiscordRestDiagnostics(client.rest);

// The private Matator listeners are initialized after the public HTTP listener
// starts, so an optional integration cannot prevent the host from detecting Bixie.


// =========================================================
// 🌐 SERVIDOR EXPRESS
// =========================================================

const app = express();
app.set("trust proxy", 1);
app.use(express.json({ limit: "10mb" }));

// Dedicated child-process dashboards are routed by their own Altare hostnames.
mountBridgeWebProxy(app);
mountMatatorWebProxy(app);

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

// Website controls gate all public HTML and static-file requests while keeping
// the shared health and authenticated API routes available to Discord.
app.use((req, res, next) => {
    if (isBixieWebEnabled()) return next();
    if (req.path.startsWith("/api/") || ["/health", "/ready"].includes(req.path)) return next();
    if (!["GET", "HEAD"].includes(req.method)) return next();

    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Retry-After", "60");
    return res.status(503).type("text/plain").send("Bixie Web is currently disabled.");
});

// Public website assets come from the independent Bixie Web repository.
// A download failure must never prevent Discord from starting; a cached checkout remains usable.
// Do not hold the HTTP listener or Discord Gateway behind a remote Git clone/pull.
console.info("[BIXIE][BOOT] Iniciando servicios principales sin esperar la actualización de Bixie Web.");
void startBixieWeb({ allowCachedOnError: true }).catch(error => {
    console.error("[BIXIE][WEB] Could not prepare the separate website repository:", error.message);
});
const bixieWebStatic = express.static(getBixieWebPublicDirectory(), {
    etag: true,
    maxAge: "1h",
    setHeaders(res, filePath) {
        const file = path.basename(filePath);
        const isHtmlDocument = path.extname(filePath).toLowerCase() === ".html";
        if (isHtmlDocument || ["global-nav.js", "seasonal.css", "seasonal.js", "babel.css", "babel.js", "release-popup.js", "music-player.js", "site-effects.js"].includes(file)) {
            res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
            res.setHeader("Pragma", "no-cache");
            res.setHeader("Expires", "0");
        }
    }
});
app.use((req, res, next) => {
    if (!isBixieWebEnabled()) return next();
    return bixieWebStatic(req, res, next);
});
mountWebPortal(app, client);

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

app.get("/favicon.png", (_req, res) => {
    if (!client.isReady() || !client.user) {
        res.set("Cache-Control", "no-store");
        return res.status(503).type("text/plain").send("Bixie avatar is not ready.");
    }
    const faviconUrl = client.user.displayAvatarURL({ extension: "png", size: 256 });
    res.set("Cache-Control", "public, max-age=300, stale-while-revalidate=86400");
    return res.redirect(302, faviconUrl);
});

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
        buildDate: BUILD_COMMIT_DATE,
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
        buildDate: BUILD_COMMIT_DATE,
        discord: client.isReady() ? "connected" : "starting",
        database: isDatabaseReady() ? "discord-primary" : "starting",
        postgresSecondary: isPostgresReady() ? "connected" : "unavailable",
        uptime: Math.floor(process.uptime()),
        webRepository: getBixieWebRepositoryStatus()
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
        postgresSecondary,
        webRepository: getBixieWebRepositoryStatus()
    });
});

setRuntimeHttpHandler(app);
const httpServer = await ensureRuntimeHttpListening(PORT, "0.0.0.0");
const httpAddress = httpServer.address();
const boundHttpPort = httpAddress && typeof httpAddress === "object" ? httpAddress.port : PORT;
console.info("[BIXIE][HTTP] Aplicación principal montada en el receptor compartido.", {
    host: "0.0.0.0",
    port: boundHttpPort,
    health: "/health",
    readiness: "/ready"
});
httpServer.on("error", error => {
    console.error("[BIXIE][HTTP] Error en el servidor HTTP principal:", {
        code: error?.code || null,
        message: error?.message || String(error),
        port: boundHttpPort
    });
    process.exitCode = 1;
    setImmediate(() => process.exit(1));
});

async function startOptionalLocalBridge(label, starter, timeoutMs = 3_000) {
    let timeout = null;
    try {
        await Promise.race([
            Promise.resolve().then(starter),
            new Promise((_, reject) => {
                timeout = setTimeout(() => reject(new Error("Startup timed out after " + timeoutMs + " ms.")), timeoutMs);
            })
        ]);
        console.info("[BIXIE][BOOT] Integración local lista:", label);
    } catch (error) {
        console.error("[BIXIE][BOOT] Integración local no disponible; el arranque principal continuará:", {
            service: label,
            message: error?.message || String(error)
        });
    } finally {
        if (timeout) clearTimeout(timeout);
    }
}

// The main HTTP listener is already live. Start optional Matator integrations
// concurrently and bound their setup time before connecting the Discord Gateway.
await Promise.all([
    startOptionalLocalBridge("Matator Discord import", () => startMatatorDiscordImportBridge(client)),
    startOptionalLocalBridge("Matator Relay", () => startMatatorRelayBridge(client))
]);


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
    console.info("[BIXIE][GUILD-ROLE] Rol Bixie comprobado en " + guild.name + " (" + guild.id + ").");
    return true;
}

// La configuración de servidores se realiza con comandos Slash independientes.

client.on(Events.GuildCreate, async guild => {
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

async function runBixieStartupStep(label, operation) {
    const startedAt = Date.now();
    try {
        const result = await operation();
        console.info("[BIXIE][STARTUP] Paso completado:", {
            step: label,
            durationMs: Date.now() - startedAt
        });
        return result;
    } catch (error) {
        console.error("[BIXIE][STARTUP] Paso falló; se continuará con las demás funciones:", {
            step: label,
            durationMs: Date.now() - startedAt,
            error: error?.stack || error?.message || String(error)
        });
        return null;
    }
}

client.once(
    Events.ClientReady,
    async readyClient => { // Initialize Discord-primary JSON storage before starting feature services.
        const startupStartedAt = Date.now();
        try {
        console.info("[BIXIE][STARTUP] Señal de Discord Gateway establecida.", {
            user: readyClient.user?.tag || readyClient.user?.id || "unknown",
            guilds: readyClient.guilds.cache.size
        });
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

        await runBixieStartupStep("caché secundaria PostgreSQL", () => initializeDatabase());
        await runBixieStartupStep("configuración de Matator Relay", () => initializeMatatorRelayStore(readyClient));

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
        const brandingResult = await applyGlobalBixieBranding(readyClient).catch(error => ({
            skipped: true,
            reason: String(error?.message || error).slice(0, 500)
        }));
        console.info("[BIXIE][BRANDING] Diagnóstico de avatar y banner:", brandingResult);
        const discordImport = await importLegacyJsonFilesToDiscord().catch(error => {
            console.error("[BIXIE][DISCORD-DB] No se pudo completar la migración inicial de documentos:", error.message);
            return { failed: 1 };
        });
        console.info("[BIXIE][DISCORD-DB] Estado de la base principal:", discordImport);
        const deferredRecovery = await runBixieStartupStep("recuperación de documentos diferidos", () => recoverDeferredDiscordStoredJson()) || { queued: 0 };
        if (deferredRecovery.queued) {
            console.info("[BIXIE][DISCORD-DB][RECOVERY] Resultado de la recuperación diferida:", deferredRecovery);
        }
        await startDiscordStorageGuard(readyClient).catch(error => console.error("[BIXIE][STORAGE-GUARD] No se pudo activar la protección:", error.message));
        await initializeEmbedStorage().catch(error => console.error("[BIXIE][EMBEDS] No se pudo recuperar la biblioteca de plantillas:", error.message));
        await initializeCommandStats().catch(error => console.error("[BIXIE][COMMAND-STATS] No se pudieron cargar los contadores:", error.message));
        // Reload the status catalogue after Discord's primary documents are available.
        statusConfig = await loadStatus();
        await initializeRaceStorage().catch(error => console.error("[BIXIE][RACES] No se pudo inicializar el almacenamiento:", error.message));
        await initializeCommunityAutomationStorage().catch(error => console.error("[BIXIE][COMMUNITY] No se pudo inicializar la automatización:", error.message));
        // Los comandos Slash se sincronizan una sola vez desde registerDashboard como comandos globales.
        await initializeInteractionLibrary().catch(error => console.warn("[BIXIE][GIF] No se pudo cargar la biblioteca desde la base de datos:", error.message));
        console.info("[BIXIE][GIF] Canal de biblioteca configurado:", BIXIE_IMAGE_CHANNEL_ID);
        try {
            const gifLibraryChannel = await readyClient.channels.fetch(BIXIE_IMAGE_CHANNEL_ID);
            const permissions = gifLibraryChannel?.permissionsFor?.(readyClient.user);
            const requiredPermissions = ["ViewChannel", "ReadMessageHistory", "SendMessages"];
            const missingPermissions = requiredPermissions.filter(permission => !permissions?.has(permission));
            if (missingPermissions.length) {
                console.warn("[BIXIE][GIF] Faltan permieres en el canal de biblioteca:", missingPermissions.join(", "));
            } else {
                console.info("[BIXIE][GIF] Permieres del canal verificados.");
            }
            const result = await backfillInteractionLibrary(gifLibraryChannel);
            console.info("[BIXIE][GIF] Historial revisado:", result.scanned, "mensajes;", result.added, "GIF nuevos.");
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
            ["tickets", () => initializeTicketStorage(readyClient)],
            ["Social", refreshSocialStorage],
            ["formularios e invitaciones", initializeEngagementStorage],
            ["prefijos", loadPrefixConfig],
            ["salas de voz temporales", () => initializeTemporaryVoiceStorage(readyClient)],
            ["Torre de Babel global", () => initializeBabelTowerStorage(readyClient)],
            ["entregas programadas de roles", () => initializeScheduledRoleStorage(readyClient)]
        ];
        for (const [label, initialize] of primaryStorageInitializers) {
            await runBixieStartupStep("hidratación: " + label, initialize);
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
        await runBixieStartupStep("panel de estado oficial", refreshOfficialStatus);
        if (officialBixieStatusInterval) clearInterval(officialBixieStatusInterval);
        officialBixieStatusInterval = setInterval(refreshOfficialStatus, 5 * 60 * 1000);

        await runBixieStartupStep("TTS", () => initializeTts(readyClient));
        await runBixieStartupStep("almacenamiento de cumpleaños", initializeBirthdayStorage);
        await runBixieStartupStep("eventos de cumpleaños", () => startBirthdayEvents(readyClient));

        const guildRoleResults = await Promise.allSettled(
            [...readyClient.guilds.cache.values()].map(guild => ensureBixieGuildRole(guild))
        );
        console.info("[BIXIE][GUILD-ROLE] Revisión completada en " + guildRoleResults.length + " servidores.");
        await initializeEconomyVisualAssets(readyClient).catch(error => console.warn("[BIXIE][ECONOMY] No se pudieron preparar los banners:", error.message));
        const commandsWorker = await startCommandsProcess().catch(error => {
            console.error("[BIXIE][COMMANDS] No se pudo iniciar el worker; se conserva el catálogo local:", error.message);
            return null;
        });
        if (commandsWorker?.catalog) {
            try {
                applyExternalCommandsCatalog(commandsWorker.catalog);
                console.info("[BIXIE][COMMANDS] Catálogo externo cargado:", {
                    version: commandsWorker.catalog.version,
                    stats: commandsWorker.catalog.stats
                });
            } catch (error) {
                console.error("[BIXIE][COMMANDS] El catálogo externo no pasó la validación; se conserva el local:", error.message);
            }
        }
        await runBixieStartupStep("registro del dashboard y comandos", () => registerDashboard(readyClient));
        setXpSystemEnabledCallback(isRankupEnabled);
        setRankupCallback(sendRankupMessage);
        await runBixieStartupStep("automatizaciones de comunidad", () => startCommunityFeatures(readyClient));
        await runBixieStartupStep("eventos de economía", () => startEconomyEvents(readyClient));
        await runBixieStartupStep("herramientas del servidor", () => startServerTools(readyClient));
        await runBixieStartupStep("seguimiento de participación", () => startEngagementTracking(readyClient));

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
        console.info("[BIXIE][STARTUP] Secuencia de inicialización finalizada.", {
            durationMs: Date.now() - startupStartedAt,
            guilds: readyClient.guilds.cache.size,
            databaseReady: isDatabaseReady()
        });
        } catch (error) {
            console.error("[BIXIE][STARTUP] Error inesperado en el coordinador de arranque; el proceso y el servidor HTTP permanecerán activos:", error?.stack || error);
        }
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

// Route prefix commands before automatic-reply, community and template listeners.
// A configured auto-response or an active message workflow must never consume a command.
async function dispatchBixiePrefixMessage(message) {
    if (!message || message.author?.bot || message.webhookId) return false;
    const prefixInput = resolveBixiePrefix(message);
    if (!prefixInput) return false;

    const parts = String(prefixInput.content || "").trim().split(/\s+/).filter(Boolean);
    const commandName = normalizePrefixCommandName(parts.shift()?.toLowerCase() || "");
    const args = normalizePrefixArguments(commandName, parts);
    if (!commandName) {
        await message.reply("Escribe un comando después del prefijo. Usa **b;help** para ver la guía.").catch(() => {});
        return true;
    }

    recordCommandExecution(message.guild?.id || null, commandName, "prefix");
    if (message.guild) {
        try {
            recordServerMetric(message.guild.id, "messages").catch(error => console.error("[BIXIE] Error registrando estadística de mensajes:", error));
            recordEngagement(message.guild.id, message.author.id, "message");
            recordEngagement(message.guild.id, message.author.id, "command");
            const xp = grantMessageXp(message);
            if (xp?.leveledUp) {
                await sendRankupMessage(message.guild, message.member || await message.guild.members.fetch(message.author.id), xp);
            }
        } catch (error) {
            console.error("[BIXIE][PREFIX] Error registrando actividad del comando:", error);
        }
    }

    if (message.guild && commandName === "automod") {
        await message.reply("La moderación automática se configura desde **/ajustes-automod** o el centro **b;mod**.").catch(() => {});
        return true;
    }
    if (message.guild && (commandName === "bump-reminder" || commandName === "recordatorio")) {
        const status = getBumpReminderStatus(message.guild.id);
        const reply = !status.enabled
            ? "Los recordatorios de bump están desactivados."
            : !status.lastBumpAt
                ? "Todavía no tengo un bump confirmado para este servidor."
                : status.remainingMs > 0
                    ? "🔔 El próximo recordatorio llegará <t:" + Math.floor(status.dueAt / 1000) + ":R>."
                    : "🌷 Ya corresponde el recordatorio de bump. Si DISBOARD todavía no permite hacerlo, espera a que confirme el próximo bump.";
        await message.reply(reply).catch(() => {});
        return true;
    }
    if (message.guild && commandName === "bump") {
        const result = await recordServerBump(message.guild.id, message.author.id, "discord");
        if (result.ok) {
            await message.reply("🚀 **Bump #" + result.bumpCount + " registrado.** Tu servidor quedó destacado en **Bixie Servers**. Próximo bump disponible en 2 horas.").catch(() => {});
        } else if (result.remainingMs) {
            await message.reply("⏳ Este servidor ya hizo bump. Puedes volver a hacerlo en " + Math.ceil(result.remainingMs / 60000) + " minutos.").catch(() => {});
        } else if (result.error === "not_registered") {
            await message.reply("🌷 Primero registra este servidor en https://bixie.go.altare.global/servers y después usa el bump.").catch(() => {});
        } else {
            await message.reply("Ups, no pude registrar el bump. Intenta de nuevo en un momento.").catch(() => {});
        }
        return true;
    }

    try {
        if (message.guild) {
            const raceHandled = await handleRacePrefix(message, commandName, args);
            if (raceHandled) return true;
            const economyHandled = await handleEconomyPrefix(message, commandName, args);
            if (economyHandled) return true;
        } else {
            if (await handleRacePrefix(message, commandName, args)) return true;
            if (await handleEconomyPrefix(message, commandName, args)) return true;
        }

        if (await handleGitbotInstallPrefix(message, commandName, args, {
            client,
            registerDashboard,
            applyExternalCommandsCatalog
        })) return true;

        const controlTarget = String(args[0] || "").trim().toLowerCase();
        if (["web", "website"].includes(controlTarget) &&
            await handleBixieWebControlPrefix(message, commandName, args)) return true;
        if (await handleCommandsControlPrefix(message, commandName, args, {
            client,
            registerDashboard,
            applyExternalCommandsCatalog
        })) return true;
        if (await handleBridgeControlPrefix(message, commandName, args)) return true;
        if (await handleMatatorControlPrefix(message, commandName, args)) return true;
        if (await handleBixieWebControlPrefix(message, commandName, args)) return true;

        if (await handleModerationPrefix(message, commandName, args)) return true;
        if (await handleTtsPrefix(message, commandName, args)) return true;
        if (await handleAvatarPrefix(message, commandName, args)) return true;
        if (await handleMultiServerPrefix(message, commandName, args)) return true;
        if (await handleEmojiLibraryPrefix(client, message, commandName, args)) return true;
        if (await handleServerToolsPrefix(message, commandName, args)) return true;
        if (await handleInteractionPrefix(message, commandName, args)) return true;
    } catch (error) {
        console.error("[BIXIE][PREFIX] Error ejecutando un comando especializado:", error);
        await message.reply("No pude completar ese comando. Revisa los permisos y vuelve a intentarlo.").catch(() => {});
        return true;
    }

    if (!message.guild) {
        const dmSafeCommands = new Set([
            "help", "ayuda", "profile", "perfil", "tip", "thought", "consejo",
            "fileurl", "upload", "uploadfile", "imageurl", "imagen", "img",
            "placeholders", "placeholder", "variables", "social", "profile-customize", "afk-embed"
        ]);
        if (!dmSafeCommands.has(commandName)) {
            await message.reply("En mensajes directos están disponibles ayuda, perfil, actividades económicas y razas. Usa b;ayuda para empezar.").catch(() => {});
            return true;
        }
    }

    if (message.guild && ["tickets", "ticket"].includes(commandName)) {
        await message.reply("🎟️ Para administrar tickets ejecuta **/ajustes-tickets**.").catch(() => {});
        return true;
    }
    if (commandName === "prefix") {
        await handlePrefixCommand(message, args);
        return true;
    }

    try {
        await handleCommand(message, commandName, args);
    } catch (error) {
        console.error("[BIXIE][PREFIX] Error ejecutando comando:", error);
        await message.reply("No pude completar ese comando. Usa **b;help** para consultar la guía.").catch(() => {});
    }
    return true;
}

// 💬 MENSAJES CON PREFIJO
// =========================================================

client.on(
    Events.MessageCreate,
    async message => {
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

        // Prefix commands must run before moderation filters, bridge relays or message automations.
        if (await dispatchBixiePrefixMessage(message)) return;


        if (!message.author.bot && !message.webhookId) {
            try { await handleDiscordBridgeMessage(message); }
            catch (error) { console.error("[BIXIE][BRIDGE] Error retransmitiendo un mensaje de Discord:", error.message); }
        }

        if (!message.author.bot && message.channelId === BIXIE_IMAGE_CHANNEL_ID) {
            try { if (await handleInteractionCatalogText(message)) return; }
            catch (error) { console.error("[BIXIE][GIF] Error mostrando el catálogo:", error); }
            console.info("[BIXIE][GIF] Mensaje recibido en biblioteca:", {
                channelId: message.channelId,
                contentLength: String(message.content || "").length,
                attachments: message.attachments?.size || 0
            });
            try { if (await handleInteractionLibraryMessage(message)) return; }
            catch (error) { console.error("[BIXIE][GIF] Error registrando GIF de la biblioteca:", error); await message.reply("No pude guardar eeres GIF. Revisa los registros de Bixie e inténtalo de nuevo.").catch(() => {}); return; }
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

        // El TTS personal se procesa antes que las automatizaciones que pueden finalizar el evento.
        try {
            const messagePrefixInput = resolveBixiePrefix(message);
            if (await handleTtsMessage(message, messagePrefixInput?.prefix || (message.guild ? getGuildPrefix(message.guild.id) : "b;"))) return;
        } catch (error) {
            if (TTS_LOGS_ENABLED) console.error("[BIXIE][TTS] Error procesando el mensaje:", error);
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
                        if (TTS_LOGS_ENABLED) console.error("[BIXIE][TTS] Error ejecutando los ajustes personales:", error);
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

        // Commands get priority over auto-replies and other message consumers.
        // This prevents prefix invocations from being swallowed by community workflows.
        if (await dispatchBixiePrefixMessage(message)) return;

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

            if (prefixCommand === "automod") {
                await message.reply("La moderación automática se configura desde **/ajustes-automod** o el centro **b;mod**.").catch(()=>{});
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
            // Prefix changes are dispatched later with the other canonical Bixie commands.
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

        if (await handleGitbotInstallPrefix(message, commandName, args, {
            client,
            registerDashboard,
            applyExternalCommandsCatalog
        })) return;

        const controlTarget = String(args[0] || "").trim().toLowerCase();
        if (["web", "website"].includes(controlTarget)) {
            if (await handleBixieWebControlPrefix(message, commandName, args)) return;
        }
        if (await handleCommandsControlPrefix(message, commandName, args, {
            client,
            registerDashboard,
            applyExternalCommandsCatalog
        })) return;
        if (await handleBridgeControlPrefix(message, commandName, args)) return;
        if (await handleMatatorControlPrefix(message, commandName, args)) return;
        if (await handleBixieWebControlPrefix(message, commandName, args)) return;

        try {
            if (await handleModerationPrefix(message, commandName, args)) return;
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
        if (commandName === "prefix") { await handlePrefixCommand(message, args); return; }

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
            if (interaction.isChatInputCommand() && interaction.commandName === "bridge") {
                await handleDiscordBridgeCommand(interaction);
                return;
            }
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
                if (interaction.__bixieLoadingFeedbackShown && interaction.deferred) {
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

const SHUTDOWN_DEADLINE_MS = 30_000;
let shutdownStarted = false;

async function gracefulShutdown(signal) {
    if (shutdownStarted) return;
    shutdownStarted = true;

    // A hard deadline guarantees that the host receives an exited process even
    // when a storage queue, a child startup, or an HTTP connection never settles.
    const shutdownDeadline = setTimeout(() => {
        console.error("[BIXIE][SHUTDOWN] Se agotó el tiempo total de apagado; forzando salida.");
        process.exit(1);
    }, SHUTDOWN_DEADLINE_MS);

    const shutdownResults = [];
    const runStep = async (name, operation, timeoutMs = 8_000) => {
        const result = await runShutdownStep(name, operation, { timeoutMs });
        shutdownResults.push({ name, ...result });
        return result;
    };

    try {
        console.info("[BIXIE][SHUTDOWN] Señal recibida:", signal);

        if (statusRotationInterval) { clearInterval(statusRotationInterval); statusRotationInterval = null; }
        if (officialBixieStatusInterval) { clearInterval(officialBixieStatusInterval); officialBixieStatusInterval = null; }
        if (voiceXpInterval) { clearInterval(voiceXpInterval); voiceXpInterval = null; }

        // Detener los servicios periódicos únicamente durante el apagado.
        stopLogicBackgroundTasks();
        stopEconomyEvents();
        stopBirthdayEvents();
        stopScheduledRoleEvents();
        stopCommunityFeatures();
        stopServerTools();
        stopTts();

        // Independent children stop in parallel; each has its own hard limit.
        await Promise.all([
            runStep("worker de comandos", () => stopCommandsProcess({ shutdown: true }), 7_000),
            runStep("Bixie Bridge", () => stopBridgeProcess({ shutdown: true }), 11_000),
            runStep("Matator", () => stopMatatorProcess({ shutdown: true }), 11_000)
        ]);

        // Close all private Matator listeners and disable public pages before flushing stores.
        await Promise.all([
            runStep("puente local de importación Matator", () => stopMatatorDiscordImportBridge(), 2_000),
            runStep("relay local Matator", () => stopMatatorRelayBridge(), 2_000),
            runStep("páginas públicas Bixie Web", () => stopBixieWeb(), 2_000)
        ]);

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

        // Keep the existing parallel flush, but never let one stuck promise block shutdown forever.
        await Promise.all(flushTasks.map(([name, flush]) =>
            runStep("guardado: " + name, () => flush(), 9_000)
        ));

        const httpResult = await runStep("servidor HTTP principal", () => new Promise((resolve, reject) => {
            if (!httpServer.listening) return resolve();
            httpServer.close(error => error ? reject(error) : resolve());
        }), 2_500);

        if (httpResult.status !== "completed") {
            try { httpServer.closeAllConnections?.(); } catch {}
        }

        await runStep("base de datos", () => closeDatabase(), 3_500);

        try {
            client.destroy();
        } catch (error) {
            console.error("[BIXIE][SHUTDOWN] Error cerrando Discord:", error.message);
            shutdownResults.push({ name: "cliente Discord", status: "failed", error });
        }

        const failed = shutdownResults.filter(result => result.status !== "completed");
        if (failed.length) {
            console.error("[BIXIE][SHUTDOWN] Cierre con tareas incompletas:", failed.map(item => ({
                name: item.name,
                status: item.status,
                error: item.error?.message || item.error || null
            })));
        } else {
            console.info("[BIXIE][SHUTDOWN] Apagado ordenado completado.");
        }

        clearTimeout(shutdownDeadline);
        process.exit(failed.length ? 1 : 0);
    } catch (error) {
        console.error("[BIXIE][SHUTDOWN] Error inesperado durante el apagado:", error);
        try { client.destroy(); } catch {}
        clearTimeout(shutdownDeadline);
        process.exit(1);
    }
}

process.once("SIGTERM", () => gracefulShutdown("SIGTERM"));
process.once("SIGINT", () => gracefulShutdown("SIGINT"));

client.on("error", error => {
    console.error("[BIXIE][DISCORD] Error del cliente Gateway:", error?.stack || error);
});
client.on("shardError", error => {
    console.error("[BIXIE][DISCORD] Error de conexión WebSocket:", error?.stack || error);
});
client.on("shardDisconnect", (event, shardId) => {
    console.warn("[BIXIE][DISCORD] Shard desconectado.", {
        shardId,
        code: event?.code ?? null,
        reason: String(event?.reason || "").slice(0, 200)
    });
});
client.login(TOKEN).catch(error => {
    console.error("[BIXIE][STARTUP] No se pudo establecer conexión con Discord Gateway:", error?.stack || error);
    void gracefulShutdown("DISCORD_LOGIN_FAILED");
});


// =========================================================
// 📤 EXPORTACIONES
// =========================================================

export {
    client,
    OWNER_ID,
    GIF_TOKEN
};
