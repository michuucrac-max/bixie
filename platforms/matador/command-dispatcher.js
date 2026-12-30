import { handleMatadorDashboardTextForm } from "./dashboard-input.js";
import { createMatadorInteractionFacade, createMatadorMessageFacade, createMatadorMemberFacade, getMatadorInteractionKind, resolveMatadorCategorySelection, resolveMatadorOverflowSelection, validateMatadorRouteArguments } from "./command-bridge.js";
import { recordCommandExecution } from "../../commandStats.js";

import { handleCommand, handleSlashCommand, handleButton, handleEmbedModalSubmit, openEmbedBuilderFromDashboard } from "../../logic.js";
import { handleEconomySlash, handleEconomyComponent, handleEconomyDashboardInteraction } from "../../economyFeatures.js";
import { handleBirthdaySlash, handleBirthdayInteraction } from "../../birthdayFeatures.js";
import { handleTtsPrefix, handleTtsSlash, handleTtsInteraction } from "../../ttsFeatures.js";
import { handleTemporaryVoiceSlash, handleTemporaryVoiceInteraction } from "../../temporaryVoiceFeatures.js";
import { handleBabelTowerSlash, handleBabelTowerInteraction } from "../../babelTowerFeatures.js";
import { handleScheduledRoleSlash } from "../../scheduledRoleFeatures.js";
import { handleRacePrefix, handleRaceSlash, handleRaceInteraction } from "../../raceFeatures.js";
import { handleCommunityAutomationSlash } from "../../communityAutomationFeatures.js";
import {
    handleDashboardInteraction,
    handleVerificationInteraction,
    handleAutoReactInteraction,
    handleGuildMemberAdd,
    handleGuildMemberRemove,
    handleGuildMemberUpdate
} from "../../communityFeatures.js";
import { handleTicketsInteraction } from "../../ticketFeatures.js";
import { handleEngagementInteraction, handleEngagementDashboardInteraction } from "../../engagementFeatures.js";
import { handleModerationSlash, handleModerationComponent } from "../../moderationFeatures.js";
import { handleInteractionFeatures, handleInteractionFeatureButton, handleInteractionPrefix } from "../../interactionFeatures.js";
import { handleServerToolsPrefix, handleServerToolsSlash, handleServerToolsDashboardInteraction } from "../../serverToolsFeatures.js";
import { handleInteractiveButtons } from "../../interactiveButtons.js";
import { handleChannelCreatorInteraction } from "../../channelCreatorFeatures.js";
import { handleMultiServerInteraction, handleMultiServerPrefix } from "../../multiServerFeatures.js";
import { handleBotProfileSlash, handleBotProfileInteraction } from "../../botProfileFeatures.js";
import { handleAvatarPrefix } from "../../avatarFeatures.js";
import { handleEconomyPrefix } from "../../economyFeatures.js";
import { normalizePrefixArguments, normalizePrefixCommandName } from "../../spanishCommands.js";
import { getGuildPrefix } from "../../prefixConfig.js";
import { handleSocialInteraction } from "../../socialFeatures.js";
import { handleAvatarCommand } from "../../avatarFeatures.js";
import { handlePrefixSlash } from "../../prefixConfig.js";
import { MATADOR_DASHBOARD_ROUTED_COMMANDS as DASHBOARD_ROUTED_COMMANDS } from "./command-registry.js";

/**
 * Converts a Matador MESSAGE_CREATE payload into the message surface expected
 * by Bixie's existing text-command handlers.
 */
function resolveMatadorPrefix(message) {
    const raw = String(message?.content || "");
    const botId = String(message?.client?.user?.id || "");
    const mention = raw.match(/^<@!?(\d+)>\s*/);
    if (mention && botId && mention[1] === botId) {
        return { prefix: mention[0], content: raw.slice(mention[0].length) };
    }
    const literal = raw.match(/^(?:bixie|bix)(?:\s+|$)/i);
    if (literal) return { prefix: literal[0], content: raw.slice(literal[0].length) };
    const alias = ["b;", "b!"].find(value => raw.startsWith(value));
    if (alias) return { prefix: alias, content: raw.slice(alias.length) };
    const configured = message?.guild?.id ? getGuildPrefix(message.guild.id) : "b;";
    if (configured && raw.startsWith(configured)) {
        return { prefix: configured, content: raw.slice(configured.length) };
    }
    return null;
}

