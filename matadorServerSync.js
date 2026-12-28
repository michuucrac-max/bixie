import { ChannelType, PermissionFlagsBits } from "discord.js";
import { stripMatadorEmojis } from "./matadorCommandBridge.js";

function values(value) {
    if (Array.isArray(value)) return value;
    if (value && typeof value.values === "function") return [...value.values()];
    if (value && typeof value === "object") return Object.values(value);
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

function parsePermissionMap(raw) {
    if (!raw) return new Map();
    try {
        const data = typeof raw === "string" ? JSON.parse(raw) : raw;
        const map = new Map();
        for (const [key, value] of Object.entries(data || {})) {
            try {
                const bit = BigInt(String(value));
                if (bit >= 0n) map.set(normalizePermissionName(key), bit);
            } catch {}
        }
        return map;
    } catch {
        return new Map();
    }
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
    return {
        name: normalizeName(role?.name),
        permissions: translated.unmapped.length ? "0" : translated.value,
        color: color > 0 ? "#" + color.toString(16).padStart(6, "0").slice(-6) : "#000000",
        position: Math.max(0, Number(role?.position) || 0),
        hoist: Boolean(role?.hoist),
        mentionable: Boolean(role?.mentionable),
        unmappedPermissions: translated.unmapped
    };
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
    if (!discordClient?.guilds) throw new Error("El cliente de Discord no está disponible para leer el servidor oficial.");
    let guild = discordClient.guilds.cache?.get?.(String(sourceGuildId)) || null;
    if (!guild && typeof discordClient.guilds.fetch === "function") {
        guild = await discordClient.guilds.fetch(String(sourceGuildId));
    }
    if (!guild) throw new Error("Bixie no tiene acceso al servidor oficial " + sourceGuildId + ".");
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
    const server = values(ready?.servers).find(item =>
        String(item?.id || item?.server_id || "") === String(matadorServerId)
    );
    if (!server) throw new Error("El bot Matador no ve el servidor de destino " + matadorServerId + ".");

    const existingRoles = values(server.roles);
    const existingChannels = values(server.channels);
    if (!Array.isArray(server.roles)) server.roles = existingRoles;
    if (!Array.isArray(server.channels)) server.channels = existingChannels;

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
    const roleMatchKey = role => nameKey(role?.name) + ":" + colorKey(role?.color);
    const sourceRoleCounts = new Map();
    for (const role of sourceRoles) {
        const key = roleMatchKey(role);
        sourceRoleCounts.set(key, (sourceRoleCounts.get(key) || 0) + 1);
    }
    if (deduplicate) {
        const targetRoleGroups = new Map();
        for (const role of existingRoles) {
            const key = roleMatchKey(role);
            if (!targetRoleGroups.has(key)) targetRoleGroups.set(key, []);
            targetRoleGroups.get(key).push(role);
        }
        for (const [key, group] of targetRoleGroups) {
            const wanted = sourceRoleCounts.get(key) || 0;
            if (!wanted || group.length <= wanted) continue;
            group.sort((a, b) => String(a?.created_at || a?.createdAt || "").localeCompare(String(b?.created_at || b?.createdAt || "")) || idOf(a).localeCompare(idOf(b)));
            for (const duplicate of group.slice(wanted)) {
                const duplicateId = idOf(duplicate);
                if (!duplicateId) continue;
                try {
                    await matadorClient.request("servers/" + encodeURIComponent(matadorServerId) + "/roles/" + encodeURIComponent(duplicateId), { method: "DELETE" });
                    const index = existingRoles.findIndex(item => idOf(item) === duplicateId);
                    if (index >= 0) existingRoles.splice(index, 1);
                    results.duplicatesRemoved += 1;
                } catch (error) {
                    results.warnings.push("No se pudo retirar el rol duplicado " + String(duplicate?.name || duplicateId) + ": " + (error?.message || error));
                }
            }
        }
    }
    const targetRoleByName = new Map();
    for (const role of existingRoles) {
        const key = roleMatchKey(role);
        if (!targetRoleByName.has(key)) targetRoleByName.set(key, []);
        targetRoleByName.get(key).push(role);
    }

    const roleIdMap = new Map();
    roleIdMap.set(String(guild.id), getDefaultMatadorRole(server, matadorServerId));

    for (const sourceRole of sourceRoles) {
        if (sourceRole.managed) {
            results.skippedManagedRoles += 1;
            continue;
        }
        const style = roleStyle(sourceRole, translatedPermissionMap);
        if (style.unmappedPermissions.length) {
            results.warnings.push("Permisos base no replicados para " + style.name + ": " + style.unmappedPermissions.join(", ") + ". Configura MATADOR_PERMISSION_MAP con los bits equivalentes de Matador.");
        }
        delete style.unmappedPermissions;
        const key = roleMatchKey({ name: style.name, color: style.color });
        if (!style.name || !key) continue;
        const candidates = targetRoleByName.get(key) || [];
        let targetRole = candidates.shift();
        if (targetRole) {
            const id = idOf(targetRole);
            if (!id) {
                results.warnings.push("El rol existente " + style.name + " no incluye un ID.");
                continue;
            }
            try {
                await matadorClient.request("servers/" + encodeURIComponent(matadorServerId) + "/roles/" + encodeURIComponent(id), {
                    method: "PATCH",
                    body: style
                });
                Object.assign(targetRole, style);
                results.updatedRoles += 1;
            } catch (error) {
                results.warnings.push("No se pudo actualizar la decoración del rol " + style.name + ": " + (error?.message || error));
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
                        body: { name: style.name, permissions: style.permissions }
                    });
                    results.warnings.push("Matador aceptó el rol " + style.name + " pero no toda su decoración: " + (styleError?.message || styleError));
                }
                const id = idOf(created);
                if (!id) {
                    results.warnings.push("Matador creó el rol " + style.name + " pero no devolvió su ID.");
                    continue;
                }
                targetRole = { ...created, ...style, id };
                existingRoles.push(targetRole);
                if (!targetRoleByName.has(key)) targetRoleByName.set(key, []);
                results.createdRoles += 1;
            } catch (error) {
                results.warnings.push("No se pudo crear el rol " + style.name + ": " + (error?.message || error));
                continue;
            }
        }
        const targetId = idOf(targetRole);
        if (targetId) roleIdMap.set(String(sourceRole.id), targetId);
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

    const targetChannelByKindAndName = new Map();
    for (const channel of existingChannels) {
        const kind = String(channel?.kind || channel?.type || "").toLowerCase();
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
        // Matador has private channels, not private categories. Apply inherited
        // Discord category rules directly to each child channel.
        const sourceOverwrites = effectiveOverwritesForChannel(sourceChannel, guild);
        const roleOverwrites = sourceOverwrites.filter(overwriteKind);
        const inheritedPrivate = false;
        const needsRestrictedView = kind !== "category" && roleOverwrites.some(overwriteDeniesViewChannel);
        const untranslatedPrivateBits = roleOverwrites.some(overwrite => {
            const allow = translateDiscordBitfield(overwrite.allow, translatedPermissionMap);
            const deny = translateDiscordBitfield(overwrite.deny, translatedPermissionMap);
            return allow.unmapped.length > 0 || deny.unmapped.length > 0;
        });
        if (needsRestrictedView && (translatedPermissionMap.size === 0 || untranslatedPrivateBits)) {
            results.restrictedChannelsSkipped += 1;
            results.warnings.push("Se omitió el canal privado " + name + " porque faltan equivalencias de permisos Matador para sus reglas de canal.");
            return null;
        }
        const sourceParentId = String(sourceChannel.parentId || sourceChannel.parent?.id || "");
        const body = {
            name,
            kind,
            position: Math.max(0, Number(sourceChannel.position) || 0),
            ...(parentId ? { parent_id: parentId } : {})
        };
        const permissionRules = [];
        if (needsRestrictedView) {
            for (const overwrite of roleOverwrites) {
                const target = roleIdMap.get(String(overwrite.id));
                if (!target) {
                    results.skippedOverwrites += 1;
                    results.warnings.push("No se pudo resolver el rol de acceso de " + name + "; el canal privado no se creará.");
                    return null;
                }
                const allow = translateDiscordBitfield(overwrite.allow, translatedPermissionMap);
                const deny = translateDiscordBitfield(overwrite.deny, translatedPermissionMap);
                if (allow.unmapped.length || deny.unmapped.length) {
                    results.restrictedChannelsSkipped += 1;
                    results.warnings.push("Faltan permisos Matador para crear el canal privado " + name + ".");
                    return null;
                }
                permissionRules.push({ target, member: false, allow: allow.value, deny: deny.value });
            }
            body.overwrites = permissionRules;
            body.private = true;
        }
        if (kind === "text" || kind === "announcement" || kind === "forum") {
            const topic = stripMatadorEmojis(sourceChannel.topic || "").slice(0, 900);
            if (topic) body.topic = topic;
        }

        if (deduplicate) {
            const sourceCount = sourceChannels.filter(item =>
                channelKind(item) === kind &&
                nameKey(item?.name) === nameKey(name) &&
                String(item?.parentId || item?.parent?.id || "") === sourceParentId
            ).length;
            const duplicates = existingChannels.filter(item =>
                String(item?.kind || item?.type || "").toLowerCase() === kind &&
                nameKey(item?.name) === nameKey(name) &&
                String(item?.parent_id || item?.parentId || "") === String(parentId || "")
            );
            if (duplicates.length > sourceCount) {
                duplicates.sort((a, b) => String(a?.created_at || a?.createdAt || "").localeCompare(String(b?.created_at || b?.createdAt || "")) || idOf(a).localeCompare(idOf(b)));
                for (const duplicate of duplicates.slice(sourceCount)) {
                    const duplicateId = idOf(duplicate);
                    if (!duplicateId) continue;
                    try {
                        await matadorClient.request("channels/" + encodeURIComponent(duplicateId), { method: "DELETE" });
                        const index = existingChannels.findIndex(item => idOf(item) === duplicateId);
                        if (index >= 0) existingChannels.splice(index, 1);
                        results.duplicatesRemoved += 1;
                    } catch (error) {
                        results.warnings.push("No se pudo retirar el canal duplicado " + String(duplicate?.name || duplicateId) + ": " + (error?.message || error));
                    }
                }
                const keeper = duplicates[0];
                if (keeper) targetChannelByKindAndName.set(key, keeper);
            }
        }
        let targetChannel = targetChannelByKindAndName.get(key);
        const defaultRoleId = roleIdMap.get(String(guild.id));
        const viewChannelBit = translatedPermissionMap.get(normalizePermissionName("ViewChannel"));
        if (targetChannel) {
            const id = idOf(targetChannel);
            if (!id) {
                results.warnings.push("El canal existente " + name + " no incluye un ID.");
                return null;
            }
            let preAppliedPrivateRules = false;
            if (needsRestrictedView) {
                try {
                    for (const rule of permissionRules) {
                        await matadorClient.request("channels/" + encodeURIComponent(id) + "/overwrites/" + encodeURIComponent(rule.target), {
                            method: "PUT", body: rule
                        });
                    }
                    preAppliedPrivateRules = true;
                } catch (permissionError) {
                    results.restrictedChannelsSkipped += 1;
                    results.warnings.push("No se modificó " + name + " porque no se pudieron cerrar primero sus permisos privados: " + (permissionError?.message || permissionError));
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
                    results.warnings.push("No se actualizó el canal privado " + name + " porque Matador no confirmó la relación con su categoría: " + (error?.message || error));
                } else {
                    const fallback = { name, kind, position: body.position };
                    try {
                        await matadorClient.request("channels/" + encodeURIComponent(id), { method: "PATCH", body: fallback });
                        Object.assign(targetChannel, fallback);
                        results.warnings.push("Matador no confirmó topic o categoría para el canal " + name + ": " + (error?.message || error));
                    } catch (fallbackError) {
                        results.warnings.push("No se pudo actualizar el canal " + name + ": " + (fallbackError?.message || fallbackError));
                    }
                }
            }
        } else {
            let created;
            try {
                created = await matadorClient.request("servers/" + encodeURIComponent(matadorServerId) + "/channels", {
                    method: "POST",
                    body
                });
            } catch (error) {
                if (needsRestrictedView) {
                    results.restrictedChannelsSkipped += 1;
                    results.warnings.push("No se creó el canal privado " + name + " porque Matador no confirmó la creación con permisos atómicos; no se publicará temporalmente.");
                    return null;
                }
                const fallback = { name, kind, position: body.position };
                try {
                    created = await matadorClient.request("servers/" + encodeURIComponent(matadorServerId) + "/channels", {
                        method: "POST",
                        body: fallback
                    });
                    results.warnings.push("Matador creó " + name + " sin confirmar su categoría o descripción: " + (error?.message || error));
                } catch (fallbackError) {
                    results.warnings.push("No se pudo crear el canal " + name + ": " + (fallbackError?.message || fallbackError));
                    return null;
                }
            }
            const id = idOf(created);
            if (!id) {
                results.warnings.push("Matador creó el canal " + name + " pero no devolvió su ID.");
                return null;
            }
            if (needsRestrictedView && !matadorChannelAlreadyPrivate(created, defaultRoleId, viewChannelBit)) {
                try { await matadorClient.request("channels/" + encodeURIComponent(id), { method: "DELETE" }); } catch {}
                results.restrictedChannelsSkipped += 1;
                results.warnings.push("Matador no confirmó los permisos privados al crear " + name + "; el canal se eliminó para evitar dejarlo público.");
                return null;
            }
            targetChannel = { ...created, ...body, id };
            existingChannels.push(targetChannel);
            targetChannelByKindAndName.set(key, targetChannel);
            results.createdChannels += kind === "category" ? 0 : 1;
            results.createdCategories += kind === "category" ? 1 : 0;
        }
        const id = idOf(targetChannel);
        if (id) {
            channelIdMap.set(String(sourceChannel.id), id);
            if (!needsRestrictedView && kind !== "category") publicChannelIdMap.set(String(sourceChannel.id), id);
            let overwriteFailures = 0;
            const overwritesToApply = preAppliedPrivateRules
                ? sourceOverwrites.filter(overwrite => !permissionRules.some(rule => String(rule.target) === String(roleIdMap.get(String(overwrite.id)))))
                : sourceOverwrites;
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
                    results.warnings.push("Se omitió una regla de acceso en " + name + " porque faltan bits de permiso de Matador: " + [...new Set(unmapped)].join(", ") + ".");
                    continue;
                }
                const allow = allowResult.value;
                const deny = denyResult.value;
                try {
                    await matadorClient.request("channels/" + encodeURIComponent(id) + "/overwrites/" + encodeURIComponent(roleId), {
                        method: "PUT",
                        body: { target: roleId, member: false, allow, deny }
                    });
                    results.appliedRoleOverwrites += 1;
                } catch (error) {
                    overwriteFailures += 1;
                    results.warnings.push("No se pudo aplicar el acceso del rol " + roleId + " en " + name + ": " + (error?.message || error));
                }
            }
            if (needsRestrictedView && overwriteFailures > 0) {
                results.restrictedChannelsSkipped += 1;
                results.warnings.push("El canal " + name + " quedó pendiente porque no se pudieron aplicar todas sus reglas de acceso.");
            }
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

    results.channelMappings = [...channelIdMap.entries()];
    results.publicChannelMappings = [...publicChannelIdMap.entries()];
    results.privateChannelCount = channels.filter(channel =>
        effectiveOverwritesForChannel(channel, guild).some(overwrite => overwriteDeniesViewChannel(overwrite))
    ).length;
    results.syncedAt = new Date().toISOString();
    results.currentStructure = true;
    return results;
}
