import { createServer } from "node:http";
import { randomBytes, timingSafeEqual } from "node:crypto";
import { PermissionFlagsBits } from "discord.js";
import { discordRoleToMatador } from "bixie-bridge";

const MAX_REQUEST_BYTES = 16 * 1024;
const DISCORD_ID_PATTERN = /^\d{15,22}$/;
let bridgeServer = null;
let bridgeEnvironment = null;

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
    const expected = "Bearer " + String(bridgeEnvironment?.BIXIE_DISCORD_IMPORT_TOKEN || "");
    const left = Buffer.from(supplied);
    const right = Buffer.from(expected);
    return left.length === right.length && timingSafeEqual(left, right);
}

export function parseDiscordInviteUrl(value) {
    let url;
    try {
        url = new URL(String(value || "").trim());
    } catch {
        throw new Error("Enter a valid Discord invite link.");
    }

    if (url.protocol !== "https:" || url.username || url.password || url.port) {
        throw new Error("Use an official HTTPS Discord invite link.");
    }

    const host = url.hostname.toLowerCase();
    let code = "";
    if (host === "discord.gg") {
        code = url.pathname.split("/").filter(Boolean)[0] || "";
    } else if (["discord.com", "www.discord.com", "discordapp.com", "www.discordapp.com"].includes(host)) {
        const parts = url.pathname.split("/").filter(Boolean);
        if (parts[0]?.toLowerCase() === "invite") code = parts[1] || "";
    }

    if (!/^[a-z0-9-]{2,100}$/i.test(code)) {
        throw new Error("The link must be a standard discord.gg or discord.com/invite link.");
    }
    return code;
}

function serialisePermissionOverwrite(overwrite) {
    return {
        id: String(overwrite.id),
        type: Number(overwrite.type),
        allow: overwrite.allow.bitfield.toString(),
        deny: overwrite.deny.bitfield.toString()
    };
}

function serialiseRole(role) {
    const translated = discordRoleToMatador({
        id: String(role.id),
        name: String(role.name || ""),
        permissions: role.permissions.bitfield.toString(),
        color: Number(role.color) || 0,
        position: Number(role.position) || 0,
        managed: Boolean(role.managed),
        hoist: Boolean(role.hoist),
        mentionable: Boolean(role.mentionable)
    });

    return {
        id: String(role.id),
        name: String(role.name || "").slice(0, 100),
        permissions: role.permissions.bitfield.toString(),
        colour: Number(role.color) || 0,
        position: Number(role.position) || 0,
        managed: Boolean(role.managed),
        hoist: Boolean(role.hoist),
        mentionable: Boolean(role.mentionable),
        bridge_translation: {
            spec: "bixie-bridge",
            version: 1,
            matador_role: translated.payload,
            unsupported_permissions: translated.metadata.unsupported_permissions
        }
    };
}

function serialiseChannel(channel) {
    return {
        id: String(channel.id),
        name: String(channel.name || "").slice(0, 100),
        type: Number(channel.type),
        parent_id: channel.parentId ? String(channel.parentId) : null,
        position: Number(channel.position) || 0,
        topic: typeof channel.topic === "string" ? channel.topic.slice(0, 1024) : null,
        overwrites: [...(channel.permissionOverwrites?.cache?.values?.() || [])]
            .map(serialisePermissionOverwrite)
    };
}

