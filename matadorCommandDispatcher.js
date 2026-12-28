import { createMatadorInteractionFacade, getMatadorInteractionKind } from "./matadorCommandBridge.js";
import { recordCommandExecution } from "./commandStats.js";

import { handleSlashCommand, handleButton, openEmbedBuilderFromDashboard } from "./logic.js";
import { handleEconomySlash, handleEconomyComponent, handleEconomyDashboardInteraction } from "./economyFeatures.js";
import { handleBirthdaySlash, handleBirthdayInteraction } from "./birthdayFeatures.js";
import { handleTtsSlash, handleTtsInteraction } from "./ttsFeatures.js";
import { handleTemporaryVoiceSlash, handleTemporaryVoiceInteraction } from "./temporaryVoiceFeatures.js";
import { handleBabelTowerSlash, handleBabelTowerInteraction } from "./babelTowerFeatures.js";
import { handleScheduledRoleSlash } from "./scheduledRoleFeatures.js";
import { handleRaceSlash, handleRaceInteraction } from "./raceFeatures.js";
import { handleCommunityAutomationSlash } from "./communityAutomationFeatures.js";
import {
    handleDashboardInteraction,
    handleVerificationInteraction,
    handleAutoReactInteraction
} from "./communityFeatures.js";
import { handleTicketsInteraction } from "./ticketFeatures.js";
import { handleEngagementInteraction, handleEngagementDashboardInteraction } from "./engagementFeatures.js";
import { handleModerationSlash, handleModerationComponent } from "./moderationFeatures.js";
import { handleInteractionFeatures, handleInteractionFeatureButton } from "./interactionFeatures.js";
import { handleServerToolsSlash, handleServerToolsDashboardInteraction } from "./serverToolsFeatures.js";
import { handleMultiServerInteraction } from "./multiServerFeatures.js";
import { handleBotProfileSlash, handleBotProfileInteraction } from "./botProfileFeatures.js";
import { handleSocialInteraction } from "./socialFeatures.js";
import { handleAvatarCommand } from "./avatarFeatures.js";
import { handlePrefixSlash } from "./prefixConfig.js";
import { DASHBOARD_ROUTED_COMMANDS } from "./commands/registry.js";

/**
 * Reuses Bixie's existing slash-command controllers through a limited
 * Discord-shaped facade. This adapter supports command options and response
 * payloads; it does not pretend Matador has Discord's guild/member/role APIs.
 */
export async function dispatchMatadorSlashInteraction(raw, route, matadorClient, logger = console) {
    if (route?.overflow === true) {
        const selector = createMatadorInteractionFacade(raw, route, matadorClient);
        const selectedName = String(selector.options.getString("command") || "").trim().toLowerCase();
        const targetRoute = route.overflowRoutes?.get?.(selectedName);
        if (!targetRoute) {
            await selector.reply({ content: "No encontré ese comando. Escribe parte de su nombre y selecciona uno de los resultados sugeridos." });
            return false;
        }
        const rawArguments = String(selector.options.getString("arguments") || "").trim();
        let argumentValues = {};
        if (rawArguments) {
            try {
                argumentValues = JSON.parse(rawArguments);
            } catch {
                await selector.reply({ content: "Las opciones deben ser JSON válido, por ejemplo: {\"user\":\"ID\",\"reason\":\"Motivo\"}." });
                return false;
            }
            if (!argumentValues || typeof argumentValues !== "object" || Array.isArray(argumentValues)) {
                await selector.reply({ content: "Las opciones deben ser un objeto JSON con los nombres de los campos del comando." });
                return false;
            }
        }
        return dispatchMatadorSlashInteraction({ ...raw, options: argumentValues }, targetRoute, matadorClient, logger);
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
