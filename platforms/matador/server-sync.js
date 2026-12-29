import { ChannelType, PermissionFlagsBits } from "discord.js";
import { stripMatadorEmojis, MATADOR_PERMISSION_BITS } from "./command-bridge.js";

function values(value) {
    if (Array.isArray(value)) return value;
    if (value && typeof value.values === "function") return [...value.values()];
    if (value && typeof value === "object") return Object.values(value);
    return [];
}

function matadorServersFromReady(ready) {
    const source = ready?.servers;
    if (Array.isArray(source)) return source;
    if (source instanceof Map || (source && typeof source.entries === "function")) {
        return [...source.entries()].map(([key, item]) =>
            item && typeof item === "object"
                ? { ...item, id: String(item.id || item.server_id || item.serverId || key) }
                : null
        ).filter(Boolean);
    }
    if (source && typeof source === "object") {
        return Object.entries(source).map(([key, item]) =>
            item && typeof item === "object"
                ? { ...item, id: String(item.id || item.server_id || item.serverId || key) }
                : null
        ).filter(Boolean);
    }
    return [];
}

function normalizeName(value) {
    return stripMatadorEmojis(value)
        .normalize("NFKC")
        .replace(/[|¦│]/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 90);
}

function nameKey(value) {
    return normalizeName(value).normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase();
}

function idOf(value) {
    const candidates = [value?.id, value?.role?.id, value?.channel?.id, value?.data?.id, value?.data?.role?.id, value?.data?.channel?.id];
    const id = candidates.find(item => item !== undefined && item !== null && String(item).trim());
    return id === undefined ? "" : String(id);
}

function permissionValue(value) {
    if (value?.bitfield !== undefined) return String(value.bitfield);
    if (value === undefined || value === null) return "0";
    return String(value);
}

function normalizePermissionName(value) {
    return String(value || "").replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase().replace(/[^a-z0-9]/g, "");
}

function normalizeMatadorPermissionMapKey(value) {
    const key = normalizePermissionName(value);
    const aliases = {
        manageserver: "manageguild",
        manageservers: "manageguild",
        manageserverconfig: "manageguild",
        manageguildsettings: "manageguild",
        viewchannels: "viewchannel",
        readmessages: "viewchannel",
        readhistory: "readmessagehistory",
        createinvites: "createinstantinvite",
        timeoutusers: "moderatemembers",
        timeoutmembers: "moderatemembers",
        moderateusers: "moderatemembers",
        useappcommands: "useapplicationcommands",
        sharescreenandcamera: "stream"
    };
    return aliases[key] || key;
}

function parsePermissionMap(raw) {
    const map = new Map();
    if (raw) {
        try {
            const data = typeof raw === "string" ? JSON.parse(raw) : raw;
            for (const [key, value] of Object.entries(data || {})) {
                try {
                    const bit = BigInt(String(value));
                    if (bit >= 0n) map.set(normalizeMatadorPermissionMapKey(key), bit);
                } catch {}
            }
        } catch {}
    }
    const externallyUsedBits = new Set([...map.values()].map(bit => bit.toString()));
    for (const [key, bit] of MATADOR_PERMISSION_BITS) {
        if (map.has(key) || externallyUsedBits.has(bit.toString())) continue;
        map.set(key, bit);
    }
    return map.size ? map : new Map(MATADOR_PERMISSION_BITS);
}

function translateDiscordBitfield(value, permissionMap) {
    let source;
    try { source = BigInt(String(value?.bitfield ?? value ?? 0)); } catch { return { value: "0", unmapped: ["invalid"] }; }
    if (source < 0n) return { value: "0", unmapped: ["invalid"] };
    let target = 0n;
    const unmapped = [];
    for (const [name, flag] of Object.entries(PermissionFlagsBits)) {
        if (typeof flag !== "bigint" || (source & flag) !== flag) continue;
        const mapped = permissionMap.get(normalizePermissionName(name));
        if (mapped === undefined) unmapped.push(name);
        else target |= mapped;
    }
    return { value: target.toString(), unmapped };
}

