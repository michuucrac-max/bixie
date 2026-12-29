/**
 * Discord-owned command sources grouped by the ten canonical manifest sections.
 * Feature modules remain the source of truth for each command definition.
 * Matador has its own native catalogue and never imports this aggregator.
 */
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

const byName = (commands, names) => Object.freeze(
    (commands || []).filter(command => names.has(String(command?.name || "").toLowerCase()))
);
const withoutNames = (commands, names) => Object.freeze(
    (commands || []).filter(command => !names.has(String(command?.name || "").toLowerCase()))
);

const roleCommands = new Set(["roles"]);
const communityMemberCommands = new Set(["anonymous", "confess", "suggestion"]);
const inviteCommands = new Set(["invites"]);
const serverInfoCommands = new Set(["server-info"]);

export const DISCORD_COMMAND_SOURCES = Object.freeze({
    community: Object.freeze([
        birthdaySlashCommands,
        babelTowerSlashCommands,
        communityAutomationSlashCommands,
        byName(engagementSlashCommands, inviteCommands),
        byName(multiServerSlashCommands, communityMemberCommands)
    ]),
    security: Object.freeze([
        moderationSlashCommands,
        purgeSlashCommands
    ]),
    roles: Object.freeze([
        scheduledRoleSlashCommands,
        byName(multiServerSlashCommands, roleCommands)
    ]),
    xp: Object.freeze([]),
    tickets: Object.freeze([
        ticketsSlashCommand
    ]),
    server: Object.freeze([
        temporaryVoiceSlashCommands,
        botProfileSlashCommands,
        byName(serverToolSlashCommands, serverInfoCommands)
    ]),
    tools: Object.freeze([
        withoutNames(serverToolSlashCommands, serverInfoCommands),
        prefixSlashCommands
    ]),
    economy: Object.freeze([
        economySlashCommands
    ]),
    social: Object.freeze([
        avatarSlashCommands,
        raceSlashCommands,
        socialSlashCommands
    ]),
    personal: Object.freeze({
        interactions: interactionSlashCommands,
        tts: ttsSlashCommands
    })
});