export async function dispatchMatadorPrefixMessage(raw, route, matadorClient, logger = console) {
    const message = createMatadorMessageFacade(raw, matadorClient);
    if (!message || message.author?.bot || message.webhookId) return false;
    const prefixInput = resolveMatadorPrefix(message);
    if (!prefixInput) return false;

    const parts = prefixInput.content.trim().split(/\s+/).filter(Boolean);
    const commandName = normalizePrefixCommandName(parts.shift()?.toLowerCase() || "");
    if (!commandName) return false;
    const args = normalizePrefixArguments(commandName, parts);
    const guildId = message.guild?.id || null;

    try {
        recordCommandExecution(guildId, commandName, "prefix");
    } catch (error) {
        logger.warn("[BIXIE][MATADOR] Could not record the prefix command:", error?.message || error);
    }

    const handlers = [
        ["tts", () => handleTtsPrefix(message, commandName, args)],
        ["avatar", () => handleAvatarPrefix(message, commandName, args)],
        ["multiserver", () => handleMultiServerPrefix(message, commandName, args)],
        ["server-tools", () => handleServerToolsPrefix(message, commandName, args)],
        ["interactions", () => handleInteractionPrefix(message, commandName, args)],
        ["race", () => handleRacePrefix(message, commandName, args)],
        ["economy", () => handleEconomyPrefix(message, commandName, args)]
    ];

    for (const [label, handler] of handlers) {
        try {
            if (await handler()) return true;
        } catch (error) {
            logger.error("[BIXIE][MATADOR][PREFIX][" + label + "] Error en b;" + commandName + ":", error?.stack || error?.message || error);
            await message.reply("Bixie could not complete that command on Matador. Check the bot's permissions and try again.").catch(() => {});
            return true;
        }
    }

    if (["prefix", "prefijo"].includes(commandName)) {
        await message.reply("To change this server's prefix, run /tools.");
        return true;
    }
    if (["tickets", "ticket"].includes(commandName)) {
        await message.reply("To manage tickets, run /tickets.");
        return true;
    }

    try {
        await handleCommand(message, commandName, args);
        return true;
    } catch (error) {
        logger.error("[BIXIE][MATADOR][PREFIX] Error ejecutando b;" + commandName + ":", error?.stack || error?.message || error);
        await message.reply("Bixie could not run that command on Matador. Check the application's permissions and try again.").catch(() => {});
        return true;
    }
}

/**
 * Reuses Bixie's existing slash-command controllers through a limited
 * Discord-shaped facade. This adapter supports command options and response
 * payloads; it does not pretend Matador has Discord's guild/member/role APIs.
 */
