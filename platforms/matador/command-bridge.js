import { getEnglishCommandOptionName, getEnglishCommandSubcommandName } from "../../spanishCommands.js";
import { collectMatadorDashboardText } from "./dashboard-input.js";
import { PermissionFlagsBits, ChannelType } from "discord.js";
import { translateBixieCopy } from "../../bixieCopy.js";

/** Matador native permission masks, based on the current public matador-chat enum.
 * That project is unofficial. Bit 12 is deliberately unmapped: its source says
 * the web client has no name for it. READY/env metadata may override known masks.
 */
export const MATADOR_PERMISSION_BITS = new Map([
    ["administrator", 1n << 0n], ["manageguild", 1n << 1n], ["manageroles", 1n << 2n],
    ["managechannels", 1n << 3n], ["createinstantinvite", 1n << 4n], ["kickmembers", 1n << 5n],
    ["banmembers", 1n << 6n], ["moderatemembers", 1n << 7n], ["viewauditlog", 1n << 8n],
    ["managewebhooks", 1n << 9n], ["viewchannel", 1n << 10n], ["sendmessages", 1n << 11n],
    ["managemessages", 1n << 13n], ["embedlinks", 1n << 14n], ["attachfiles", 1n << 15n],
    ["readmessagehistory", 1n << 16n], ["mentioneveryone", 1n << 17n], ["addreactions", 1n << 18n],
    ["useapplicationcommands", 1n << 19n], ["connect", 1n << 20n], ["speak", 1n << 21n],
    ["stream", 1n << 22n], ["mutemembers", 1n << 23n], ["movemembers", 1n << 24n],
    ["manageevents", 1n << 25n], ["managenicknames", 1n << 26n]
]);

/** Matador permission names, bit positions and decimal masks. */
export const MATADOR_PERMISSION_REFERENCE = Object.freeze([
    ["administrator", "Administrator"], ["manageguild", "Manage server"],
    ["manageroles", "Manage roles"], ["managechannels", "Manage channels"],
    ["createinstantinvite", "Create invites"], ["kickmembers", "Kick members"],
    ["banmembers", "Ban members"], ["moderatemembers", "Time out members"],
    ["viewauditlog", "View audit log"], ["managewebhooks", "Manage webhooks"],
    ["viewchannel", "View channel"], ["sendmessages", "Send messages"],
    ["managemessages", "Manage messages"], ["embedlinks", "Embed links"],
    ["attachfiles", "Attach files"], ["readmessagehistory", "Read history"],
    ["mentioneveryone", "Mention everyone"], ["addreactions", "Add reactions"],
    ["useapplicationcommands", "Use app commands"], ["connect", "Connect"],
    ["speak", "Speak"], ["stream", "Share screen and camera"],
    ["mutemembers", "Mute members"], ["movemembers", "Move members"],
    ["manageevents", "Manage events"], ["managenicknames", "Manage nicknames"]
].map(([key, label]) => {
    const value = MATADOR_PERMISSION_BITS.get(key);
    const index = value === undefined ? -1 : value.toString(2).length - 1;
    return Object.freeze({ key, label, index, value: value === undefined ? null : Number(value) });
}));


/**
 * Convierte el catálogo de comandos de Discord a la forma nativa de Matador.
 *
 * Matador no admite grupos/subcomandos de Discord como estructura anidada,
 * por lo que cada subcomando se publica como un comando plano (por ejemplo,
 * /mod-warn) y conserva su ruta original para el despachador.
 */
export const MATADOR_ATTACHMENT_FILES = Symbol.for("bixie.matador.attachmentFiles");

const OPTION_KIND = new Map([
    [3, "text"],       // STRING
    [4, "number"],     // INTEGER
    [5, "flag"],       // BOOLEAN
    [6, "person"],     // USER
    [7, "channel"],    // CHANNEL
    [8, "role"],       // ROLE
    [9, "text"],       // MENTIONABLE (Matador has no mentionable union selector)
    [10, "number"],    // NUMBER
    [11, "text"]       // ATTACHMENT (fallback; URL/ID accepted as text)
]);


/** Remove pictographic emoji from every user-visible Matador string. */
export function stripMatadorEmojis(value) {
    return String(value ?? "")
        .replace(/<a?:[a-zA-Z0-9_]+:\d{17,20}>/g, "")
        .replace(/:[a-zA-Z0-9_]+:/g, "")
        .replace(/\p{Regional_Indicator}{2}/gu, "")
        .replace(/[#*0-9]\uFE0F?\u20E3/gu, "")
        .replace(/[\p{Extended_Pictographic}\p{Emoji_Presentation}]/gu, "")
        .replace(/[\uFE0E\uFE0F\u200D\u{1F3FB}-\u{1F3FF}]/gu, "")
        .replace(/[ \t]{2,}/g, " ")
        .replace(/[ \t]+([,.;:!?])/g, "$1")
        .trim();
}

/** Translate exact Bixie-owned labels; custom server text is left unchanged. */
export function translateMatadorCopy(value) {
    return translateBixieCopy(value);
}

function matadorDisplayCopy(value) {
    return stripMatadorEmojis(translateMatadorCopy(value));
}

// Matador has been consuming the first visible character in button labels.
// U+2060 is invisible but is not ordinary whitespace, so it is less likely to be trimmed.
function matadorButtonLabel(value, fallback = "Open") {
    const label = matadorDisplayCopy(value || fallback)
        .replace(/^⁠+/u, "")
        .trimStart()
        .slice(0, 79) || fallback;
    return "⁠" + label;
}

function matadorName(value) {
    return stripMatadorEmojis(value)
        .replace(/[|¦│]/g, " ")
        .replace(/\s+/g, " ")
        .trim();
}

function commandJson(command) {
    if (command && typeof command.toJSON === "function") return command.toJSON();
    return command && typeof command === "object" ? command : {};
}

function cleanName(value) {
    return String(value || "")
        .toLowerCase()
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9_-]/g, "-")
        .replace(/-+/g, "-")
        .replace(/^[-_]+|[-_]+$/g, "") || "command";
}

function shortUniqueName(value, used) {
    const base = cleanName(value);
    let candidate = base.length <= 32 ? base : base.slice(0, 25) + "-" + hashName(base);
    let suffix = 2;
    while (used.has(candidate)) {
        const ending = "-" + suffix++;
        candidate = base.slice(0, Math.max(1, 32 - ending.length)) + ending;
    }
    used.add(candidate);
    return candidate;
}

function hashName(value) {
    let hash = 2166136261;
    for (const char of value) {
        hash ^= char.charCodeAt(0);
        hash = Math.imul(hash, 16777619);
    }
    return (hash >>> 0).toString(36).slice(0, 6);
}

function mapOption(option) {
    const kind = OPTION_KIND.get(Number(option?.type)) || "text";
    const mapped = {
        name: cleanName(getEnglishCommandOptionName(matadorName(option?.name))).slice(0, 32),
        about: matadorDisplayCopy(option?.description || option?.name || "Option").slice(0, 100),
        kind
    };
    if (option?.required === true) mapped.required = true;
    if (option?.autocomplete === true) mapped.suggest = true;

    // Matador accepts a list of choices. Preserve native values so numeric
    // options keep numeric choices instead of becoming strings.
    if (Array.isArray(option?.choices)) {
        const choices = option.choices
            .slice(0, 25)
            .map(choice => {
                const value = choice && typeof choice === "object"
                    ? (choice.value ?? choice.name)
                    : choice;
                if (value === undefined || value === null || value === "") return null;
                return typeof value === "string" ? matadorDisplayCopy(value) : value;
            })
            .filter(value => value !== null && value !== "");
        if (choices.length) mapped.choices = choices;
    }
    return mapped;
}

function mapOptionAliases(options = []) {
    const aliases = {};
    for (const option of options || []) {
        const sourceName = cleanName(matadorName(option?.__matadorOriginalName || option?.name));
        const publicName = cleanName(getEnglishCommandOptionName(matadorName(option?.name)));
        if (sourceName && publicName && sourceName !== publicName) aliases[publicName] = sourceName;
    }
    return aliases;
}

function isSubcommand(option) {
    return Number(option?.type) === 1;
}

function isSubcommandGroup(option) {
    return Number(option?.type) === 2;
}

/**
 * @param {Array<Iterable<object>>} collections Discord command collections.
 * @returns {{commands: object[], routes: Map<string, object>}}
 */
const MATADOR_COMMAND_LIMIT = 100;
const MATADOR_COMMAND_PRIORITY = new Map([
    ["ping", 220], ["embed", 215], ["help", 210], ["dashboard", 205],
    ["profile", 190], ["balance", 188], ["daily", 186], ["rank", 184],
    ["leaderboard", 182], ["invite", 180], ["inventory", 178], ["shop", 176],
    ["work", 174], ["missions", 172], ["tickets", 170], ["mod", 168],
    ["verification", 166], ["security", 164], ["roles", 162],
    ["autoreact", 160], ["register", 158], ["bump", 156], ["voice", 154],
    ["race", 152], ["avatar", 150], ["social", 148], ["tts", 146],
    ["birthday", 144], ["economy", 142], ["giveaway", 140], ["babel", 138],
    ["emoji", 136], ["prefix", 134], ["server-info", 132], ["tools", 130],
    ["hug", 129], ["kiss", 128], ["cry", 127], ["community", 126], ["balance", 125]
]);

function commandPriority(candidate) {
    const root = String(candidate.route.commandName || "").toLowerCase();
    const base = MATADOR_COMMAND_PRIORITY.get(root);
    if (base !== undefined) return base + (candidate.sourceIndex === 0 ? 20 : 0);
    return candidate.sourceIndex === 0 ? 110 : 70;
}

/**
 * Matador accepts at most 100 application commands. Publish native commands
 * individually so their person/channel/role options become real selectors.
 * A single /bixie-more autocomplete command covers the remaining routes.
 */
export function buildMatadorCommandCatalog(collections = [], options = {}) {
    const maxCommands = Math.max(1, Math.min(MATADOR_COMMAND_LIMIT, Number(options.maxCommands) || MATADOR_COMMAND_LIMIT));
    const candidates = [];
    const seenSourceRoutes = new Set();
    let duplicateSourceRouteCount = 0;
    let unsupportedContextCount = 0;

    const add = (source, descriptor, route, sourceIndex) => {
        const routeKey = [
            cleanName(matadorName(route.commandName)),
            cleanName(matadorName(route.subcommandGroup || "")),
            cleanName(matadorName(route.subcommand || "")),
            route.contextKind || ""
        ].join(":");
        if (seenSourceRoutes.has(routeKey)) {
            duplicateSourceRouteCount += 1;
            return;
        }
        seenSourceRoutes.add(routeKey);
        candidates.push({ descriptor, route, sourceIndex });
    };

    for (let sourceIndex = 0; sourceIndex < collections.length; sourceIndex += 1) {
        const collection = collections[sourceIndex];
        const values = collection && typeof collection.values === "function"
            ? [...collection.values()]
            : Array.isArray(collection) ? collection : [];

        for (const item of values) {
            const source = commandJson(item);
            const commandName = cleanName(matadorName(source.name));
            if (!commandName) continue;

            const commandType = Number(source.type || 1);
            if (commandType === 2 || commandType === 3) {
                // Context-menu target payloads are not yet verified for Matador.
                unsupportedContextCount += 1;
                continue;
            }

            const commandOptions = Array.isArray(source.options) ? source.options : [];
            const nested = commandOptions.some(option => isSubcommand(option) || isSubcommandGroup(option));
            if (!nested) {
                add(source, {
                    name: commandName,
                    about: matadorDisplayCopy(source.description || "Bixie command.").slice(0, 100),
                    options: commandOptions.map(mapOption)
                }, { commandName: source.name, optionAliases: mapOptionAliases(commandOptions) }, sourceIndex);
                continue;
            }

            for (const option of commandOptions) {
                if (isSubcommand(option)) {
                    add(source, {
                        name: commandName + "-" + cleanName(getEnglishCommandSubcommandName(option.name)),
                        about: matadorDisplayCopy(option.description || source.description || "Bixie command.").slice(0, 100),
                        options: (option.options || []).map(mapOption)
                    }, {
                        commandName: source.name,
                        subcommand: getEnglishCommandSubcommandName(option.name),
                        optionAliases: mapOptionAliases(option.options || [])
                    }, sourceIndex);
                    continue;
                }
                if (isSubcommandGroup(option)) {
                    for (const child of option.options || []) {
                        if (!isSubcommand(child)) continue;
                        add(source, {
                            name: commandName + "-" + cleanName(getEnglishCommandSubcommandName(option.name)) + "-" + cleanName(getEnglishCommandSubcommandName(child.name)),
                            about: matadorDisplayCopy(child.description || source.description || "Bixie command.").slice(0, 100),
                            options: (child.options || []).map(mapOption)
                        }, {
                            commandName: source.name,
                            subcommandGroup: getEnglishCommandSubcommandName(option.name),
                            subcommand: getEnglishCommandSubcommandName(child.name),
                            optionAliases: mapOptionAliases(child.options || [])
                            }, sourceIndex);
                    }
                }
            }
        }
    }

    if (!candidates.some(candidate => cleanName(candidate.descriptor.name) === "ping")) {
        candidates.push({
            descriptor: {
                name: "ping",
                about: "Check whether Bixie is connected to Matador.",
                options: []
            },
            route: { commandName: "ping", synthetic: true },
            sourceIndex: -1
        });
    }

    candidates.sort((a, b) =>
        commandPriority(b) - commandPriority(a) ||
        a.sourceIndex - b.sourceIndex ||
        String(a.descriptor.name).localeCompare(String(b.descriptor.name), "en")
    );

    const uniqueCandidates = [];
    const seenMatadorNames = new Set();
    let duplicateCount = duplicateSourceRouteCount;
    for (const candidate of candidates) {
        const key = cleanName(matadorName(candidate.descriptor.name));
        if (!key || seenMatadorNames.has(key)) {
            duplicateCount += 1;
            continue;
        }
        seenMatadorNames.add(key);
        uniqueCandidates.push(candidate);
    }

    const needsOverflow = uniqueCandidates.length > maxCommands;
    const directLimit = needsOverflow ? Math.max(0, maxCommands - 1) : uniqueCandidates.length;
    const directCandidates = uniqueCandidates.slice(0, directLimit);
    const overflowCandidates = uniqueCandidates.slice(directLimit);
    const commands = [];
    const routes = new Map();
    const usedNames = new Set();

    for (const candidate of directCandidates) {
        const name = shortUniqueName(candidate.descriptor.name, usedNames);
        const descriptor = {
            ...candidate.descriptor,
            name,
            about: matadorDisplayCopy(candidate.descriptor.about || "Bixie command.").slice(0, 100),
            options: Array.isArray(candidate.descriptor.options) ? candidate.descriptor.options : []
        };
        commands.push(descriptor);
        routes.set(name, {
            ...candidate.route,
            matadorName: name,
            options: descriptor.options,
            about: descriptor.about
        });
    }

    let overflowCommandName = null;
    if (overflowCandidates.length) {
        overflowCommandName = shortUniqueName("bixie-more", usedNames);
        const overflowRoutes = new Map();
        for (const candidate of overflowCandidates) {
            const key = cleanName(candidate.descriptor.name);
            if (!key || overflowRoutes.has(key)) {
                duplicateCount += 1;
                continue;
            }
            overflowRoutes.set(key, {
                ...candidate.route,
                actionName: candidate.descriptor.name,
                options: Array.isArray(candidate.descriptor.options) ? candidate.descriptor.options : [],
                about: stripMatadorEmojis(candidate.descriptor.about || "Bixie command.").slice(0, 100)
            });
        }
        commands.push({
            name: overflowCommandName,
            about: "Find and run other Bixie commands.",
            options: [
                {
                    name: "command",
                    about: "Command to run",
                    kind: "text",
                    required: true,
                    suggest: true
                },
                {
                    name: "arguments",
                    about: "Additional options in JSON format",
                    kind: "text",
                    required: false
                }
            ]
        });
        routes.set(overflowCommandName, {
            commandName: overflowCommandName,
            matadorName: overflowCommandName,
            overflow: true,
            overflowRoutes
        });
    }

    if (commands.length > maxCommands) {
        throw new Error("The Matador command catalogue exceeds the application limit: " + commands.length + "/" + maxCommands);
    }

    return {
        commands,
        routes,
        availableCount: uniqueCandidates.length,
        directCount: directCandidates.length,
        duplicateCount,
        unsupportedContextCount,
        overflowCount: overflowRoutesCount(overflowCandidates),
        overflowCommandName,
        omittedCount: 0,
        categoryCount: 0
    };
}

