/**
 * Discord application-command publication and remote reconciliation.
 *
 * Command composition lives in command-catalogue.js. This module owns only
 * Discord REST registration, global/server scopes and remote verification.
 * Matador has a separate native catalogue and registrar.
 */
import { REST, Routes } from "discord.js";
import { buildDiscordCommandCatalogue } from "./command-catalogue.js";
import { DISCORD_COMMAND_SOURCES } from "./command-sources.js";

async function syncSlashCommandScope(rest, route, expectedCommands, scopeLabel) {
  const expectedNames = new Set(
    (expectedCommands || []).map(command => String(command?.name || "").trim().toLowerCase()).filter(Boolean)
  );
  const registeredBefore = await rest.get(route);
  const obsolete = registeredBefore.filter(command =>
    !expectedNames.has(String(command?.name || "").trim().toLowerCase())
  );

  // Discord puede conservar comandos de versiones anteriores en el alcance global
  // o en un servidor. Se eliminan explícitamente antes de publicar el catálogo actual.
  for (const command of obsolete) {
    await rest.delete(route + "/" + command.id);
  }

  await rest.put(route, { body: expectedCommands });
  const published = await rest.get(route);
  const publishedNames = new Set(published.map(command => String(command?.name || "").trim().toLowerCase()));
  const missing = [...expectedNames].filter(name => !publishedNames.has(name));
  const unexpected = [...publishedNames].filter(name => !expectedNames.has(name));
  if (missing.length || unexpected.length) {
    throw new Error(
      "[BIXIE][SLASH] Catálogo incorrecto en " + scopeLabel +
      ". Faltan: " + (missing.join(", ") || "ninguno") +
      "; sobran: " + (unexpected.join(", ") || "ninguno") + "."
    );
  }

  return { published, removed: obsolete.map(command => String(command?.name || "").toLowerCase()) };
}