export async function dispatchMatadorSlashInteraction(raw, route, matadorClient, logger = console) {
    if (route?.categoryRouter === true) {
        const selector = createMatadorInteractionFacade(raw, route, matadorClient);
        const selection = resolveMatadorCategorySelection(raw, route.categoryRoutes, route.defaultRoute);
        if (!selection.targetRoute) {
            const available = [...(route.categoryRoutes?.keys?.() || [])].slice(0, 20).join(", ");
            await selector.reply({
                content: "Choose an action in " + route.categoryId + " using the action field." +
                    (available ? "\nAvailable actions: " + available : "")
            });
            return false;
        }
        if (selection.error === "invalid_json") {
            await selector.reply({ content: "Options must be a valid JSON object. Check the required field names for this command." });
            return false;
        }
        if (selection.error === "invalid_shape") {
            await selector.reply({ content: "Options must be a JSON object containing the command's field names." });
            return false;
        }
        if (selection.error === "unknown_options") {
            await selector.reply({
                content: "Unrecognised fields: " + selection.validationError.fields.join(", ") +
                    ". Use only: " + (selection.targetRoute.options || []).map(option => option.name).join(", ") + "."
            });
            return false;
        }
        if (selection.error === "missing_required") {
            await selector.reply({
                content: "Missing required field " + selection.validationError.field +
                    " for this action. Add it to the arguments JSON object."
            });
            return false;
        }
        if (selection.error === "invalid_type") {
            await selector.reply({
                content: "The field " + selection.validationError.field +
                    " must be of type " + selection.validationError.expected + "."
            });
            return false;
        }
        if (selection.error === "invalid_choice") {
            await selector.reply({
                content: "The field " + selection.validationError.field +
                    " accepts only: " + selection.validationError.choices.join(", ") + "."
            });
            return false;
        }
        return dispatchMatadorSlashInteraction({ ...raw, options: selection.argumentValues }, selection.targetRoute, matadorClient, logger);
    }
    if (route?.overflow === true) {
        const selector = createMatadorInteractionFacade(raw, route, matadorClient);
        const selection = resolveMatadorOverflowSelection(raw, route.overflowRoutes);
        if (!selection.targetRoute) {
            await selector.reply({ content: "That command was not found. Type part of its name and select one of the suggested results." });
            return false;
        }
        if (selection.error === "invalid_json") {
            await selector.reply({ content: "Options must be a valid JSON object. Check the command field names." });
            return false;
        }
        if (selection.error === "invalid_shape") {
            await selector.reply({ content: "Options must be a JSON object containing the command's field names." });
            return false;
        }
        const validationError = validateMatadorRouteArguments(selection.targetRoute, selection.argumentValues);
        if (validationError?.code === "unknown_options") {
            await selector.reply({ content: "Unrecognised fields: " + validationError.fields.join(", ") + ". Use only: " + (selection.targetRoute.options || []).map(option => option.name).join(", ") + "." });
            return false;
        }
        if (validationError?.code === "missing_required") {
            await selector.reply({ content: "Missing required field " + validationError.field + " for this action." });
            return false;
        }
        if (validationError?.code === "invalid_type") {
            await selector.reply({ content: "The field " + validationError.field + " must be of type " + validationError.expected + "." });
            return false;
        }
        if (validationError?.code === "invalid_choice") {
            await selector.reply({ content: "The field " + validationError.field + " accepts only: " + validationError.choices.join(", ") + "." });
            return false;
        }
        return dispatchMatadorSlashInteraction({ ...raw, options: selection.argumentValues }, selection.targetRoute, matadorClient, logger);
    }
    const interaction = createMatadorInteractionFacade(raw, route, matadorClient);
    const commandName = String(route?.commandName || "").toLowerCase();
    const guildId = interaction.guildId;

    if (route?.contextKind) {
        await interaction.reply({ content: "Context menu actions are not yet supported on Matador." });
        return false;
    }

    if (commandName === "ping") {
        await interaction.reply({ content: "Pong. Bixie is connected to Matador." });
        return true;
    }

    if (commandName === "embed") {
        try {
            await openEmbedBuilderFromDashboard(interaction);
        } catch (error) {
            logger.error("[BIXIE][MATADOR][embeds] Error abriendo /embed:", error?.stack || error?.message || error);
            if (!interaction.replied && !interaction.deferred) {
                await interaction.reply({ content: "The embed editor still needs a few Matador-specific adaptations." }).catch(() => {});
            }
        }
        return true;
    }

    try {
        recordCommandExecution(guildId, commandName, "matador");
    } catch (error) {
        logger.warn("[BIXIE][MATADOR] Could not record the command statistic:", error?.message || error);
    }

    const handlers = [];
    if (commandName === "dashboard" || commandName === "embed" || DASHBOARD_ROUTED_COMMANDS.has(commandName)) {
        handlers.push(["dashboard", handleDashboardInteraction]);
    }
    handlers.push(
        ["bot-profile", handleBotProfileSlash],
        ["multiserver", handleMultiServerInteraction],
        ["engagement", handleEngagementInteraction],
        ["moderation", handleModerationSlash],
        ["server-tools", handleServerToolsSlash],
        ["tickets", handleTicketsInteraction],
        ["prefix", handlePrefixSlash],
        ["social", handleSocialInteraction],
        ["avatar", handleAvatarCommand],
        ["race", handleRaceSlash],
        ["verification", handleVerificationInteraction],
        ["autorreactions", handleAutoReactInteraction],
        ["community-automation", handleCommunityAutomationSlash],
        ["tts", handleTtsSlash],
        ["temporary-voice", handleTemporaryVoiceSlash],
        ["babel-tower", handleBabelTowerSlash],
        ["scheduled-roles", handleScheduledRoleSlash],
        ["birthday", handleBirthdaySlash],
        ["interactions", handleInteractionFeatures],
        ["economy", handleEconomySlash],
        ["core", handleSlashCommand]
    );

    const failures = [];
    for (const [label, handler] of handlers) {
        try {
            const handled = await handler(interaction);
            if (handled || interaction.replied || interaction.deferred) return true;
        } catch (error) {
            failures.push({ label, error });
            logger.error("[BIXIE][MATADOR][" + label + "] Error en /" + commandName + ":", error?.stack || error?.message || error);
            if (interaction.replied || interaction.deferred) return true;
        }
    }

    const message = failures.length
        ? "Bixie received this command, but an internal feature needs adapting to Matador. The error has been logged."
        : "The command is registered, but it does not yet have a Matador-compatible handler.";

    try {
        if (interaction.deferred) await interaction.editReply({ content: message });
        else if (interaction.replied) await interaction.editReply({ content: message });
        else await interaction.reply({ content: message });
    } catch (error) {
        logger.error("[BIXIE][MATADOR] Could not reply to /" + commandName + ":", error?.message || error);
    }
    return false;
}

/**
 * Adapts Matador's button/menu/form event envelopes to the Discord-shaped
 * interaction facade used by Bixie's existing feature controllers.
 */
