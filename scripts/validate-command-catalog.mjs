import fs from "node:fs";
import assert from "node:assert/strict";
import {
  COMMAND_SECTIONS,
  DASHBOARD_ROUTED_COMMANDS,
  CORE_STANDALONE_COMMAND_NAMES,
  PERSONAL_COMMAND_MODULES
} from "../commands/registry.js";
import { localizeSlashCommand } from "../spanishCommands.js";
import { buildDiscordCommandCatalogue } from "../platforms/discord/command-catalogue.js";

const discordRetiredCommands = JSON.parse(fs.readFileSync("platforms/discord/retired-commands.json", "utf8"));
const retiredRoots = new Set(discordRetiredCommands.retiredRoots.map(name => String(name).toLowerCase()));
const personalInteractionRoots = COMMAND_SECTIONS.find(section => section.id === "personal")?.commands.standalone || [];
const coreBaseForFixture = JSON.parse(fs.readFileSync("platforms/discord/command-base.json", "utf8"));
const coreNames = new Set(Object.values(coreBaseForFixture.sections).flat().map(command => String(command.name).toLowerCase()));
const commandSourceFixture = Object.fromEntries(COMMAND_SECTIONS.map(section => {
  if (section.id === "personal") {
    return [section.id, {
      interactions: [...personalInteractionRoots.map(name => ({ name, description: "Fixture interaction description." })), { name: "interactions", description: "Open your personal interactions catalogue." }],
      tts: [{ name: "tts", description: "Fixture TTS description." }]
    }];
  }
  return [section.id, section.commands.standalone
    .filter(name => !coreNames.has(String(name).toLowerCase()))
    .map(name => ({ name, description: "Fixture command description." }))];
}));
commandSourceFixture.community.push({ name: "apply", description: "Retired fixture command." });
commandSourceFixture.tools.push(
  { name: "prefix", description: "Retired fixture command." },
  { name: "counter", description: "Retired fixture command." }
);
const builtDiscordCatalogue = buildDiscordCommandCatalogue(commandSourceFixture);
const builtGlobalNames = builtDiscordCatalogue.globalCommands.map(command => String(command.name || "").toLowerCase());
const builtGuildNames = builtDiscordCatalogue.guildCommands.map(command => String(command.name || "").toLowerCase());
assert.ok(builtDiscordCatalogue.globalCommands.length <= 100 && builtDiscordCatalogue.guildCommands.length <= 100, "Both Discord publication scopes must remain within the platform limit.");
assert.equal(new Set(builtGlobalNames).size, builtGlobalNames.length, "The Discord global catalogue must not contain duplicate names.");
assert.equal(new Set(builtGuildNames).size, builtGuildNames.length, "The Discord server catalogue must not contain duplicate names.");
assert.ok(builtDiscordCatalogue.interactionCommandNames.size > 0 && builtDiscordCatalogue.ttsCount > 0, "Personal interactions and TTS must remain in the global scope.");
assert.ok(builtGlobalNames.includes("interactions") && builtGlobalNames.includes("tts"), "The personal interaction catalogue and TTS entry points must both remain global.");
assert.ok([...builtDiscordCatalogue.interactionCommandNames].every(name => builtGlobalNames.includes(name)), "Personal interactions must remain global.");
assert.ok(builtGuildNames.every(name => !builtDiscordCatalogue.globalCommandNames.has(name)), "Personal global commands must not be duplicated in server scope.");
assert.ok([...CORE_STANDALONE_COMMAND_NAMES].every(name => builtGlobalNames.includes(name) || builtGuildNames.includes(name)), "Every active Discord standalone command must appear in one publication scope.");
assert.ok(discordRetiredCommands.retiredRoots.every(name => !builtGlobalNames.includes(name) && !builtGuildNames.includes(name)), "Retired Discord roots must not reappear in either publication scope.");
const pkg = JSON.parse(fs.readFileSync("package.json", "utf8"));
const discordManifest = JSON.parse(fs.readFileSync("commands/manifest.json", "utf8"));
assert.equal(discordManifest.platform, "discord", "The root command catalogue must remain Discord-owned.");
const discordBaseCatalogue = JSON.parse(fs.readFileSync("platforms/discord/command-base.json", "utf8"));
assert.equal(discordBaseCatalogue.platform, "discord", "The core command definitions must remain Discord-owned.");
assert.equal(discordBaseCatalogue.counts.sections, COMMAND_SECTIONS.length, "The core catalogue must have one group per manifest section.");
assert.equal(discordBaseCatalogue.counts.commands, 24, "The sectioned Discord core catalogue must contain 24 definitions.");
assert.deepEqual(Object.keys(discordBaseCatalogue.sections).sort(), COMMAND_SECTIONS.map(section => section.id).sort(), "The core JSON must use exactly the ten canonical section keys.");
const discordBaseNames = COMMAND_SECTIONS.flatMap(section => {
  const definitions = discordBaseCatalogue.sections[section.id];
  assert.ok(Array.isArray(definitions), "Core definitions for " + section.id + " must be an array.");
  const allowed = new Set(section.commands.standalone.map(name => String(name).toLowerCase()));
  const names = definitions.map(command => String(command.name || "").toLowerCase());
  assert.deepEqual(names.filter(name => !allowed.has(name)), [], "Core commands in " + section.id + " must belong to that manifest section.");
  return names;
});
assert.equal(new Set(discordBaseNames).size, discordBaseNames.length, "The Discord core catalogue must not contain duplicate root commands.");
assert.deepEqual(discordBaseNames.filter(name => !CORE_STANDALONE_COMMAND_NAMES.has(name)), [], "The Discord core JSON must not retain commands outside the canonical active standalone manifest.");
const communityFeatures = fs.readFileSync("communityFeatures.js", "utf8");
const discordCommandRegistration = fs.readFileSync("platforms/discord/command-registration.js", "utf8");
const discordCommandCatalogue = fs.readFileSync("platforms/discord/command-catalogue.js", "utf8");
const discordCommandSources = fs.readFileSync("platforms/discord/command-sources.js", "utf8");
assert.ok(!communityFeatures.includes("registerDiscordCommandCatalogue") && !communityFeatures.includes("registerDashboard") && discordCommandRegistration.includes("export async function registerDiscordCommandCatalogue") && discordCommandRegistration.includes("syncSlashCommandScope"), "Discord command publication must live in its own platform module and be invoked directly by the Discord adapter.");
assert.ok(!discordCommandCatalogue.includes("DISCORD_COMMAND_SOURCES") && discordCommandRegistration.includes("DISCORD_COMMAND_SOURCES") && discordCommandSources.includes("export const DISCORD_COMMAND_SOURCES"), "The pure catalogue builder must receive feature definitions from the Discord registrar and source aggregator.");
for (const featureSource of ["economySlashCommands","birthdaySlashCommands","raceSlashCommands","socialSlashCommands","avatarSlashCommands","serverToolSlashCommands","moderationSlashCommands","interactionSlashCommands","ttsSlashCommands","temporaryVoiceSlashCommands","babelTowerSlashCommands","scheduledRoleSlashCommands","prefixSlashCommands","engagementSlashCommands","multiServerSlashCommands","botProfileSlashCommands","communityAutomationSlashCommands","ticketsSlashCommand"]) {
  assert.ok(discordCommandSources.includes(featureSource), "Discord platform source aggregator must include " + featureSource + ".");
for (const section of COMMAND_SECTIONS) {
  assert.ok(discordCommandSources.includes(section.id + ": Object.freeze("), "Discord feature sources must be grouped under section " + section.id + ".");
}
assert.ok(discordCommandSources.includes('byName(multiServerSlashCommands, roleCommands)') && discordCommandSources.includes('byName(multiServerSlashCommands, communityMemberCommands)'), "Multi-server commands must be split between Roles and Community.");
assert.ok(discordCommandSources.includes('byName(serverToolSlashCommands, serverInfoCommands)'), "Server information must be grouped under Server, separately from utility tools.");
}
assert.ok(discordCommandRegistration.includes("buildDiscordCommandCatalogue(DISCORD_COMMAND_SOURCES)") && discordCommandCatalogue.includes("export function buildDiscordCommandCatalogue"), "REST registration must consume a separately built Discord command catalogue using the Discord-owned sources.");
assert.ok(discordRetiredCommands.platform === "discord" && discordRetiredCommands.retiredRoots.length === 57, "Retired Discord roots must be maintained in a dedicated platform-owned list.");
assert.ok(discordBaseNames.every(name => !discordRetiredCommands.retiredRoots.includes(name)), "Retired command definitions must not remain in the active base catalogue.");
for (const legacySource of ["economySlashCommands","birthdaySlashCommands","avatarSlashCommands","moderationSlashCommands","purgeSlashCommands","interactionSlashCommands","ttsSlashCommands","temporaryVoiceSlashCommands","ticketsSlashCommand","botProfileSlashCommands"]) {
  assert.ok(!communityFeatures.includes(legacySource), "Community feature code must not aggregate Discord command sources: " + legacySource);
}
assert.ok(!discordCommandRegistration.includes("platforms/matador") && !discordCommandRegistration.includes("MATADOR_") && !discordCommandCatalogue.includes("platforms/matador") && !discordCommandCatalogue.includes("MATADOR_"), "Discord registration and composition must not depend on Matador command sources or identifiers.");
const requiredSections = ["community","security","roles","xp","tickets","server","tools","economy","social","personal"];
assert.deepEqual(COMMAND_SECTIONS.map(section => section.id), requiredSections, "El manifiesto debe conservar el orden de secciones definido.");
const dashboardCategories = ["community","security","roles","experience","tickets","server","tools","economy"];
assert.ok(CORE_STANDALONE_COMMAND_NAMES.has("dashboard"), "El panel principal /dashboard debe permanecer independiente.");
const dashboardCommandRouter = communityFeatures.slice(
  communityFeatures.indexOf("const DASHBOARD_ROUTED_COMMANDS = new Set(["),
  communityFeatures.indexOf("// Identifica entradas de paneles", communityFeatures.indexOf("const DASHBOARD_ROUTED_COMMANDS = new Set(["))
);
assert.ok(dashboardCommandRouter.includes('"dashboard"') &&
  communityFeatures.includes("DASHBOARD_ROUTED_COMMANDS.has(commandName)") &&
  communityFeatures.includes("export async function handleDashboardInteraction"),
  "El comando /dashboard debe estar conectado al controlador del panel principal.");
