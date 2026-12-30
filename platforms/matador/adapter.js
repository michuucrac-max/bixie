import { EventEmitter } from "node:events";
import WebSocket from "ws";
import { MATADOR_ATTACHMENT_FILES, stripMatadorEmojis } from "./command-bridge.js";
import { refreshDiscordAttachmentUrls } from "../../discordImageAssets.js";
import { translateBixiePayload } from "../../bixieCopy.js";

function normalizeBaseUrl(value) {
    const parsed = new URL(value || "https://matador.chat");

    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
        throw new Error("MATADOR_URL must use HTTPS (HTTP is only allowed for local tests).");
    }

    if (parsed.protocol === "http:" && !["localhost", "127.0.0.1"].includes(parsed.hostname)) {
        throw new Error("MATADOR_URL can only use HTTP on localhost.");
    }

    return parsed.origin;
}

const MATADOR_STRUCTURAL_STRING_KEYS = new Set(["id", "custom_id", "customId", "value"]);

function sanitizeMatadorBody(value, parentKey = "") {
    // These fields are control identifiers or enum values, not display text.
    // Stripping :word: from them corrupts Discord IDs such as
    // "molly_dash_security_subtarget:captcha:default" into an unknown action.
    if (MATADOR_STRUCTURAL_STRING_KEYS.has(parentKey)) return value;
    if (typeof value === "string") return stripMatadorEmojis(value);
    if (Array.isArray(value)) return value.map(entry => sanitizeMatadorBody(entry));
    if (value && typeof value === "object" && !ArrayBuffer.isView(value)) {
        return Object.fromEntries(Object.entries(value).map(([key, entry]) => [
            key, sanitizeMatadorBody(entry, key)
        ]));
    }
    return value;
}
function fileNameOf(file, index = 0) {
    return String(file?.name || file?.data?.name || file?.filename || file?.fileName || "bixie-media-" + index + ".bin");
}

function fileBytesOf(file) {
    const value = file?.attachment ?? file?.data?.attachment ?? file?.buffer ?? file?.data ?? file;
    if (Buffer.isBuffer(value)) return value;
    if (value instanceof Uint8Array) return Buffer.from(value);
    if (value instanceof ArrayBuffer) return Buffer.from(value);
    return null;
}