function overflowRoutesCount(candidates) {
    return candidates.length;
}

const DISCORD_PERMISSION_BY_NAME = new Map(
    Object.entries(PermissionFlagsBits)
        .filter(([, value]) => typeof value === "bigint")
        .map(([name, value]) => [normalizePermissionKey(name), value])
);
const MATADOR_PERMISSION_ALIASES = new Map([
    // Matador's permission labels are user-facing names, not Discord.js flag names.
    // Normalize those labels to the closest supported Bixie permission.
    ["manageserver", "manageguild"],
    ["manageservers", "manageguild"],
    ["manageserverconfig", "manageguild"],
    ["manageguildsettings", "manageguild"],
    ["managechannels", "managechannels"],
    ["manageroles", "manageroles"],
    ["managemessages", "managemessages"],
    ["kickusers", "kickmembers"],
    ["kickmembers", "kickmembers"],
    ["banusers", "banmembers"],
    ["banmembers", "banmembers"],
    ["timeoutusers", "moderatemembers"],
    ["timeoutmembers", "moderatemembers"],
    ["moderateusers", "moderatemembers"],
    ["moderatemembers", "moderatemembers"],
    ["managenicknames", "managenicknames"],
    ["administrator", "administrator"],
    ["admin", "administrator"],
    ["viewchannels", "viewchannel"],
    ["readmessages", "viewchannel"],
    ["readhistory", "readmessagehistory"],
    ["createinvites", "createinstantinvite"],
    ["useappcommands", "useapplicationcommands"],
    ["sharescreenandcamera", "stream"],
    ["sendmessages", "sendmessages"],
    // Matador exposes an Emoji settings area but no separate emoji permission.
    // In Matador only, Manage server is the available authorization gate for
    // emoji creation/management. It does not grant thread or other absent flags.
    ["manageemojis", "manageguild"],
    ["manageexpressions", "manageguild"],
    ["manageguildemojis", "manageguild"],
    ["manageemojisandstickers", "manageguild"],
    ["manageguildexpressions", "manageguild"],
    ["createguildexpressions", "manageguild"],
    ["createinvites", "createinstantinvite"],
    ["viewchannel", "viewchannel"],
    ["readhistory", "readmessagehistory"],
    ["mentioneveryone", "mentioneveryone"],
    ["addreactions", "addreactions"],
    ["useappcommands", "useapplicationcommands"],
    ["connect", "connect"],
    ["speak", "speak"],
    ["sharescreenandcamera", "stream"],
    ["mute", "mutemembers"],
    ["mutemembers", "mutemembers"],
    ["movemembers", "movemembers"],
    ["manageevents", "manageevents"]
]);

function normalizePermissionKey(value) {
    return String(value ?? "")
        .trim()
        .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "");
}

function permissionName(value) {
    const normalized = normalizePermissionKey(value);
    return MATADOR_PERMISSION_ALIASES.get(normalized) || normalized;
}

function parsePermissionBitfield(value) {
    if (typeof value === "bigint") return value >= 0n ? value : null;
    if (typeof value === "number" && Number.isSafeInteger(value) && value >= 0) return BigInt(value);
    if (typeof value === "string") {
        const raw = value.trim();
        if (/^(?:0x[0-9a-f]+|[0-9]+)$/i.test(raw)) {
            try { return BigInt(raw); } catch { return null; }
        }
    }
    return null;
}

function collectMatadorPermissions(source, names, bitfields, depth = 0, context = null) {
    if (source == null || depth > 5) return;
    const bitfield = parsePermissionBitfield(source);
    if (bitfield !== null) {
        if (context?.matadorNative === true) {
            for (const [name, mask] of context.bitMap || []) {
                if (mask !== 0n && (bitfield & mask) === mask) names.add(permissionName(name));
            }
        } else {
            bitfields.push(bitfield);
        }
        return;
    }
    if (typeof source === "string") {
        const name = permissionName(source);
        if (name) names.add(name);
        return;
    }
    if (Array.isArray(source)) {
        for (const entry of source) collectMatadorPermissions(entry, names, bitfields, depth + 1, context);
        return;
    }
    if (typeof source !== "object") return;

    const explicitName = source.name ?? source.key ?? source.slug ?? source.code ?? source.permission;
    if (typeof explicitName === "string") {
        const name = permissionName(explicitName);
        if (name) names.add(name);
    }

    const nestedKeys = [
        "permissions", "permission_names", "permissionNames",
        "effective_permissions", "effectivePermissions",
        "flags", "bitfield", "value"
    ];
    for (const key of nestedKeys) {
        if (Object.prototype.hasOwnProperty.call(source, key)) {
            collectMatadorPermissions(source[key], names, bitfields, depth + 1, context);
        }
    }

    for (const [key, enabled] of Object.entries(source)) {
        if (enabled !== true || nestedKeys.includes(key)) continue;
        const name = permissionName(key);
        if (DISCORD_PERMISSION_BY_NAME.has(name) || name === "administrator") names.add(name);
    }
}

/**
 * A minimal PermissionsBitField-like surface for Bixie's existing handlers.
 * Permission aliases are translated without escalating a staff member.
 */
export function createMatadorPermissionView(...sources) {
    const possibleContext = sources.at(-1);
    const context = possibleContext?.__matadorPermissionContext === true ? possibleContext : null;
    if (context) sources.pop();
    const names = new Set();
    const bitfields = [];
    for (const source of sources) collectMatadorPermissions(source, names, bitfields, 0, context);

    let bitfield = 0n;
    for (const value of bitfields) bitfield |= value;

    const hasOne = required => {
        const numeric = parsePermissionBitfield(required);
        if (numeric !== null) {
            if (names.has("administrator")) return true;
            if (bitfield !== 0n && (bitfield & numeric) === numeric) return true;
            const namedFlag = [...DISCORD_PERMISSION_BY_NAME].find(([, flag]) => flag === numeric)?.[0];
            return Boolean(namedFlag && names.has(permissionName(namedFlag)));
        }

        const name = permissionName(required);
        if (!name) return false;
        if (names.has("administrator")) return true;
        if (names.has(name)) return true;

        const flag = DISCORD_PERMISSION_BY_NAME.get(name);
        if (flag !== undefined && bitfield !== 0n) return (bitfield & flag) === flag;
        return false;
    };

    return Object.freeze({
        bitfield,
        has(required) {
            return Array.isArray(required) ? required.every(hasOne) : hasOne(required);
        },
        any(required) {
            const list = Array.isArray(required) ? required : [required];
            return list.some(hasOne);
        },
        toArray() {
            const found = new Set(names);
            if (bitfield !== 0n) {
                for (const [name, flag] of DISCORD_PERMISSION_BY_NAME) {
                    if ((bitfield & flag) === flag) found.add(name);
                }
            }
            return [...found];
        }
    });
}

function valuesFromCollection(value) {
    if (Array.isArray(value)) return value;
    if (value && typeof value.values === "function") return [...value.values()];
    if (value && typeof value === "object") return Object.values(value);
    return [];
}

/**
 * Builds Matador's catalogue from its own allowlist and feature command sources.
 * Discord application/guild command endpoints are deliberately not consulted.
 */
export async function loadMatadorCommandCatalog(options = {}) {
    // The live Matador runtime reads its own native catalogue. It does not import
    // Discord command builders, Discord registries or Discord command APIs.
    const { MATADOR_COMMAND_SOURCES } = await import("./command-sources.js");
    const commands = MATADOR_COMMAND_SOURCES.commands;
    const routeEntries = MATADOR_COMMAND_SOURCES.routes;
    const counts = MATADOR_COMMAND_SOURCES.counts;
    const maxCommands = Math.max(1, Math.min(MATADOR_COMMAND_LIMIT, Number(options.maxCommands) || MATADOR_COMMAND_LIMIT));

    if (!Array.isArray(commands) || !Array.isArray(routeEntries) || !counts) {
        throw new Error("[BIXIE][MATADOR] The Matador-native command catalogue is invalid.");
    }
    if (commands.length > maxCommands) {
        throw new Error("[BIXIE][MATADOR] The native command snapshot exceeds the configured limit: " +
            commands.length + "/" + maxCommands + ".");
    }

    const routes = new Map();
    for (const [name, sourceRoute] of routeEntries) {
        const route = { ...sourceRoute };
        if (Array.isArray(route.overflowRoutes)) {
            route.overflowRoutes = new Map(route.overflowRoutes);
        }
        routes.set(String(name), route);
    }
    const overflowRouteCount = routes.get(String(counts.overflowCommandName || ""))?.overflowRoutes?.size || 0;
    const availableRouteCount = routes.size - (counts.overflowCommandName && routes.has(String(counts.overflowCommandName)) ? 1 : 0) + overflowRouteCount;
    if (routes.size !== commands.length ||
        availableRouteCount !== Number(counts.availableRoutes) ||
        !routes.has("ping")) {
        throw new Error("[BIXIE][MATADOR] The native route snapshot is incomplete.");
    }

    return {
        commands,
        routes,
        availableCount: Number(counts.availableRoutes) || routes.size,
        directCount: Number(counts.directRoutes) || commands.length,
        duplicateCount: Number(counts.duplicateDefinitions) || 0,
        unsupportedContextCount: Number(counts.unsupportedContextCommands) || 0,
        overflowCount: Number(counts.overflowRoutes) || 0,
        overflowCommandName: counts.overflowCommandName || null,
        language: MATADOR_COMMAND_SOURCES.language,
        omittedCount: 0,
        categoryCount: 0,
        source: "matador-native-snapshot"
    };
}

function collectOptionValues(input, result = {}) {
    if (Array.isArray(input)) {
        for (const entry of input) {
            if (!entry || typeof entry !== "object") continue;
            if (Array.isArray(entry.options)) {
                collectOptionValues(entry.options, result);
                continue;
            }
            const fieldName = entry.name ?? entry.id ?? entry.custom_id ?? entry.customId;
            if (typeof fieldName === "string" && Object.prototype.hasOwnProperty.call(entry, "value")) {
                result[fieldName] = entry.value;
            } else if (typeof fieldName === "string" && entry.value === undefined) {
                result[fieldName] = entry;
            }
        }
        return result;
    }
    if (input && typeof input === "object") {
        for (const [key, value] of Object.entries(input)) {
            if (key === "options" && (Array.isArray(value) || (value && typeof value === "object"))) {
                collectOptionValues(value, result);
            } else if (value && typeof value === "object" && !Array.isArray(value) && Object.prototype.hasOwnProperty.call(value, "value")) {
                result[key] = value.value;
            } else {
                result[key] = value;
            }
        }
    }
    return result;
}

function userFrom(value, client = null) {
    if (!value) return null;
    const source = typeof value === "string" || typeof value === "number"
        ? { id: String(value), username: "Usuario Matador", bot: false }
        : value;
    const id = source.id ?? source.user_id ?? source.user?.id ??
        source.member?.user?.id ?? source.actor?.user?.id ??
        source.data?.user_id ?? source.data?.user?.id ?? source.data?.member?.user?.id ??
        source.payload?.user_id ?? source.payload?.user?.id ?? source.actor?.id;
    if (!id) return source;
    const user = {
        ...source,
        id: String(id),
        username: String(source.username || source.name || source.global_name || "Matador user"),
        globalName: String(source.global_name || source.globalName || source.username || source.name || "Matador user"),
        tag: String(source.tag || source.username || source.name || source.global_name || "Matador user"),
        bot: Boolean(source.bot ?? source.is_bot),
        displayAvatarURL: () => source.avatar_url || source.avatar || null
    };

    // Native Matador users need an explicit DM facade; Discord.js createDM()
    // does not exist on the raw Gateway user object.
    if (typeof client?.request === "function") {
        user.createDM = async () => {
            const dm = typeof client.dms?.open === "function"
                ? await client.dms.open({ users: [String(id)] })
                : await client.request("dms", {
                    method: "POST",
                    body: { users: [String(id)] }
                });
            const dmChannelId = resolveMatadorDmChannelId(dm);
            if (!dmChannelId) {
                const responseShape = dm && typeof dm === "object" ? Object.keys(dm).join(", ") : typeof dm;
                throw new Error("Matador created or returned a DM response without a recognisable channel ID. Received fields: " + (responseShape || "none"));
            }
            return {
                id: dmChannelId,
                send: async payload => {
                    const body = toMatadorPayload(payload);
                    const result = typeof client.dms?.send === "function"
                        ? await client.dms.send(dmChannelId, body)
                        : await client.request("channels/" + encodeURIComponent(dmChannelId) + "/messages", {
                            method: "POST",
                            body
                        });
                    return createMatadorMessage(dmChannelId, result || {}, client);
                }
            };
        };
        user.send = async payload => (await user.createDM()).send(payload);
    }
    return user;
}