function overwriteDeniesViewChannel(overwrite) {
    const deny = overwrite?.deny;
    try { return (BigInt(String(deny?.bitfield ?? deny ?? 0)) & PermissionFlagsBits.ViewChannel) === PermissionFlagsBits.ViewChannel; }
    catch { return false; }
}
function roleStyle(role, permissionMap) {
    const color = Number(role?.color || 0);
    const translated = translateDiscordBitfield(role?.permissions?.bitfield ?? role?.permissions ?? 0, permissionMap);
    const style = {
        name: normalizeName(role?.name),
        color: color > 0 ? "#" + color.toString(16).padStart(6, "0").slice(-6) : "#000000",
        position: Math.max(0, Number(role?.position) || 0),
        hoist: Boolean(role?.hoist),
        mentionable: Boolean(role?.mentionable),
        unmappedPermissions: translated.unmapped
    };
    // Never write a partial translation: unknown Discord-only flags must not
    // silently erase Matador permissions already assigned to an existing role.
    if (permissionMap.size > 0 && translated.unmapped.length === 0) {
        style.permissions = translated.value;
    }
    return style;
}

function channelKind(channel) {
    switch (Number(channel?.type)) {
        case ChannelType.GuildCategory: return "category";
        case ChannelType.GuildText: return "text";
        case ChannelType.GuildAnnouncement: return "announcement";
        case ChannelType.GuildVoice: return "voice";
        case ChannelType.GuildStageVoice: return "stage";
        case ChannelType.GuildForum:
        case ChannelType.GuildMedia: return "forum";
        default: return null;
    }
}

function overwritesOf(channel) {
    const source = channel?.permissionOverwrites?.cache ?? channel?.permissionOverwrites;
    return values(source);
}

function effectiveOverwritesForChannel(channel, guild) {
    if (Number(channel?.type) === ChannelType.GuildCategory) return [];
    const own = overwritesOf(channel);
    const parentId = String(channel?.parentId || channel?.parent?.id || "");
    const parent = parentId
        ? values(guild?.channels?.cache || guild?.channels).find(item => String(item?.id) === parentId)
        : null;
    const inherited = parent && Number(parent.type) === ChannelType.GuildCategory ? overwritesOf(parent) : [];
    const merged = new Map();
    for (const overwrite of inherited) {
        if (!overwriteKind(overwrite)) continue;
        merged.set(String(overwrite.id), {
            ...overwrite,
            allow: overwrite.allow,
            deny: overwrite.deny
        });
    }
    for (const overwrite of own) {
        if (!overwriteKind(overwrite)) continue;
        const key = String(overwrite.id);
        const previous = merged.get(key);
        if (!previous) {
            merged.set(key, overwrite);
            continue;
        }
        let parentAllow = 0n, parentDeny = 0n, ownAllow = 0n, ownDeny = 0n;
        try {
            parentAllow = BigInt(String(previous.allow?.bitfield ?? previous.allow ?? 0));
            parentDeny = BigInt(String(previous.deny?.bitfield ?? previous.deny ?? 0));
            ownAllow = BigInt(String(overwrite.allow?.bitfield ?? overwrite.allow ?? 0));
            ownDeny = BigInt(String(overwrite.deny?.bitfield ?? overwrite.deny ?? 0));
        } catch {
            merged.set(key, overwrite);
            continue;
        }
        merged.set(key, {
            ...overwrite,
            allow: (parentAllow & ~ownDeny) | ownAllow,
            deny: (parentDeny & ~ownAllow) | ownDeny
        });
    }
    return [...merged.values()];
}

function overwriteKind(overwrite) {
    const type = overwrite?.type;
    return type === 0 || type === "role" || type === "Role" || overwrite?.role === true;
}

async function fetchOfficialGuild(discordClient, sourceGuildId) {
    if (!discordClient?.guilds) throw new Error("The Discord client is not available to read the official server.");
    let guild = discordClient.guilds.cache?.get?.(String(sourceGuildId)) || null;
    if (!guild && typeof discordClient.guilds.fetch === "function") {
        guild = await discordClient.guilds.fetch(String(sourceGuildId));
    }
    if (!guild) throw new Error("Bixie cannot access the official server " + sourceGuildId + ".");
    if (guild.roles?.fetch) await guild.roles.fetch();
    if (guild.channels?.fetch) await guild.channels.fetch();
    return guild;
}

