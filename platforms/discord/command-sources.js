/**
 * Discord-owned command sources, grouped by the canonical section manifest.
 *
 * Each feature module retains ownership of its definitions. This file only
 * gathers them into the ten sections used by the Discord command catalogue.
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

export const DISCORD_COMMAND_SOURCES = Object.freeze({
    community: Object.freeze([
        birthdaySlashCommands,
        babelTowerSlashCommands,
        communityAutomationSlashCommands,
        engagementSlashCommands
    ]),
    security: Object.freeze([
        moderationSlashCommands,
        purgeSlashCommands
    ]),
    roles: Object.freeze([
        scheduledRoleSlashCommands
    ]),
    xp: Object.freeze([]),
    tickets: Object.freeze([
        ticketsSlashCommand
    ]),
    server: Object.freeze([
        multiServerSlashCommands,
        temporaryVoiceSlashCommands,
        botProfileSlashCommands
    ]),
    tools: Object.freeze([
        serverToolSlashCommands,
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
