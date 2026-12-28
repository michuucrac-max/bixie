import { createMatadorInteractionFacade, createMatadorMessageFacade, getMatadorInteractionKind, resolveMatadorOverflowSelection } from "./matadorCommandBridge.js";
import { recordCommandExecution } from "./commandStats.js";

import { handleCommand, handleSlashCommand, handleButton, openEmbedBuilderFromDashboard } from "./logic.js";
import { handleEconomySlash, handleEconomyComponent, handleEconomyDashboardInteraction } from "./economyFeatures.js";
import { handleBirthdaySlash, handleBirthdayInteraction } from "./birthdayFeatures.js";
import { handleTtsPrefix, handleTtsSlash, handleTtsInteraction } from "./ttsFeatures.js";
import { handleTemporaryVoiceSlash, handleTemporaryVoiceInteraction } from "./temporaryVoiceFeatures.js";
import { handleBabelTowerSlash, handleBabelTowerInteraction } from "./babelTowerFeatures.js";
import { handleScheduledRoleSlash } from "./scheduledRoleFeatures.js";
import { handleRacePrefix, handleRaceSlash, handleRaceInteraction } from "./raceFeatures.js";
import { handleCommunityAutomationSlash } from "./communityAutomationFeatures.js";
import {
    handleDashboardInteraction,
    handleVerificationInteraction,
    handleAutoReactInteraction
} from "./communityFeatures.js";
import { handleTicketsInteraction } from "./ticketFeatures.js";
import { handleEngagementInteraction, handleEngagementDashboardInteraction } from "./engagementFeatures.js";
import { handleModerationSlash, handleModerationComponent } from "./moderationFeatures.js";
import { handleInteractionFeatures, handleInteractionFeatureButton, handleInteractionPrefix } from "./interactionFeatures.js";
import { handleServerToolsPrefix, handleServerToolsSlash, handleServerToolsDashboardInteraction } from "./serverToolsFeatures.js";
import { handleMultiServerInteraction, handleMultiServerPrefix } from "./multiServerFeatures.js";
import { handleBotProfileSlash, handleBotProfileInteraction } from "./botProfileFeatures.js";
import { handleAvatarPrefix } from "./avatarFeatures.js";
import { handleEconomyPrefix } from "./economyFeatures.js";
import { normalizePrefixArguments, normalizePrefixCommandName } from "./spanishCommands.js";
import { getGuildPrefix } from "./prefixConfig.js";
import { handleSocialInteraction } from "./socialFeatures.js";
import { handleAvatarCommand } from "./avatarFeatures.js";
import { handlePrefixSlash } from "./prefixConfig.js";
import { DASHBOARD_ROUTED_COMMANDS } from "./commands/registry.js";

/**
 * Matador MESSAGE_CREATE uses the same prefix command implementations as
 * Discord. Only the transport/message object is adapted; permissions and
 * administrative writes are still enforced by the Matador API.
 */
