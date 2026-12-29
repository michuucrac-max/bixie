/**
 * Discord application-command catalogue registration.
 *
 * This module owns only Discord Slash publication, scopes and remote
 * reconciliation. Matador has a separate native catalogue and registrar.
 */
import { PermissionFlagsBits, REST, Routes } from "discord.js";
import { CORE_STANDALONE_COMMAND_NAMES } from "../../commands/registry.js";
import { localizeSlashCommand } from "../../spanishCommands.js";
import fs from "node:fs";
import { fileURLToPath } from "node:url";

const DISCORD_COMMAND_BASE_PATH = fileURLToPath(new URL("./command-base.json", import.meta.url));
const DISCORD_COMMAND_BASE_DOCUMENT = JSON.parse(fs.readFileSync(DISCORD_COMMAND_BASE_PATH, "utf8"));
if (DISCORD_COMMAND_BASE_DOCUMENT?.schemaVersion !== 1 ||
    DISCORD_COMMAND_BASE_DOCUMENT?.platform !== "discord" ||
    !Array.isArray(DISCORD_COMMAND_BASE_DOCUMENT.commands)) {
  throw new Error("[BIXIE][DISCORD][COMMANDS] The core Discord command catalogue is invalid.");
}
const DISCORD_CORE_COMMANDS = DISCORD_COMMAND_BASE_DOCUMENT.commands;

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
        else if (optionalOptionSeen) issues.push("/" + commandName + " " + path + "[" + index + "] (" + option.name + ")");
      }
      if (Array.isArray(option.options)) {
        inspectOptions(commandName, option.options, path + "[" + index + "].options");
      }
    }
  };
  for (const command of commands || []) {
    if (Array.isArray(command.options)) inspectOptions(String(command.name || "comando"), command.options, "options");
  }
  return issues;
}

