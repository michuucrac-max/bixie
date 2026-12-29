/**
 * Discord-owned command catalogue composition.
 *
 * This module converts the core JSON definitions and Discord feature sources
 * into two explicit publication scopes. It never connects to Discord's REST API.
 * Matador has its own native catalogue and does not import this module.
 */
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { PermissionFlagsBits } from "discord.js";
import { COMMAND_SECTIONS, CORE_STANDALONE_COMMAND_NAMES, PERSONAL_COMMAND_MODULES } from "../../commands/registry.js";
import { localizeSlashCommand } from "../../spanishCommands.js";

const CORE_CATALOGUE_PATH = fileURLToPath(new URL("./command-base.json", import.meta.url));
const RETIRED_CATALOGUE_PATH = fileURLToPath(new URL("./retired-commands.json", import.meta.url));
const coreDocument = JSON.parse(fs.readFileSync(CORE_CATALOGUE_PATH, "utf8"));
const retiredDocument = JSON.parse(fs.readFileSync(RETIRED_CATALOGUE_PATH, "utf8"));

if (coreDocument?.schemaVersion !== 1 ||
    coreDocument?.platform !== "discord" ||
    !coreDocument.sections || typeof coreDocument.sections !== "object" ||
    Array.isArray(coreDocument.sections) ||
    !coreDocument.counts || typeof coreDocument.counts !== "object") {
    throw new Error("[BIXIE][DISCORD][COMMANDS] The core Discord command catalogue is invalid.");
}

const expectedCoreSections = COMMAND_SECTIONS.map(section => section.id);
const suppliedCoreSections = Object.keys(coreDocument.sections).sort();
if (suppliedCoreSections.length !== expectedCoreSections.length ||
    suppliedCoreSections.some((name, index) => name !== [...expectedCoreSections].sort()[index])) {
    throw new Error("[BIXIE][DISCORD][COMMANDS] Core definitions must use all ten Discord manifest sections.");
}

const DISCORD_CORE_COMMANDS = [];
for (const section of COMMAND_SECTIONS) {
    const definitions = coreDocument.sections[section.id];
    if (!Array.isArray(definitions)) {
        throw new Error("[BIXIE][DISCORD][COMMANDS] Core definitions for " + section.id + " must be an array.");
    }
    const allowedNames = new Set(section.commands.standalone.map(name => String(name).toLowerCase()));
    for (const command of definitions) {
        const name = String(command?.name || "").trim().toLowerCase();
        if (!name || !allowedNames.has(name)) {
            throw new Error("[BIXIE][DISCORD][COMMANDS] Core command " + (name || "(unnamed)") +
                " is not owned by the " + section.id + " section.");
        }
        DISCORD_CORE_COMMANDS.push(command);
    }
}
if (Number(coreDocument.counts.sections) !== COMMAND_SECTIONS.length ||
    Number(coreDocument.counts.commands) !== DISCORD_CORE_COMMANDS.length) {
    throw new Error("[BIXIE][DISCORD][COMMANDS] Core catalogue counts do not match its section definitions.");
}
if (retiredDocument?.schemaVersion !== 1 ||
    retiredDocument?.platform !== "discord" ||
    !Array.isArray(retiredDocument.retiredRoots)) {
    throw new Error("[BIXIE][DISCORD][COMMANDS] The retired Discord command catalogue is invalid.");
}

const coreNames = DISCORD_CORE_COMMANDS.map(command => String(command?.name || "").trim().toLowerCase());
if (coreNames.some(name => !name) || new Set(coreNames).size !== coreNames.length) {
    throw new Error("[BIXIE][DISCORD][COMMANDS] Core Discord command names must be present and unique.");
}
const invalidCoreNames = coreNames.filter(name => !CORE_STANDALONE_COMMAND_NAMES.has(name));
if (invalidCoreNames.length) {
    throw new Error("[BIXIE][DISCORD][COMMANDS] Core definitions are not allowed by the Discord manifest: " + invalidCoreNames.join(", "));
}

const retiredNames = retiredDocument.retiredRoots.map(name => String(name || "").trim().toLowerCase());
if (retiredNames.some(name => !name) || new Set(retiredNames).size !== retiredNames.length) {
    throw new Error("[BIXIE][DISCORD][COMMANDS] Retired Discord command names must be present and unique.");
}
const activeRetiredNames = retiredNames.filter(name => CORE_STANDALONE_COMMAND_NAMES.has(name));
if (activeRetiredNames.length) {
    throw new Error("[BIXIE][DISCORD][COMMANDS] A retired command is still marked active in the Discord manifest: " + activeRetiredNames.join(", "));
}

const RETIRED_DISCORD_COMMAND_NAMES = new Set(retiredNames);
const PERSONAL_COMMAND_MODULE_NAMES = new Set(PERSONAL_COMMAND_MODULES);