function resolveMatadorPrefix(message) {
    const raw = String(message?.content || "");
    const botId = message?.client?.user?.id;
    if (botId) {
        const mention = raw.match(new RegExp("^<@!?" + String(botId).replace(/[.*+?^${}()|[\]\\]/g, "\\/**
 * Reuses Bixie's existing slash-command controllers through a limited
") + ">\\s*", "i"));
        if (mention) return { prefix: mention[0], content: raw.slice(mention[0].length) };
    }
    const literal = raw.match(/^(?:bixie|bix)(?:\\s+|$)/i);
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

    const parts = prefixInput.content.trim().split(/\\s+/).filter(Boolean);
    const commandName = normalizePrefixCommandName(parts.shift()?.toLowerCase() || "");
    if (!commandName) return false;
    const args = normalizePrefixArguments(commandName, parts);
    const guildId = message.guild?.id || null;

    try {
        recordCommandExecution(guildId, commandName, "prefix");
    } catch (error) {
        logger.warn("[BIXIE][MATADOR] No se pudo registrar el comando con prefijo:", error?.message || error);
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
            await message.reply("No pude completar ese comando. Matador rechazó una de las operaciones o faltan datos del servidor.").catch(() => {});
            return true;
        }
    }

    if (["prefix", "prefijo"].includes(commandName)) {
        await message.reply("Para cambiar el prefijo del servidor ejecuta **/prefijo**.");
        return true;
    }
    if (["tickets", "ticket"].includes(commandName)) {
        await message.reply("Para administrar tickets ejecuta **/ajustes-tickets**.");
        return true;
    }

    try {
        await handleCommand(message, commandName, args);
        return true;
    } catch (error) {
        logger.error("[BIXIE][MATADOR][PREFIX] Error ejecutando b;" + commandName + ":", error?.stack || error?.message || error);
        await message.reply("No pude ejecutar ese comando en Matador. Revisa los permisos de la aplicación y vuelve a intentarlo.").catch(() => {});
        return true;
    }
}

/**
 * Reuses Bixie's existing slash-command controllers through a limited
 * Discord-shaped facade. This adapter supports command options and response
 * payloads; it does not pretend Matador has Discord's guild/member/role APIs.
 */
export async function dispatchMatadorSlashInteraction(raw, route, matadorClient, logger = console) {
    if (route?.overflow === true) {
        const selector = createMatadorInteractionFacade(raw, route, matadorClient);
        const selection = resolveMatadorOverflowSelection(raw, route.overflowRoutes);
        if (!selection.targetRoute) {
            await selector.reply({ content: "No encontré ese comando. Escribe parte de su nombre y selecciona uno de los resultados sugeridos." });
            return false;
        }
        if (selection.error === "invalid_json") {
            await selector.reply({ content: "Las opciones deben ser JSON válido, por ejemplo: {\"user\":\"ID\",\"reason\":\"Motivo\"}." });
            return false;
        }
        if (selection.error === "invalid_shape") {
            await selector.reply({ content: "Las opciones deben ser un objeto JSON con los nombres de los campos del comando." });
            return false;
        }
        return dispatchMatadorSlashInteraction({ ...raw, options: selection.argumentValues }, selection.targetRoute, matadorClient, logger);
    }
    const interaction = createMatadorInteractionFacade(raw, route, matadorClient);
    const commandName = String(route?.commandName || "").toLowerCase();
    const guildId = interaction.guildId;

    if (route?.contextKind) {
        await interaction.reply({ content: "Las acciones de menú contextual todavía necesitan una adaptación específica para Matador." });
        return false;
    }

    if (commandName === "ping") {
        await interaction.reply({ content: "🌷 ¡Pong! Bixie está conectada correctamente a Matador." });
        return true;
    }

    if (commandName === "embed") {
        try {
            await openEmbedBuilderFromDashboard(interaction);
        } catch (error) {
            logger.error("[BIXIE][MATADOR][embeds] Error abriendo /embed:", error?.stack || error?.message || error);
            if (!interaction.replied && !interaction.deferred) {
                await interaction.reply({ content: "El editor de embeds todavía necesita adaptar algunas funciones específicas a Matador." }).catch(() => {});
            }
        }
        return true;
    }

    try {
        recordCommandExecution(guildId, commandName, "matador");
    } catch (error) {
        logger.warn("[BIXIE][MATADOR] No se pudo registrar la estadística del comando:", error?.message || error);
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
        ? "Este comando llegó a Bixie, pero una función interna necesita adaptarse a las capacidades de Matador. El error quedó registrado."
        : "El comando está registrado, pero todavía no tiene un controlador compatible con Matador.";

    try {
        if (interaction.deferred) await interaction.editReply({ content: message });
        else if (interaction.replied) await interaction.editReply({ content: message });
        else await interaction.reply({ content: message });
    } catch (error) {
        logger.error("[BIXIE][MATADOR] No se pudo responder a /" + commandName + ":", error?.message || error);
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
            ["temporary-voice", handleTemporaryVoiceInteraction],
            ["babel-tower", handleBabelTowerInteraction],
            ["bot-profile", handleBotProfileInteraction],
            ["multiserver", handleMultiServerInteraction],
            ["engagement-dashboard", handleEngagementDashboardInteraction],
            ["economy-dashboard", handleEconomyDashboardInteraction],
            ["social", handleSocialInteraction],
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
            logger.error("[BIXIE][MATADOR][" + label + "] Error procesando el componente " + customId + ":", error?.stack || error?.message || error);
            if (interaction.replied || interaction.deferred) return true;
        }
    }

    logger.warn("[BIXIE][MATADOR] Control sin ruta compatible:", {
        kind: type,
        customId,
        serverId: interaction.guildId,
        channelId: interaction.channelId
    });
    try {
        await interaction.reply({
            content: "No pude asociar este botón, menú o formulario con una acción de Bixie. Vuelve a publicar el panel desde su comando para regenerar los controles."
        });
    } catch (error) {
        logger.error("[BIXIE][MATADOR] No se pudo responder al componente:", error?.message || error);
    }
    return false;
}