export async function registerDiscordCommandCatalogue(client, options = {}) {
  // Combined startup syncs all connected servers and the global personal catalogue.
  // When Bixie joins a new server, only that server's administrative catalogue is published.
  const connectedGuildIds = [...client.guilds.cache.keys()].map(String);
  const requestedGuildIds = Array.isArray(options.guildIds) ? options.guildIds.map(String) : null;
  const targetGuildIds = requestedGuildIds
    ? [...new Set(requestedGuildIds)].filter(id => connectedGuildIds.includes(id))
    : connectedGuildIds;
  const syncGlobalCommands = options.syncGlobal !== false;
  if (!process.env.TOKEN) {
    console.error("[BIXIE] No se sincronizaron comandos: falta TOKEN.");
    return;
  }
  try {
    const rest = new REST({ version: "10" }).setToken(process.env.TOKEN);
    const {
      globalCommands,
      guildCommands,
      globalCommandNames,
      interactionCommandNames,
      interactionCount,
      ttsCount,
      retiredCommandNames
    } = buildDiscordCommandCatalogue(DISCORD_COMMAND_SOURCES);
    const removedRemoteCommands = [];
    if (syncGlobalCommands) {
      const globalRoute = Routes.applicationCommands(client.user.id);
      const globalSync = await syncSlashCommandScope(rest, globalRoute, globalCommands, "el registro global");
      const publishedGlobal = globalSync.published;
      removedRemoteCommands.push(...globalSync.removed);
      const expectedGlobalNames = new Set(globalCommands.map(command => command.name));
      const publishedGlobalNames = new Set(publishedGlobal.map(command => command.name));
      const requiredInteractionNames = interactionCommandNames;
      const missingInteractions = [...requiredInteractionNames].filter(name => !publishedGlobalNames.has(name));
      if (missingInteractions.length) {
        throw new Error("Faltan comandos de interacción en el registro global de Discord: " + missingInteractions.join(", "));
      }
      const publishedGlobalByName = new Map(publishedGlobal.map(command => [String(command.name).toLowerCase(), command]));
      const interactionsWithWrongScope = [...requiredInteractionNames].filter(name => {
        const command = publishedGlobalByName.get(name);
        const installations = Array.isArray(command?.integration_types) ? command.integration_types.map(Number) : [];
        const contexts = Array.isArray(command?.contexts) ? command.contexts.map(Number) : [];
        return !installations.includes(0) || !installations.includes(1) || !contexts.includes(0) || !contexts.includes(1) || !contexts.includes(2);
      });
      if (interactionsWithWrongScope.length) {
        throw new Error("Las siguientes interacciones no admiten instalación en servidor/usuario y contextos de servidor, MD con Bixie y MD privadas: " + interactionsWithWrongScope.join(", "));
      }
      const missingGlobal = [...expectedGlobalNames].filter(name => !publishedGlobalNames.has(name));
      const unexpectedGlobal = [...publishedGlobalNames].filter(name => !expectedGlobalNames.has(name));
      if (missingGlobal.length || unexpectedGlobal.length) {
        throw new Error("Verificación global incorrecta. Faltan: "+missingGlobal.join(", ")+"; sobran: "+unexpectedGlobal.join(", "));
      }
    }

    // Publica y verifica cada servidor de forma independiente: un servidor con Missing Access
    // no debe impedir la limpieza de los demás registros que sí podemos administrar.
    const synchronizedGuildIds = [];
    const guildSyncFailures = [];
    for (const guildId of targetGuildIds) {
      try {
        const guildRoute = Routes.applicationGuildCommands(client.user.id, guildId);
      const guildSync = await syncSlashCommandScope(rest, guildRoute, guildCommands, "el servidor " + guildId);
      const publishedGuild = guildSync.published;
      removedRemoteCommands.push(...guildSync.removed);
      const publishedEmbedCommand = publishedGuild.find(command => String(command.name).toLowerCase() === "embed");
      if (!publishedEmbedCommand) {
        throw new Error("No se publicó /embed en el servidor " + guildId + ".");
      }
      if (Array.isArray(publishedEmbedCommand.options) && publishedEmbedCommand.options.length > 0) {
        throw new Error("Discord conserva una definición antigua de /embed con opciones. Se esperaba un comando sin ID ni canal en el servidor " + guildId + ".");
      }
      const stillPublishedDuplicates = retiredCommandNames.filter(name =>
        publishedGuild.some(command => String(command.name).toLowerCase() === name)
      );
      if (stillPublishedDuplicates.length) {
        throw new Error("Discord todavía publica atajos duplicados que deben retirarse en el servidor " + guildId + ": " + stillPublishedDuplicates.join(", "));
      }
      const expectedGuildNames = new Set(guildCommands.map(command => command.name));
      const publishedGuildNames = new Set(publishedGuild.map(command => command.name));
      const misplacedGlobalCommands = [...globalCommandNames].filter(name => publishedGuildNames.has(name));
      if (misplacedGlobalCommands.length) {
        throw new Error("Los comandos personales globales no deben duplicarse en servidores: " + misplacedGlobalCommands.join(", "));
      }
      const missingGuild = [...expectedGuildNames].filter(name => !publishedGuildNames.has(name));
      const unexpectedGuild = [...publishedGuildNames].filter(name => !expectedGuildNames.has(name));
      if (missingGuild.length || unexpectedGuild.length) {
        throw new Error("Verificación incorrecta en el servidor "+guildId+". Faltan: "+missingGuild.join(", ")+"; sobran: "+unexpectedGuild.join(", "));
      }
        synchronizedGuildIds.push(guildId);
      } catch (error) {
        const detail = "Servidor " + guildId + ": " + String(error?.message || error);
        guildSyncFailures.push(detail);
        console.error("[BIXIE][SLASH] No se pudo sincronizar este servidor; se continuará con los demás:", detail);
      }
    }
    if (guildSyncFailures.length) {
      throw new Error("No se pudieron verificar todos los catálogos por servidor. Sincronizados: " +
        synchronizedGuildIds.length + "/" + targetGuildIds.length + ". Errores: " + guildSyncFailures.join(" | "));
    }
    const removedNames = [...new Set(removedRemoteCommands)].filter(Boolean);
    console.log("[BIXIE][SLASH] "+(syncGlobalCommands ? "Verificados "+globalCommands.length+" comandos globales ("+interactionCount+" de interacciones y "+ttsCount+" de TTS) y " : "Sincronización puntual sin cambios al catálogo global; ")+guildCommands.length+" comandos administrativos en "+synchronizedGuildIds.length+"/"+targetGuildIds.length+" servidores. Comandos obsoletos retirados: "+(removedNames.join(", ") || "ninguno")+".");
  } catch (error) {
    console.error("[BIXIE] No se pudieron sincronizar los comandos slash:", error);
  }
}

