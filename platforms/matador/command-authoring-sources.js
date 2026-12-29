import { economySlashCommands } from "../../economyFeatures.js";
import { birthdaySlashCommands } from "../../birthdayFeatures.js";
import { raceSlashCommands } from "../../raceFeatures.js";
import { socialSlashCommands } from "../../socialFeatures.js";
import { avatarSlashCommands } from "../../avatarFeatures.js";
import { serverToolSlashCommands } from "../../serverToolsFeatures.js";
import { moderationSlashCommands, purgeSlashCommands } from "../../moderationFeatures.js";
import { interactionSlashCommands } from "../../interactionFeatures.js";
import { ttsSlashCommands } from "../../ttsFeatures.js";
import { temporaryVoiceSlashCommands } from "../../temporaryVoiceFeatures.js";
import { babelTowerSlashCommands } from "../../babelTowerFeatures.js";
import { scheduledRoleSlashCommands } from "../../scheduledRoleFeatures.js";
import { prefixSlashCommands } from "../../prefixConfig.js";
import { engagementSlashCommands } from "../../engagementFeatures.js";
import { multiServerSlashCommands } from "../../multiServerFeatures.js";
import { botProfileSlashCommands } from "../../botProfileFeatures.js";
import { communityAutomationSlashCommands } from "../../communityAutomationFeatures.js";
import { ticketsSlashCommand } from "../../ticketFeatures.js";
import { localizeSlashCommand } from "../../spanishCommands.js";
import fs from "node:fs";
import { fileURLToPath } from "node:url";

const basePath = fileURLToPath(new URL("./command-base.json", import.meta.url));
const baseCommands = JSON.parse(fs.readFileSync(basePath, "utf8"));

const auxiliaryCommands = [
    {
        name: "afk-embed",
        description: "Edit the embed shown when you set your status to AFK."
    },
    {
        name: "automation",
        description: "Manage chat revival and bump reminders.",
        options: [
            { type: 1, name: "revival", description: "Open chat revival settings." },
            { type: 1, name: "bump", description: "Open bump reminder settings." },
            { type: 1, name: "status", description: "View automation status." }
        ]
    }
];

function freezeTree(value) {
    if (!value || typeof value !== "object" || Object.isFrozen(value)) return value;
    for (const child of Object.values(value)) freezeTree(child);
    return Object.freeze(value);
}

function rememberLegacyOptionNames(options) {
    if (!Array.isArray(options)) return;
    for (const option of options) {
        if (!option || typeof option !== "object") continue;
        if (typeof option.name === "string") option.__matadorOriginalName = option.name;
        rememberLegacyOptionNames(option.options);
    }
}

function nativeCommandDefinition(value) {
    const raw = value && typeof value.toJSON === "function" ? value.toJSON() : value;
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
    const source = structuredClone(raw);
    if (typeof source.name === "string") source.__matadorOriginalName = source.name;
    rememberLegacyOptionNames(source.options);
    // Matador receives a plain, platform-owned English snapshot. The original
    // option keys remain private adapter metadata for legacy shared handlers.
    return freezeTree(localizeSlashCommand(source));
}

const featureCommands = [
    ...economySlashCommands,
    ...birthdaySlashCommands,
    ...raceSlashCommands,
    ...socialSlashCommands,
    ...avatarSlashCommands,
    ...serverToolSlashCommands,
    ...moderationSlashCommands,
    ...purgeSlashCommands,
    ...interactionSlashCommands,
    ...ttsSlashCommands,
    ...temporaryVoiceSlashCommands,
    ...babelTowerSlashCommands,
    ...scheduledRoleSlashCommands,
    ...prefixSlashCommands,
    ...engagementSlashCommands,
    ...multiServerSlashCommands,
    ...botProfileSlashCommands,
    ...communityAutomationSlashCommands,
    ticketsSlashCommand
].map(nativeCommandDefinition).filter(Boolean);

const nativeBaseCommands = baseCommands.map(nativeCommandDefinition).filter(Boolean);
const nativeAuxiliaryCommands = auxiliaryCommands.map(nativeCommandDefinition).filter(Boolean);

// Matador owns its command allowlist, serialised definitions, route catalogue
// and registration lifecycle. Feature business logic may be shared, but no
// Discord builder object or Discord application-command collection is shared.
// Build-time command definitions only. Runtime registration consumes the generated native snapshot.\nexport const MATADOR_COMMAND_AUTHORING_SOURCES = Object.freeze({
    features: Object.freeze(featureCommands),
    base: Object.freeze(nativeBaseCommands),
    auxiliary: Object.freeze(nativeAuxiliaryCommands)
});
