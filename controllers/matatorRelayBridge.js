import { createServer } from "node:http";
import { createHash, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { MessageFlags, PermissionFlagsBits } from "discord.js";
import { getStoredJson, setStoredJson } from "../database.js";
import { parseDiscordInviteUrl } from "./matatorDiscordImportBridge.js";
import { addBabelTowerBlock } from "../babelTowerFeatures.js";

const STORAGE_KEY = "bixie-matator-relay.json";
const MAX_REQUEST_BYTES = 16 * 1024;
const MAX_OUTBOX_ITEMS = 500;
const MESSAGE_TTL_MS = 15 * 60 * 1000;
const COOLDOWN_MS = 5_000;
const ID_PATTERN = /^[A-Za-z0-9_-]{3,100}$/;
let relayServer = null;
let relayEnvironment = null;
let discordClient = null;
let state = { version: 2, servers: {}, matatorServers: {} };
let stateLoaded = false;
const outbox = [];
const cooldowns = new Map();
const seenMatatorMessages = new Map();

function sendJson(response, statusCode, payload) {
    const body = JSON.stringify(payload);
    response.writeHead(statusCode, {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Length": Buffer.byteLength(body),
        "Cache-Control": "no-store"
    });
    response.end(body);
}

function readJson(request) {
    return new Promise((resolve, reject) => {
        let body = "";
        let bytes = 0;
        request.setEncoding("utf8");
        request.on("data", chunk => {
            bytes += Buffer.byteLength(chunk);
            if (bytes > MAX_REQUEST_BYTES) {
                reject(Object.assign(new Error("Request body is too large."), { statusCode: 413 }));
                request.destroy();
                return;
            }
            body += chunk;
        });
        request.on("end", () => {
            try {
                resolve(JSON.parse(body || "{}"));
            } catch {
                reject(Object.assign(new Error("Invalid JSON body."), { statusCode: 400 }));
            }
        });
        request.on("error", reject);
    });
}

function isAuthorised(request) {
    const supplied = String(request.headers.authorization || "");
    const expected = "Bearer " + String(relayEnvironment?.BIXIE_MATATOR_RELAY_TOKEN || "");
    const left = Buffer.from(supplied);
    const right = Buffer.from(expected);
    return left.length === right.length && timingSafeEqual(left, right);
}

function cleanId(value, label) {
    const result = String(value || "").trim();
    if (!ID_PATTERN.test(result)) {
        throw Object.assign(new Error(label + " is not a valid ID."), { statusCode: 400 });
    }
    return result;
}

function parseMatatorInviteUrl(value) {
    let url;
    try {
        url = new URL(String(value || "").trim());
    } catch {
        throw Object.assign(new Error("Enter a valid Matador invite link."), { statusCode: 400 });
    }
    if (
        url.protocol !== "https:" ||
        !["matador.chat", "www.matador.chat"].includes(url.hostname.toLowerCase()) ||
        url.username || url.password || url.port ||
        url.pathname === "/" || url.pathname.length < 2
    ) {
        throw Object.assign(new Error("Use an HTTPS invite link hosted on matador.chat."), { statusCode: 400 });
    }
    return url.toString();
}

function pruneTransientState() {
    const now = Date.now();
    while (outbox.length && now - outbox[0].createdAt > MESSAGE_TTL_MS) outbox.shift();
    for (const [key, timestamp] of cooldowns) {
        if (now - timestamp > 60_000) cooldowns.delete(key);
    }
    for (const [key, timestamp] of seenMatatorMessages) {
        if (now - timestamp > MESSAGE_TTL_MS) seenMatatorMessages.delete(key);
    }
}

function consumeCooldown(platform, serverId, userId) {
    pruneTransientState();
    const key = platform + ":" + serverId + ":" + userId;
    const now = Date.now();
    const previous = cooldowns.get(key) || 0;
    if (now - previous < COOLDOWN_MS) return false;
    cooldowns.set(key, now);
    return true;
}

async function ensureStateLoaded() {
    if (stateLoaded) return;
    const stored = await getStoredJson(STORAGE_KEY, null);
    if (stored && typeof stored === "object" && [1, 2].includes(Number(stored.version)) &&
        stored.servers && typeof stored.servers === "object") {
        state = {
            version: 2,
            servers: stored.servers,
            matatorServers: stored.matatorServers && typeof stored.matatorServers === "object"
                ? stored.matatorServers
                : {}
        };
    }
    stateLoaded = true;
}

async function saveState() {
    state.version = 2;
    state.matatorServers ||= {};
    await setStoredJson(STORAGE_KEY, state);
}

function getDiscordServerConfig(serverId) {
    return state.servers[String(serverId)] || null;
}

function getActivePair(discordServerId, matatorServerId) {
    const discordConfig = getDiscordServerConfig(discordServerId);
    const matatorConfig = state.matatorServers[String(matatorServerId)] || null;
    if (!discordConfig || !matatorConfig) return null;
    if (String(discordConfig.matatorServerId) !== String(matatorServerId)) return null;
    if (String(matatorConfig.discordServerId) !== String(discordServerId)) return null;
    return { discord: discordConfig, matator: matatorConfig };
}

async function verifyDiscordServer(inviteUrl, discordServerId) {
    if (!discordClient?.isReady?.()) {
        throw Object.assign(new Error("Discord is not ready to verify the invite yet."), { statusCode: 503 });
    }
    const inviteCode = parseDiscordInviteUrl(inviteUrl);
    let invite;
    try {
        invite = await discordClient.fetchInvite(inviteCode);
    } catch {
        throw Object.assign(new Error("Discord could not verify that invite. Check that it is valid and has not expired."), { statusCode: 400 });
    }
    const inviteServerId = String(invite.guild?.id || invite.guildId || "");
    if (inviteServerId !== discordServerId) {
        throw Object.assign(new Error("The Discord invite does not belong to the server ID you entered."), { statusCode: 400 });
    }

    let guild;
    try {
        guild = await discordClient.guilds.fetch(discordServerId);
    } catch {
        throw Object.assign(new Error("Bixie is not a member of that Discord server."), { statusCode: 403 });
    }
    const botMember = await guild.members.fetchMe().catch(() => null);
    if (!botMember) {
        throw Object.assign(new Error("Bixie could not verify its membership in that Discord server."), { statusCode: 403 });
    }
    return guild;
}

function safeText(value, maxLength = 1800) {
    return String(value || "")
        .replace(/@everyone/gi, "@\u200beveryone")
        .replace(/@here/gi, "@\u200bhere")
        .replace(/<@/g, "<@\u200b")
        .slice(0, maxLength);
}

function safeLabel(value) {
    return String(value || "Unknown user")
        .replace(/[\r\n*_~|<>]/g, "")
        .replaceAll(String.fromCharCode(96), "")
        .slice(0, 80) || "Unknown user";
}

function formatRelayMessage(platform, username, content) {
    return "**[" + platform + "] " + safeLabel(username) + "**\n" + safeText(content);
}

async function sendToDiscord(discordConfig, platform, username, content) {
    const channel = await discordClient.channels.fetch(String(discordConfig.discordChannelId)).catch(() => null);
    if (!channel || !channel.isTextBased?.() || typeof channel.send !== "function") {
        throw new Error("The configured Discord channel is not available to Bixie.");
    }
    const botMember = channel.guild?.members?.me;
    const permissions = botMember ? channel.permissionsFor(botMember) : null;
    if (!permissions?.has([PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages])) {
        throw new Error("Bixie no longer has permission to view and send messages in the connected Discord channel.");
    }
    await channel.send({
        content: formatRelayMessage(platform, username, content),
        allowedMentions: { parse: [] }
    });
}

function enqueueForMatator(matatorConfig, username, content, sourceMessageId) {
    pruneTransientState();
    if (outbox.length >= MAX_OUTBOX_ITEMS) outbox.shift();
    outbox.push({
        id: randomUUID(),
        sourceMessageId: String(sourceMessageId || ""),
        targetServerId: String(matatorConfig.matatorServerId),
        targetChannelId: String(matatorConfig.matatorChannelId),
        platform: "Discord",
        username: safeLabel(username),
        content: safeText(content),
        createdAt: Date.now()
    });
}

async function handleMatatorConfig(payload) {
    const matatorServerId = cleanId(payload.matator_server_id, "Matador server ID");
    const matatorChannelId = cleanId(payload.matator_channel_id, "Matador channel ID");
    const discordServerId = cleanId(payload.discord_server_id, "Discord server ID");
    const discordInviteUrl = String(payload.discord_invite_url || "").trim();
    if (discordInviteUrl.length > 500) throw Object.assign(new Error("The Discord invite link is too long."), { statusCode: 400 });
    await verifyDiscordServer(discordInviteUrl, discordServerId);

    const discordConfig = getDiscordServerConfig(discordServerId);
    if (discordConfig && String(discordConfig.discordChannelId || "")) {
        const guild = await discordClient.guilds.fetch(discordServerId);
        const channel = await guild.channels.fetch(String(discordConfig.discordChannelId)).catch(() => null);
        const permissions = channel?.permissionsFor?.(guild.members.me);
        if (!channel || !permissions?.has([PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages])) {
            throw Object.assign(new Error("Bixie cannot view or send messages in the Discord channel configured for this bridge."), { statusCode: 403 });
        }
    }

    const config = {
        matatorServerId,
        matatorChannelId,
        discordServerId,
        verifiedAt: Date.now()
    };
    state.matatorServers[matatorServerId] = config;
    await saveState();
    const active = Boolean(getActivePair(discordServerId, matatorServerId));
    console.info("[BIXIE][BRIDGE] Matator endpoint registered.", {
        matatorServerId,
        discordServerId,
        active
    });
    return { ok: true, active, status: active ? "connected" : "waiting-for-discord-setup" };
}

async function handleMatatorMessage(payload) {
    const matatorServerId = cleanId(payload.matator_server_id, "Matador server ID");
    const matatorChannelId = cleanId(payload.matator_channel_id, "Matador channel ID");
    const userId = cleanId(payload.user_id, "Matador user ID");
    const messageId = String(payload.message_id || "").trim();
    const content = String(payload.content || "").trim();
    const username = safeLabel(payload.username);
    if (!messageId || messageId.length > 160 || !content) return { ok: true, ignored: true };
    if (content.length > 1800) throw Object.assign(new Error("Messages must contain no more than 1,800 characters."), { statusCode: 400 });
    pruneTransientState();
    if (seenMatatorMessages.has(messageId)) return { ok: true, duplicate: true };
    const endpoint = state.matatorServers[matatorServerId] || null;
    if (!endpoint || endpoint.matatorChannelId !== matatorChannelId) {
        throw Object.assign(new Error("This Matador channel is not registered with Bixie Relay."), { statusCode: 403 });
    }
    const pair = getActivePair(endpoint.discordServerId, matatorServerId);
    if (!pair) throw Object.assign(new Error("The Discord and Matador servers have not completed their mutual setup."), { statusCode: 409 });
    seenMatatorMessages.set(messageId, Date.now());
    if (!consumeCooldown("matator", matatorServerId, userId)) {
        return { ok: true, cooldown: true };
    }
    await sendToDiscord(pair.discord, "Matador", username, content);
    return { ok: true, delivered: true };
}


export function createMatatorBabelUserSnowflake(matatorUserId) {
    const userId = String(matatorUserId || "").trim();
    if (!ID_PATTERN.test(userId)) {
        throw Object.assign(new Error("Matator user ID is invalid."), { statusCode: 400 });
    }
    const digest = createHash("sha256")
        .update("bixie-matator-babel:v1:" + userId)
        .digest("hex")
        .slice(0, 16);
    const pseudonymousId = 90000000000000000000n + (BigInt("0x" + digest) % 900000000000000000n);
    return pseudonymousId.toString();
}

async function handleMatatorBabelContribution(payload) {
    const matatorServerId = cleanId(payload.matator_server_id, "Matator server ID");
    const matatorUserId = cleanId(payload.user_id, "Matator user ID");
    const matatorServer = state.matatorServers[matatorServerId];
    if (!matatorServer) {
        throw Object.assign(new Error("Matator server is not registered with Bixie Relay."), { statusCode: 403 });
    }
    if (!getActivePair(String(matatorServer.discordServerId || ""), matatorServerId)) {
        throw Object.assign(new Error("Complete the Discord side of /bridge before adding a Babel Tower block."), { statusCode: 409 });
    }
    const message = String(payload.message || "").trim();
    if (!message || message.length > 180) {
        throw Object.assign(new Error("The Babel Tower message must contain 1 to 180 characters."), { statusCode: 400 });
    }
    const userSnowflake = createMatatorBabelUserSnowflake(matatorUserId);
    const result = await addBabelTowerBlock({
        userId: userSnowflake,
        username: safeText(payload.username || "Matator member", 80),
        message,
        shape: payload.shape,
        color: payload.color
    });
    const baseUrl = String(process.env.PUBLIC_BASE_URL || "https://bixie.go.altare.global").replace(/\/+$/, "");
    if (!result?.ok) {
        return {
            ok: false,
            error: result?.error || "not_added",
            remaining_ms: Math.max(0, Number(result?.remainingMs) || 0),
            page_url: baseUrl + "/babel"
        };
    }
    return {
        ok: true,
        block_number: Number(result.block?.number) || null,
        total_blocks: Number(result.totalBlocks) || null,
        page_url: baseUrl + "/babel"
    };
}

async function handleRequest(request, response) {
    const parsedUrl = new URL(request.url || "/", "http://127.0.0.1");
    const route = parsedUrl.pathname;
    if (!isAuthorised(request)) {
        sendJson(response, 401, { error: "Unauthorised." });
        return;
    }

    try {
        if (request.method === "POST" && route === "/matator/config") {
            const payload = await readJson(request);
            sendJson(response, 200, await handleMatatorConfig(payload));
            return;
        }
        if (request.method === "POST" && route === "/matator/disconnect") {
            const payload = await readJson(request);
            const serverId = cleanId(payload.matator_server_id, "Matador server ID");
            delete state.matatorServers[serverId];
            await saveState();
            for (let i = outbox.length - 1; i >= 0; i--) {
                if (outbox[i].targetServerId === serverId) outbox.splice(i, 1);
            }
            sendJson(response, 200, { ok: true });
            return;
        }
        if (request.method === "POST" && route === "/matator/message") {
            const payload = await readJson(request);
            sendJson(response, 200, await handleMatatorMessage(payload));
            return;
        }
        if (request.method === "POST" && route === "/matator/babel") {
            const payload = await readJson(request);
            const result = await handleMatatorBabelContribution(payload);
            sendJson(response, 200, result);
            return;
        }
        if (request.method === "GET" && route === "/outbox") {
            const serverId = cleanId(parsedUrl.searchParams.get("server_id"), "Matador server ID");
            pruneTransientState();
            sendJson(response, 200, {
                messages: outbox.filter(item => item.targetServerId === serverId).slice(0, 50)
                    .map(item => ({
                        id: item.id,
                        channel_id: item.targetChannelId,
                        platform: item.platform,
                        username: item.username,
                        content: item.content
                    }))
            });
            return;
        }
        if (request.method === "POST" && route === "/ack") {
            const payload = await readJson(request);
            const id = String(payload.id || "");
            const index = outbox.findIndex(item => item.id === id);
            if (index >= 0) outbox.splice(index, 1);
            sendJson(response, 200, { ok: true });
            return;
        }
        if (request.method === "GET" && route === "/status") {
            const discordServerId = cleanId(parsedUrl.searchParams.get("discord_server_id"), "Discord server ID");
            const matatorServerId = cleanId(parsedUrl.searchParams.get("matator_server_id"), "Matador server ID");
            const active = Boolean(getActivePair(discordServerId, matatorServerId));
            sendJson(response, 200, {
                ok: true,
                active,
                matator_registered: Boolean(state.matatorServers[matatorServerId]),
                discord_channel_id: getDiscordServerConfig(discordServerId)?.discordChannelId || null,
                matator_channel_id: state.matatorServers[matatorServerId]?.matatorChannelId || null
            });
            return;
        }
        sendJson(response, 404, { error: "Not found." });
    } catch (error) {
        sendJson(response, Number(error.statusCode) || 502, {
            error: String(error.message || "Bixie Relay request failed.").slice(0, 300)
        });
    }
}

export async function initializeMatatorRelayStore(client) {
    discordClient = client;
    const stored = await getStoredJson(STORAGE_KEY, null);
    if (stored && typeof stored === "object" && [1, 2].includes(Number(stored.version)) &&
        stored.servers && typeof stored.servers === "object") {
        state = {
            version: 2,
            servers: stored.servers,
            matatorServers: stored.matatorServers && typeof stored.matatorServers === "object"
                ? stored.matatorServers
                : {}
        };
    }
    stateLoaded = true;
    return { servers: Object.keys(state.servers).length };
}

export async function startMatatorRelayBridge(client) {
    discordClient = client;
    if (relayServer && relayEnvironment) return { ...relayEnvironment };
    relayEnvironment = {
        BIXIE_MATATOR_RELAY_TOKEN: randomBytes(32).toString("hex"),
        BIXIE_MATATOR_RELAY_URL: ""
    };
    relayServer = createServer((request, response) => {
        if (request.socket.remoteAddress && !["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(request.socket.remoteAddress)) {
            sendJson(response, 403, { error: "Local access only." });
            return;
        }
        void handleRequest(request, response);
    });
    await new Promise((resolve, reject) => {
        relayServer.once("error", reject);
        relayServer.listen(0, "127.0.0.1", resolve);
    });
    const address = relayServer.address();
    if (!address || typeof address === "string") {
        await stopMatatorRelayBridge();
        throw new Error("Could not allocate the local Matator Relay bridge.");
    }
    relayEnvironment.BIXIE_MATATOR_RELAY_URL = "http://127.0.0.1:" + address.port;
    console.info("[BIXIE][BRIDGE] Authenticated localhost relay bridge is ready.");
    return { ...relayEnvironment };
}

export function getMatatorRelayBridgeEnvironment() {
    return relayEnvironment ? { ...relayEnvironment } : {};
}

export async function handleDiscordBridgeCommand(interaction) {
    if (!interaction.guild) {
        await interaction.reply({
            content: "Run /bridge inside the Discord server you want to connect.",
            flags: MessageFlags.Ephemeral
        });
        return true;
    }

    const canManage = interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild) ||
        interaction.memberPermissions?.has(PermissionFlagsBits.Administrator) ||
        interaction.guild.ownerId === interaction.user.id;
    if (!canManage) {
        await interaction.reply({
            content: "You need Manage Server to configure Bixie Relay.",
            flags: MessageFlags.Ephemeral
        });
        return true;
    }

    // Storage reads/writes can take longer than Discord's initial acknowledgement window.
    // Acknowledge first, then edit the private response once the operation finishes.
    try {
        await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    } catch (error) {
        console.warn("[BIXIE][BRIDGE] Could not defer the Discord interaction:", error?.message || error);
        return true;
    }

    const respond = content => interaction.editReply({ content: String(content || "") });

    try {
        await ensureStateLoaded();
        const action = interaction.options.getSubcommand();

        if (action === "setup") {
            const inviteUrl = String(interaction.options.getString("matator_invite") || "").trim();
            const matatorServerId = String(interaction.options.getString("matator_server_id") || "").trim();
            const selectedChannel = interaction.options.getChannel("discord_channel");
            const channelId = String(selectedChannel?.id || "").trim();

            let parsedInvite;
            try {
                parsedInvite = parseMatatorInviteUrl(inviteUrl);
                cleanId(matatorServerId, "Matador server ID");
                cleanId(channelId, "Discord channel ID");
            } catch (error) {
                await respond(error.message);
                return true;
            }

            const channel = await interaction.guild.channels.fetch(channelId).catch(() => null);
            const botMember = interaction.guild.members.me ||
                await interaction.guild.members.fetchMe().catch(() => null);
            const permissions = channel && botMember ? channel.permissionsFor(botMember) : null;
            if (!channel ||
                String(channel.guildId || interaction.guild.id) !== String(interaction.guild.id) ||
                !channel.isTextBased?.() ||
                typeof channel.send !== "function" ||
                !permissions?.has([PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages])) {
                await respond("Select a text channel in this Discord server where Bixie can view and send messages.");
                return true;
            }

            state.servers[interaction.guild.id] = {
                discordServerId: interaction.guild.id,
                discordChannelId: channel.id,
                matatorServerId,
                matatorInviteUrl: parsedInvite,
                updatedAt: Date.now()
            };
            await saveState();

            const active = Boolean(getActivePair(interaction.guild.id, matatorServerId));
            await respond(
                active
                    ? "Bixie Relay is connected. Messages in <#" + channel.id + "> will be shared with the selected Matator channel."
                    : "Discord side saved. Now run /bridge on Matator, choose Setup, select the Matator destination channel, and enter this Discord server's invite and ID. Relay activates when both sides match."
            );
            console.info("[BIXIE][BRIDGE] Discord endpoint configured.", {
                discordServerId: interaction.guild.id,
                discordChannelId: channel.id,
                matatorServerId,
                active
            });
            return true;
        }

        if (action === "status") {
            const config = getDiscordServerConfig(interaction.guild.id);
            if (!config) {
                await respond("Bixie Relay is not configured in this Discord server. Run /bridge setup to select its destination channel.");
                return true;
            }

            const active = Boolean(getActivePair(interaction.guild.id, config.matatorServerId));
            await respond([
                "**Bixie Relay status**",
                "Discord channel: <#" + config.discordChannelId + ">",
                "Matator server ID: " + config.matatorServerId,
                "Matator channel: " + (state.matatorServers[String(config.matatorServerId)]?.matatorChannelId || "Waiting for Matator setup"),
                "Connection: " + (active ? "Connected" : "Waiting for Matator's matching setup"),
                "Cooldown: 5 seconds per user"
            ].join("\n"));
            return true;
        }

        if (action === "disconnect") {
            const previous = state.servers[interaction.guild.id];
            if (!previous) {
                await respond("This Discord server has no Bixie Relay connection to disconnect.");
                return true;
            }

            delete state.servers[interaction.guild.id];
            if (previous.matatorServerId) {
                delete state.matatorServers[String(previous.matatorServerId)];
            }
            await saveState();

            for (let i = outbox.length - 1; i >= 0; i--) {
                if (outbox[i].targetServerId === String(previous.matatorServerId)) {
                    outbox.splice(i, 1);
                }
            }

            await respond("Bixie Relay has been disconnected for this Discord server.");
            console.info("[BIXIE][BRIDGE] Discord endpoint disconnected.", {
                discordServerId: interaction.guild.id,
                matatorServerId: previous.matatorServerId
            });
            return true;
        }

        await respond("Choose setup, status or disconnect.");
        return true;
    } catch (error) {
        console.error("[BIXIE][BRIDGE] Discord command failed:", error);
        await respond(
            "Bixie Relay could not complete that operation: " +
            String(error?.message || "Unknown error.").slice(0, 220)
        ).catch(replyError => {
            console.warn("[BIXIE][BRIDGE] Could not update the deferred response:", replyError?.message || replyError);
        });
        return true;
    }
}

export async function handleDiscordBridgeMessage(message) {
    if (!message?.guild || message.author?.bot || message.webhookId || !message.content) return false;
    if (!stateLoaded) return false;
    const config = getDiscordServerConfig(message.guild.id);
    if (!config || String(message.channelId) !== String(config.discordChannelId)) return false;
    const pair = getActivePair(message.guild.id, config.matatorServerId);
    if (!pair) return false;
    const content = String(message.content || "").trim();
    if (!content || content.length > 1800) return false;
    if (!consumeCooldown("discord", message.guild.id, message.author.id)) return true;
    enqueueForMatator(pair.matator, message.author.username || message.author.globalName, content, message.id);
    return true;
}

export async function stopMatatorRelayBridge() {
    const server = relayServer;
    relayServer = null;
    relayEnvironment = null;
    if (!server?.listening) return;
    await new Promise(resolve => server.close(() => resolve()));
}