export async function registerDiscordCommandCatalogue(client, options = {}, sources = {}) {
  const {
    standaloneSettingSlashCommands = [], avatarSlashCommands = [], ticketsSlashCommand = null,
    birthdaySlashCommands = [], prefixSlashCommands = [], economySlashCommands = [], raceSlashCommands = [],
    serverToolSlashCommands = [], moderationSlashCommands = [], purgeSlashCommands = [],
    temporaryVoiceSlashCommands = [], babelTowerSlashCommands = [], scheduledRoleSlashCommands = [],
    interactionSlashCommands = [], engagementSlashCommands = [], automationSlashCommands = [],
    multiServerSlashCommands = [], communityAutomationSlashCommands = [], socialSlashCommands = [],
    ttsSlashCommands = []
  } = sources;
  // El arranque sincroniza todos los servidores y el catálogo global. Cuando Bixie
  // entra en un servidor nuevo, solo se publica allí el catálogo administrativo.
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
    const commands = DISCORD_CORE_COMMANDS;
    // Solo los comandos de acciones sociales se publican globalmente.
    // Todos los comandos administrativos, de comunidad y configuración quedan por servidor.
    const allCommands = [...commands, ...standaloneSettingSlashCommands, ...avatarSlashCommands, { name: "community-test", description: "Envía una vista previa de un evento de comunidad.", default_member_permissions: "32", options: [{ type: 3, name: "event", description: "Evento que quieres probar.", required: true, choices: [{name:"Bienvenida",value:"welcome"},{name:"Despedida",value:"goodbye"},{name:"Boost",value:"boost"},{name:"Bienvenida privada",value:"welcomeDm"},{name:"Registros",value:"logs"}] }] }, ticketsSlashCommand, ...birthdaySlashCommands, ...prefixSlashCommands, ...economySlashCommands, ...raceSlashCommands, ...serverToolSlashCommands, ...moderationSlashCommands, ...purgeSlashCommands, ...temporaryVoiceSlashCommands, ...babelTowerSlashCommands, ...scheduledRoleSlashCommands, ...interactionSlashCommands, ...engagementSlashCommands, ...automationSlashCommands, ...multiServerSlashCommands, ...communityAutomationSlashCommands, ...socialSlashCommands, ...botProfileSlashCommands];
    // Acceeres directos de uso frecuente: no deben convertirse en subcomandos de /configure ni retirarse del catálogo.
    // TTS se publica por separado como comando global desde ttsSlashCommands.
    const coreStandaloneCommandNames = new Set(CORE_STANDALONE_COMMAND_NAMES);
    const retiredCommands = new Set([
      "configure","set","market","prefix","counter","counting","autoreact","automessage-panel",
      "configurar","setgoodbye","setwelcome","setbye","setboost","recordatorio","imageurl","tagrole",
      "community-setup","bixie-setup","serverstatus","community-test","role","alliances","apply","automation",
      "economy-dashboard","security-config","tag-role","interactionrole","verification","automod","mod-panel",
      "setwelcome","setbye","setboost","welcome-settings","goodbye-settings","private-welcome-settings",
      "boost-settings","logs-settings","roles-settings","reaction-roles","activity-roles","tag-roles",
      "self-roles","security-settings","captcha-settings","honeypot-settings","automod-settings",
      "moderation-settings","levels-settings","community-settings","giveaway-settings","tools-settings",
      "tickets-settings","server-settings","economy-settings","revival-settings","bump-settings",
      "welcome","goodbye","community-test","setgoodbye","community-setup","serverstatus"
    ]);
    // Los módulos funcionales se agregan después del catálogo histórico y, por tanto,
    // su definición es la canónica cuando un nombre aparece más de una vez.
    const commandByName = new Map();
    for (const rawCommand of allCommands) {
      const command = localizeSlashCommand(rawCommand);
      const name = String(command?.name || "").toLowerCase();
      // El manifiesto JSON es la lista blanca canónica. Un módulo antiguo no puede
      // volver a publicar una raíz solo porque su definición siga en el código.
      if (name && coreStandaloneCommandNames.has(name) && !retiredCommands.has(name)) {
        commandByName.set(name, command);
      }
    }
    // Restore the complete personal interaction catalog after the legacy retirement filter.
    for (const rawCommand of [...interactionSlashCommands]) {
      const command = localizeSlashCommand(rawCommand);
      const name = String(command?.name || "").toLowerCase();
      if (name) commandByName.set(name, command);
    }
    // Las entradas del dashboard usan nombres de categoría; las acciones reales siguen en sus comandos específicos.
    const communityCommand = commandByName.get("community");
    if (communityCommand) {
      commandByName.set("community", {
        ...communityCommand,
        default_member_permissions: String(PermissionFlagsBits.ManageGuild | PermissionFlagsBits.ManageMessages | PermissionFlagsBits.ManageRoles | PermissionFlagsBits.ModerateMembers),
        options: [
          ...(Array.isArray(communityCommand.options) ? communityCommand.options.filter(option => option.name !== "test" && option.name !== "apply") : []),
          {
            type: 1, name: "test", description: "Envía una vista previa del evento que elijas.",
            options: [{
              type: 3, name: "event", description: "Evento que quieres probar.", required: true,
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
    const missingStandaloneDefinitions = [...coreStandaloneCommandNames].filter(name => !commandByName.has(name));
    if (missingStandaloneDefinitions.length) {
      throw new Error("[BIXIE][SLASH] Hay comandos marcados como independientes sin definición Slash: " + missingStandaloneDefinitions.join(", "));
    }
    const activeCommands = [...commandByName.values()];
    const activeNames = activeCommands.map(command => String(command.name).toLowerCase());
    const duplicateCommandNames = [...new Set(activeNames.filter((name,index)=>activeNames.indexOf(name)!==index))];
    if (duplicateCommandNames.length) throw new Error("No se pudo depurar el catálogo Slash: "+duplicateCommandNames.join(", "));

    // TTS y las interacciones son comandos personales globales; se mantienen también sus variantes con prefijo.
    const personalGlobalCommands = [...interactionSlashCommands, ...ttsSlashCommands];
    const globalCommandNames = new Set(personalGlobalCommands.map(command => String(command.name).toLowerCase()));
    // Discord admite como máximo 100 comandos globales y 100 por servidor.
    // Solo se publican comandos de servidor; el catálogo global personal se limpia.
    const personalCommandCatalog = [...personalGlobalCommands]
      .map(command => localizeSlashCommand(command));
    const personalNames = personalCommandCatalog.map(command => String(command.name || "").toLowerCase());
    const missingPersonalDefinitions = [...globalCommandNames].filter(name => !personalNames.includes(name));
    if (missingPersonalDefinitions.length) {
      throw new Error("Faltan definiciones del catálogo personal global: " + missingPersonalDefinitions.join(", "));
    }
    const duplicatePersonalNames = [...new Set(personalNames.filter((name, index) => personalNames.indexOf(name) !== index))];
    if (duplicatePersonalNames.length) {
      throw new Error("Hay comandos personales globales duplicados: " + duplicatePersonalNames.join(", "));
    }
    // Los nombres de comandos y subcomandos quedan en inglés; descripciones y campos visibles se localizan al español.
    const interactionCommandNames = new Set(
      interactionSlashCommands.map(command => String(command.name || "").toLowerCase())
    );
    // Las interacciones son globales y admiten instalación en servidores o por usuarios.
    // Se limitan a servidores y MD privados para mantener respuestas compatibles con el módulo.
    // TTS sigue siendo global, pero solo está disponible cuando Bixie se instala en un servidor.
    const globalCommands = personalCommandCatalog.map(command => {
      const isInteraction = interactionCommandNames.has(String(command.name || "").toLowerCase());
      return {
        ...command,
        default_member_permissions: null,
        integration_types: isInteraction ? [0, 1] : [0],
        contexts: isInteraction ? [0, 1, 2] : [0]
      };
    });
    const guildCommands = activeCommands
      .filter(command => !globalCommandNames.has(String(command.name).toLowerCase()))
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
      throw new Error("El catálogo personal supera el límite global de Discord: "+globalCommands.length+"/100.");
    }
    const removedRemoteCommands = [];
    if (syncGlobalCommands) {
      const globalRoute = Routes.applicationCommands(client.user.id);
      const globalSync = await syncSlashCommandScope(rest, globalRoute, globalCommands, "el registro global");
      const publishedGlobal = globalSync.published;
      removedRemoteCommands.push(...globalSync.removed);
      const expectedGlobalNames = new Set(globalCommands.map(command => command.name));
      const publishedGlobalNames = new Set(publishedGlobal.map(command => command.name));
      const requiredInteractionNames = new Set(interactionSlashCommands.map(command => String(command.name).toLowerCase()));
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

    if (guildCommands.length > 100) {
      throw new Error("Los comandos personales globales quedaron publicados y verificados, pero el catálogo administrativo supera el límite por servidor de Discord: "+guildCommands.length+"/100. Se requiere depurar el catálogo administrativo antes de sincronizarlo.");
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
      const removedDuplicateCommands = ["setwelcome","setbye","setboost","setgoodbye","community-test","apply","alliances","automation","security-config","verification","tag-role","interactionrole","automod","counter","counting","autoreact","prefix","economy-dashboard","market","configure","set","welcome-settings","goodbye-settings","private-welcome-settings","boost-settings","logs-settings","reaction-roles","activity-roles","tag-roles","self-roles","security-settings","captcha-settings","honeypot-settings","automod-settings","moderation-settings","levels-settings","community-settings","giveaway-settings","tools-settings","tickets-settings","server-settings","economy-settings","revival-settings","bump-settings","bixie-setup"];
      const stillPublishedDuplicates = removedDuplicateCommands.filter(name =>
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
    console.log("[BIXIE][SLASH] "+(syncGlobalCommands ? "Verificados "+globalCommands.length+" comandos globales ("+interactionSlashCommands.length+" de interacciones y "+ttsSlashCommands.length+" de TTS) y " : "Sincronización puntual sin cambios al catálogo global; ")+guildCommands.length+" comandos administrativos en "+synchronizedGuildIds.length+"/"+targetGuildIds.length+" servidores. Comandos obsoletos retirados: "+(removedNames.join(", ") || "ninguno")+".");
  } catch (error) {
    console.error("[BIXIE] No se pudieron sincronizar los comandos slash:", error);
  }
}

