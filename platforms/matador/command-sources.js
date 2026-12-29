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
].filter(Boolean);

// Matador owns its command allowlist and registration lifecycle. Feature handlers
// can be shared, but this source is never read from Discord's application or guild
// command endpoints.
export const MATADOR_COMMAND_SOURCES = Object.freeze({
    features: Object.freeze(featureCommands),
    base: Object.freeze(baseCommands),
    auxiliary: Object.freeze(auxiliaryCommands)
});