function embedToCard(embed) {
    const data = typeof embed?.toJSON === "function" ? embed.toJSON() : (embed || {});
    const card = {};
    if (data.title) card.title = matadorDisplayCopy(data.title).slice(0, 256);
    if (data.description) card.text = matadorDisplayCopy(data.description).slice(0, 4000);
    if (Number.isFinite(data.color)) card.color = "#" + data.color.toString(16).padStart(6, "0").slice(-6);
    if (Array.isArray(data.fields)) {
        card.fields = data.fields.slice(0, 25).map(field => ({
            name: matadorDisplayCopy(field.name || " ") || " ",
            value: matadorDisplayCopy(field.value || " ").slice(0, 1024)
        }));
    }
    if (data.author?.name) card.author = matadorDisplayCopy(data.author.name).slice(0, 256);
    if (data.footer?.text) card.footer = matadorDisplayCopy(data.footer.text).slice(0, 2048);
    if (data.url) card.url = String(data.url);
    // Keep original HTTPS media URLs, including .gif: Matador cards must not
    // downgrade animated Bixie banners to a static thumbnail.
    if (data.thumbnail?.url) card.thumbnail = String(data.thumbnail.url);
    if (data.image?.url) card.image = String(data.image.url);
    if (data.video?.url) card.video = String(data.video.url);
    return card;
}

const MATADOR_SELECT_COMPONENT_KIND_TTL_MS = 6 * 60 * 60 * 1000;
const matadorSelectComponentKinds = new Map();

function rememberMatadorSelectComponentKind(customId, type) {
    const id = String(customId || "").toLowerCase();
    if (!id || ![5, 6, 7, 8].includes(Number(type))) return;
    matadorSelectComponentKinds.set(id, { type: Number(type), expiresAt: Date.now() + MATADOR_SELECT_COMPONENT_KIND_TTL_MS });
    while (matadorSelectComponentKinds.size > 2048) {
        matadorSelectComponentKinds.delete(matadorSelectComponentKinds.keys().next().value);
    }
}

function rememberedMatadorSelectComponentKind(customId) {
    const id = String(customId || "").toLowerCase();
    const entry = matadorSelectComponentKinds.get(id);
    if (!entry) return 0;
    if (entry.expiresAt <= Date.now()) {
        matadorSelectComponentKinds.delete(id);
        return 0;
    }
    return entry.type;
}

function collectionItems(value) {
    if (Array.isArray(value)) return value;
    if (value && typeof value.values === "function") return [...value.values()];
    if (value && typeof value === "object") return Object.values(value);
    return [];
}

function selectorChoiceLabel(value, fallback) {
    const label = String(value?.displayName || value?.display_name || value?.nickname ||
        value?.name || value?.user?.globalName || value?.user?.username || fallback || "Option");
    return matadorDisplayCopy(label).slice(0, 100);
}

function choicesForDiscordSelector(component, options = {}) {
    const type = Number(component?.type);
    let candidates = [];
    if (type === 8) {
        const allowedTypes = Array.isArray(component.channel_types || component.channelTypes)
            ? (component.channel_types || component.channelTypes).map(Number)
            : null;
        candidates = collectionItems(options.channels)
            .filter(channel => channel?.id)
            .filter(channel => !allowedTypes || !allowedTypes.length || allowedTypes.includes(Number(channel.type)))
            .map(channel => ({ value: String(channel.id), label: "# " + selectorChoiceLabel(channel) }));
    } else if (type === 6) {
        candidates = collectionItems(options.roles)
            .filter(role => role?.id)
            .map(role => ({ value: String(role.id), label: "@ " + selectorChoiceLabel(role) }));
    } else if (type === 5) {
        candidates = collectionItems(options.members)
            .filter(member => member?.id && !member.user?.bot)
            .map(member => ({ value: String(member.id), label: selectorChoiceLabel(member, member.id) }));
    } else if (type === 7) {
        const roles = collectionItems(options.roles)
            .filter(role => role?.id)
            .map(role => ({ value: String(role.id), label: "@ " + selectorChoiceLabel(role) }));
        const members = collectionItems(options.members)
            .filter(member => member?.id && !member.user?.bot)
            .map(member => ({ value: String(member.id), label: selectorChoiceLabel(member.user || member, member.id) }));
        candidates = [...roles, ...members];
    }
    const unique = new Map();
    for (const choice of candidates) {
        if (!choice.value || unique.has(choice.value)) continue;
        unique.set(choice.value, choice);
    }
    return [...unique.values()].slice(0, 25);
}

function buttonAndMenuFromRows(rows, selectorOptions = {}) {
    const buttons = [];
    const menus = [];
    for (const row of rows || []) {
        const data = typeof row?.toJSON === "function" ? row.toJSON() : row;
        for (const raw of data?.components || []) {
            const component = typeof raw?.toJSON === "function" ? raw.toJSON() : raw;
            const type = Number(component?.type);

            // Check selects before generic custom_id components: both carry
            // custom_id, but Matador menus have their own payload shape.
            if (type === 3) {
                menus.push({
                    id: String(component.custom_id || component.customId || "bixie:menu").slice(0, 100),
                    hint: matadorDisplayCopy(component.placeholder || "Select an option").slice(0, 100),
                    choices: (component.options || []).slice(0, 25).map(choice => ({
                        value: String(choice.value),
                        label: matadorDisplayCopy(choice.label || choice.value).slice(0, 100)
                    }))
                });
                continue;
            }

            // Discord's entity select menus (user/role/mentionable/channel) are
            // represented as Matador's documented value menus. The selected IDs
            // are still passed to Bixie's original interaction handler.
            if ([5, 6, 7, 8].includes(type)) {
                const selectorId = String(component.custom_id || component.customId || "bixie:selector").slice(0, 100);
                rememberMatadorSelectComponentKind(selectorId, type);
                const choices = choicesForDiscordSelector(component, selectorOptions);
                if (choices.length) {
                    menus.push({
                        id: selectorId,
                        hint: matadorDisplayCopy(component.placeholder || (
                            type === 8 ? "Select a channel" :
                            type === 6 ? "Select a role" :
                            type === 5 ? "Select a member" : "Select a member or role"
                        )).slice(0, 100),
                        choices
                    });
                }
                continue;
            }

            if (type === 2 || component?.custom_id || component?.customId || component?.url) {
                const entry = {
                    label: matadorButtonLabel(component.label || "Abrir")
                };
                if (component.url) entry.url = String(component.url);
                else {
                    entry.id = String(component.custom_id || component.customId || "bixie:action").slice(0, 100);
                    if (Number(component.style) === 1 || Number(component.style) === 3) entry.main = true;
                }
                buttons.push(entry);
            }
        }
    }
    return { buttons: buttons.slice(0, 25), menus: menus.slice(0, 5) };
}

function resolveAttachmentUrl(value, attachments = []) {
    const raw = String(value || "");
    if (!raw.startsWith("attachment://")) return raw;
    const requested = decodeURIComponent(raw.slice("attachment://".length)).toLowerCase();
    const match = attachments.find(item => String(item?.name || item?.filename || "").toLowerCase() === requested);
    // Preserve unresolved attachment:// references. MatadorAdapter uploads
    // the matching local file and replaces this URI before JSON serialization.
    return match?.url || match?.proxyURL || match?.proxy_url || raw;
}

function embedToMatadorCard(embed, attachments = []) {
    const card = embedToCard(embed);
    if (card.image) card.image = resolveAttachmentUrl(card.image, attachments);
    if (card.thumbnail) card.thumbnail = resolveAttachmentUrl(card.thumbnail, attachments);
    if (!card.image) delete card.image;
    if (!card.thumbnail) delete card.thumbnail;
    return card;
}

export function toMatadorPayload(payload = {}, options = {}) {
    if (typeof payload === "string") return { content: matadorDisplayCopy(payload) };
    if (Array.isArray(payload)) return { content: payload.map(matadorDisplayCopy).join("\n") };
    const source = payload && typeof payload === "object" ? payload : { content: String(payload ?? "") };
    const result = {};
    if (source.content !== undefined && source.content !== null) result.content = matadorDisplayCopy(source.content).slice(0, 1900);
    const embeds = Array.isArray(source.embeds) ? source.embeds : source.embed ? [source.embed] : [];
    const attachments = Array.isArray(options.attachments) ? options.attachments : [];
    if (embeds.length) result.cards = embeds.slice(0, 10).map(embed => embedToMatadorCard(embed, attachments));
    if (Array.isArray(source.files) && source.files.length) {
        // Transport-only metadata. MatadorAdapter uploads these bytes and
        // replaces attachment:// references before JSON serialization.
        result[MATADOR_ATTACHMENT_FILES] = source.files;
    }
    if (source.form && typeof source.form === "object") {
        const form = source.form;
        const formId = String(form.id || "bixie-form").trim().slice(0, 100);
        const formTitle = matadorDisplayCopy(form.title || "Bixie").trim().slice(0, 45);
        // Matador accepts between one and ten fields. Its documented field
        // schema is deliberately kept to id, label and optional long.
        const fields = (Array.isArray(form.fields) ? form.fields : []).slice(0, 10).map((field, index) => {
            const id = String(field?.id || field?.name || ("field_" + (index + 1))).trim().slice(0, 100);
            const label = matadorDisplayCopy(field?.label || field?.id || field?.name || ("Field " + (index + 1)))
                .trim().slice(0, 100);
            return {
                id,
                label,
                ...(field?.long === true ? { long: true } : {})
            };
        });
        if (!formId || !formTitle || fields.length < 1 ||
            fields.some(field => !field.id || !field.label)) {
            throw new TypeError("Matador forms require an id, a title and between 1 and 10 valid fields.");
        }
        result.form = { id: formId, title: formTitle, fields };
    }
    const converted = buttonAndMenuFromRows(source.components, options);
    const nativeButtons = Array.isArray(source.buttons) ? source.buttons.map(button => {
        const entry = {
            label: matadorButtonLabel(button?.label || "Abrir")
        };
        const url = button?.url;
        const id = firstValue(button?.id, button?.custom_id, button?.customId);
        if (url) entry.url = String(url);
        else if (id) entry.id = String(id).slice(0, 100);
        if (button?.main === true) entry.main = true;
        return entry;
    }).filter(button => button.url || button.id) : [];
    const nativeMenus = Array.isArray(source.menus) ? source.menus.map(menu => ({
        id: String(firstValue(menu?.id, menu?.custom_id, menu?.customId, "bixie:menu")).slice(0, 100),
        hint: matadorDisplayCopy(menu?.hint || menu?.placeholder || "Select an option").slice(0, 100),
        choices: (Array.isArray(menu?.choices) ? menu.choices : Array.isArray(menu?.options) ? menu.options : [])
            .slice(0, 25)
            .map(choice => ({
                value: String(firstValue(choice?.value, choice?.id, "")),
                label: matadorDisplayCopy(firstValue(choice?.label, choice?.name, choice?.value, "Option")).slice(0, 100)
            }))
            .filter(choice => choice.value)
    })) : [];
    const buttons = converted.buttons.length ? converted.buttons : nativeButtons;
    const menus = converted.menus.length ? converted.menus : nativeMenus;
    if (buttons.length) result.buttons = buttons.slice(0, 25);
    if (menus.length) result.menus = menus.slice(0, 5);
    if (source.private === true || source.ephemeral === true || (Number(source.flags) & 64) === 64) result.private = true;
    if (source.wait === true) result.wait = true;
    if (source.update === true) result.update = true;
    return result;
}

/**
 * Creates a small Discord.js-compatible interaction facade for handlers that
 * only need interaction options/replies. Guild mutation APIs are deliberately
 * not simulated: Matador endpoints for those operations have to be documented
 * before administrative actions can be safely enabled.
 */
function makeMatadorCollection(items = []) {
    const entries = Array.isArray(items) ? items : valuesFromCollection(items);
    const collection = new Map(entries.filter(item => item && item.id != null).map(item => [String(item.id), item]));
    collection.find = predicate => [...collection.values()].find(predicate);
    collection.filter = predicate => makeMatadorCollection([...collection.values()].filter(predicate));
    collection.map = callback => [...collection.values()].map(callback);
    collection.some = predicate => [...collection.values()].some(predicate);
    collection.first = () => collection.values().next().value;
    collection.reduce = (callback, initial) => [...collection.values()].reduce(callback, initial);
    return collection;
}

function matadorChannelType(kind) {
    switch (String(kind || "").toLowerCase()) {
        case "category": return ChannelType.GuildCategory;
        case "voice": return ChannelType.GuildVoice;
        case "announcement": return ChannelType.GuildAnnouncement;
        case "stage": return ChannelType.GuildStageVoice;
        case "forum": return ChannelType.GuildForum;
        case "text":
        default: return ChannelType.GuildText;
    }
}

function matadorChannelKind(type) {
    switch (Number(type)) {
        case ChannelType.GuildCategory: return "category";
        case ChannelType.GuildVoice: return "voice";
        case ChannelType.GuildAnnouncement: return "announcement";
        case ChannelType.GuildStageVoice: return "stage";
        case ChannelType.GuildForum: return "forum";
        default: return "text";
    }
}

function safeId(value) {
    if (value && typeof value === "object") {
        return String(
            value.id || value.value || value.channel_id || value.channelId ||
            value.dm_channel_id || value.dmChannelId || value.dm_id || value.dmId ||
            value.conversation_id || value.conversationId || value.thread_id || value.threadId ||
            (typeof value.channel === "string" ? value.channel : "") ||
            (typeof value.dm === "string" ? value.dm : "") || ""
        ).trim();
    }
    return String(value ?? "").trim();
}

/** Extract the DM conversation ID from documented and wrapped Matador responses. */
export function resolveMatadorDmChannelId(response) {
    const direct = safeId(response);
    if (direct && (typeof response === "string" || typeof response === "number")) return direct;

    const queue = Array.isArray(response) ? [...response] : [response];
    const visited = new Set();
    const nestedKeys = [
        "data", "result", "channel", "dm", "conversation",
        "dm_channel", "dmChannel", "conversation_channel",
        "direct_message", "directMessage", "thread"
    ];
    while (queue.length) {
        const current = queue.shift();
        if (!current || typeof current !== "object" || visited.has(current)) continue;
        visited.add(current);

        if (Array.isArray(current)) {
            queue.push(...current);
            continue;
        }

        const directCandidates = [
            current.channel_id, current.channelId, current.dm_channel_id, current.dmChannelId,
            current.dm_id, current.dmId, current.thread_id, current.threadId,
            current.channel, current.dm, current.conversation,
            current.channel?.id, current.channel?.channel_id, current.channel?.channelId,
            current.dm?.channel?.id, current.dm?.channel_id, current.dm?.channelId, current.dm?.id,
            current.conversation?.channel_id, current.conversation?.channelId, current.conversation?.id,
            current.id, current.value
        ];
        for (const candidate of directCandidates) {
            const id = safeId(candidate);
            if (id) return id;
        }
        for (const key of nestedKeys) {
            const nested = current[key];
            if (nested && typeof nested === "object") queue.push(nested);
        }
    }
    return "";
}