async function createSnapshot(client, inviteUrl, guildId) {
    if (!DISCORD_ID_PATTERN.test(guildId)) {
        throw Object.assign(new Error("The Discord server ID is not valid."), { statusCode: 400 });
    }

    const inviteCode = parseDiscordInviteUrl(inviteUrl);
    let invite;
    try {
        invite = await client.fetchInvite(inviteCode);
    } catch {
        throw Object.assign(new Error("Discord could not verify that invite. Check that it is valid and has not expired."), { statusCode: 400 });
    }

    const inviteGuildId = String(invite.guild?.id || invite.guildId || "");
    if (!inviteGuildId || inviteGuildId !== guildId) {
        throw Object.assign(new Error("The invite link does not belong to the server ID you entered."), { statusCode: 400 });
    }

    let guild;
    try {
        guild = await client.guilds.fetch(guildId);
    } catch {
        throw Object.assign(new Error("Bixie is not a member of that Discord server, or Discord would not allow it to access the server."), { statusCode: 403 });
    }

    let botMember;
    try {
        botMember = await guild.members.fetchMe();
    } catch {
        throw Object.assign(new Error("Bixie could not verify its membership in that Discord server."), { statusCode: 403 });
    }

    if (!botMember.permissions.has(PermissionFlagsBits.Administrator)) {
        throw Object.assign(new Error("Bixie must have the Administrator permission in the source Discord server before importing it."), { statusCode: 403 });
    }

    const [roles, channels] = await Promise.all([
        guild.roles.fetch(),
        guild.channels.fetch()
    ]);

    const everyoneRole = roles.get(String(guild.id));
    const everyonePermissions = everyoneRole?.permissions?.bitfield?.toString?.() || "0";

    const supportedChannels = [...channels.values()]
        .filter(channel => channel && [0, 2, 4, 5, 13, 15, 16].includes(channel.type))
        .sort((a, b) => (a.position - b.position) || a.name.localeCompare(b.name));

    return {
        verified: {
            invite_guild_matches: true,
            bixie_is_member: true,
            bixie_has_administrator: true
        },
        guild: { id: String(guild.id), name: String(guild.name || "Discord server").slice(0, 100) },
        everyone_permissions: everyonePermissions,
        roles: [...roles.values()].sort((a, b) => a.position - b.position).map(serialiseRole),
        channels: supportedChannels.map(serialiseChannel)
    };
}

export async function startMatatorDiscordImportBridge(client) {
    if (bridgeServer && bridgeEnvironment) return bridgeEnvironment;

    const token = randomBytes(32).toString("hex");
    bridgeEnvironment = {
        BIXIE_DISCORD_IMPORT_TOKEN: token,
        BIXIE_DISCORD_IMPORT_URL: ""
    };

    bridgeServer = createServer(async (request, response) => {
        if (request.method !== "POST" || request.url !== "/snapshot") {
            sendJson(response, 404, { error: "Not found." });
            return;
        }
        if (!isAuthorised(request)) {
            sendJson(response, 401, { error: "Unauthorised." });
            return;
        }

        try {
            const payload = await readJson(request);
            const inviteUrl = String(payload.invite_url || "").trim();
            const guildId = String(payload.guild_id || "").trim();
            const snapshot = await createSnapshot(client, inviteUrl, guildId);
            sendJson(response, 200, snapshot);
        } catch (error) {
            sendJson(response, Number(error.statusCode) || 502, {
                error: String(error.message || "Discord import verification failed.").slice(0, 300)
            });
        }
    });

    await new Promise((resolve, reject) => {
        bridgeServer.once("error", reject);
        bridgeServer.listen(0, "127.0.0.1", resolve);
    });

    const address = bridgeServer.address();
    if (!address || typeof address === "string") {
        await stopMatatorDiscordImportBridge();
        throw new Error("Could not allocate the local Discord import bridge.");
    }

    bridgeEnvironment.BIXIE_DISCORD_IMPORT_URL = `http://127.0.0.1:${address.port}/snapshot`;
    console.info("[BIXIE][MATATOR][IMPORT] Local Discord import bridge is ready.");
    return { ...bridgeEnvironment };
}

export function getMatatorDiscordImportBridgeEnvironment() {
    return bridgeEnvironment ? { ...bridgeEnvironment } : {};
}

export async function stopMatatorDiscordImportBridge() {
    const server = bridgeServer;
    bridgeServer = null;
    bridgeEnvironment = null;
    if (!server?.listening) return;
    await new Promise(resolve => server.close(() => resolve()));
}