function findSlashOptionOrderIssues(commands) {
    const issues = [];
    const inspectOptions = (commandName, options, path) => {
        let optionalOptionSeen = false;
        for (let index = 0; index < (options || []).length; index++) {
            const option = options[index];
            const isSubcommand = option.type === 1 || option.type === 2;
            if (!isSubcommand) {
                const required = option.required === true;
                if (!required) optionalOptionSeen = true;
                else if (optionalOptionSeen) {
                    issues.push("/" + commandName + " " + path + "[" + index + "] (" + option.name + ")");
                }
            }
            if (Array.isArray(option.options)) {
                inspectOptions(commandName, option.options, path + "[" + index + "].options");
            }
        }
    };
    for (const command of commands || []) {
        if (Array.isArray(command.options)) {
            inspectOptions(String(command.name || "comando"), command.options, "options");
        }
    }
    return issues;
}

function appendCommandDefinitions(target, source) {
    if (!source) return;
    if (Array.isArray(source)) {
        for (const item of source) appendCommandDefinitions(target, item);
        return;
    }
    if (typeof source !== "object") return;
    if (typeof source.name === "string" && source.name.trim()) {
        target.push(source);
        return;
    }
    for (const value of Object.values(source)) appendCommandDefinitions(target, value);
}

function commandListFromSources(sources) {
    const requiredSections = COMMAND_SECTIONS.map(section => section.id);
    const suppliedSections = Object.keys(sources).sort();
    const expectedSections = [...requiredSections].sort();
    if (suppliedSections.length !== expectedSections.length ||
        suppliedSections.some((name, index) => name !== expectedSections[index])) {
        throw new Error("[BIXIE][DISCORD][COMMANDS] Feature sources must match the ten Discord manifest sections.");
    }

    const commands = [...DISCORD_CORE_COMMANDS];
    const rootOwners = new Map();
    for (const section of COMMAND_SECTIONS) {
        for (const root of section.commands.standalone) {
            rootOwners.set(String(root).toLowerCase(), section.id);
        }
    }
    for (const section of COMMAND_SECTIONS) {
        const sectionCommands = [];
        appendCommandDefinitions(sectionCommands, sources[section.id]);
        for (const command of sectionCommands) {
            const name = String(command?.name || "").trim().toLowerCase();
            const expectedSection = rootOwners.get(name);
            if (expectedSection && expectedSection !== section.id) {
                throw new Error("[BIXIE][DISCORD][COMMANDS] /" + name + " belongs to " + expectedSection + ", not " + section.id + ".");
            }
        }
        commands.push(...sectionCommands);
    }
    return commands;
}

/**
 * Build the complete Discord command catalogue without publishing it.
 * The command manifest is the allowlist; feature modules can define behaviour
 * but cannot silently re-enable a retired root command.
 */