function matadorPermissionMap(client) {
    const servers = valuesFromCollection(client?.readyData?.servers);
    const sources = [
        ...servers.map(server => server?.permission_map ?? server?.permissionMap ?? server?.permissions_map),
        client?.readyData?.permission_map,
        client?.readyData?.permissionMap,
        client?.readyData?.permissions_map,
        client?.bot?.permission_map,
        process.env.MATADOR_PERMISSION_MAP,
        client?.permissionMap
    ];
    // Explicit Matador maps override built-in names. Fill only missing names
    // whose native bit is not already claimed by another external permission.
    // This supports partial READY maps without decoding a reused bit as Administrator.
    const entries = new Map();
    for (const raw of sources) {
        if (!raw) continue;
        try {
            const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
            for (const [name, value] of Object.entries(parsed || {})) {
                try {
                    const bit = BigInt(String(value));
                    if (bit >= 0n) entries.set(permissionName(name), bit);
                } catch {}
            }
        } catch {}
    }
    const externallyUsedBits = new Set([...entries.values()].map(bit => bit.toString()));
    for (const [name, bit] of MATADOR_PERMISSION_BITS) {
        if (entries.has(name) || externallyUsedBits.has(bit.toString())) continue;
        entries.set(name, bit);
    }
    return entries.size ? entries : new Map(MATADOR_PERMISSION_BITS);
}

function matadorPermissionContext(client) {
    return {
        __matadorPermissionContext: true,
        matadorNative: true,
        bitMap: matadorPermissionMap(client)
    };
}

function discordPermissionBitsToMatador(value, client) {
    const map = matadorPermissionMap(client);
    let source;
    try { source = BigInt(String(value?.bitfield ?? value ?? 0)); }
    catch { return { ok: false, value: "0", missing: ["invalid"] }; }
    let target = 0n;
    const missing = [];
    for (const [name, bit] of Object.entries(PermissionFlagsBits)) {
        if (typeof bit !== "bigint" || (source & bit) !== bit) continue;
        const mapped = map.get(normalizePermissionKey(name));
        if (mapped === undefined) missing.push(name);
        else target |= mapped;
    }
    return { ok: missing.length === 0, value: target.toString(), missing };
}

function matadorOverwriteBody(permissions = {}, client) {
    if (permissions?.allow !== undefined || permissions?.deny !== undefined) {
        const allow = discordPermissionBitsToMatador(permissions.allow, client);
        const deny = discordPermissionBitsToMatador(permissions.deny, client);
        if (!allow.ok || !deny.ok) {
            throw new Error("MATADOR_PERMISSION_MAP is missing mappings for: " + [...new Set([...allow.missing, ...deny.missing])].join(", "));
        }
        return { allow: allow.value, deny: deny.value };
    }
    let allow = 0n;
    let deny = 0n;
    const missing = [];
    for (const [name, enabled] of Object.entries(permissions || {})) {
        if (typeof enabled !== "boolean") continue;
        const discordBit = DISCORD_PERMISSION_BY_NAME.get(normalizePermissionKey(name));
        const mapped = matadorPermissionMap(client).get(normalizePermissionKey(name));
        if (discordBit === undefined || mapped === undefined) {
            missing.push(name);
            continue;
        }
        if (enabled) allow |= mapped;
        else deny |= mapped;
    }
    if (missing.length) throw new Error("MATADOR_PERMISSION_MAP is missing mappings for: " + missing.join(", "));
    return { allow: allow.toString(), deny: deny.toString() };
}