function mediaUrlOf(response) {
    const candidates = [
        response?.url, response?.media_url, response?.mediaUrl, response?.cdn_url,
        response?.attachment_url, response?.attachmentUrl,
        response?.media?.url, response?.file?.url, response?.data?.url,
        response?.data?.media_url, response?.data?.media?.url
    ];
    return String(candidates.find(value => typeof value === "string" && /^https:\/\//i.test(value)) || "");
}

function replaceAttachmentReferences(value, urls) {
    if (typeof value === "string") {
        return value.replace(/attachment:\/\/([^\\/?#]+)/gi, (full, name) => {
            const url = urls.get(String(name).toLowerCase());
            return url || full;
        });
    }
    if (Array.isArray(value)) return value.map(item => replaceAttachmentReferences(item, urls));
    if (value && typeof value === "object" && !ArrayBuffer.isView(value)) {
        return Object.fromEntries(Object.entries(value).map(([key, entry]) => [
            key, replaceAttachmentReferences(entry, urls)
        ]));
    }
    return value;
}

function parseResponseBody(raw) {
    if (!raw) return null;

    try {
        return JSON.parse(raw);
    } catch {
        return { message: raw.slice(0, 500) };
    }
}

function delay(milliseconds) {
    return new Promise(resolve => setTimeout(resolve, milliseconds));
}

export function normalizeMatadorGatewayPacket(packet) {
    if (!packet || typeof packet !== "object") return { type: "", data: null };
    const eventObject = packet.event && typeof packet.event === "object" ? packet.event : null;
    const candidates = [
        packet.t,
        packet.event_type,
        packet.eventType,
        typeof packet.event === "string" ? packet.event : null,
        eventObject?.type,
        packet.type,
        packet.name
    ];
    let type = String(candidates.find(value => typeof value === "string" && value.trim()) || "")
        .trim().toUpperCase();
    let data = packet.d ?? packet.data ?? packet.payload ?? eventObject?.d ?? eventObject?.data ?? null;

    // Some Gateway integrations wrap the actual event in a generic EVENT or
    // DISPATCH packet. Unwrap that envelope once, without discarding the
    // original payload when no recognised nested event is present.
    if (["EVENT", "DISPATCH", "GATEWAY_EVENT", "PACKET"].includes(type) &&
        data && typeof data === "object" && !Array.isArray(data)) {
        const nested = data.event && typeof data.event === "object" ? data.event : null;
        const nestedCandidates = [
            data.t,
            data.event_type,
            data.eventType,
            typeof data.event === "string" ? data.event : null,
            nested?.type,
            data.type,
            data.name
        ];
        const nestedType = String(nestedCandidates.find(value =>
            typeof value === "string" && value.trim() &&
            !["EVENT", "DISPATCH", "GATEWAY_EVENT", "PACKET"].includes(value.trim().toUpperCase())
        ) || "").trim().toUpperCase();
        if (nestedType) {
            type = nestedType;
            data = data.d ?? data.payload ?? nested?.d ?? nested?.data ?? data.data ?? data;
        }
    }
    return { type, data };
}

export function normalizeMatadorReadySnapshot(value) {
    let ready = value && typeof value === "object" && !Array.isArray(value) ? value : {};
    for (let depth = 0; depth < 3 && !ready.servers; depth += 1) {
        const nested = ready.data ?? ready.result ?? ready.ready;
        if (!nested || typeof nested !== "object" || Array.isArray(nested)) break;
        ready = nested;
    }
    if (!ready.servers && ready.guilds && typeof ready.guilds === "object") {
        ready = { ...ready, servers: ready.guilds };
    }
    return ready;
}

function snapshotValues(value) {
    if (Array.isArray(value)) return value;
    if (value && typeof value.values === "function") return [...value.values()];
    if (value && typeof value === "object") return Object.values(value);
    return [];
}

function snapshotId(value) {
    return String(value?.id ?? value?.role_id ?? value?.channel_id ?? value?.server_id ?? "").trim();
}

function snapshotServers(readyData) {
    return snapshotValues(readyData?.servers);
}

function findSnapshotServer(readyData, serverId) {
    const id = String(serverId || "").trim();
    if (!id) return null;
    return snapshotServers(readyData).find(server =>
        String(server?.id || server?.server_id || server?.serverId || "") === id
    ) || null;
}

function updateCount(server, keys, delta) {
    for (const key of keys) {
        if (server[key] === undefined || server[key] === null) continue;
        const current = Number(server[key]);
        if (Number.isFinite(current)) server[key] = Math.max(0, current + delta);
    }
}

function upsertSnapshotCollection(server, key, resource) {
    const id = snapshotId(resource);
    if (!server || !id || !resource || typeof resource !== "object") return false;
    const current = server[key];
    if (Array.isArray(current)) {
        const index = current.findIndex(item => snapshotId(item) === id);
        if (index >= 0) current[index] = { ...current[index], ...resource, id };
        else current.push({ ...resource, id });
        return index < 0;
    }
    if (current instanceof Map) {
        const previous = current.get(id) || {};
        const existed = current.has(id);
        current.set(id, { ...previous, ...resource, id });
        return !existed;
    }
    if (current && typeof current === "object" && typeof current.set !== "function") {
        const previous = current[id] || {};
        const existed = Object.prototype.hasOwnProperty.call(current, id);
        server[key] = { ...current, [id]: { ...previous, ...resource, id } };
        return !existed;
    }
    server[key] = [{ ...resource, id }];
    return true;
}

function removeSnapshotCollection(server, key, resourceId) {
    if (!server || !resourceId || server[key] == null) return false;
    const id = String(resourceId);
    const current = server[key];
    if (Array.isArray(current)) {
        const next = current.filter(item => snapshotId(item) !== id);
        if (next.length === current.length) return false;
        server[key] = next;
        return true;
    }
    if (current instanceof Map) return current.delete(id);
    if (current && typeof current === "object" && typeof current.delete !== "function" &&
        Object.prototype.hasOwnProperty.call(current, id)) {
        const next = { ...current };
        delete next[id];
        server[key] = next;
        return true;
    }
    return false;
}

function findChannelInServer(server, channelId) {
    const target = String(channelId || "");
    if (!target) return null;
    const visit = rows => {
        for (const item of snapshotValues(rows)) {
            if (!item || typeof item !== "object") continue;
            if (snapshotId(item) === target) return item;
            const found = visit(item.channels ?? item.children);
            if (found) return found;
        }
        return null;
    };
    return visit(server?.channels) || visit(server?.categories);
}

function findSnapshotResource(readyData, kind, resourceId) {
    const id = String(resourceId || "");
    if (!id) return null;
    for (const server of snapshotServers(readyData)) {
        const found = kind === "role"
            ? snapshotValues(server?.roles).find(item => snapshotId(item) === id)
            : findChannelInServer(server, id);
        if (found) return { server, resource: found };
    }
    return null;
}

function upsertChannelSnapshot(server, channel) {
    const id = snapshotId(channel);
    if (!server || !id) return false;
    const existing = findChannelInServer(server, id);
    if (existing) {
        Object.assign(existing, channel, { id });
        return false;
    }
    const kind = String(channel?.kind || channel?.channel_type || channel?.type || "").toLowerCase();
    const isCategory = kind === "category" || kind === "guild_category" || kind === "4";
    const key = isCategory && (server?.categories !== undefined || server?.channels === undefined)
        ? "categories"
        : "channels";
    const created = upsertSnapshotCollection(server, key, channel);
    if (created) {
        updateCount(server,
            isCategory ? ["category_count", "categoryCount", "categories_count", "categoriesCount"]
                : ["channel_count", "channelCount", "channels_count", "channelsCount"],
            1
        );
    }
    return created;
}

function removeChannelSnapshot(server, channelId) {
    let removedChannel = false;
    const removedCategory = removeSnapshotCollection(server, "categories", channelId);
    removedChannel = removeSnapshotCollection(server, "channels", channelId);
    const removeNested = rows => {
        for (const item of snapshotValues(rows)) {
            if (!item || typeof item !== "object") continue;
            const childrenKey = Array.isArray(item.channels) ? "channels" : Array.isArray(item.children) ? "children" : "";
            if (childrenKey) {
                const before = item[childrenKey].length;
                item[childrenKey] = item[childrenKey].filter(child => snapshotId(child) !== String(channelId));
                removedChannel = removedChannel || item[childrenKey].length !== before;
                removeNested(item[childrenKey]);
            }
        }
    };
    removeNested(server?.categories);
    removeNested(server?.channels);
    if (removedCategory) {
        updateCount(server, ["category_count", "categoryCount", "categories_count", "categoriesCount"], -1);
    } else if (removedChannel) {
        updateCount(server, ["channel_count", "channelCount", "channels_count", "channelsCount"], -1);
    }
    return Boolean(removedCategory || removedChannel);
}

function unwrapResource(data, kind) {
    if (!data || typeof data !== "object" || Array.isArray(data)) return null;
    const key = kind === "role" ? "role" : "channel";
    const nested = data[key] || data.data?.[key] || data.data;
    if (nested && typeof nested === "object" && !Array.isArray(nested)) return nested;
    const resourceKeys = kind === "role"
        ? ["id", "role_id", "name", "permissions", "permission_names", "position", "color", "hoist", "mentionable"]
        : ["id", "channel_id", "name", "kind", "channel_type", "type", "topic", "parent_id", "position", "overwrites"];
    return resourceKeys.some(field => Object.prototype.hasOwnProperty.call(data, field)) ? data : null;
}

function eventResourceType(type) {
    const normalized = String(type || "").trim().toUpperCase();
    const match = normalized.match(/(?:^|_)(ROLE|ROLES|CHANNEL|CHANNELS)_(CREATE|CREATED|UPDATE|UPDATED|DELETE|DELETED)$/);
    if (!match) return null;
    return {
        kind: match[1].startsWith("ROLE") ? "role" : "channel",
        action: match[2].startsWith("CREATE") ? "create" :
            match[2].startsWith("UPDATE") ? "update" : "delete"
    };
}

function resourceEventServerId(data, resource) {
    return String(
        data?.server_id || data?.serverId || data?.guild_id || data?.guildId ||
        data?.server?.id || data?.guild?.id ||
        resource?.server_id || resource?.serverId || resource?.guild_id || resource?.guildId ||
        ""
    ).trim();
}

/**
 * Cliente mínimo para la API HTTP y el Gateway WebSocket de Matador.
 * El token solo se lee desde MATADOR_TOKEN y nunca se registra en consola.
 */
export class MatadorClient extends EventEmitter {
    constructor(options = {}) {
        super();

        this.token = String(options.token ?? process.env.MATADOR_TOKEN ?? "").trim();
        this.baseUrl = normalizeBaseUrl(options.baseUrl ?? process.env.MATADOR_URL);
        this.appId = String(options.appId ?? process.env.MATADOR_APP_ID ?? "").trim();
        this.permissionMap = options.permissionMap ?? process.env.MATADOR_PERMISSION_MAP ?? "";

        this.apiBase = new URL("/api/v1/", this.baseUrl);
        this.gatewayUrl = new URL("/api/v1/gateway", this.baseUrl);
        this.gatewayUrl.protocol = this.gatewayUrl.protocol === "https:" ? "wss:" : "ws:";

        this.bot = null;
        this.readyData = null;
        this.gatewayOpenedAt = null;
        this.gatewayReadyAt = null;
        this.lastGatewayEventType = "";
        this.lastGatewayWarning = "";
        this.lastGatewayError = "";
        this.lastGatewayClose = null;
        // Native Matador resource methods. These deliberately use server IDs
        // supplied by each interaction, never a configured single-server ID.
        this.dms = Object.freeze({
            open: options => {
                const users = Array.isArray(options?.users)
                    ? [...new Set(options.users.map(value => String(value ?? "").trim()).filter(Boolean))]
                    : [];
                if (!users.length) throw new TypeError("dms.open requires at least one user ID.");
                return this.request("dms", { method: "POST", body: { users } });
            },
            send: (channelId, payload = {}) => {
                const id = String(channelId ?? "").trim();
                if (!id) throw new TypeError("dms.send requires a conversation ID.");
                const body = payload && typeof payload === "object" && !Array.isArray(payload)
                    ? payload
                    : { content: String(payload ?? "") };
                return this.request("channels/" + encodeURIComponent(id) + "/messages", {
                    method: "POST",
                    body
                });
            }
        });
        this.members = Object.freeze({
            ban: (serverId, userId, body = {}) => {
                const server = String(serverId || "").trim();
                const user = String(userId || "").trim();
                if (!server || !user) throw new TypeError("members.ban requiere serverId y userId.");
                return this.request("servers/" + encodeURIComponent(server) + "/bans/" + encodeURIComponent(user), {
                    method: "PUT",
                    body: body && typeof body === "object" && !Array.isArray(body) ? body : {}
                });
            },
            kick: (serverId, userId) => {
                const server = String(serverId || "").trim();
                const user = String(userId || "").trim();
                if (!server || !user) throw new TypeError("members.kick requiere serverId y userId.");
                return this.request("servers/" + encodeURIComponent(server) + "/members/" + encodeURIComponent(user), {
                    method: "DELETE"
                });
            },
            unban: (serverId, userId) => {
                const server = String(serverId || "").trim();
                const user = String(userId || "").trim();
                if (!server || !user) throw new TypeError("members.unban requiere serverId y userId.");
                return this.request("servers/" + encodeURIComponent(server) + "/bans/" + encodeURIComponent(user), {
                    method: "DELETE"
                });
            },
            addRole: (serverId, userId, roleId) => {
                const server = String(serverId || "").trim();
                const user = String(userId || "").trim();
                const role = String(roleId || "").trim();
                if (!server || !user || !role) throw new TypeError("members.addRole requiere serverId, userId y roleId.");
                return this.request("servers/" + encodeURIComponent(server) + "/members/" + encodeURIComponent(user) + "/roles/" + encodeURIComponent(role), {
                    method: "PUT"
                });
            },
            removeRole: (serverId, userId, roleId) => {
                const server = String(serverId || "").trim();
                const user = String(userId || "").trim();
                const role = String(roleId || "").trim();
                if (!server || !user || !role) throw new TypeError("members.removeRole requiere serverId, userId y roleId.");
                return this.request("servers/" + encodeURIComponent(server) + "/members/" + encodeURIComponent(user) + "/roles/" + encodeURIComponent(role), {
                    method: "DELETE"
                });
            }
        });
        this.socket = null;
        this.reconnectTimer = null;
        this.reconnectAttempt = 0;
        this.stopping = false;
        this.lastLatencyMs = null;
    }

    assertToken() {
        if (!this.token) {
            throw new Error("MATADOR_TOKEN is missing. Set it in Altare’s environment variables.");
        }
    }

    /**
     * Applies a resource event to the READY snapshot. Matador's public SDK
     * reference names Gateway dispatch in general but does not enumerate every
     * role/channel event spelling, so this reducer accepts common singular or
     * plural resource event names and validates the payload before mutating.
     * A server ID is mandatory: never infer a target server from another guild.
     */
    applyGatewayMemberEvent(type, data) {
        const normalized = String(type || "").trim().toUpperCase();
        const action = normalized === "MEMBER_JOIN" ? "join"
            : normalized === "MEMBER_UPDATE" ? "update"
            : normalized === "MEMBER_LEAVE" ? "leave" : "";
        if (!action || !data || typeof data !== "object") return false;

        const serverId = String(data.server_id || data.serverId || data.guild_id || data.guildId || "").trim();
        const server = findSnapshotServer(this.readyData, serverId);
        if (!server || !serverId) {
            this.emit("resourceCacheWarning", {
                type: normalized,
                reason: "unknown_server",
                kind: "member",
                serverId: serverId || null
            });
            return false;
        }

        // READY snapshots may expose members as an array, Map or keyed object.
        // Normalise the collection without discarding entries before applying
        // this event; the cache remains scoped to the event's server.
        const cachedMembers = Array.isArray(server.members)
            ? [...server.members]
            : server.members instanceof Map
                ? [...server.members.values()]
                : server.members && typeof server.members === "object"
                    ? Object.values(server.members)
                    : [];
        const incoming = data.member && typeof data.member === "object" ? data.member : data;
        const incomingUser = incoming.user && typeof incoming.user === "object" ? incoming.user : data.user || {};
        const userId = String(
            data.user_id || data.userId || incoming.user_id || incoming.id || incomingUser.id || ""
        ).trim();
        if (!userId) {
            this.emit("resourceCacheWarning", {
                type: normalized,
                reason: "missing_member_id",
                kind: "member",
                serverId
            });
            return false;
        }

        const index = cachedMembers.findIndex(member =>
            String(member?.user?.id || member?.user_id || member?.id || "") === userId
        );
        const before = index >= 0 ? cachedMembers[index] : null;
        if (action === "leave") {
            server.members = cachedMembers.filter(member =>
                String(member?.user?.id || member?.user_id || member?.id || "") !== userId
            );
            this.emit("memberCacheUpdate", {
                type: normalized, action, serverId, userId, before, member: before
            });
            return true;
        }

        const member = {
            ...(before || {}),
            ...incoming,
            id: String(incoming.id || incoming.user_id || incomingUser.id || userId),
            user: {
                ...(before?.user || {}),
                ...incomingUser,
                id: userId
            }
        };
        if (index >= 0) cachedMembers[index] = member;
        else cachedMembers.push(member);
        server.members = cachedMembers;

        this.emit("memberCacheUpdate", {
            type: normalized, action, serverId, userId, before, member
        });
        return true;
    }

    applyGatewayResourceEvent(type, data) {
        const event = eventResourceType(type);
        if (!event || !data || typeof data !== "object") return false;

        const kindKey = event.kind;
        const resourceKey = kindKey === "role" ? "role" : "channel";
        const nested = data[resourceKey] || data.resource || data.data?.[resourceKey] || data.data;
        const resource = nested && typeof nested === "object" && !Array.isArray(nested) ? nested : data;
        const id = event.action === "delete"
            ? String(data[resourceKey + "_id"] || data.resource_id || resource?.id || resource?.[kindKey + "_id"] || "").trim()
            : snapshotId(resource);
        if (!id) {
            this.emit("resourceCacheWarning", {
                type: String(type || ""),
                reason: "missing_resource_id",
                kind: kindKey
            });
            return false;
        }

        let serverId = resourceEventServerId(data, resource);
        if (!serverId) {
            const found = findSnapshotResource(this.readyData, kindKey, id);
            if (found) {
                const matches = snapshotServers(this.readyData).filter(server => {
                    const key = kindKey === "role" ? "roles" : "channels";
                    const categoryRows = kindKey === "channel" ? snapshotValues(server?.categories) : [];
                    return [...snapshotValues(server?.[key]), ...categoryRows].some(item => snapshotId(item) === id);
                });
                if (matches.length === 1) {
                    serverId = String(matches[0]?.id || matches[0]?.server_id || matches[0]?.serverId || "");
                }
            }
        }
        const server = findSnapshotServer(this.readyData, serverId);
        if (!server) {
            this.emit("resourceCacheWarning", {
                type: String(type || ""),
                reason: "unknown_server",
                kind: kindKey,
                serverId: serverId || null
            });
            return false;
        }

        let created = false;
        let changed = false;
        if (kindKey === "role") {
            if (event.action === "delete") {
                changed = removeSnapshotCollection(server, "roles", id);
                if (changed) updateCount(server, ["role_count", "roleCount", "roles_count", "rolesCount"], -1);
            } else {
                const role = { ...resource, id };
                created = upsertSnapshotCollection(server, "roles", role);
                changed = true;
                if (created) updateCount(server, ["role_count", "roleCount", "roles_count", "rolesCount"], 1);
            }
        } else if (event.action === "delete") {
            changed = removeChannelSnapshot(server, id);
        } else {
            const channel = { ...resource, id };
            created = upsertChannelSnapshot(server, channel);
            changed = true;
        }

        if (changed) {
            this.emit("resourceCacheUpdate", {
                source: "gateway",
                type: String(type || ""),
                kind: kindKey,
                action: event.action,
                serverId,
                resourceId: id,
                created
            });
        }
        return changed;
    }

    /**
     * Keep READY coherent with successful writes made through the native API.
     * This is local cache maintenance only; it never copies resources between
     * Matador servers or makes additional requests.
     */
    applySuccessfulResourceRequest(path, method, body, responseData) {
        const route = String(path || "").split("?")[0].split("/").filter(Boolean).map(part => {
            try { return decodeURIComponent(part); } catch { return part; }
        });
        const verb = String(method || "GET").toUpperCase();
        let changed = false;

        if (route[0] === "servers" && route[2] === "roles" && route.length >= 3) {
            const serverId = route[1];
            const roleId = route[3] || "";
            const server = findSnapshotServer(this.readyData, serverId);
            if (!server) return false;
            if (verb === "POST" && route.length === 3) {
                const returned = unwrapResource(responseData, "role");
                const id = snapshotId(returned);
                if (!id) return false;
                const created = upsertSnapshotCollection(server, "roles", {
                    ...(body && typeof body === "object" ? body : {}),
                    ...returned,
                    id
                });
                if (created) updateCount(server, ["role_count", "roleCount", "roles_count", "rolesCount"], 1);
                changed = true;
            } else if ((verb === "PATCH" || verb === "PUT") && roleId) {
                const returned = unwrapResource(responseData, "role");
                const prior = snapshotValues(server.roles).find(item => snapshotId(item) === roleId) || {};
                upsertSnapshotCollection(server, "roles", {
                    ...prior,
                    ...(body && typeof body === "object" ? body : {}),
                    ...(returned && typeof returned === "object" ? returned : {}),
                    id: roleId
                });
                changed = true;
            } else if (verb === "DELETE" && roleId) {
                changed = removeSnapshotCollection(server, "roles", roleId);
                if (changed) updateCount(server, ["role_count", "roleCount", "roles_count", "rolesCount"], -1);
            }
            if (changed) this.emit("resourceCacheUpdate", {
                source: "rest", kind: "role", action: verb.toLowerCase(), serverId, resourceId: roleId || snapshotId(unwrapResource(responseData, "role"))
            });
            return changed;
        }

        if (route[0] === "servers" && route[2] === "channels" && route.length === 3 && verb === "POST") {
            const serverId = route[1];
            const server = findSnapshotServer(this.readyData, serverId);
            const returned = unwrapResource(responseData, "channel");
            const id = snapshotId(returned);
            if (!server || !id) return false;
            upsertChannelSnapshot(server, {
                ...(body && typeof body === "object" ? body : {}),
                ...returned,
                id
            });
            changed = true;
            this.emit("resourceCacheUpdate", { source: "rest", kind: "channel", action: "create", serverId, resourceId: id });
            return changed;
        }

        if (route[0] === "channels" && route[1]) {
            const channelId = route[1];
            const found = findSnapshotResource(this.readyData, "channel", channelId);
            if (route[2] === "overwrites" && route[3]) {
                if (!found) return false;
                const rules = snapshotValues(found.resource.overwrites || found.resource.permission_overwrites);
                const targetId = route[3];
                if (verb === "PUT") {
                    const next = rules.filter(item => String(item.target || item.id || "") !== targetId);
                    next.push({ ...(body && typeof body === "object" ? body : {}), target: targetId });
                    found.resource.overwrites = next;
                    changed = true;
                } else if (verb === "DELETE") {
                    const next = rules.filter(item => String(item.target || item.id || "") !== targetId);
                    if (next.length !== rules.length) {
                        found.resource.overwrites = next;
                        changed = true;
                    }
                }
                if (changed) this.emit("resourceCacheUpdate", {
                    source: "rest", kind: "channel", action: "overwrite", serverId: String(found.server.id || found.server.server_id || ""),
                    resourceId: channelId
                });
                return changed;
            }

            if ((verb === "PATCH" || verb === "PUT") && found) {
                const returned = unwrapResource(responseData, "channel");
                Object.assign(found.resource, body && typeof body === "object" ? body : {},
                    returned && typeof returned === "object" ? returned : {}, { id: channelId });
                changed = true;
                this.emit("resourceCacheUpdate", {
                    source: "rest", kind: "channel", action: "update",
                    serverId: String(found.server.id || found.server.server_id || ""),
                    resourceId: channelId
                });
                return true;
            }
            if (verb === "DELETE" && found) {
                const serverId = String(found.server.id || found.server.server_id || found.server.serverId || "");
                changed = removeChannelSnapshot(found.server, channelId);
                if (changed) this.emit("resourceCacheUpdate", {
                    source: "rest", kind: "channel", action: "delete", serverId, resourceId: channelId
                });
                return changed;
            }
        }
        return false;
    }

    async request(path, options = {}) {
        this.assertToken();

        const url = new URL(String(path).replace(/^\//, ""), this.apiBase);
        const headers = {
            Authorization: `Bot ${this.token}`,
            Accept: "application/json",
            ...(options.headers || {})
        };

        const init = {
            method: options.method || "GET",
            headers,
            signal: options.signal
        };

        if (options.raw !== undefined) {
            headers["Content-Type"] = String(options.contentType || "application/octet-stream");
            init.body = options.raw;
        } else if (options.body !== undefined) {
            headers["Content-Type"] = "application/json";
            const preparedBody = await this.prepareMediaPayload(options.body);
            const method = String(init.method || "GET").toUpperCase();
            const requestPath = String(path).replace(/^\//, "");
            const isVisibleMessageWrite = (method === "POST" || method === "PATCH") && (
                /^interactions\/[^/]+\/[^/]+$/.test(requestPath) ||
                /^channels\/[^/]+\/messages(?:\/[^/]+)?$/.test(requestPath)
            );
            const outgoingBody = isVisibleMessageWrite && options.skipBixieTranslation !== true
                ? translateBixiePayload(preparedBody)
                : preparedBody;
            init.body = JSON.stringify(sanitizeMatadorBody(outgoingBody));
        }

        // Matador indica esperar un segundo tras slow_down (HTTP 429).
        // Limitamos los reintentos para no mantener una interacción bloqueada.
        const maxAttempts = options.retryRateLimit === false ? 1 : 3;
        for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
            const requestStartedAt = Date.now();
            const response = await fetch(url, init);
            const raw = await response.text();
            const data = parseResponseBody(raw);

            if (response.status === 429 && data?.code === "slow_down" && attempt < maxAttempts) {
                await delay(1000);
                continue;
            }

            if (!response.ok) {
                const message = String(data?.message || `Matador API returned HTTP ${response.status}.`);
                const error = new Error(message);
                error.status = response.status;
                error.code = data?.code || "matador_api_error";
                error.responseData = data;
                throw error;
            }

            this.lastLatencyMs = Math.max(0, Date.now() - requestStartedAt);
            this.applySuccessfulResourceRequest(path, init.method, options.body, data);
            return data;
        }

        throw new Error("The Matador API did not respond after the permitted retries.");
    }

    async prepareMediaPayload(body) {
        if (!body || typeof body !== "object" || Array.isArray(body)) return body;
        const files = body[MATADOR_ATTACHMENT_FILES] || body.files;
        if (!Array.isArray(files) || !files.length) {
            return refreshDiscordAttachmentUrls(this.discordClient, body, { maxPages: 5 });
        }

        const cleanBody = { ...body };
        delete cleanBody[MATADOR_ATTACHMENT_FILES];
        delete cleanBody.files;
        const uploadedUrls = new Map();

        for (let index = 0; index < files.length; index += 1) {
            const file = files[index];
            const name = fileNameOf(file, index);
            const bytes = fileBytesOf(file);
            if (!bytes?.length) {
                throw new Error("Matador could not read the attachment “" + name + "” to upload it as media.");
            }
            const extension = name.split(".").pop()?.toLowerCase() || "bin";
            const contentType = String(file?.contentType || file?.content_type || file?.data?.contentType ||
                (extension === "gif" ? "image/gif" : extension === "png" ? "image/png" :
                extension === "jpg" || extension === "jpeg" ? "image/jpeg" :
                extension === "webp" ? "image/webp" : "application/octet-stream"));
            const uploaded = await this.uploadMedia(bytes, contentType);
            const url = mediaUrlOf(uploaded);
            if (!url) {
                throw new Error("Matador received “" + name + "” but did not return a public URL for display.");
            }
            uploadedUrls.set(name.toLowerCase(), url);
        }

        const resolved = replaceAttachmentReferences(cleanBody, uploadedUrls);
        const unresolved = [];
        const inspect = value => {
            if (typeof value === "string") {
                const matches = value.match(/attachment:\/\/[^\\/?#]+/gi) || [];
                unresolved.push(...matches);
            } else if (Array.isArray(value)) value.forEach(inspect);
            else if (value && typeof value === "object") Object.values(value).forEach(inspect);
        };
        inspect(resolved);
        if (unresolved.length) {
            throw new Error("Could not resolve media references: " + [...new Set(unresolved)].join(", "));
        }
        return refreshDiscordAttachmentUrls(this.discordClient, resolved, { maxPages: 5 });
    }

    async getBot() {
        this.bot = await this.request("bot");
        return this.bot;
    }

    async uploadMedia(data, contentType = "application/octet-stream") {
        if (!data || !(Buffer.isBuffer(data) || data instanceof Uint8Array)) {
            throw new TypeError("uploadMedia requiere bytes de imagen.");
        }
        return this.request("media", {
            method: "POST",
            raw: data,
            contentType
        });
    }

    /**
     * Reemplaza la lista completa de comandos, tal como indica Matador.
     * Por seguridad, esta función nunca se ejecuta automáticamente salvo que
     * el proceso de inicio lo solicite de forma explícita.
     */
    async registerCommands(commands, options = {}) {
        const appId = String(options.appId || this.appId).trim();
        if (!appId) {
            throw new Error("MATADOR_APP_ID is missing; it is required to register commands.");
        }
        if (!Array.isArray(commands)) {
            throw new TypeError("commands debe ser una lista.");
        }

        // Matador replaces the whole application catalogue. Reject duplicates
        // rather than silently dropping commands and leaving features unreachable.
        const seenNames = new Set();
        const duplicateNames = new Set();
        for (const command of commands) {
            const name = String(command?.name || "").trim().toLowerCase();
            if (!name) throw new TypeError("Cada comando de Matador debe tener un nombre.");
            if (name.length > 32) throw new RangeError("El nombre del comando de Matador excede 32 caracteres: " + name);
            if (seenNames.has(name)) duplicateNames.add(name);
            seenNames.add(name);
        }
        if (duplicateNames.size) {
            throw new Error("El catálogo contiene nombres de comandos duplicados: " + [...duplicateNames].join(", "));
        }
        if (commands.length > 100) {
            throw new RangeError("Matador admite como máximo 100 comandos por aplicación.");
        }

        const query = options.serverId
            ? `?server=${encodeURIComponent(String(options.serverId))}`
            : "";
        const collectionPath = `apps/${encodeURIComponent(appId)}/commands${query}`;

        return this.request(collectionPath, {
            method: "PUT",
            body: commands
        });
    }

    async replyInteraction(interactionId, interactionToken, payload, options = {}) {
        if (!interactionId || !interactionToken) {
            throw new TypeError("The interaction does not contain an ID and token.");
        }

        return this.request(
            `interactions/${encodeURIComponent(String(interactionId))}/${encodeURIComponent(String(interactionToken))}`,
            {
                method: "POST",
                body: payload,
                ...(options.skipBixieTranslation === true ? { skipBixieTranslation: true } : {})
            }
        );
    }

    async editInteraction(interactionId, interactionToken, payload) {
        if (!interactionId || !interactionToken) {
            throw new TypeError("The interaction does not contain an ID and token.");
        }

        return this.request(
            `interactions/${encodeURIComponent(String(interactionId))}/${encodeURIComponent(String(interactionToken))}`,
            { method: "PATCH", body: payload }
        );
    }

    async retractInteraction(interactionId, interactionToken) {
        if (!interactionId || !interactionToken) {
            throw new TypeError("The interaction does not contain an ID and token.");
        }

        return this.request(
            `interactions/${encodeURIComponent(String(interactionId))}/${encodeURIComponent(String(interactionToken))}`,
            { method: "DELETE" }
        );
    }

    async start() {
        this.assertToken();
        await this.getBot();
        this.stopping = false;
        this.connectGateway();
        return this.bot;
    }

    connectGateway() {
        if (this.stopping || this.socket) return;

        const socket = new WebSocket(this.gatewayUrl, {
            headers: { Authorization: `Bot ${this.token}` },
            handshakeTimeout: 15000,
            perMessageDeflate: false
        });

        this.socket = socket;

        socket.on("open", () => {
            this.gatewayOpenedAt = Date.now();
            this.lastGatewayError = "";
            this.emit("gatewayOpen");
        });

        socket.on("message", raw => {
            let packet;
            try {
                packet = JSON.parse(raw.toString());
            } catch {
                this.lastGatewayWarning = "Received a Gateway frame that was not valid JSON.";
                this.emit("gatewayWarning", this.lastGatewayWarning);
                return;
            }

            const event = normalizeMatadorGatewayPacket(packet);
            if (!event.type) {
                this.lastGatewayWarning = "Received a Gateway frame without a recognised event name.";
                this.emit("gatewayWarning", this.lastGatewayWarning);
                return;
            }
            this.lastGatewayEventType = event.type;
            if (event.type === "READY") {
                this.readyData = normalizeMatadorReadySnapshot(event.data);
                this.gatewayReadyAt = Date.now();
                this.reconnectAttempt = 0;
                this.emit("ready", this.readyData);
            } else {
                this.applyGatewayResourceEvent(event.type, event.data);
                this.applyGatewayMemberEvent(event.type, event.data);
            }
            this.emit("event", { type: event.type, data: event.data });
            this.emit(event.type, event.data);
        });

        socket.on("error", error => {
            // No se emite el evento especial "error" de EventEmitter porque,
            // sin un listener, Node.js lo convierte en una excepción.
            this.lastGatewayError = String(error?.message || error || "Unknown Gateway error").slice(0, 300);
            this.emit("gatewayError", error);
        });

        socket.on("close", (code, reason) => {
            const reasonText = reason?.toString?.() || "";
            if (this.socket === socket) {
                this.socket = null;
                this.readyData = null;
                this.gatewayOpenedAt = null;
                this.gatewayReadyAt = null;
            }
            this.lastGatewayClose = { code: Number(code) || 0, reason: reasonText.slice(0, 200), at: Date.now() };
            this.emit("gatewayClose", { code, reason: reasonText });

            this.scheduleReconnect();
        });
    }

    getGatewayStatus() {
        const rawServers = this.readyData?.servers;
        const serverCount = Array.isArray(rawServers) ? rawServers.length
            : rawServers instanceof Map || (rawServers && typeof rawServers.values === "function")
                ? [...rawServers.values()].length
                : rawServers && typeof rawServers === "object" ? Object.keys(rawServers).length : 0;
        return {
            connected: this.socket?.readyState === WebSocket.OPEN,
            ready: Boolean(this.gatewayReadyAt && this.readyData),
            openedAt: this.gatewayOpenedAt ? new Date(this.gatewayOpenedAt).toISOString() : null,
            readyAt: this.gatewayReadyAt ? new Date(this.gatewayReadyAt).toISOString() : null,
            lastEventType: this.lastGatewayEventType || null,
            lastWarning: this.lastGatewayWarning || null,
            lastError: this.lastGatewayError || null,
            lastClose: this.lastGatewayClose,
            serverCount,
            serverCollectionType: Array.isArray(rawServers) ? "array" : rawServers instanceof Map ? "map"
                : rawServers && typeof rawServers === "object" ? "object" : "missing",
            readyPayloadKeys: this.readyData && typeof this.readyData === "object" ? Object.keys(this.readyData).slice(0, 30) : []
        };
    }

    scheduleReconnect() {
        if (this.stopping || this.reconnectTimer) return;

        const baseDelay = Math.min(1000 * (2 ** this.reconnectAttempt), 30000);
        const jitter = Math.floor(Math.random() * 500);
        const delayMs = baseDelay + jitter;
        this.reconnectAttempt += 1;

        this.emit("reconnecting", { attempt: this.reconnectAttempt, delay: delayMs });

        this.reconnectTimer = setTimeout(() => {
            this.reconnectTimer = null;
            this.connectGateway();
        }, delayMs);
    }

    stop() {
        this.stopping = true;

        if (this.reconnectTimer) {
            clearTimeout(this.reconnectTimer);
            this.reconnectTimer = null;
        }

        const socket = this.socket;
        this.socket = null;

        if (socket && socket.readyState !== WebSocket.CLOSED) {
            try {
                socket.close(1000, "Bixie shutdown");
            } catch {
                socket.terminate();
            }
        }
    }
}