function matadorChannelAlreadyPrivate(channel, defaultRoleId, viewChannelBit) {
    const overwrites = values(channel?.overwrites || channel?.permission_overwrites || channel?.permissionOverwrites);
    const everyone = overwrites.find(overwrite =>
        String(overwrite?.target ?? overwrite?.id ?? "") === String(defaultRoleId) &&
        overwrite?.member !== true
    );
    if (!everyone || viewChannelBit === undefined) return false;
    try {
        const deny = BigInt(String(everyone.deny?.bitfield ?? everyone.deny ?? "0"));
        return (deny & viewChannelBit) === viewChannelBit;
    } catch {
        return false;
    }
}

function getDefaultMatadorRole(server, serverId) {
    const roles = values(server?.roles);
    const found = roles.find(role =>
        String(role?.id || "") === String(serverId) ||
        role?.is_default === true ||
        role?.default === true ||
        String(role?.kind || "").toLowerCase() === "everyone" ||
        ["everyone", "@everyone", "all members"].includes(nameKey(role?.name))
    );
    return idOf(found) || String(serverId);
}

/**
 * Mirrors the live Discord guild structure. It does not use the historical
 * Bixie setup plan and never deletes existing Matador content.
 */
export async function syncMatadorServerStructure({
    discordClient,
    matadorClient,
    sourceGuildId,
    matadorServerId,
    logger = console,
    permissionMap = null,
    deduplicate = false
} = {}) {
    const guild = await fetchOfficialGuild(discordClient, sourceGuildId);
    const ready = matadorClient?.readyData;
    const server = matadorServersFromReady(ready).find(item =>
        String(item?.id || item?.server_id || item?.serverId || "") === String(matadorServerId)
    );
    if (!server) throw new Error("The Matador bot cannot see target server " + matadorServerId + ".");

    const existingRoles = values(server.roles);
    const categoryRows = values(server.categories).map(category => ({
        ...category,
        kind: category?.kind || "category"
    }));
    const channelRows = values(server.channels);
    const nestedCategoryChannels = categoryRows.flatMap(category =>
        values(category.channels).map(channel => ({
            ...channel,
            parent_id: channel?.parent_id || channel?.parentId || category.id
        }))
    );
    const existingChannelsById = new Map();
    for (const channel of [...categoryRows, ...channelRows, ...nestedCategoryChannels]) {
        const id = idOf(channel);
        if (id) existingChannelsById.set(id, channel);
    }
    const existingChannels = [...existingChannelsById.values()];
    if (!Array.isArray(server.roles)) server.roles = existingRoles;
    // Keep the working snapshot detached from READY arrays while API writes
    // are in flight; the final reconciled snapshot is written after all loops.

    const translatedPermissionMap = parsePermissionMap(permissionMap);
    const results = {
        sourceGuildId: String(guild.id),
        sourceGuildName: normalizeName(guild.name),
        serverId: String(matadorServerId),
        sourceRoles: 0,
        createdRoles: 0,
        updatedRoles: 0,
        reusedRoles: 0,
        skippedManagedRoles: 0,
        sourceCategories: 0,
        createdCategories: 0,
        updatedCategories: 0,
        reusedCategories: 0,
        sourceChannels: 0,
        createdChannels: 0,
        updatedChannels: 0,
        reusedChannels: 0,
        appliedRoleOverwrites: 0,
        skippedMemberOverwrites: 0,
        skippedOverwrites: 0,
        restrictedChannelsSkipped: 0,
        privateChannelCount: 0,
        duplicatesRemoved: 0,
        duplicatesFound: 0,
        permissionMapConfigured: translatedPermissionMap.size > 0,
        unsupportedChannels: 0,
        warnings: []
    };

    const sourceRoles = values(guild.roles?.cache || guild.roles)
        .filter(role => role && String(role.id) !== String(guild.id))
        .sort((a, b) => (Number(a.position) || 0) - (Number(b.position) || 0));
    results.sourceRoles = sourceRoles.length;

    const colorKey = value => {
        if (typeof value === "number") return Math.max(0, value).toString(16).padStart(6, "0").slice(-6).toLowerCase();
        const raw = String(value ?? "").trim().replace(/^#/, "");
        const parsed = Number.parseInt(raw || "0", 16);
        return Number.isFinite(parsed) ? Math.max(0, parsed).toString(16).padStart(6, "0").slice(-6).toLowerCase() : "000000";
    };
    const roleNameKey = role => nameKey(role?.name);
    const sourceRoleCounts = new Map();
    for (const role of sourceRoles) {
        const key = roleNameKey(role);
        sourceRoleCounts.set(key, (sourceRoleCounts.get(key) || 0) + 1);
    }
    const targetRolesByName = new Map();
    for (const role of existingRoles) {
        const key = roleNameKey(role);
        if (!targetRolesByName.has(key)) targetRolesByName.set(key, []);
        targetRolesByName.get(key).push(role);
    }
    for (const [name, candidates] of targetRolesByName) {
        candidates.sort((a, b) =>
            String(a?.created_at || a?.createdAt || "").localeCompare(String(b?.created_at || b?.createdAt || "")) ||
            idOf(a).localeCompare(idOf(b))
        );
        const wanted = sourceRoleCounts.get(name) || 0;
        if (wanted > 0 && candidates.length > wanted) {
            results.duplicatesFound += candidates.length - wanted;
            results.warnings.push("Detected " + (candidates.length - wanted) + " potentially duplicated roles named " + String(candidates[0]?.name || name) + ". Bixie will reuse the required roles but will not delete roles when their owner is unknown.");
        }
    }

    const claimedRoleIds = new Set();
    const roleIdMap = new Map();
    roleIdMap.set(String(guild.id), getDefaultMatadorRole(server, matadorServerId));

    for (const sourceRole of sourceRoles) {
        if (sourceRole.managed) {
            results.skippedManagedRoles += 1;
            continue;
        }
        const style = roleStyle(sourceRole, translatedPermissionMap);
        if (style.unmappedPermissions.length) {
            results.warnings.push("Permissions that cannot be represented in Matador for " + style.name + ": " + style.unmappedPermissions.join(", ") + ". Unsupported capabilities are omitted.");
        }
        delete style.unmappedPermissions;
        const key = roleNameKey({ name: style.name });
        if (!style.name || !key) continue;
        const candidates = (targetRolesByName.get(key) || []).filter(role => !claimedRoleIds.has(idOf(role)));
        const targetRole = candidates.find(role => colorKey(role?.color) === colorKey(style.color)) || candidates[0] || null;
        let resolvedRole = targetRole;
        if (targetRole) {
            const id = idOf(targetRole);
            if (!id) {
                results.warnings.push("The existing role " + style.name + " does not include an ID.");
                continue;
            }
            claimedRoleIds.add(id);
            try {
                await matadorClient.request("servers/" + encodeURIComponent(matadorServerId) + "/roles/" + encodeURIComponent(id), {
                    method: "PATCH",
                    body: style
                });
                Object.assign(targetRole, style);
                results.updatedRoles += 1;
            } catch (error) {
                results.warnings.push("Could not update the decoration for role " + style.name + ": " + (error?.message || error));
            }
        } else {
            try {
                let created;
                try {
                    created = await matadorClient.request("servers/" + encodeURIComponent(matadorServerId) + "/roles", {
                        method: "POST",
                        body: style
                    });
                } catch (styleError) {
                    created = await matadorClient.request("servers/" + encodeURIComponent(matadorServerId) + "/roles", {
                        method: "POST",
                        body: { name: style.name, permissions: style.permissions ?? "0" }
                    });
                    results.warnings.push("Matador created role " + style.name + " without all decoration fields: " + (styleError?.message || styleError));
                }
                const id = idOf(created);
                if (!id) {
                    results.warnings.push("Matador created role " + style.name + " but did not return its ID.");
                    continue;
                }
                resolvedRole = { ...created, ...style, id };
                existingRoles.push(resolvedRole);
                if (!targetRolesByName.has(key)) targetRolesByName.set(key, []);
                targetRolesByName.get(key).push(resolvedRole);
                claimedRoleIds.add(id);
                results.createdRoles += 1;
            } catch (error) {
                results.warnings.push("Could not create role " + style.name + ": " + (error?.message || error));
                continue;
            }
        }
        const targetId = idOf(resolvedRole);
        if (targetId) roleIdMap.set(String(sourceRole.id), targetId);
    }

    // The official Bixie Matador server is a mirror of Bixie's official
    // Discord. Once each source role has a target, remove only unclaimed
    // same-name extras that make the target role count exceed the source.
    if (deduplicate) {
        for (const [name, candidates] of targetRolesByName) {
            const wanted = sourceRoleCounts.get(name) || 0;
            if (!wanted || candidates.length <= wanted) continue;
            for (const duplicate of candidates.filter(role => !claimedRoleIds.has(idOf(role)))) {
                const duplicateId = idOf(duplicate);
                if (!duplicateId) continue;
                try {
                    await matadorClient.request("servers/" + encodeURIComponent(matadorServerId) + "/roles/" + encodeURIComponent(duplicateId), { method: "DELETE" });
                    const index = existingRoles.findIndex(role => idOf(role) === duplicateId);
                    if (index >= 0) existingRoles.splice(index, 1);
                    results.duplicatesRemoved += 1;
                } catch (error) {
                    results.warnings.push("Could not remove extra role " + String(duplicate?.name || duplicateId) + ": " + (error?.message || error));
                }
            }
        }
    }

    const sourceChannels = values(guild.channels?.cache || guild.channels)
        .filter(channel => !channel?.isThread?.() && channelKind(channel))
        .sort((a, b) => {
            const aIsCategory = Number(a.type) === ChannelType.GuildCategory ? 0 : 1;
            const bIsCategory = Number(b.type) === ChannelType.GuildCategory ? 0 : 1;
            return aIsCategory - bIsCategory || (Number(a.position) || 0) - (Number(b.position) || 0);
        });
    const categories = sourceChannels.filter(channel => Number(channel.type) === ChannelType.GuildCategory);
    const channels = sourceChannels.filter(channel => Number(channel.type) !== ChannelType.GuildCategory);
    results.sourceCategories = categories.length;
    results.sourceChannels = channels.length;

    const sourceChannelCountsByKindAndName = new Map();
    for (const sourceChannel of sourceChannels) {
        const kind = channelKind(sourceChannel);
        const key = kind + ":" + nameKey(sourceChannel?.name);
        sourceChannelCountsByKindAndName.set(key, (sourceChannelCountsByKindAndName.get(key) || 0) + 1);
    }
    const claimedChannelIds = new Set();
    const targetKind = channel => {
        const rawKind = String(channel?.kind || channel?.channel_type || channel?.type || "").toLowerCase();
        return rawKind === "4" || rawKind === "guildcategory" ? "category" : rawKind;
    };
    const targetChannelByKindAndName = new Map();
    for (const channel of existingChannels) {
        const rawKind = String(channel?.kind || channel?.channel_type || channel?.type || "").toLowerCase();
        const kind = rawKind === "4" || rawKind === "guildcategory" ? "category" : rawKind;
        const parent = String(channel?.parent_id || channel?.parentId || "");
        const key = kind + ":" + nameKey(channel?.name) + ":" + parent;
        if (!targetChannelByKindAndName.has(key)) targetChannelByKindAndName.set(key, channel);
    }
    const channelIdMap = new Map();
    const publicChannelIdMap = new Map();

    async function ensureChannel(sourceChannel, parentId = null) {
        const kind = channelKind(sourceChannel);
        const name = normalizeName(sourceChannel.name);
        const key = kind + ":" + nameKey(name) + ":" + String(parentId || "");
        if (!kind || !name || !key) {
            results.unsupportedChannels += 1;
            return null;
        }

        // Matador has channel-level privacy. Discord category rules are
        // flattened into each child channel's effective role overwrites.
        const sourceOverwrites = effectiveOverwritesForChannel(sourceChannel, guild);
        const roleOverwrites = sourceOverwrites.filter(overwriteKind);
        const needsRestrictedView = kind !== "category" && roleOverwrites.some(overwriteDeniesViewChannel);
        const sourceParentId = String(sourceChannel.parentId || sourceChannel.parent?.id || "");
        const body = {
            name,
            kind,
            position: Math.max(0, Number(sourceChannel.position) || 0),
            ...(parentId ? { parent_id: parentId } : {})
        };
        if (kind === "text" || kind === "announcement" || kind === "forum") {
            const topic = stripMatadorEmojis(sourceChannel.topic || "").slice(0, 900);
            if (topic) body.topic = topic;
        }

        const defaultRoleId = roleIdMap.get(String(guild.id));
        const viewChannelBit = translatedPermissionMap.get(normalizePermissionName("ViewChannel"));
        const permissionRules = [];
        if (needsRestrictedView) {
            if (translatedPermissionMap.size === 0 || viewChannelBit === undefined) {
                results.restrictedChannelsSkipped += 1;
                results.warnings.push("Skipped private channel " + name + ": the Matador permission map is missing.");
                return null;
            }
            for (const overwrite of roleOverwrites) {
                const target = roleIdMap.get(String(overwrite.id));
                if (!target) {
                    results.skippedOverwrites += 1;
                    results.restrictedChannelsSkipped += 1;
                    results.warnings.push("Could not resolve the access role for " + name + "; the private channel was not created.");
                    return null;
                }
                const allow = translateDiscordBitfield(overwrite.allow, translatedPermissionMap);
                const deny = translateDiscordBitfield(overwrite.deny, translatedPermissionMap);
                if (allow.unmapped.length || deny.unmapped.length) {
                    results.restrictedChannelsSkipped += 1;
                    results.warnings.push("Matador permission bits are missing for private channel " + name + ".");
                    return null;
                }
                permissionRules.push({ target, member: false, allow: allow.value, deny: deny.value });
            }
            const everyoneRule = permissionRules.find(rule => String(rule.target) === String(defaultRoleId));
            if (!everyoneRule || (BigInt(everyoneRule.deny) & viewChannelBit) !== viewChannelBit) {
                results.restrictedChannelsSkipped += 1;
                results.warnings.push("Channel " + name + " has no explicit visibility deny for @everyone; it will not be published as private.");
                return null;
            }
            permissionRules.sort((a, b) =>
                (String(a.target) === String(defaultRoleId) ? -1 : 0) -
                (String(b.target) === String(defaultRoleId) ? -1 : 0)
            );
        }

        let targetChannel = targetChannelByKindAndName.get(key) || null;
        if (targetChannel && claimedChannelIds.has(idOf(targetChannel))) targetChannel = null;
        if (!targetChannel && sourceChannelCountsByKindAndName.get(kind + ":" + nameKey(name)) === 1) {
            const sameName = existingChannels.filter(item =>
                targetKind(item) === kind &&
                nameKey(item?.name) === nameKey(name) &&
                !claimedChannelIds.has(idOf(item))
            );
            if (sameName.length) {
                sameName.sort((a, b) =>
                    String(a?.created_at || a?.createdAt || "").localeCompare(String(b?.created_at || b?.createdAt || "")) ||
                    idOf(a).localeCompare(idOf(b))
                );
                targetChannel = sameName[0];
                if (sameName.length > 1) {
                    results.duplicatesFound += sameName.length - 1;
                    results.warnings.push("Potential duplicates of " + name + " were found in Matador. One was reused; the others were not deleted because the API does not identify their owner.");
                }
            }
        }

        // There is no documented atomic create-with-overwrites route. For a
        // private channel, apply @everyone's deny first as the first request
        // after creation; delete the new channel if that fails.
        async function applyPrivateRules(channelId) {
            for (const rule of permissionRules) {
                await matadorClient.request(
                    "channels/" + encodeURIComponent(channelId) + "/overwrites/" + encodeURIComponent(rule.target),
                    { method: "PUT", body: rule }
                );
                results.appliedRoleOverwrites += 1;
            }
        }

        let preAppliedPrivateRules = false;
        if (targetChannel) {
            const id = idOf(targetChannel);
            if (!id) {
                results.warnings.push("The existing channel " + name + " does not include an ID.");
                return null;
            }
            if (needsRestrictedView) {
                try {
                    await applyPrivateRules(id);
                    preAppliedPrivateRules = true;
                } catch (permissionError) {
                    results.restrictedChannelsSkipped += 1;
                    results.warnings.push("No changes were made to " + name + " because Matador did not confirm its private permissions: " + (permissionError?.message || permissionError));
                    return null;
                }
            }
            try {
                await matadorClient.request("channels/" + encodeURIComponent(id), {
                    method: "PATCH",
                    body
                });
                Object.assign(targetChannel, body);
                if (kind === "category") results.updatedCategories += 1;
                else results.updatedChannels += 1;
            } catch (error) {
                if (needsRestrictedView) {
                    results.restrictedChannelsSkipped += 1;
                    results.warnings.push("Channel " + name + " keeps the permissions already applied, but Matador rejected its metadata: " + (error?.message || error));
                    return null;
                }
                const fallback = { name, kind };
                try {
                    await matadorClient.request("channels/" + encodeURIComponent(id), { method: "PATCH", body: fallback });
                    Object.assign(targetChannel, fallback);
                    results.warnings.push("Matador did not accept all metadata for " + name + "; its name and type were updated.");
                } catch (fallbackError) {
                    results.warnings.push("Could not update channel " + name + ": " + (fallbackError?.message || fallbackError));
                    return null;
                }
            }
        } else {
            let created;
            try {
                // name and kind are the only documented create fields.
                created = await matadorClient.request("servers/" + encodeURIComponent(matadorServerId) + "/channels", {
                    method: "POST",
                    body: { name, kind }
                });
            } catch (error) {
                results.warnings.push("Could not create channel " + name + ": " + (error?.message || error));
                return null;
            }
            const id = idOf(created);
            if (!id) {
                results.warnings.push("Matador created channel " + name + " but did not return its ID.");
                return null;
            }
            if (needsRestrictedView) {
                try {
                    await applyPrivateRules(id);
                    preAppliedPrivateRules = true;
                } catch (permissionError) {
                    await matadorClient.request("channels/" + encodeURIComponent(id), { method: "DELETE" }).catch(() => {});
                    results.restrictedChannelsSkipped += 1;
                    results.warnings.push("Removed " + name + " because Matador did not allow @everyone to be locked down and its roles to be applied: " + (permissionError?.message || permissionError));
                    return null;
                }
            }
            targetChannel = { ...created, ...body, id, ...(needsRestrictedView ? { overwrites: permissionRules } : {}) };
            existingChannels.push(targetChannel);
            targetChannelByKindAndName.set(key, targetChannel);
            if (kind === "category") results.createdCategories += 1;
            else results.createdChannels += 1;
            try {
                await matadorClient.request("channels/" + encodeURIComponent(id), { method: "PATCH", body });
                Object.assign(targetChannel, body);
            } catch (metadataError) {
                results.warnings.push("Created " + name + " but Matador rejected part of its position, description or category: " + (metadataError?.message || metadataError));
            }
        }

        const id = idOf(targetChannel);
        if (!id) return null;
        claimedChannelIds.add(id);
        channelIdMap.set(String(sourceChannel.id), id);
        if (!needsRestrictedView && kind !== "category") publicChannelIdMap.set(String(sourceChannel.id), id);

        // For private channels, all role overwrites were applied above. Public
        // channels still receive their role-level allow/deny rules here.
        const overwritesToApply = preAppliedPrivateRules ? [] : sourceOverwrites;
        let overwriteFailures = 0;
        for (const overwrite of overwritesToApply) {
            if (!overwriteKind(overwrite)) {
                results.skippedMemberOverwrites += 1;
                continue;
            }
            const roleId = roleIdMap.get(String(overwrite.id));
            if (!roleId) {
                results.skippedOverwrites += 1;
                overwriteFailures += 1;
                continue;
            }
            const allowResult = translateDiscordBitfield(overwrite.allow, translatedPermissionMap);
            const denyResult = translateDiscordBitfield(overwrite.deny, translatedPermissionMap);
            const unmapped = [...allowResult.unmapped, ...denyResult.unmapped];
            if (unmapped.length) {
                results.skippedOverwrites += 1;
                overwriteFailures += 1;
                results.warnings.push("Skipped an access rule in " + name + " because its Matador permissions have no equivalent: " + [...new Set(unmapped)].join(", ") + ".");
                continue;
            }
            try {
                await matadorClient.request("channels/" + encodeURIComponent(id) + "/overwrites/" + encodeURIComponent(roleId), {
                    method: "PUT",
                    body: { target: roleId, member: false, allow: allowResult.value, deny: denyResult.value }
                });
                results.appliedRoleOverwrites += 1;
            } catch (error) {
                overwriteFailures += 1;
                results.warnings.push("Could not apply access for role " + roleId + " in " + name + ": " + (error?.message || error));
            }
        }
        if (needsRestrictedView && overwriteFailures > 0) {
            results.restrictedChannelsSkipped += 1;
            results.warnings.push("Channel " + name + " remains pending because not all access rules could be applied.");
        }
        return targetChannel;
    }

    // Categories first; each category's role policies are applied before its children.
    for (const sourceCategory of categories) {
        await ensureChannel(sourceCategory);
    }
    for (const sourceChannel of channels) {
        const sourceParentId = String(sourceChannel.parentId || sourceChannel.parent?.id || "");
        const targetParentId = sourceParentId ? channelIdMap.get(sourceParentId) || "" : "";
        if (sourceParentId && !targetParentId) {
            results.restrictedChannelsSkipped += 1;
            continue;
        }
        await ensureChannel(sourceChannel, targetParentId || null);
    }

    // Remove stale duplicate channels only when there is a matching canonical
    // Discord source channel and the duplicate shares kind, normalized name,
    // and mapped parent. Other custom Matador channels are left untouched.
    if (deduplicate) {
        const expectedTargetIdsByKey = new Map();
        for (const sourceChannel of sourceChannels) {
            const kind = channelKind(sourceChannel);
            const name = nameKey(sourceChannel.name);
            const sourceParentId = String(sourceChannel.parentId || sourceChannel.parent?.id || "");
            const targetParentId = sourceParentId ? channelIdMap.get(sourceParentId) || "" : "";
            if (sourceParentId && !targetParentId) continue;
            const targetId = channelIdMap.get(String(sourceChannel.id));
            if (!kind || !name || !targetId) continue;
            const key = kind + ":" + name + ":" + String(targetParentId || "");
            if (!expectedTargetIdsByKey.has(key)) expectedTargetIdsByKey.set(key, new Set());
            expectedTargetIdsByKey.get(key).add(String(targetId));
        }
        const targetGroups = new Map();
        for (const channel of existingChannels) {
            const rawKind = String(channel?.kind || channel?.channel_type || channel?.type || "").toLowerCase();
            const kind = rawKind === "4" || rawKind === "guildcategory" ? "category" : rawKind;
            const parent = String(channel?.parent_id || channel?.parentId || "");
            const key = kind + ":" + nameKey(channel?.name) + ":" + parent;
            if (!targetGroups.has(key)) targetGroups.set(key, []);
            targetGroups.get(key).push(channel);
        }
        for (const [key, expectedIds] of expectedTargetIdsByKey) {
            const candidates = targetGroups.get(key) || [];
            if (candidates.length <= expectedIds.size) continue;
            for (const duplicate of candidates.filter(channel => !expectedIds.has(idOf(channel)))) {
                const duplicateId = idOf(duplicate);
                if (!duplicateId) continue;
                try {
                    await matadorClient.request("channels/" + encodeURIComponent(duplicateId), { method: "DELETE" });
                    const index = existingChannels.findIndex(channel => idOf(channel) === duplicateId);
                    if (index >= 0) existingChannels.splice(index, 1);
                    results.duplicatesRemoved += 1;
                } catch (error) {
                    results.warnings.push("Could not remove duplicate channel " + String(duplicate?.name || duplicateId) + ": " + (error?.message || error));
                }
            }
        }
    }

    results.channelMappings = [...channelIdMap.entries()];
    results.publicChannelMappings = [...publicChannelIdMap.entries()];
    results.privateChannelCount = channels.filter(channel =>
        effectiveOverwritesForChannel(channel, guild).some(overwrite => overwriteDeniesViewChannel(overwrite))
    ).length;
    results.syncedAt = new Date().toISOString();
    results.currentStructure = true;
    const categoryKind = channel => {
        const kind = String(channel?.kind || channel?.channel_type || channel?.type || "").toLowerCase();
        return kind === "category" || kind === "4" || kind === "guildcategory";
    };
    if (Array.isArray(server.categories)) {
        server.categories = existingChannels.filter(categoryKind);
        server.channels = existingChannels.filter(channel => !categoryKind(channel));
    } else {
        server.channels = existingChannels;
    }
    return results;
}