function createMatadorMessage(channelId, data, client) {
    const rawCreatedAt = firstValue(data?.created_at, data?.createdAt, data?.timestamp);
    const parsedCreatedAt = typeof rawCreatedAt === "number"
        ? (rawCreatedAt < 1e12 ? rawCreatedAt * 1000 : rawCreatedAt)
        : Date.parse(String(rawCreatedAt || ""));
    const createdTimestamp = Number.isFinite(parsedCreatedAt) && parsedCreatedAt > 0 ? parsedCreatedAt : 0;
    const message = {
        ...data,
        id: String(firstValue(data?.id, data?.message_id, data?.messageId, "") || ""),
        channelId: String(channelId),
        channel_id: String(channelId),
        createdTimestamp,
        get createdAt() { return createdTimestamp ? new Date(createdTimestamp) : null; },
        async delete() {
            return client.request("channels/" + encodeURIComponent(channelId) + "/messages/" + encodeURIComponent(this.id), { method: "DELETE" });
        },
        async edit(payload) {
            return client.request("channels/" + encodeURIComponent(channelId) + "/messages/" + encodeURIComponent(this.id), {
                method: "PATCH",
                body: toMatadorPayload(payload)
            });
        },
        async react(reaction) {
            const emoji = encodeURIComponent(String(reaction?.name || reaction?.id || reaction || ""));
            return client.request("channels/" + encodeURIComponent(channelId) + "/messages/" + encodeURIComponent(this.id) + "/reactions/" + emoji, { method: "PUT" });
        },
        async unreact(reaction) {
            const emoji = encodeURIComponent(String(reaction?.name || reaction?.id || reaction || ""));
            return client.request("channels/" + encodeURIComponent(channelId) + "/messages/" + encodeURIComponent(this.id) + "/reactions/" + emoji, { method: "DELETE" });
        }
    };

    // Feature handlers are written against Discord.js message.components and
    // message.embeds. Matador returns buttons/menus and cards instead, so expose
    // a lossless-enough facade rather than passing incompatible raw objects.
    if (!Array.isArray(message.components) || (
        message.components.length === 0 &&
        (valuesFromCollection(data?.buttons).length > 0 || valuesFromCollection(data?.menus).length > 0)
    )) {
        const rows = [];
        const buttons = valuesFromCollection(data?.buttons);
        for (let index = 0; index < buttons.length; index += 5) {
            rows.push({
                components: buttons.slice(index, index + 5).map(button => ({
                    type: 2,
                    customId: String(firstValue(button?.id, button?.custom_id, button?.customId, "")),
                    label: "\u2800" + stripMatadorEmojis(button?.label || "Abrir").trimStart(),
                    style: button?.url ? 5 : button?.main === true ? 1 : 2,
                    ...(button?.url ? { url: String(button.url) } : {})
                }))
            });
        }
        for (const menu of valuesFromCollection(data?.menus)) {
            rows.push({
                components: [{
                    type: 3,
                    customId: String(firstValue(menu?.id, menu?.custom_id, menu?.customId, "bixie:menu")),
                    placeholder: stripMatadorEmojis(menu?.hint || menu?.placeholder || "Select an option"),
                    options: (Array.isArray(menu?.choices) ? menu.choices : Array.isArray(menu?.options) ? menu.options : []).map(choice => ({
                        label: stripMatadorEmojis(choice?.label || choice?.name || choice?.value || "Option"),
                        value: String(firstValue(choice?.value, choice?.id, ""))
                    }))
                }]
            });
        }
        message.components = rows;
    }
    if (!Array.isArray(message.embeds) && Array.isArray(data?.cards)) {
        message.embeds = data.cards.map(card => ({
            title: card?.title,
            description: card?.text || card?.description,
            color: typeof card?.color === "string" && /^#?[0-9a-f]{6}$/i.test(card.color)
                ? Number.parseInt(card.color.replace(/^#/, ""), 16)
                : undefined,
            fields: Array.isArray(card?.fields) ? card.fields : [],
            author: card?.author ? { name: card.author } : undefined,
            footer: card?.footer ? { text: card.footer } : undefined,
            image: card?.image ? { url: card.image } : undefined,
            thumbnail: card?.thumbnail ? { url: card.thumbnail } : undefined,
            url: card?.url
        }));
    }
    return message;
}

function createMatadorGuildFacade({ guildId, guildData, memberData, rawUser, client }) {
    const serverData = valuesFromCollection(client?.readyData?.servers).find(server =>
        String(server?.id || server?.server_id || "") === String(guildId)
    ) || guildData || {};
    const rolesCache = makeMatadorCollection();
    const channelsCache = makeMatadorCollection();
    const membersCache = makeMatadorCollection();

    function roleProxy(source = {}) {
        const id = safeId(source);
        if (!id) return null;
        const role = {
            ...source,
            id,
            name: stripMatadorEmojis(source.name || "Role"),
            color: typeof source.color === "string" && source.color.startsWith("#")
                ? Number.parseInt(source.color.slice(1), 16) || 0
                : Number(source.color || 0),
            position: Number(source.position || 0),
            hoist: Boolean(source.hoist),
            mentionable: Boolean(source.mentionable),
            managed: Boolean(source.managed),
            comparePositionTo(other) {
                return Number(role.position || 0) - Number(other?.position || 0);
            },
            permissions: createMatadorPermissionView(source.permissions, source.permission_names, matadorPermissionContext(client)),
            async edit(changes = {}) {
                const body = {};
                if (changes.name !== undefined) body.name = stripMatadorEmojis(changes.name).slice(0, 90);
                if (changes.color !== undefined) body.color = changes.color;
                else if (changes.colors?.primaryColor !== undefined) body.color = changes.colors.primaryColor;
                if (changes.position !== undefined) body.position = changes.position;
                if (changes.hoist !== undefined) body.hoist = Boolean(changes.hoist);
                if (changes.mentionable !== undefined) body.mentionable = Boolean(changes.mentionable);
                if (changes.permissions !== undefined) {
                    if (typeof changes.permissions?.toArray === "function") {
                        const names = changes.permissions.toArray();
                        let permissions = 0n;
                        for (const name of names) {
                            const mapped = matadorPermissionMap(client).get(normalizePermissionKey(name));
                            if (mapped === undefined) throw new Error("MATADOR_PERMISSION_MAP is missing an entry for permission " + name + ".");
                            permissions |= mapped;
                        }
                        body.permissions = permissions.toString();
                    } else {
                        const translated = discordPermissionBitsToMatador(changes.permissions?.bitfield ?? changes.permissions, client);
                        if (!translated.ok) throw new Error("MATADOR_PERMISSION_MAP is missing mappings for: " + translated.missing.join(", "));
                        body.permissions = translated.value;
                    }
                }
                await client.request("servers/" + encodeURIComponent(guildId) + "/roles/" + encodeURIComponent(id), { method: "PATCH", body });
                Object.assign(role, body);
                return role;
            },
            async delete() {
                await client.request("servers/" + encodeURIComponent(guildId) + "/roles/" + encodeURIComponent(id), { method: "DELETE" });
                rolesCache.delete(id);
                return role;
            }
        };
        return role;
    }

    function channelProxy(source = {}) {
        const id = safeId(source);
        if (!id) return null;
        const kind = String(source.kind || source.channel_type || "text").toLowerCase();
        const overwriteData = valuesFromCollection(source.overwrites || source.permission_overwrites);
        const overwriteCache = makeMatadorCollection(overwriteData.map(item => ({
            ...item,
            id: String(item.target || item.id || ""),
            type: item.member === true || item.type === 1 || item.type === "member" ? 1 : 0
        })));
        const channel = {
            ...source,
            id,
            guildId: String(guildId),
            name: stripMatadorEmojis(source.name || "channel"),
            topic: stripMatadorEmojis(source.topic || ""),
            parentId: String(source.parent_id || source.parentId || source.parent?.id || ""),
            type: matadorChannelType(kind),
            permissionOverwrites: {
                cache: overwriteCache,
                edit: async (target, permissions = {}) => {
                    const targetId = safeId(target);
                    if (!targetId) throw new Error("A valid role or member was not supplied.");
                    const translated = matadorOverwriteBody(permissions, client);
                    const member = Boolean(target?.user || target?.member === true || target?.type === 1 || target?.type === "member");
                    const body = { target: targetId, member, ...translated };
                    await client.request("channels/" + encodeURIComponent(id) + "/overwrites/" + encodeURIComponent(targetId), {
                        method: "PUT", body
                    });
                    overwriteCache.set(targetId, { ...body, id: targetId, type: member ? 1 : 0 });
                    return channel;
                },
                create: async (target, permissions = {}) => {
                    return channel.permissionOverwrites.edit(target, permissions);
                },
                delete: async target => {
                    const targetId = safeId(target);
                    await client.request("channels/" + encodeURIComponent(id) + "/overwrites/" + encodeURIComponent(targetId), { method: "DELETE" });
                    overwriteCache.delete(targetId);
                }
            },
            permissionsFor: target => {
                const member = target && typeof target === "object"
                    ? target
                    : membersCache.get(safeId(target));
                const permissionContext = matadorPermissionContext(client);
                const effective = new Set(member?.permissions?.toArray?.() || []);
                if (effective.has("administrator")) {
                    return member.permissions;
                }

                const rules = [...overwriteCache.values()];
                const defaultRoleId = String(serverData.default_role_id || serverData.defaultRoleId || guildId);
                const applyRules = matching => {
                    const selected = matching.filter(Boolean);
                    const denied = new Set();
                    const allowed = new Set();
                    for (const rule of selected) {
                        for (const name of createMatadorPermissionView(rule.deny, permissionContext).toArray()) denied.add(name);
                        for (const name of createMatadorPermissionView(rule.allow, permissionContext).toArray()) allowed.add(name);
                    }
                    for (const name of denied) effective.delete(name);
                    for (const name of allowed) effective.add(name);
                };

                // Apply @everyone first, then the union of matching role rules,
                // and finally the member-specific overwrite.
                applyRules(rules.filter(rule =>
                    Number(rule.type) === 0 && String(rule.id) === defaultRoleId
                ));
                const roleIds = new Set(
                    valuesFromCollection(member?.roles?.cache || member?.roles).map(role =>
                        String(role?.id || role)
                    )
                );
                applyRules(rules.filter(rule =>
                    Number(rule.type) === 0 &&
                    String(rule.id) !== defaultRoleId &&
                    roleIds.has(String(rule.id))
                ));
                applyRules(rules.filter(rule =>
                    Number(rule.type) === 1 &&
                    String(rule.id) === String(member?.id || "")
                ));
                return createMatadorPermissionView([...effective], permissionContext);
            },
            isThread: () => false,
            isTextBased: () => ["text", "announcement", "forum"].includes(kind),
            messages: {
                fetch: async options => {
                    const query = new URLSearchParams();
                    if (options?.before) query.set("before", safeId(options.before));
                    if (options?.after) query.set("after", safeId(options.after));
                    if (options?.around) query.set("around", safeId(options.around));
                    if (Number.isFinite(Number(options?.limit)) && Number(options.limit) > 0) {
                        query.set("limit", String(Math.min(100, Math.floor(Number(options.limit)))));
                    }
                    const suffix = query.size ? "?" + query.toString() : "";
                    const response = await client.request("channels/" + encodeURIComponent(id) + "/messages" + suffix);
                    const rows = Array.isArray(response) ? response : valuesFromCollection(response?.messages || response?.items || response?.data || []);
                    return makeMatadorCollection(rows.map(item => createMatadorMessage(id, item, client)));
                }
            },
            async send(payload) {
                const result = await client.request("channels/" + encodeURIComponent(id) + "/messages", {
                    method: "POST",
                    body: toMatadorPayload(payload)
                });
                return createMatadorMessage(id, result || {}, client);
            },
            async bulkDelete(messages, filterOld = false) {
                let items;
                if (typeof messages === "number") {
                    const fetched = await channel.messages.fetch({ limit: Math.min(100, Math.max(1, Math.floor(messages))) });
                    items = [...fetched.values()];
                } else if (Array.isArray(messages)) {
                    items = messages;
                } else {
                    items = valuesFromCollection(messages);
                }
                const cutoff = Date.now() - 14 * 24 * 60 * 60 * 1000;
                const eligible = items.filter(message => {
                    if (!message || typeof message.delete !== "function" || !message.id) return false;
                    if (!filterOld) return true;
                    const timestamp = Number(message.createdTimestamp || (message.createdAt ? new Date(message.createdAt).getTime() : 0));
                    return timestamp > cutoff;
                });
                const deleted = [];
                for (let offset = 0; offset < eligible.length; offset += 10) {
                    const batch = eligible.slice(offset, offset + 10);
                    const results = await Promise.all(batch.map(async message => {
                        await message.delete();
                        return message;
                    }));
                    deleted.push(...results);
                }
                return makeMatadorCollection(deleted);
            },
            async edit(changes = {}) {
                const body = {};
                if (changes.name !== undefined) body.name = stripMatadorEmojis(changes.name).slice(0, 90);
                if (changes.topic !== undefined) body.topic = stripMatadorEmojis(changes.topic).slice(0, 900);
                if (changes.position !== undefined) body.position = Number(changes.position);
                if (changes.parent !== undefined || changes.parentId !== undefined) {
                    const parent = changes.parent?.id ?? changes.parentId ?? changes.parent;
                    body.parent_id = parent ? String(parent) : null;
                }
                if (changes.type !== undefined) body.kind = matadorChannelKind(changes.type);
                if (changes.rateLimitPerUser !== undefined) body.rate_limit_per_user = Math.max(0, Math.min(21600, Number(changes.rateLimitPerUser) || 0));
                if (changes.nsfw !== undefined) body.nsfw = Boolean(changes.nsfw);
                await client.request("channels/" + encodeURIComponent(id), { method: "PATCH", body });
                Object.assign(channel, changes, body);
                return channel;
            },
            async setRateLimitPerUser(seconds, reason = "") {
                const rateLimitPerUser = Math.max(0, Math.min(21600, Number(seconds) || 0));
                await client.request("channels/" + encodeURIComponent(id), {
                    method: "PATCH",
                    body: { rate_limit_per_user: rateLimitPerUser, reason: stripMatadorEmojis(reason).slice(0, 300) }
                });
                channel.rateLimitPerUser = rateLimitPerUser;
                return channel;
            },
            async delete() {
                await client.request("channels/" + encodeURIComponent(id), { method: "DELETE" });
                channelsCache.delete(id);
                return channel;
            }
        };
        return channel;
    }

    for (const source of valuesFromCollection(serverData.roles)) {
        const role = roleProxy(source);
        if (role) rolesCache.set(role.id, role);
    }
    const categoryRows = valuesFromCollection(serverData.categories).map(category => ({
        ...category,
        kind: category.kind || "category"
    }));
    const nestedCategoryChannels = categoryRows.flatMap(category =>
        valuesFromCollection(category.channels).map(channel => ({
            ...channel,
            parent_id: channel?.parent_id || channel?.parentId || category.id
        }))
    );
    const readyChannels = [
        ...categoryRows,
        ...valuesFromCollection(serverData.channels),
        ...nestedCategoryChannels
    ];
    for (const source of readyChannels) {
        const channel = channelProxy(source);
        if (channel) channelsCache.set(channel.id, channel);
    }

    function memberProxy(source = {}) {
        const id = String(source.id || source.user_id || source.user?.id || "");
        if (!id) return null;
        const user = userFrom(source.user || source, client);
        const roleIds = valuesFromCollection(source.roles || source.role_ids).map(safeId).filter(Boolean);
        const memberRoleCache = makeMatadorCollection(roleIds.map(roleId => rolesCache.get(roleId)).filter(Boolean));
        const inheritedRolePermissions = [...memberRoleCache.values()].flatMap(role =>
            role?.permissions?.toArray?.() || []
        );
        const effectiveMemberPermissions = createMatadorPermissionView(
            source.permissions,
            source.permission_names,
            source.effective_permissions,
            inheritedRolePermissions,
            matadorPermissionContext(client)
        );
        const roleMetadataComplete = source.role_metadata_complete !== false &&
            (Array.isArray(source.roles) || Array.isArray(source.role_ids) || source.roles instanceof Map);
        const member = {
            ...source,
            id,
            user: user ? {
                ...user,
                send: async payload => (await user.createDM()).send(payload)
            } : user,
            roleMetadataComplete,
            displayName: String(source.nickname || source.display_name || user?.globalName || user?.username || "Usuario"),
            permissions: effectiveMemberPermissions,
            roles: {
                cache: memberRoleCache,
                get highest() {
                    const known = [...memberRoleCache.values()].sort((a, b) => Number(b?.position || 0) - Number(a?.position || 0))[0];
                    if (known) return known;
                    const canManageRoles = member.permissions.has(PermissionFlagsBits.Administrator) ||
                        member.permissions.has(PermissionFlagsBits.ManageRoles) ||
                        member.permissions.has(PermissionFlagsBits.KickMembers) ||
                        member.permissions.has(PermissionFlagsBits.BanMembers);
                    // When Matador omits membership role IDs, the server remains
                    // the authority for hierarchy checks. These sentinel ranks
                    // only prevent the Discord-shaped wrapper from rejecting a
                    // native operation before Matador can validate it.
                    if (!roleMetadataComplete && (id === String(client.bot?.id || "") || canManageRoles)) {
                        return { ...(roleManager.everyone || {}), id: "matador-unresolved-highest:" + id, position: Number.MAX_SAFE_INTEGER };
                    }
                    return roleManager.everyone;
                },
                add: async (role, reason = "") => {
                    const roleId = safeId(role);
                    if (!roleId) throw new Error("A valid role was not supplied.");
                    if (typeof client.members?.addRole === "function") {
                        await client.members.addRole(guildId, id, roleId);
                    } else {
                        await client.request("servers/" + encodeURIComponent(guildId) + "/members/" + encodeURIComponent(id) + "/roles/" + encodeURIComponent(roleId), { method: "PUT" });
                    }
                    const resolved = rolesCache.get(roleId) || roleProxy({ id: roleId, name: roleId });
                    memberRoleCache.set(roleId, resolved);
                    return member;
                },
                remove: async role => {
                    const roleId = safeId(role);
                    if (!roleId) throw new Error("A valid role was not supplied.");
                    if (typeof client.members?.removeRole === "function") {
                        await client.members.removeRole(guildId, id, roleId);
                    } else {
                        await client.request("servers/" + encodeURIComponent(guildId) + "/members/" + encodeURIComponent(id) + "/roles/" + encodeURIComponent(roleId), { method: "DELETE" });
                    }
                    memberRoleCache.delete(roleId);
                    return member;
                }
            },
            kick: async () => typeof client.members?.kick === "function"
                ? client.members.kick(guildId, id)
                : client.request("servers/" + encodeURIComponent(guildId) + "/members/" + encodeURIComponent(id), { method: "DELETE" }),
            ban: async options => typeof client.members?.ban === "function"
                ? client.members.ban(guildId, id, { reason: stripMatadorEmojis(options?.reason || "") })
                : client.request("servers/" + encodeURIComponent(guildId) + "/bans/" + encodeURIComponent(id), { method: "PUT", body: { reason: stripMatadorEmojis(options?.reason || "") } }),
            permissionsIn: channel => {
                const channelId = safeId(channel);
                const channelData = channelsCache.get(channelId);
                if (!channelData) return member.permissions;
                const overwrites = valuesFromCollection(channelData.permissionOverwrites?.cache);
                const relevant = overwrites.filter(overwrite =>
                    String(overwrite.id) === String(guildId) ||
                    memberRoleCache.has(String(overwrite.id)) ||
                    (Boolean(overwrite.member || overwrite.type === 1) && String(overwrite.id) === id)
                );
                if (!relevant.length) return member.permissions;
                const permissionNames = new Set(member.permissions.toArray());
                for (const overwrite of relevant) {
                    const allow = createMatadorPermissionView(overwrite.allow, matadorPermissionContext(client)).toArray();
                    const deny = createMatadorPermissionView(overwrite.deny, matadorPermissionContext(client)).toArray();
                    for (const name of deny) permissionNames.delete(name);
                    for (const name of allow) permissionNames.add(name);
                }
                return createMatadorPermissionView([...permissionNames]);
            },
            setNickname: async nickname => {
                await client.request("servers/" + encodeURIComponent(guildId) + "/members/" + encodeURIComponent(id), {
                    method: "PATCH", body: { nickname: nickname == null ? null : stripMatadorEmojis(nickname).slice(0, 32) }
                });
                member.nickname = nickname == null ? null : String(nickname);
                member.displayName = member.nickname || user?.globalName || user?.username || "Usuario";
                return member;
            },
            timeout: async () => {
                throw new Error("Matador does not document a timeout field in its bot API; this action will not be simulated.");
            }
        };
        return member;
    }

    for (const source of valuesFromCollection(serverData.members)) {
        const member = memberProxy(source);
        if (member) membersCache.set(member.id, member);
    }
    const invokingMemberId = String(memberData.id || memberData.user_id || rawUser?.id || "");
    const snapshotMember = invokingMemberId
        ? valuesFromCollection(serverData.members).find(source =>
            String(source?.id || source?.user_id || source?.user?.id || "") === invokingMemberId
        ) || {}
        : {};
    const invokingMember = memberProxy({
        ...snapshotMember,
        ...memberData,
        id: invokingMemberId,
        user: rawUser || memberData.user || snapshotMember.user || snapshotMember
    });
    if (invokingMember) membersCache.set(invokingMember.id, invokingMember);

    const defaultRoleId = String(serverData.default_role_id || serverData.defaultRoleId || guildId);
    const everyone = roleProxy(valuesFromCollection(serverData.roles).find(role =>
        safeId(role) === defaultRoleId || role?.is_default === true || role?.default === true
    ) || { id: defaultRoleId, name: "@everyone", position: 0, permissions: "0" });
    if (everyone && !rolesCache.has(everyone.id)) rolesCache.set(everyone.id, everyone);
    const roleManager = {
        cache: rolesCache,
        everyone,
        fetch: async roleId => {
            if (!roleId) return rolesCache;
            const id = safeId(roleId);
            const role = rolesCache.get(id);
            if (!role) throw new Error("Matador does not expose a GET roles endpoint; this role is not in the current server snapshot.");
            return role;
        },
        create: async options => {
            let requestedPermissions = "0";
            if (options?.permissions !== undefined && options?.permissions !== null) {
                if (typeof options.permissions?.toArray === "function") {
                    let bitfield = 0n;
                    const unmapped = [];
                    for (const name of options.permissions.toArray()) {
                        const mapped = matadorPermissionMap(client).get(normalizePermissionKey(name));
                        if (mapped === undefined) unmapped.push(name);
                        else bitfield |= mapped;
                    }
                    if (unmapped.length) {
                        throw new Error("MATADOR_PERMISSION_MAP is missing mappings for: " + unmapped.join(", "));
                    }
                    requestedPermissions = bitfield.toString();
                } else {
                    const translated = discordPermissionBitsToMatador(
                        options.permissions?.bitfield ?? options.permissions,
                        client
                    );
                    if (!translated.ok) {
                        throw new Error("MATADOR_PERMISSION_MAP is missing mappings for: " + translated.missing.join(", "));
                    }
                    requestedPermissions = translated.value;
                }
            }
            const body = {
                name: stripMatadorEmojis(options?.name || "new-role").slice(0, 90),
                permissions: requestedPermissions,
                ...(options?.color !== undefined ? { color: options.color } : options?.colors?.primaryColor !== undefined ? { color: options.colors.primaryColor } : {}),
                ...(options?.hoist !== undefined ? { hoist: Boolean(options.hoist) } : {}),
                ...(options?.mentionable !== undefined ? { mentionable: Boolean(options.mentionable) } : {}),
                ...(options?.position !== undefined ? { position: Number(options.position) } : {})
            };
            const result = await client.request("servers/" + encodeURIComponent(guildId) + "/roles", { method: "POST", body });
            const role = roleProxy({ ...result, ...body });
            if (!role) throw new Error("Matador did not return the new role ID.");
            rolesCache.set(role.id, role);
            return role;
        },
        resolve: id => rolesCache.get(String(id)) || null
    };
    const channelManager = {
        cache: channelsCache,
        fetch: async channelId => {
            if (!channelId) return channelsCache;
            const id = safeId(channelId);
            const channel = channelsCache.get(id);
            if (!channel) throw new Error("Matador does not expose a GET channels endpoint; this channel is not in the current server snapshot.");
            return channel;
        },
        create: async options => {
            const kind = matadorChannelKind(options?.type ?? ChannelType.GuildText);
            const overwrites = valuesFromCollection(options?.permissionOverwrites);
            const body = {
                name: stripMatadorEmojis(options?.name || "new-channel").slice(0, 90),
                kind,
                ...(options?.topic ? { topic: stripMatadorEmojis(options.topic).slice(0, 900) } : {}),
                ...(options?.parent ? { parent_id: safeId(options.parent) } : {}),
                ...(options?.position !== undefined ? { position: Number(options.position) } : {})
            };
            const translatedOverwrites = overwrites.map(overwrite => {
                const target = safeId(overwrite);
                if (!target) throw new Error("A channel permission entry does not include a valid role or member.");
                const translated = matadorOverwriteBody(overwrite, client);
                const member = Boolean(overwrite?.member === true || overwrite?.type === 1 || overwrite?.type === "member");
                return { target, member, ...translated };
            });
            const everyoneId = String(serverData.default_role_id || serverData.defaultRoleId || guildId);
            const everyoneRule = translatedOverwrites.find(rule => !rule.member && rule.target === everyoneId);
            if (translatedOverwrites.length && (!everyoneRule || everyoneRule.deny === "0")) {
                throw new Error("A private channel must deny visibility to Matador’s default role.");
            }
            // Matador documents overwrite writes as a separate endpoint. Create
            // first, deny the default role immediately, then add selected access rules.
            const result = await client.request("servers/" + encodeURIComponent(guildId) + "/channels", { method: "POST", body });
            const createdId = safeId(result);
            if (!createdId) throw new Error("Matador did not return the created channel ID.");
            try {
                if (translatedOverwrites.length) {
                    const orderedRules = [everyoneRule, ...translatedOverwrites.filter(rule => rule !== everyoneRule)];
                    for (const rule of orderedRules) {
                        await client.request("channels/" + encodeURIComponent(createdId) + "/overwrites/" + encodeURIComponent(rule.target), {
                            method: "PUT", body: rule
                        });
                    }
                }
            } catch (error) {
                await client.request("channels/" + encodeURIComponent(createdId), { method: "DELETE" }).catch(() => {});
                throw new Error("Privacy could not be guaranteed; the channel was deleted to avoid leaving it open. " + (error?.message || error));
            }
            const channel = channelProxy({ ...result, ...body, id: createdId, overwrites: translatedOverwrites });
            if (!channel) throw new Error("Matador did not return the new channel ID.");
            channelsCache.set(channel.id, channel);
            return channel;
        },
        resolve: id => channelsCache.get(String(id)) || null
    };
    const botMemberId = String(client.bot?.id || "");
    if (botMemberId) {
        const botFromSnapshot = valuesFromCollection(serverData.members).find(item =>
            String(item?.id || item?.user_id || item?.user?.id || "") === botMemberId
        ) || {};
        // Some READY snapshots list the bot member and its role IDs but place
        // the bot's effective permissions on the server object instead.
        // Merge both documented snapshot locations rather than ignoring
        // bot_permissions merely because a partial member row exists.
        const botMember = memberProxy({
            ...botFromSnapshot,
            id: botMemberId,
            user: botFromSnapshot.user || client.bot,
            role_metadata_complete: botFromSnapshot.role_metadata_complete,
            permissions: [
                botFromSnapshot.permissions,
                botFromSnapshot.permission_names,
                botFromSnapshot.effective_permissions,
                client.bot?.permissions,
                client.bot?.permission_names,
                client.bot?.effective_permissions,
                serverData.bot_permissions,
                serverData.botPermissions
            ].filter(value => value !== undefined && value !== null)
        });
        if (botMember) membersCache.set(botMemberId, botMember);
    }
    const memberManager = {
        cache: membersCache,
        get me() { return membersCache.get(botMemberId) || null; },
        fetch: async userOrOptions => {
            if (!userOrOptions) return membersCache;
            const rawMember = userOrOptions?.member || userOrOptions?.user || userOrOptions;
            const id = safeId(rawMember);
            const cached = membersCache.get(id);
            if (cached) return cached;
            if (!id) throw new Error("A valid member was not supplied.");
            // Matador exposes write endpoints for member actions but no GET
            // member endpoint. A lightweight reference lets those native
            // writes run; it is explicitly marked as lacking role metadata.
            const member = memberProxy({
                id,
                user: typeof rawMember === "object" ? rawMember : { id, username: "Usuario Matador" }
            });
            if (!member) throw new Error("The member reference could not be built.");
            membersCache.set(id, member);
            return member;
        },
        fetchMe: async () => {
            const existing = membersCache.get(botMemberId);
            if (existing) return existing;
            if (!botMemberId) return null;
            const member = memberProxy({ id: botMemberId, user: client.bot || { id: botMemberId }, role_metadata_complete: false });
            if (member) membersCache.set(botMemberId, member);
            return member;
        },
        kick: async userId => client.request("servers/" + encodeURIComponent(guildId) + "/members/" + encodeURIComponent(safeId(userId)), { method: "DELETE" }),
        ban: async (userId, options = {}) => client.request("servers/" + encodeURIComponent(guildId) + "/bans/" + encodeURIComponent(safeId(userId)), {
            method: "PUT", body: { reason: stripMatadorEmojis(options.reason || "") }
        }),
        unban: async userId => typeof client.members?.unban === "function"
            ? client.members.unban(guildId, safeId(userId))
            : client.request("servers/" + encodeURIComponent(guildId) + "/bans/" + encodeURIComponent(safeId(userId)), { method: "DELETE" })
    };

    const bans = {
        create: async (user, options = {}) => memberManager.ban(user, options),
        remove: async user => client.request("servers/" + encodeURIComponent(guildId) + "/bans/" + encodeURIComponent(safeId(user)), { method: "DELETE" }),
        fetch: async () => client.request("servers/" + encodeURIComponent(guildId) + "/bans")
    };

    function emojiProxy(source = {}) {
        const id = safeId(source);
        if (!id) return null;
        return {
            ...source,
            id,
            name: String(source.name || "emoji"),
            animated: Boolean(source.animated),
            url: source.url || source.image_url || source.picture || "",
            async delete() {
                await client.request("servers/" + encodeURIComponent(guildId) + "/emoji/" + encodeURIComponent(id), { method: "DELETE" });
                emojiCache.delete(id);
            }
        };
    }
    const emojiCache = makeMatadorCollection(valuesFromCollection(serverData.emojis || serverData.emoji).map(emojiProxy).filter(Boolean));
    const emojis = {
        cache: emojiCache,
        fetch: async () => emojiCache,
        delete: async (emojiId, reason = "") => {
            const id = safeId(emojiId);
            await client.request("servers/" + encodeURIComponent(guildId) + "/emoji/" + encodeURIComponent(id), { method: "DELETE" });
            emojiCache.delete(id);
        },
        create: async (source, name) => {
            const requestedName = stripMatadorEmojis(name || source?.name || "bixie_emoji").toLowerCase().replace(/[^a-z0-9_]/g, "_").slice(0, 32);
            if (!requestedName) throw new Error("The emoji needs a valid name.");
            let bytes;
            let contentType = String(source?.contentType || source?.content_type || "image/png").split(";")[0];
            if (Buffer.isBuffer(source) || source instanceof Uint8Array) {
                bytes = source;
            } else {
                const rawUrl = typeof source === "string" ? source : source?.url || source?.attachment || source?.imageURL;
                if (!rawUrl) throw new Error("Matador needs the emoji image or GIF.");
                const url = new URL(String(rawUrl));
                if (url.protocol !== "https:") throw new Error("The emoji image must use HTTPS.");
                const response = await fetch(url);
                if (!response.ok) throw new Error("The image for Matador could not be downloaded (HTTP " + response.status + ").");
                contentType = String(response.headers.get("content-type") || contentType).split(";")[0];
                if (!/^image\/(?:png|jpeg|webp|gif)$/i.test(contentType)) throw new Error("Matador only supports PNG, JPEG, WebP or GIF images.");
                const length = Number(response.headers.get("content-length") || 0);
                if (length > 8 * 1024 * 1024) throw new Error("The image exceeds the bridge’s 8 MB limit.");
                bytes = Buffer.from(await response.arrayBuffer());
                if (bytes.byteLength > 8 * 1024 * 1024) throw new Error("The image exceeds the bridge’s 8 MB limit.");
            }
            if (!/^image\/(?:png|jpeg|webp|gif)$/i.test(contentType)) throw new Error("Matador only supports PNG, JPEG, WebP or GIF images.");
            const media = typeof client.uploadMedia === "function"
                ? await client.uploadMedia(bytes, contentType)
                : await client.request("media", { method: "POST", raw: bytes, contentType });
            const picture = typeof media === "string"
                ? media
                : String(media?.name || media?.picture || media?.media || media?.id || "");
            if (!picture) throw new Error("Matador did not return a reference for the uploaded image.");
            const created = await client.request("servers/" + encodeURIComponent(guildId) + "/emoji", {
                method: "POST", body: { name: requestedName, picture }
            });
            const emoji = emojiProxy({ ...created, name: requestedName, picture });
            if (!emoji) throw new Error("Matador did not return the created emoji.");
            emojiCache.set(emoji.id, emoji);
            return emoji;
        }
    };
    return {
        ...serverData,
        id: String(guildId),
        name: stripMatadorEmojis(guildData.name || serverData.name || "Servidor Matador"),
        ownerId: String(guildData.owner_id || guildData.ownerId || serverData.owner_id || ""),
        memberCount: Number(guildData.member_count || guildData.memberCount || serverData.member_count || serverData.memberCount || membersCache.size || 0),
        features: Array.isArray(serverData.features) ? serverData.features : Array.isArray(guildData.features) ? guildData.features : [],
        roles: roleManager,
        channels: channelManager,
        members: memberManager,
        bans,
        emojis,
        client: {
            user: client.bot || null,
            matadorNative: true
        },
        matadorNative: true
    };
}

function objectValue(value) {
    return value && typeof value === "object" && !Array.isArray(value) ? value : {};
}

function firstObject(...values) {
    return values.find(value => value && typeof value === "object" && !Array.isArray(value)) || {};
}

function firstValue(...values) {
    return values.find(value => value !== undefined && value !== null && value !== "");
}

/**
 * Matador has emitted both flat interaction payloads and nested data/component
 * envelopes. Normalize the event kind once so the runtime and feature facade
 * agree on the event that arrived.
 */
export function getMatadorInteractionKind(raw = {}) {
    const data = objectValue(raw.data);
    const nested = firstObject(raw.interaction, data.interaction, raw.payload?.interaction);
    const component = firstObject(
        raw.component, data.component, data.component_data,
        nested.component, nested.component_data
    );
    const candidates = [
        raw.kind, raw.interaction_kind, raw.interactionKind, raw.type,
        data.kind, data.interaction_kind, data.interactionKind, data.type,
        nested.kind, nested.interaction_kind, nested.interactionKind, nested.type,
        component.kind, component.component_kind, component.type
    ].filter(value => typeof value === "string").map(value => value.trim().toLowerCase());

    const aliases = new Map([
        ["component_button", "button"], ["button_click", "button"],
        ["component_menu", "menu"], ["select", "menu"], ["string_select", "menu"],
        ["select_menu", "menu"], ["component_select", "menu"],
        ["modal", "form"], ["modal_submit", "form"], ["form_submit", "form"],
        ["autocomplete", "suggest"], ["command_suggest", "suggest"]
    ]);
    const supported = new Set(["chat", "button", "menu", "form", "suggest"]);
    const known = candidates.find(value => supported.has(value) || aliases.has(value));
    if (known) return aliases.get(known) || known;

    const componentType = Number(firstValue(
        raw.component_type, raw.componentType,
        data.component_type, data.componentType,
        nested.component_type, nested.componentType,
        component.component_type, component.componentType, component.type
    ));
    if (componentType === 2) return "button";
    if ([3, 5, 6, 7, 8].includes(componentType)) return "menu";

    if (raw.form || data.form || raw.fields || data.fields) return "form";

    // Some Matador Gateway packets omit kind/component_type but keep the
    // component custom_id. Treat that envelope as a component event instead
    // of accidentally routing the custom ID as an application command name.
    const customId = firstValue(
        raw.custom_id, raw.customId, raw.component_id, raw.componentId,
        data.custom_id, data.customId, data.component_id, data.componentId,
        nested.custom_id, nested.customId, nested.component_id, nested.componentId,
        component.custom_id, component.customId, component.id
    );
    const hasComponentEnvelope = candidates.includes("component") ||
        Boolean(raw.component || data.component || data.component_data || nested.component || nested.component_data);
    if (customId && (hasComponentEnvelope || !candidates.some(value => ["chat", "suggest"].includes(value)))) {
        return "button";
    }

    return candidates[0] || "";
}

/**
 * Resolves the selection made through the native /bixie-more command.
 * Kept in the bridge so it can be tested without importing every feature
 * controller that the runtime dispatcher wires together.
 */
export function resolveMatadorOverflowSelection(raw = {}, overflowRoutes = new Map()) {
    const data = objectValue(raw?.data);
    const rawOptions = firstValue(raw?.options, data.options, raw?.fields, data.fields) ?? {};
    const optionValues = collectOptionValues(rawOptions);
    const scalar = name => {
        const value = optionValues[name];
        if (value && typeof value === "object") {
            return firstValue(value.value, value.id, value.user_id, value.channel_id, value.role_id) ?? null;
        }
        return value ?? null;
    };
    const selectedName = String(scalar("command") ?? "").trim().toLowerCase();
    const rawArguments = String(scalar("arguments") ?? "").trim();
    const targetRoute = overflowRoutes?.get?.(selectedName) || null;

    if (!targetRoute) {
        return { selectedName, targetRoute: null, argumentValues: {}, error: null };
    }
    if (!rawArguments) {
        return { selectedName, targetRoute, argumentValues: {}, error: null };
    }

    let argumentValues;
    try {
        argumentValues = JSON.parse(rawArguments);
    } catch {
        return { selectedName, targetRoute, argumentValues: {}, error: "invalid_json" };
    }
    if (!argumentValues || typeof argumentValues !== "object" || Array.isArray(argumentValues)) {
        return { selectedName, targetRoute, argumentValues: {}, error: "invalid_shape" };
    }
    return { selectedName, targetRoute, argumentValues, error: null };
}

export function validateMatadorRouteArguments(route = {}, values = {}) {
    const options = Array.isArray(route?.options) ? route.options : [];
    const supplied = Object.keys(values || {});
    const known = new Map(options.map(option => [cleanName(option?.name), option]).filter(([name]) => name));
    const unknown = supplied.filter(name => !known.has(cleanName(name)));
    if (unknown.length) return { code: "unknown_options", fields: unknown };

    for (const option of options) {
        const name = cleanName(option?.name);
        if (!name) continue;
        const key = supplied.find(candidate => cleanName(candidate) === name);
        if (key === undefined) {
            if (option.required === true) return { code: "missing_required", field: name };
            continue;
        }
        const rawValue = values[key];
        const value = rawValue && typeof rawValue === "object"
            ? firstValue(rawValue.value, rawValue.id, rawValue.user_id, rawValue.channel_id, rawValue.role_id)
            : rawValue;
        const kind = String(option.kind || "text").toLowerCase();
        let valid;
        if (kind === "number" || kind === "integer") {
            valid = typeof value === "number" && Number.isFinite(value) &&
                (kind !== "integer" || Number.isInteger(value));
        } else if (kind === "flag" || kind === "boolean") {
            valid = typeof value === "boolean";
        } else if (kind === "person" || kind === "user" || kind === "channel" || kind === "role") {
            valid = (typeof value === "string" && value.trim().length > 0) ||
                (typeof value === "number" && Number.isFinite(value));
        } else {
            valid = typeof value === "string";
        }
        if (!valid) return { code: "invalid_type", field: name, expected: kind };
        if (Array.isArray(option.choices) && option.choices.length &&
            !option.choices.some(choice => Object.is(choice, value))) {
            return { code: "invalid_choice", field: name, choices: option.choices };
        }
    }
    return null;
}

export function resolveMatadorCategorySelection(raw = {}, categoryRoutes = new Map(), defaultRoute = null) {
    const data = objectValue(raw?.data);
    const rawOptions = firstValue(raw?.options, data.options, raw?.fields, data.fields) ?? {};
    const optionValues = collectOptionValues(rawOptions);
    const scalar = name => {
        const value = optionValues[name];
        if (value && typeof value === "object") {
            return firstValue(value.value, value.id, value.user_id, value.channel_id, value.role_id) ?? null;
        }
        return value ?? null;
    };
    const selectedName = String(scalar("action") ?? "").trim().toLowerCase();
    const targetRoute = selectedName
        ? (categoryRoutes?.get?.(cleanName(selectedName)) || null)
        : defaultRoute || null;
    if (!targetRoute) {
        return { selectedName, targetRoute: null, argumentValues: {}, error: null, validationError: null };
    }

    const rawArguments = String(scalar("arguments") ?? "").trim();
    let argumentValues = {};
    if (rawArguments) {
        try { argumentValues = JSON.parse(rawArguments); }
        catch {
            return { selectedName, targetRoute, argumentValues, error: "invalid_json", validationError: null };
        }
        if (!argumentValues || typeof argumentValues !== "object" || Array.isArray(argumentValues)) {
            return { selectedName, targetRoute, argumentValues: {}, error: "invalid_shape", validationError: null };
        }
    }

    const validationError = validateMatadorRouteArguments(targetRoute, argumentValues);
    return {
        selectedName,
        targetRoute,
        argumentValues,
        error: validationError?.code || null,
        validationError
    };
}

function normalizeLegacyMatadorComponentId(value, userId = "") {
    const id = String(value || "").trim().toLowerCase();
    const ownerId = String(userId || "").trim();
    if (id === "molly_dash_security_subtargetdefault") {
        return "molly_dash_security_subtarget:captcha:default";
    }
    const oldEmbedPage = id.match(/^molly_embed_page(next|previous):(\d+)$/);
    if (oldEmbedPage && ownerId) {
        return "molly_embed_page:" + ownerId + ":" + oldEmbedPage[1] + ":" + oldEmbedPage[2];
    }
    return id;
}

/**
 * Build the member and guild facades for native Matador member events.
 * A leave event can pass the previous member snapshot when Matador only sends
 * server_id and user_id.
 */
export function createMatadorMemberFacade(serverId, memberData, client) {
    const guildId = String(serverId || "").trim();
    if (!guildId || !memberData || typeof memberData !== "object") return null;
    const userData = memberData.user || memberData;
    const rawUser = userFrom(userData, client);
    const guildData = valuesFromCollection(client?.readyData?.servers).find(server =>
        String(server?.id || server?.server_id || server?.serverId || "") === guildId
    ) || {};
    const guild = createMatadorGuildFacade({
        guildId,
        guildData,
        memberData: { ...memberData, id: String(memberData.id || memberData.user_id || rawUser?.id || "") },
        rawUser,
        client
    });
    const memberId = String(memberData.id || memberData.user_id || rawUser?.id || "");
    const member = guild?.members?.cache?.get?.(memberId) || null;
    if (member) {
        member.guild = guild;
        member.client = { user: client?.bot || null, matadorNative: true, discordClient: client?.discordClient || null };
    }
    return member;
}

export function createMatadorInteractionFacade(raw, route, client) {
    const outerData = objectValue(raw?.data);
    const nestedInteraction = firstObject(raw?.interaction, outerData.interaction, raw?.payload?.interaction);
    if (Object.keys(nestedInteraction).length) {
        raw = {
            ...raw,
            ...nestedInteraction,
            data: nestedInteraction.data ?? raw?.data
        };
    }
    const data = objectValue(raw?.data);
    const componentData = firstObject(raw?.component, data.component, data.component_data);
    const formData = firstObject(raw?.form, data.form);
    const rawOptions = firstValue(
        raw?.options, data.options, raw?.fields, data.fields,
        formData.options, formData.fields, componentData.fields
    ) ?? {};
    const optionValues = collectOptionValues(rawOptions);
    for (const [publicName, sourceName] of Object.entries(route?.optionAliases || {})) {
        if (Object.prototype.hasOwnProperty.call(optionValues, publicName) &&
            !Object.prototype.hasOwnProperty.call(optionValues, sourceName)) {
            optionValues[sourceName] = optionValues[publicName];
        }
    }
    const interactionId = String(firstValue(raw?.id, data.id, raw?.interaction_id, data.interaction_id) || "");
    const interactionToken = String(firstValue(raw?.token, data.token, raw?.interaction_token, data.interaction_token) || "");
    const rawMember = firstObject(raw?.member, data.member, raw?.actor?.member);
    const memberData = rawMember;
    const rawUser = userFrom(firstValue(
        raw?.user, raw?.author, raw?.user_id, raw?.userId,
        memberData.user, memberData, data.user, data.user_id, data.userId,
        data.author, raw?.actor, data.actor
    ), client);
    const guildData = firstObject(raw?.server, raw?.guild, data.server, data.guild);
    const guildId = String(firstValue(
        raw?.server_id, raw?.serverId, raw?.guild_id, raw?.guildId, guildData.id,
        data.server_id, data.serverId, data.guild_id, data.guildId
    ) || "");
    const channelData = firstObject(raw?.channel, data.channel);
    const channelId = String(firstValue(
        raw?.channel_id, raw?.channelId, channelData.id,
        data.channel_id, data.channelId
    ) || "");
    const interactionKind = getMatadorInteractionKind(raw);
    const rawComponentKey = String(firstValue(
        raw?.custom_id, raw?.customId, raw?.component_id,
        componentData.custom_id, componentData.customId, componentData.id,
        data.custom_id, data.customId, data.component_id,
        raw?.name, data.name
    ) || "").toLowerCase();
    // Keep old controls clickable while panels are gradually regenerated.
    // New outbound controls retain their exact IDs after the adapter fix.
    const componentKey = normalizeLegacyMatadorComponentId(rawComponentKey, rawUser?.id);
    const rawComponentType = Number(firstValue(
        raw?.component_type, raw?.componentType, data.component_type, data.componentType,
        componentData.component_type, componentData.componentType, componentData.type, 0
    )) || 0;
    const componentType = [5, 6, 7, 8].includes(rawComponentType)
        ? rawComponentType
        : rememberedMatadorSelectComponentKind(componentKey) || rawComponentType;
    const selectKind = String(firstValue(
        raw?.select_type, raw?.selectType, raw?.target_type, raw?.targetType,
        data.select_type, data.selectType, data.target_type, data.targetType,
        componentData.select_type, componentData.selectType
    ) || "").toLowerCase();
    const isMenuInteraction = interactionKind === "menu" || [3, 5, 6, 7, 8].includes(componentType);
    const rawMemberPermissions = createMatadorPermissionView(
        memberData.permissions,
        raw?.member_permissions,
        raw?.memberPermissions,
        raw?.permissions,
        memberData.permission_names,
        memberData.effective_permissions,
        matadorPermissionContext(client)
    );
    const guildFacade = guildId ? createMatadorGuildFacade({
        guildId,
        guildData,
        memberData,
        rawUser,
        client
    }) : null;
    const invokingMember = guildFacade?.members?.cache?.get?.(String(rawUser?.id || "")) || null;
    // Matador may put effective caller permissions on the interaction envelope,
    // not inside READY's cached member row. Preserve both trusted sources.
    const memberPermissions = invokingMember
        ? createMatadorPermissionView(
            invokingMember.permissions?.toArray?.() || [],
            rawMemberPermissions.toArray(),
            matadorPermissionContext(client)
        )
        : rawMemberPermissions;
    if (invokingMember) invokingMember.permissions = memberPermissions;

    let replied = false;
    let deferred = false;
    let deferredUpdateRequested = false;
    let responsePending = false;
    let firstResponse = null;
    let autoWaitTimer = null;
    const clearAutoWait = () => {
        if (autoWaitTimer) {
            clearTimeout(autoWaitTimer);
            autoWaitTimer = null;
        }
    };
    const normalizeInteractionPayload = (content = null, fields = {}) => {
        if (content && typeof content === "object" && !Array.isArray(content)) {
            return { ...content, ...(fields && typeof fields === "object" ? fields : {}) };
        }
        const payload = { ...(fields && typeof fields === "object" ? fields : {}) };
        if (content !== null && content !== undefined) payload.content = content;
        return payload;
    };
    const send = async (payload, method = "POST", mode = "normal") => {
        // Native Matador forms already use Matador's documented response
        // schema. Do not run them through the Discord message/card converter.
        const body = mode === "native-form" ? payload : toMatadorPayload(payload, {
            channels: guildFacade?.channels?.cache,
            roles: guildFacade?.roles?.cache,
            members: guildFacade?.members?.cache
        });
        const updateOriginal = !replied && !deferred && (
            mode === "update" || (method === "PATCH" && deferredUpdateRequested)
        );
        const firstAcknowledgement = !replied && !deferred && (method !== "PATCH" || updateOriginal);
        if (firstAcknowledgement) responsePending = true;
        try {
            let response;
            if (updateOriginal) {
                response = await client.replyInteraction(interactionId, interactionToken, {
                    ...body,
                    update: true
                });
            } else if (method === "PATCH" || replied || deferred) {
                response = await client.editInteraction(interactionId, interactionToken, body);
            } else if (mode === "native-form") {
                response = await client.replyInteraction(interactionId, interactionToken, body, {
                    skipBixieTranslation: true
                });
            } else {
                response = await client.replyInteraction(interactionId, interactionToken, body);
            }
            replied = true;
            deferred = false;
            deferredUpdateRequested = false;
            firstResponse = response;
            clearAutoWait();
            return response;
        } finally {
            if (firstAcknowledgement) responsePending = false;
        }
    };
    const sendSuggestions = async choices => {
        const body = {
            // Matador's live API validates choices as strings, not the
            // Discord-style { name, value } objects.
            choices: (Array.isArray(choices) ? choices : []).slice(0, 25).map(choice => {
                const value = choice && typeof choice === "object"
                    ? (choice.value ?? choice.name ?? choice.label ?? "")
                    : choice;
                return stripMatadorEmojis(String(value)).slice(0, 100);
            })
        };
        responsePending = true;
        try {
            const response = await client.replyInteraction(interactionId, interactionToken, body);
            replied = true;
            firstResponse = response;
            clearAutoWait();
            return response;
        } finally {
            responsePending = false;
        }
    };

    const optionScalar = name => {
        const value = optionValues[name];
        if (value && typeof value === "object") {
            return firstValue(value.value, value.id, value.user_id, value.channel_id, value.role_id) ?? null;
        }
        return value ?? null;
    };
    const options = {
        data: Object.entries(optionValues).map(([name, value]) => ({ name, value: optionScalar(name) })),
        getSubcommand: () => route?.subcommand || null,
        getSubcommandGroup: () => route?.subcommandGroup || null,
        getString: name => optionScalar(name) == null ? null : String(optionScalar(name)),
        getInteger: name => optionScalar(name) == null ? null : Number.parseInt(optionScalar(name), 10),
        getNumber: name => optionScalar(name) == null ? null : Number(optionScalar(name)),
        getBoolean: name => optionScalar(name) == null ? null : Boolean(optionScalar(name)),
        getUser: name => userFrom(optionScalar(name), client),
        getMember: name => guildFacade?.members?.cache?.get?.(safeId(optionScalar(name))) || optionScalar(name) || null,
        getChannel: name => guildFacade?.channels?.cache?.get?.(safeId(optionScalar(name))) || optionScalar(name) || null,
        getRole: name => guildFacade?.roles?.cache?.get?.(safeId(optionScalar(name))) || optionScalar(name) || null,
        getMentionable: name => guildFacade?.roles?.cache?.get?.(safeId(optionScalar(name))) || guildFacade?.members?.cache?.get?.(safeId(optionScalar(name))) || optionScalar(name) || null,
        get: name => optionScalar(name) == null ? null : { name, value: optionScalar(name) },
        getFocused: () => {
            const focused = Object.entries(optionValues).find(([, value]) =>
                value && typeof value === "object" && value.focused === true
            );
            return focused ? { name: focused[0], value: focused[1].value ?? "" } : { name: "", value: "" };
        }
    };
    // Preserve direct name-based access for SDK-style handlers without
    // replacing the Discord-shaped getString/getNumber helpers.
    for (const key of Object.keys(optionValues)) {
        if (!(key in options)) {
            Object.defineProperty(options, key, {
                value: optionScalar(key),
                enumerable: true,
                configurable: false
            });
        }
    }
    const fields = {
        getTextInputValue: name => optionScalar(name) == null ? "" : String(optionScalar(name)),
        getField: name => optionScalar(name) == null ? null : { value: String(optionScalar(name)) }
    };

    // Matador form submissions can identify the form through id, form_id,
    // custom_id, or the SDK-normalized name depending on the Gateway envelope.
    const formId = String(firstValue(
        formData.id, formData.form_id, formData.formId, formData.custom_id, formData.customId,
        raw?.form_id, raw?.formId, raw?.custom_id, raw?.customId,
        data?.form_id, data?.formId, data?.custom_id, data?.customId,
        raw?.name, data?.name
    ) || "");
    const nativeInteractionName = String(firstValue(
        raw?.name, data?.name, raw?.command_name, data?.command_name,
        data?.command?.name, formData.id, route?.matadorName, route?.commandName
    ) || "");
    const derivedComponentArgument = componentKey.includes(":")
        ? componentKey.slice(componentKey.indexOf(":") + 1)
        : "";
    const componentArgument = String(firstValue(
        raw?.argument, data.argument, componentData.argument,
        derivedComponentArgument
    ) ?? "");
    const interaction = {
        id: interactionId,
        token: interactionToken,
        kind: interactionKind || "chat",
        name: nativeInteractionName,
        formId,
        argument: componentArgument,
        channel_id: channelId || null,
        // Expose the native Matador context shape used by command handlers.
        // server_id/channel_id are canonical even when the Gateway wraps the
        // Interaction in data.interaction and leaves those IDs on the envelope.
        data: {
            ...data,
            ...(guildId ? { server_id: guildId } : {}),
            ...(channelId ? { channel_id: channelId } : {}),
            ...(data.options === undefined && rawOptions ? { options: rawOptions } : {})
        },
        bot: client,
        type: interactionKind || "chat",
        commandName: route?.commandName || raw?.name || raw?.command_name || data?.name || data?.command_name || data?.command?.name || "",
        customId: componentKey,
        values: (() => {
            const selected = firstValue(raw?.values, raw?.selected_values, data?.values, data?.selected_values, componentData?.values);
            return Array.isArray(selected) ? selected.map(value => String(
                value && typeof value === "object" ? firstValue(value.value, value.id, value.user_id, value.channel_id, value.role_id) ?? "" : value
            )) : selected == null ? [] : [String(selected)];
        })(),
        user: rawUser,
        member: invokingMember || {
            ...memberData,
            id: String(memberData.id || rawUser?.id || ""),
            user: rawUser,
            permissions: memberPermissions
        },
        guildId: guildId || null,
        channelId: channelId || null,
        guild: guildFacade,
        channel: channelId ? (guildFacade?.channels?.cache?.get?.(channelId) || {
            id: channelId,
            name: String(raw?.channel?.name || ""),
            send: async payload => {
                const result = await client.request("channels/" + encodeURIComponent(channelId) + "/messages", {
                    method: "POST",
                    body: toMatadorPayload(payload)
                });
                return createMatadorMessage(channelId, result || {}, client);
            }
        }) : null,
        message: (() => {
            const messageData = firstObject(raw?.message, data?.message);
            return firstValue(messageData.id, messageData.message_id, messageData.messageId)
                ? createMatadorMessage(channelId, messageData, client)
                : null;
        })(),
        client: {
            user: client.bot || null,
            // Preserve the client.channels.fetch() surface used by Bixie features,
            // but scope it to channels in the current Matador server snapshot.
            channels: guildFacade?.channels || {
                cache: makeMatadorCollection(),
                fetch: async () => {
                    throw new Error("This Matador interaction does not contain a server or a channel snapshot.");
                }
            },
            matadorNative: true,
            discordClient: client.discordClient || null
        },
        options,
        fields,
        memberPermissions,
        platform: "matador",
        collectTextInput: (prompt, maxLength = 1900) =>
            collectMatadorDashboardText(interaction, prompt, maxLength),
        replied: false,
        deferred: false,
        __matador: true,
        isChatInputCommand: () => !["button", "menu", "form", "suggest"].includes(interactionKind) &&
            ![2, 3, 5, 6, 7, 8].includes(componentType) && !route?.contextKind,
        isButton: () => interactionKind === "button" || componentType === 2,
        isStringSelectMenu: () => isMenuInteraction && (
            componentKey.startsWith("molly_dash_captcha_actions:") ||
            (componentType !== 5 && componentType !== 6 && componentType !== 7 && componentType !== 8 &&
                !["channel", "channels", "role", "roles", "user", "users", "member", "members", "mentionable"].includes(selectKind))
        ),
        isChannelSelectMenu: () => isMenuInteraction && (componentType === 8 || ["channel", "channels"].includes(selectKind) || /(?:channel|counting:channel|counter:unlink)/.test(componentKey)),
        isRoleSelectMenu: () => isMenuInteraction && (componentType === 6 || ["role", "roles"].includes(selectKind) || /(?:role|roles)/.test(componentKey)),
        isUserSelectMenu: () => isMenuInteraction && (componentType === 5 || ["user", "users", "member", "members"].includes(selectKind)),
        isMentionableSelectMenu: () => isMenuInteraction && (componentType === 7 || selectKind === "mentionable"),
        isAnySelectMenu: () => isMenuInteraction,
        isModalSubmit: () => interactionKind === "form",
        isAutocomplete: () => ["suggest", "autocomplete"].includes(interactionKind),
        isRepliable: () => true,
        respond: sendSuggestions,
        suggest: async choices => sendSuggestions(choices),
        answer: async fields => send(normalizeInteractionPayload(fields), "POST"),
        reply: async (content = null, fields = {}) => send(normalizeInteractionPayload(content, fields), "POST"),
        wait: async fields => {
            if (replied || deferred || responsePending) return firstResponse;
            responsePending = true;
            try {
                const body = toMatadorPayload({ ...(fields || {}), wait: true });
                const response = await client.replyInteraction(interactionId, interactionToken, body);
                replied = true;
                deferred = true;
                firstResponse = response;
                interaction.deferred = true;
                clearAutoWait();
                return response;
            } finally {
                responsePending = false;
            }
        },
        deferReply: async options => {
            const fields = { ...(options && typeof options === "object" ? options : {}) };
            if (fields.ephemeral === true) fields.private = true;
            delete fields.ephemeral;
            return interaction.wait(fields);
        },
        edit: async (content = null, fields = {}) => send(normalizeInteractionPayload(content, fields), "PATCH"),
        editReply: async payload => send(payload, "PATCH"),
        followUp: async payload => {
            const body = toMatadorPayload(normalizeInteractionPayload(payload));
            if (body.private === true) {
                if (!replied && !deferred) {
                    deferredUpdateRequested = false;
                    return send(body, "POST");
                }
                throw new Error("Matador no documenta respuestas privadas adicionales; responde de forma privada en la primera respuesta o edita la respuesta privada original.");
            }
            if (deferredUpdateRequested && !replied && !deferred) {
                await interaction.update({});
            }
            if (!channelId) {
                throw new Error("A follow-up message cannot be sent because the Matador interaction has no channel_id.");
            }
            const response = await client.request("channels/" + encodeURIComponent(channelId) + "/messages", {
                method: "POST",
                body
            });
            return createMatadorMessage(channelId, response || {}, client);
        },
        update: async (content = null, fields = {}) =>
            send({ ...normalizeInteractionPayload(content, fields), update: true }, "POST", "update"),
        // Matador documents update() for component messages, but has no
        // deferUpdate() method. Delay the update acknowledgement until the
        // handler has its final payload; the watchdog sends an empty update
        // only if the handler exceeds the five-second interaction window.
        deferUpdate: async () => {
            deferredUpdateRequested = true;
            return null;
        },
        delete: async () => client.retractInteraction(interactionId, interactionToken),
        deleteReply: async () => client.retractInteraction(interactionId, interactionToken),
        show_form: async (id, title, fields) => {
            clearAutoWait();
            if (replied || deferred || responsePending) {
                throw new Error("Matador forms must be opened as the first interaction response; this interaction was already acknowledged.");
            }
            const formId = String(id || "bixie-form").trim().slice(0, 100);
            const formTitle = stripMatadorEmojis(String(title || "Bixie")).trim().slice(0, 45);
            const formFields = (Array.isArray(fields) ? fields : []).slice(0, 10).map((field, index) => {
                const fieldId = String(field?.id || field?.name || ("field-" + (index + 1))).trim().slice(0, 100);
                const label = stripMatadorEmojis(String(field?.label || field?.id || "Value")).trim().slice(0, 100);
                return {
                    id: fieldId,
                    label,
                    ...(field?.long === true ? { long: true } : {})
                };
            });
            if (!formId || !formTitle || formFields.length < 1 ||
                formFields.some(field => !field.id || !field.label)) {
                throw new TypeError("Matador forms require an id, a title and between 1 and 10 valid fields.");
            }
            return send({
                form: { id: formId, title: formTitle, fields: formFields }
            }, "POST", "native-form");
        },
        showModal: async modal => {
            const form = typeof modal?.toJSON === "function" ? modal.toJSON() : modal;
            const fields = (form?.components || []).flatMap(row => row.components || []).map(component => ({
                id: String(component.custom_id || component.customId || "field"),
                label: String(component.label || component.custom_id || "Campo").slice(0, 100),
                long: Number(component.style) === 2,
                required: component.required !== false,
                placeholder: component.placeholder || ""
            }));
            return interaction.show_form(
                form?.custom_id || form?.customId || "bixie-form",
                form?.title || "Bixie",
                fields
            );
        }
    };

    Object.defineProperties(interaction, {
        replied: { get: () => replied, set: value => { replied = Boolean(value); } },
        deferred: { get: () => deferred, set: value => { deferred = Boolean(value); } },
        acknowledging: { get: () => responsePending },
        response: { get: () => firstResponse }
    });

    // The SDK requires the first acknowledgement within five seconds. Start a
    // small watchdog for slow feature handlers so they can finish by editing
    // the deferred response instead of losing the interaction.
    const configuredTimeout = Number(client?.interactionAckTimeoutMs);
    const autoWaitDelay = Number.isFinite(configuredTimeout) && configuredTimeout > 0
        ? Math.min(configuredTimeout, 4500)
        : 3500;
    const privateVerificationFlow =
        /^molly_verify_(?:start|choice)(?::|$)/.test(componentKey) ||
        String(route?.commandName || "").toLowerCase() === "verification";
    // Opening a native form must be the first interaction response. The
    // generic watchdog would otherwise send wait() first and turn show_form
    // into a PATCH, which Matador does not accept as a form-opening response.
    const formOpeningControl = interactionKind === "menu" && /^molly_embed_field:/i.test(componentKey);
    if (!formOpeningControl) {
        autoWaitTimer = setTimeout(() => {
            if (replied || deferred || responsePending) return;
            if (deferredUpdateRequested) {
                void interaction.update({}).catch(() => {});
            } else {
                void interaction.wait({
                    content: privateVerificationFlow ? "Checking verification." : "Bixie está procesando tu solicitud…",
                    ...(privateVerificationFlow ? { private: true } : {})
                }).catch(() => {});
            }
        }, autoWaitDelay);
        autoWaitTimer.unref?.();
    }

    return interaction;
}


/**
 * Convert a Matador MESSAGE_CREATE payload into the Discord.js-like message
 * surface used by Bixie's existing prefix command handlers.
 */
export function createMatadorMessageFacade(raw = {}, client) {
    const source = firstObject(raw?.payload, raw?.message, raw?.data, raw);
    const authorData = firstObject(source.author, source.user, source.member?.user, raw.author, raw.user);
    const author = userFrom(authorData, client);
    const guildId = String(firstValue(
        source.server_id, source.serverId, source.guild_id, source.guildId,
        raw.server_id, raw.serverId, raw.guild_id, raw.guildId
    ) || "");
    const channelData = firstObject(source.channel, raw.channel);
    const channelId = String(firstValue(
        source.channel_id, source.channelId, channelData.id,
        raw.channel_id, raw.channelId
    ) || "");
    const messageId = String(firstValue(source.id, source.message_id, source.messageId, raw.id, "") || "");
    if (!author?.id || !channelId) return null;

    const memberData = firstObject(source.member, raw.member, source.author?.member);
    const guildData = firstObject(source.server, source.guild, raw.server, raw.guild);
    const guild = guildId ? createMatadorGuildFacade({
        guildId, guildData, memberData, rawUser: author, client
    }) : null;
    const channel = guild?.channels?.cache?.get?.(channelId) || {
        id: channelId,
        name: String(channelData.name || ""),
        isTextBased: () => true,
        messages: {
            fetch: async options => {
                const query = new URLSearchParams();
                if (options?.before) query.set("before", safeId(options.before));
                if (options?.after) query.set("after", safeId(options.after));
                if (options?.around) query.set("around", safeId(options.around));
                if (Number.isFinite(Number(options?.limit)) && Number(options.limit) > 0) {
                    query.set("limit", String(Math.min(100, Math.floor(Number(options.limit)))));
                }
                const suffix = query.size ? "?" + query.toString() : "";
                const response = await client.request("channels/" + encodeURIComponent(channelId) + "/messages" + suffix);
                const rows = Array.isArray(response)
                    ? response
                    : valuesFromCollection(response?.messages || response?.items || response?.data || []);
                return makeMatadorCollection(rows.map(item => createMatadorMessage(channelId, item, client)));
            }
        },
        send: async payload => {
            const response = await client.request("channels/" + encodeURIComponent(channelId) + "/messages", {
                method: "POST",
                body: toMatadorPayload(payload)
            });
            return createMatadorMessage(channelId, response || {}, client);
        },
        bulkDelete: async messages => {
            const items = Array.isArray(messages) ? messages : valuesFromCollection(messages);
            const deleted = [];
            for (let offset = 0; offset < items.length; offset += 10) {
                const results = await Promise.all(items.slice(offset, offset + 10).map(async item => {
                    await item.delete();
                    return item;
                }));
                deleted.push(...results);
            }
            return makeMatadorCollection(deleted);
        }
    };

    const baseMessage = createMatadorMessage(channelId, { ...source, id: messageId }, client);
    const attachmentRows = valuesFromCollection(source.attachments || raw.attachments).map((file, index) => {
        const id = String(file?.id || file?.attachment_id || "attachment-" + index);
        return {
            ...file,
            id,
            name: String(file?.name || file?.filename || "archivo-" + index),
            url: String(file?.url || file?.proxy_url || file?.proxyURL || ""),
            contentType: String(file?.content_type || file?.contentType || "")
        };
    });
    if (source.attachment_url || raw.attachment_url) {
        attachmentRows.push({
            id: "attachment-primary",
            name: String(source.attachment_name || raw.attachment_name || "attachment"),
            url: String(source.attachment_url || raw.attachment_url),
            contentType: String(source.attachment_type || raw.attachment_type || "")
        });
    }
    const attachments = new Map(attachmentRows.map(file => [file.id, file]));

    const mentionRows = valuesFromCollection(source.mentions || raw.mentions);
    const mentionIds = new Set(mentionRows.map(item => safeId(item?.user || item)).filter(Boolean));
    for (const match of String(source.content || "").matchAll(/<@!?([^>]+)>/g)) mentionIds.add(String(match[1]));
    const mentionUsers = makeMatadorCollection([...mentionIds].map(id => {
        const explicit = mentionRows.find(item => safeId(item?.user || item) === id);
        return userFrom(explicit?.user || explicit || { id, username: "Usuario Matador" }, client);
    }).filter(Boolean));
    const mentionMembers = makeMatadorCollection([...mentionUsers.values()].map(user =>
        guild?.members?.cache?.get?.(user.id)
    ).filter(Boolean));

    const clientFacade = {
        user: client.bot || null,
        matadorNative: true,
        discordClient: client.discordClient || null,
        users: {
            fetch: async id => {
                const userId = safeId(id);
                const member = guild?.members?.cache?.get?.(userId);
                if (member?.user) return member.user;
                const mentioned = mentionUsers.get(userId);
                if (mentioned) return mentioned;
                if (author.id === userId) return author;
                return userFrom({ id: userId, username: "Usuario Matador" }, client);
            }
        },
        channels: {
            fetch: async id => {
                const targetId = safeId(id);
                const found = guild?.channels?.cache?.get?.(targetId);
                if (found) return found;
                throw new Error("Matador did not include the requested channel in this server snapshot.");
            }
        },
        guilds: client.guilds || null
    };

    const message = {
        ...baseMessage,
        id: messageId,
        content: String(source.content ?? raw.content ?? ""),
        author,
        member: guild?.members?.cache?.get?.(author.id) || {
            ...memberData,
            id: author.id,
            user: author,
            permissions: createMatadorPermissionView(
                memberData.permissions,
                memberData.permission_names,
                source.member_permissions,
                source.permissions,
                matadorPermissionContext(client)
            )
        },
        guild,
        guildId: guildId || null,
        channel,
        channelId,
        client: clientFacade,
        attachments,
        embeds: Array.isArray(baseMessage.embeds) ? baseMessage.embeds : [],
        components: Array.isArray(baseMessage.components) ? baseMessage.components : [],
        mentions: {
            users: mentionUsers,
            members: mentionMembers,
            roles: makeMatadorCollection(),
            channels: makeMatadorCollection()
        },
        reference: (() => {
            const referenceId = String(firstValue(
                source.reply_to_id, source.replyToId, source.reference?.message_id,
                source.reference?.messageId, raw.reply_to_id, raw.replyToId
            ) || "");
            return referenceId ? { messageId: referenceId } : null;
        })(),
        webhookId: source.webhook_id || source.webhookId || null,
        webhook: null,
        partial: false,
        system: false,
        createdTimestamp: source.created_at ? Date.parse(source.created_at) : Date.now(),
        get createdAt() { return new Date(this.createdTimestamp); },
        async reply(payload) {
            if (typeof channel?.send !== "function") throw new Error("Matador no permite enviar mensajes a este canal.");
            return channel.send(payload);
        },
        async delete() { return baseMessage.delete(); },
        async edit(payload) { return baseMessage.edit(payload); },
        async react(emoji) { return baseMessage.react(emoji); }
    };
    return message;
}