export function buildDiscordCommandCatalogue(sources = {}) {
    if (!sources || typeof sources !== "object" || Array.isArray(sources)) {
        throw new TypeError("[BIXIE][DISCORD][COMMANDS] Command sources must be supplied as an object.");
    }
    const personalSources = sources.personal || {};
    const interactionSlashCommands = Array.isArray(personalSources.interactions) ? personalSources.interactions : [];
    const ttsSlashCommands = Array.isArray(personalSources.tts) ? personalSources.tts : [];
    const allCommands = commandListFromSources(sources);
    const commandByName = new Map();
    const seenSourceNames = new Set();
    const duplicateSourceNames = new Set();
    const unownedSourceNames = new Set();

    for (const rawCommand of allCommands) {
        const command = localizeSlashCommand(rawCommand);
        const name = String(command?.name || "").trim().toLowerCase();
        if (!name) continue;
        if (!CORE_STANDALONE_COMMAND_NAMES.has(name) &&
            !RETIRED_DISCORD_COMMAND_NAMES.has(name) &&
            !PERSONAL_COMMAND_MODULE_NAMES.has(name)) {
            unownedSourceNames.add(name);
            continue;
        }
        if (!CORE_STANDALONE_COMMAND_NAMES.has(name) ||
            RETIRED_DISCORD_COMMAND_NAMES.has(name)) continue;
        if (seenSourceNames.has(name)) duplicateSourceNames.add(name);
        seenSourceNames.add(name);
        commandByName.set(name, command);
    }
    if (duplicateSourceNames.size) {
        throw new Error("[BIXIE][DISCORD][COMMANDS] Duplicate active command sources: " + [...duplicateSourceNames].join(", "));
    }
    if (unownedSourceNames.size) {
        throw new Error("[BIXIE][DISCORD][COMMANDS] Feature sources contain roots missing from the manifest: " + [...unownedSourceNames].join(", "));
    }

    // Personal interactions have a deliberately global scope. Restore them
    // after the general root allowlist so their personal catalogue stays complete.
    for (const rawCommand of interactionSlashCommands) {
        const command = localizeSlashCommand(rawCommand);
        const name = String(command?.name || "").trim().toLowerCase();
        if (name) commandByName.set(name, command);
    }

    // Community is a category entry point, not a duplicate configuration tree.
    const communityCommand = commandByName.get("community");
    if (communityCommand) {
        commandByName.set("community", {
            ...communityCommand,
            default_member_permissions: String(
                PermissionFlagsBits.ManageGuild |
                PermissionFlagsBits.ManageMessages |
                PermissionFlagsBits.ManageRoles |
                PermissionFlagsBits.ModerateMembers
            ),
            options: [
                ...(Array.isArray(communityCommand.options)
                    ? communityCommand.options.filter(option => option.name !== "test" && option.name !== "apply")
                    : []),
                {
                    type: 1,
                    name: "test",
                    description: "Envía una vista previa del evento que elijas.",
                    options: [{
                        type: 3,
                        name: "event",
                        description: "Evento que quieres probar.",
                        required: true,
                        choices: [
                            { name: "Bienvenida", value: "welcome" },
                            { name: "Despedida", value: "goodbye" },
                            { name: "Impulso", value: "boost" },
                            { name: "Bienvenida privada", value: "welcomeDm" },
                            { name: "Registros", value: "logs" }
                        ]
                    }]
                },
                { type: 1, name: "panel", description: "Abre los ajustes de comunidad de este servidor." }
            ]
        });
    }

    const missingStandaloneDefinitions = [...CORE_STANDALONE_COMMAND_NAMES]
        .filter(name => !commandByName.has(name));
    if (missingStandaloneDefinitions.length) {
        throw new Error("[BIXIE][SLASH] Hay comandos marcados como independientes sin definición Slash: " +
            missingStandaloneDefinitions.join(", "));
    }

    const activeCommands = [...commandByName.values()];
    const activeNames = activeCommands.map(command => String(command.name || "").toLowerCase());
    const duplicateCommandNames = [...new Set(activeNames.filter((name, index) => activeNames.indexOf(name) !== index))];
    if (duplicateCommandNames.length) {
        throw new Error("[BIXIE][SLASH] El catálogo Discord contiene raíces duplicadas: " + duplicateCommandNames.join(", "));
    }

    const personalGlobalCommands = [...interactionSlashCommands, ...ttsSlashCommands]
        .map(command => localizeSlashCommand(command));
    const globalCommandNames = new Set(personalGlobalCommands.map(command => String(command.name || "").toLowerCase()));
    const personalNames = personalGlobalCommands.map(command => String(command.name || "").toLowerCase());
    const duplicatePersonalNames = [...new Set(personalNames.filter((name, index) => personalNames.indexOf(name) !== index))];
    if (duplicatePersonalNames.length) {
        throw new Error("[BIXIE][SLASH] El catálogo personal global contiene comandos duplicados: " + duplicatePersonalNames.join(", "));
    }

    const interactionCommandNames = new Set(
        interactionSlashCommands.map(command => String(command.name || "").toLowerCase())
    );
    const globalCommands = personalGlobalCommands.map(command => {
        const isInteraction = interactionCommandNames.has(String(command.name || "").toLowerCase());
        return {
            ...command,
            default_member_permissions: null,
            integration_types: isInteraction ? [0, 1] : [0],
            contexts: isInteraction ? [0, 1, 2] : [0]
        };
    });
    const guildCommands = activeCommands
        .filter(command => !globalCommandNames.has(String(command.name || "").toLowerCase()))
        .map(command => ({
            ...localizeSlashCommand(command),
            integration_types: [0],
            contexts: [0]
        }));

    const optionOrderIssues = findSlashOptionOrderIssues([...globalCommands, ...guildCommands]);
    if (optionOrderIssues.length) {
        throw new Error("[BIXIE][SLASH] Opciones obligatorias después de opcionales: " + optionOrderIssues.join(", "));
    }
    if (globalCommands.length > 100) {
        throw new Error("[BIXIE][SLASH] El catálogo personal supera el límite global de Discord: " + globalCommands.length + "/100.");
    }
    if (guildCommands.length > 100) {
        throw new Error("[BIXIE][SLASH] El catálogo administrativo supera el límite por servidor de Discord: " + guildCommands.length + "/100.");
    }

    return Object.freeze({
        globalCommands,
        guildCommands,
        globalCommandNames,
        interactionCommandNames,
        interactionCount: interactionSlashCommands.length,
        ttsCount: ttsSlashCommands.length,
        retiredCommandNames: retiredNames
    });
}