for (const command of dashboardCategories) {
  assert.ok(DASHBOARD_ROUTED_COMMANDS.has(command), "El catálogo debe incluir la ruta de categoría /" + command + ".");
  assert.ok(CORE_STANDALONE_COMMAND_NAMES.has(command), "La categoría /" + command + " debe ser un comando Slash independiente.");
}
for (const command of ["setwelcome","setbye","setboost","setgoodbye","welcome-settings","goodbye-settings","private-welcome-settings","boost-settings","logs-settings","roles-settings","reaction-roles","activity-roles","tag-roles","self-roles","security-settings","captcha-settings","honeypot-settings","automod-settings","moderation-settings","levels-settings","community-settings","giveaway-settings","tools-settings","tickets-settings","server-settings","economy-settings","revival-settings","bump-settings","apply","alliances","automation","security-config","verification","tag-role","interactionrole","automod","counter","counting","autoreact","prefix","economy-dashboard","market","configure","set"]) {
  assert.ok(!CORE_STANDALONE_COMMAND_NAMES.has(command), "El comando/atajo antiguo /" + command + " no debe publicarse.");
}
for (const command of ["help","embed","report","rankup","work","shop","avatar","giveaway","automessage","tickets","bump-reminder","botprofile","tools","economy","auction","babel","birthday","invites","mod","purge","purgeall","role-template","emoji","voice-rooms","role-schedule"]) {
  assert.ok(CORE_STANDALONE_COMMAND_NAMES.has(command), "Debe conservarse el comando activo " + command);
}
assert.ok(!CORE_STANDALONE_COMMAND_NAMES.has("set") && !DASHBOARD_ROUTED_COMMANDS.has("set"), "El comando retirado /set no debe figurar en los catálogos activos.");
assert.ok(!CORE_STANDALONE_COMMAND_NAMES.has("emoji-delete"), "La eliminación debe vivir dentro de /emoji, no como comando independiente.");
assert.ok(!CORE_STANDALONE_COMMAND_NAMES.has("emoji-library") && !CORE_STANDALONE_COMMAND_NAMES.has("emojis"), "Los comandos antiguos de la biblioteca deben estar retirados.");
const temporaryVoiceSection = COMMAND_SECTIONS.find(section => section.id === "server");
const communitySection = COMMAND_SECTIONS.find(section => section.id === "community");
const rolesSection = COMMAND_SECTIONS.find(section => section.id === "roles");
assert.ok(CORE_STANDALONE_COMMAND_NAMES.has("babel"), "La Torre de Babel debe ser un comando independiente.");
assert.ok(communitySection?.controllers.includes("babelTowerFeatures.js"), "La Torre de Babel debe estar vinculada a Comunidad.");
assert.ok(CORE_STANDALONE_COMMAND_NAMES.has("role-schedule"), "La programación de roles debe estar disponible como comando independiente.");
assert.ok(rolesSection?.controllers.includes("scheduledRoleFeatures.js"), "El planificador de roles debe estar vinculado a Roles.");
assert.ok(CORE_STANDALONE_COMMAND_NAMES.has("voice-rooms"), "El dashboard de salas temporales debe ser un comando independiente.");
assert.ok(temporaryVoiceSection?.controllers.includes("temporaryVoiceFeatures.js"), "El módulo de salas temporales debe estar vinculado a la sección Servidor.");
const serverSetup = fs.readFileSync("bixieServerSetup.js", "utf8");
assert.ok(!serverSetup.includes("handleBixieServerSetupSlash") && !serverSetup.includes('setName("bixie-setup")') && serverSetup.includes("BIXIE-SETUP:"), "La configuración automática no debe exponer el comando retirado y debe conservar los marcadores del panel de estado.");
assert.ok(serverSetup.includes("async function setupOfficialBixieServer") && serverSetup.includes("DEFAULT_HOME_GUILD_ID"), "La lógica interna del servidor oficial debe conservar su límite de servidor.");
assert.ok(!CORE_STANDALONE_COMMAND_NAMES.has("bixie-setup"), "El comando de configuración automática del servidor debe permanecer retirado.");
const temporaryVoiceModule = fs.readFileSync("temporaryVoiceFeatures.js", "utf8");
assert.ok(temporaryVoiceModule.includes("handleTemporaryVoiceStateUpdate") && temporaryVoiceModule.includes("temporaryVoiceSlashCommands"), "El módulo debe exponer los controladores y el comando Slash.");
const moderationFeatures = fs.readFileSync("moderationFeatures.js", "utf8");
const modBuilderStart = moderationFeatures.indexOf("const cmd=new SlashCommandBuilder().setName(" + String.fromCharCode(34) + "mod" + String.fromCharCode(34) + ")");
const modBuilderEnd = moderationFeatures.indexOf("const reportCommand", modBuilderStart);
const modBuilder = moderationFeatures.slice(modBuilderStart, modBuilderEnd);
assert.ok(!modBuilder.includes('setName("purge")') && !modBuilder.includes('setName("purgeall")'), "/mod no debe volver a publicar /purge ni /purgeall como subcomandos duplicados.");
assert.ok(moderationFeatures.includes("export const purgeSlashCommands"), "/purge y /purgeall deben seguir disponibles como comandos independientes.");
const emojiManager = fs.readFileSync("serverToolsFeatures.js", "utf8");
assert.ok(emojiManager.includes('label:"Eliminar emojis",value:"delete"') && emojiManager.includes("bixie_emoji_delete_modal:"), "La eliminación debe estar integrada en el menú /emoji.");
assert.ok(!emojiManager.includes('setName("emoji-delete")'), "No debe publicarse /emoji-delete.");
assert.ok(CORE_STANDALONE_COMMAND_NAMES.has("birthday"), "Birthday must remain a standalone command.");
assert.ok(COMMAND_SECTIONS.find(section => section.id === "community")?.controllers.includes("birthdayFeatures.js"), "Birthday feature controller must be in the community manifest.");
assert.ok(PERSONAL_COMMAND_MODULES.includes("tts") && PERSONAL_COMMAND_MODULES.includes("interactions"), "Las funciones personales deben seguir registradas.");
for (const command of CORE_STANDALONE_COMMAND_NAMES) {
  const localized=localizeSlashCommand({name:command,description:"Descripción provisional"});
  assert.ok(localized.description && localized.description.length<=100, "El comando /"+command+" debe tener una descripción válida.");
  assert.ok(!/Consulta esta función del servidor|Abre las opciones para/.test(localized.description), "El comando /"+command+" no debe recurrir a una descripción genérica.");
}
const birthdayDescription=localizeSlashCommand({
  name:"birthday",description:"Descripción provisional",
  options:[{type:1,name:"set",description:"Subcomando provisional",options:[{type:3,name:"date",description:"Opción provisional"}]}]
});
assert.match(birthdayDescription.description,/cumpleaños/i,"/birthday debe explicar su función.");
assert.match(birthdayDescription.options[0].description,/fecha de cumpleaños/i,"/birthday set debe explicar qué registra.");
assert.match(birthdayDescription.options[0].options[0].description,/fecha de nacimiento/i,"El campo de fecha de cumpleaños debe explicar su uso.");
for(const command of ["avatar","channel-template","role-template","emoji"]){
  const localized=localizeSlashCommand({name:command,description:"Descripción provisional"});
  assert.ok(localized.description.length>20&&!/Descripción provisional|Consulta esta función/.test(localized.description), "/"+command+" debe tener una descripción específica.");
}
for (const section of COMMAND_SECTIONS) {
  assert.ok(section.title && section.description, "Cada sección debe incluir información legible.");
  assert.ok(section.controllers.length > 0, "Cada sección debe tener al menos un controlador.");
  for (const controller of section.controllers) assert.ok(fs.existsSync(controller), "No existe el controlador " + controller);
}
assert.ok(fs.existsSync("web/portal.js") && fs.existsSync("web/public/index.html"), "El portal debe estar aislado dentro de web/.");
assert.ok(!fs.existsSync("webPortal.js") && !fs.existsSync("public"), "No deben quedar las ubicaciones antiguas del portal.");
assert.match(pkg.version, /^\d+\.\d+\.\d+$/, "La versión actual debe seguir el formato semántico de tres partes.");
const router = fs.readFileSync("platforms/discord/index.js", "utf8");
const prefixConfig = fs.readFileSync("prefixConfig.js", "utf8");
assert.ok(router.includes("function resolveBixiePrefix(message)"), "Debe existir el resolver de prefijos de Bixie.");
assert.ok(router.includes('raw.match(/^(?:bixie|bix)(?:\\s+|$)/i)'), "Debe aceptar «bix» y «bixie» con límite de palabra.");
assert.ok(router.includes('const prefixAlias = ["b;", "b!"].find(alias => raw.startsWith(alias));'), "Debe aceptar b; y b! como prefijos directos.");
assert.ok(router.includes('const configured = message.guild ? getGuildPrefix(message.guild.id) : "b;"'), "Los mensajes directos deben usar b; por defecto.");
assert.ok(!router.includes('raw.startsWith("m;")'), "No debe quedar m; como prefijo alternativo.");
assert.ok(!router.includes('raw.match(/^(?:bixie|bix|molly)'), "No debe conservarse la invocación textual anterior.");
assert.ok(prefixConfig.includes('const DEFAULT_PREFIX = "b;"') && prefixConfig.includes("entry.prefix = DEFAULT_PREFIX"), "El prefijo predeterminado debe ser b; y migrar la configuración antigua.");
assert.ok(prefixConfig.includes('requested.toLowerCase() === "m;"'), "No debe permitirse volver a configurar m; como prefijo.");
assert.ok(router.indexOf("const literal = raw.match") < router.indexOf("const configured = message.guild ? getGuildPrefix"), "Los alias Bixie deben tener prioridad sobre prefijos configurados que pueden solaparse.");
assert.ok(router.includes('"afk", "back", "backafk", "volver"'), "AFK y volver deben excluirse del botón automático Salir.");
assert.ok(router.includes('"interactions", "interaction", "interacciones"'), "Las estadísticas de interacción deben excluirse del botón automático Salir.");
console.log("Catálogo JSON, controladores de sección y aislamiento del portal web validados para Bixie " + pkg.version);