export async function dispatchMatadorComponentInteraction(raw, route, matadorClient, logger = console) {
    const interaction = createMatadorInteractionFacade(raw, route, matadorClient);
    const type = getMatadorInteractionKind(raw);
    const customId = String(interaction.customId || "");

    if (type === "form" && await handleMatadorDashboardTextForm(interaction, logger)) {
        return true;
    }

    // The embed field selector opens a native Matador form. Handle it before
    // unrelated feature adapters so its first-response window is not consumed
    // by a long chain of handlers.
    if (type === "menu" && customId.startsWith("molly_embed_field:")) {
        try {
            const handled = await handleButton(interaction);
            if (handled || interaction.replied || interaction.deferred) return true;
        } catch (error) {
            logger.error("[BIXIE][MATADOR][embeds] Error processing an embed field:", error?.stack || error?.message || error);
            if (!interaction.replied && !interaction.deferred) {
                await interaction.reply({ content: "The embed field could not be opened. Please select it again.", private: true }).catch(() => {});
            }
            return true;
        }
    }

    const handlers = type === "button" || type === "menu" || type === "form"
        ? [
            // Dashboard-generated controls are the most common Matador buttons
            // and menus. Route them before generic handlers that may also
            // inspect the same custom_id namespace.
            ["dashboard", handleDashboardInteraction],
            ["auto-reactions", handleAutoReactInteraction],
            ["tts-components", handleTtsInteraction],
            ["interaction-buttons", handleInteractionFeatureButton],
            ["moderation-components", handleModerationComponent],
            ["server-tools", handleServerToolsDashboardInteraction],
            ["interactive-buttons", handleInteractiveButtons],
            ["temporary-voice", handleTemporaryVoiceInteraction],
            ["channel-creator", handleChannelCreatorInteraction],
            ["babel-tower", handleBabelTowerInteraction],
            ["bot-profile", handleBotProfileInteraction],
            ["multiserver", handleMultiServerInteraction],
            ["engagement", handleEngagementInteraction],
            ["engagement-dashboard", handleEngagementDashboardInteraction],
            ["economy-dashboard", handleEconomyDashboardInteraction],
            ["social", handleSocialInteraction],
            ["embed-modal", handleEmbedModalSubmit],
            ["verification", handleVerificationInteraction],
            ["tickets", handleTicketsInteraction],
            ["race", handleRaceInteraction],
            ["economy", handleEconomyComponent],
            ["birthday", handleBirthdayInteraction],
            ["core-buttons", handleButton]
        ]
        : [];

    for (const [label, handler] of handlers) {
        try {
            const handled = await handler(interaction);
            if (handled || interaction.replied || interaction.deferred) return true;
        } catch (error) {
            logger.error("[BIXIE][MATADOR][" + label + "] Error handling component " + customId + ":", error?.stack || error?.message || error);
            if (interaction.replied || interaction.deferred) return true;
        }
    }

    logger.warn("[BIXIE][MATADOR] Component has no compatible route:", {
        kind: type,
        customId,
        serverId: interaction.guildId,
        channelId: interaction.channelId
    });
    try {
        await interaction.reply({
            content: "Bixie could not match this button, menu or form to an action. Publish the panel again using its command to create new controls."
        });
    } catch (error) {
        logger.error("[BIXIE][MATADOR] Could not respond to the component:", error?.message || error);
    }
    return false;
}


/**
 * Dispatch Matador's native MEMBER_JOIN, MEMBER_LEAVE and MEMBER_UPDATE events
 * to Bixie's shared community handlers. The adapter supplies previous/current
 * member snapshots and the exact server ID; the handlers never receive a
 * Discord guild or a guessed member lookup.
 */
export async function dispatchMatadorMemberEvent(update, matadorClient, logger = console) {
    const action = String(update?.action || "").toLowerCase();
    const serverId = String(update?.serverId || "").trim();
    if (!serverId || !["join", "leave", "update"].includes(action)) return false;

    const currentRaw = update?.member || update?.before;
    const previousRaw = update?.before;
    const memberFor = source => source
        ? createMatadorMemberFacade(serverId, source, matadorClient)
        : null;

    try {
        if (action === "join") {
            const member = memberFor(currentRaw);
            if (!member?.guild) return false;
            await handleGuildMemberAdd(member);
            return true;
        }
        if (action === "leave") {
            const member = memberFor(previousRaw);
            if (!member?.guild) {
                logger.warn("[BIXIE][MATADOR] MEMBER_LEAVE received without a member snapshot:", {
                    serverId,
                    userId: String(update?.userId || "")
                });
                return false;
            }
            await handleGuildMemberRemove(member);
            return true;
        }

        const oldMember = memberFor(previousRaw);
        const newMember = memberFor(update?.member);
        if (!oldMember?.guild || !newMember?.guild) return false;
        // Both facades must use the same current server context.
        oldMember.guild = newMember.guild;
        await handleGuildMemberUpdate(oldMember, newMember);
        return true;
    } catch (error) {
        logger.error("[BIXIE][MATADOR][COMMUNITY] Member event failed:", {
            action,
            serverId,
            userId: String(update?.userId || update?.member?.user?.id || update?.before?.user?.id || ""),
            message: error?.message || String(error)
        });
        return false;
    }
}
