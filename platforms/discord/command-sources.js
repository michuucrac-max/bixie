/**
 * Discord-owned command definition sources.
 *
 * This module assembles the feature-specific Slash definitions that belong
 * to Discord. Matador has its own native catalogue and never imports this file.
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
    economySlashCommands,
    birthdaySlashCommands,
    raceSlashCommands,
    socialSlashCommands,
    avatarSlashCommands,
    serverToolSlashCommands,
    moderationSlashCommands,
    purgeSlashCommands,
    interactionSlashCommands,
    ttsSlashCommands,
    temporaryVoiceSlashCommands,
    babelTowerSlashCommands,
    scheduledRoleSlashCommands,
    prefixSlashCommands,
    engagementSlashCommands,
    multiServerSlashCommands,
    botProfileSlashCommands,
    communityAutomationSlashCommands,
    ticketsSlashCommand
});
