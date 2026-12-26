import {
  ChannelType,
  EmbedBuilder,
  PermissionFlagsBits,
  SlashCommandBuilder
} from "discord.js";
import { BIXIE_COLORS } from "./bixiePresentation.js";
import { getBixieDeveloperIds, isBixieDeveloper } from "./bixieDevelopers.js";

const DEFAULT_HOME_GUILD_ID = "1578155596480249927";
const BOT_TEXT_PERMS = [
  PermissionFlagsBits.ViewChannel,
  PermissionFlagsBits.SendMessages,
  PermissionFlagsBits.ReadMessageHistory,
  PermissionFlagsBits.EmbedLinks,
  PermissionFlagsBits.AttachFiles
];
const STAFF_TEXT_PERMS = [
  PermissionFlagsBits.ViewChannel,
  PermissionFlagsBits.SendMessages,
  PermissionFlagsBits.ReadMessageHistory,
  PermissionFlagsBits.EmbedLinks
];

export const BIXIE_SERVER_SETUP_PLAN = Object.freeze({
  roles: [
    { key: "developer", name: "🧪│𝐃𝐞𝐬𝐚𝐫𝐫𝐨𝐥𝐥𝐚𝐝𝐨𝐫", color: 0x9B87E8, hoist: true, permissions: [
      PermissionFlagsBits.ManageGuild, PermissionFlagsBits.ManageChannels, PermissionFlagsBits.ManageRoles,
      PermissionFlagsBits.ManageMessages, PermissionFlagsBits.ViewAuditLog, PermissionFlagsBits.ModerateMembers,
      PermissionFlagsBits.ManageWebhooks
    ] },
    { key: "administrator", name: "🛡️│𝐀𝐝𝐦𝐢𝐧𝐢𝐬𝐭𝐫𝐚𝐝𝐨𝐫", color: 0xE58A9B, hoist: true, permissions: [PermissionFlagsBits.Administrator] },
    { key: "moderator", name: "🔨│𝐌𝐨𝐝𝐞𝐫𝐚𝐝𝐨𝐫", color: 0x6E9DE0, hoist: true, permissions: [
      PermissionFlagsBits.ManageMessages, PermissionFlagsBits.ModerateMembers, PermissionFlagsBits.KickMembers,
      PermissionFlagsBits.BanMembers, PermissionFlagsBits.ViewAuditLog, PermissionFlagsBits.ManageThreads
    ] },
    { key: "support", name: "🎫│𝐒𝐨𝐩𝐨𝐫𝐭𝐞", color: 0x69B7A4, hoist: true, permissions: [] },
    { key: "verified", name: "✅│𝐕𝐞𝐫𝐢𝐟𝐢𝐜𝐚𝐝𝐨", color: 0x75B995, hoist: false, permissions: [] },
    { key: "member", name: "🌸│𝐌𝐢𝐞𝐦𝐛𝐫𝐨", color: 0xB99BE8, hoist: false, permissions: [] },
    { key: "contributor", name: "🌟│𝐂𝐨𝐥𝐚𝐛𝐨𝐫𝐚𝐝𝐨𝐫", color: 0xE4B77C, hoist: false, permissions: [] }
  ],
  categories: [
    {
      key: "start", name: "📌│𝐄𝐌𝐏𝐈𝐄𝐙𝐀-𝐀𝐐𝐔Í", access: "public",
      channels: [
        { key: "welcome", name: "👋│𝐁𝐢𝐞𝐧𝐯𝐞𝐧𝐢𝐝𝐚", access: "read-only", panel: "welcome" },
        { key: "rules", name: "📜│𝐑𝐞𝐠𝐥𝐚𝐬", access: "read-only", panel: "rules" },
        { key: "announcements", name: "📢│𝐀𝐧𝐮𝐧𝐜𝐢𝐨𝐬", access: "read-only", panel: "announcements" },
        { key: "guide", name: "🧭│𝐄𝐦𝐩𝐢𝐞𝐳𝐚-𝐀𝐪𝐮í", access: "read-only", panel: "guide" },
        { key: "verification", name: "✅│𝐕𝐞𝐫𝐢𝐟𝐢𝐜𝐚𝐜𝐢ó𝐧", access: "public", panel: "verification" }
      ]
    },
    {
      key: "bixie", name: "🤖│𝐁𝐈𝐗𝐈𝐄", access: "public",
      channels: [
        { key: "commands", name: "📚│𝐂𝐨𝐦𝐚𝐧𝐝𝐨𝐬", access: "read-only", panel: "commands" },
        { key: "help", name: "🆘│𝐀𝐲𝐮𝐝𝐚", access: "public", panel: "help" },
        { key: "updates", name: "📰│𝐍𝐨𝐯𝐞𝐝𝐚𝐝𝐞𝐬", access: "read-only", panel: "updates" },
        { key: "status", name: "📡│𝐄𝐬𝐭𝐚𝐝𝐨-𝐝𝐞-𝐁𝐢𝐱𝐢𝐞", access: "read-only", panel: "status" },
        { key: "create-channel", name: "🛠️│𝑪𝒓𝒆𝒂𝒓-𝑪𝒂𝒏𝒂𝒍", access: "public", panel: "create-channel" },
        { key: "choose-roles", name: "🎭│𝐄𝐥𝐢𝐠𝐞-𝐓𝐮𝐬-𝐑𝐨𝐥𝐞𝐬", access: "public", panel: "roles" }
      ]
    },
    {
      key: "community", name: "💬│𝐂𝐎𝐌𝐔𝐍𝐈𝐃𝐀𝐃", access: "public",
      channels: [
        { key: "general", name: "💬│𝐂𝐡𝐚𝐭-𝐆𝐞𝐧𝐞𝐫𝐚𝐥", access: "public" },
        { key: "introductions", name: "🌷│𝐏𝐫𝐞𝐬𝐞𝐧𝐭𝐚𝐜𝐢𝐨𝐧𝐞𝐬", access: "public", panel: "introductions" },
        { key: "media", name: "🎨│𝐌𝐞𝐝𝐢𝐚", access: "public" },
        { key: "events", name: "🎉│𝐄𝐯𝐞𝐧𝐭𝐨𝐬", access: "public" },
        { key: "suggestions", name: "💡│𝐒𝐮𝐠𝐞𝐫𝐞𝐧𝐜𝐢𝐚𝐬", access: "public", panel: "suggestions" },
        { key: "babel", name: "🗼│𝐓𝐨𝐫𝐫𝐞-𝐃𝐞-𝐁𝐚𝐛𝐞𝐥", access: "public", panel: "babel" }
      ]
    },
    {
      key: "support", name: "🎫│𝐒𝐎𝐏𝐎𝐑𝐓𝐄", access: "public",
      channels: [
        { key: "tickets", name: "🎫│𝐂𝐫𝐞𝐚𝐫-𝐓𝐢𝐜𝐤𝐞𝐭", access: "public", panel: "tickets" },
        { key: "report", name: "🐛│𝐑𝐞𝐩𝐨𝐫𝐭𝐚𝐫-𝐄𝐫𝐫𝐨𝐫", access: "public", panel: "report" }
      ]
    },
    {
      key: "security", name: "🔐│𝐒𝐄𝐆𝐔𝐑𝐈𝐃𝐀𝐃", access: "private-mod",
      channels: [
        { key: "security-alerts", name: "🚨│𝐀𝐥𝐞𝐫𝐭𝐚𝐬-𝐒𝐞𝐠𝐮𝐫𝐢𝐝𝐚𝐝", access: "private-mod", panel: "security" },
        { key: "mod-log", name: "📋│𝐑𝐞𝐠𝐢𝐬𝐭𝐫𝐨𝐬-𝐌𝐨𝐝𝐞𝐫𝐚𝐜𝐢ó𝐧", access: "private-mod" },
        { key: "reports-log", name: "📨│𝐑𝐞𝐩𝐨𝐫𝐭𝐞𝐬", access: "private-mod" }
      ]
    },
    {
      key: "staff", name: "🔒│𝐄𝐐𝐔𝐈𝐏𝐎", access: "private-staff",
      channels: [
        { key: "staff-chat", name: "💬│𝐂𝐡𝐚𝐭-𝐒𝐭𝐚𝐟𝐟", access: "private-staff" },
        { key: "staff-planning", name: "🗓️│𝐏𝐥𝐚𝐧𝐢𝐟𝐢𝐜𝐚𝐜𝐢ó𝐧", access: "private-staff" },
        { key: "dev-lab", name: "🧰│𝐃𝐞𝐯-𝐋𝐚𝐛", access: "private-dev" }
      ]
    },
    {
      key: "voice", name: "🎙️│𝐕𝐎𝐙", access: "public",
      channels: [
        { key: "voice-general", name: "🔊│𝐕𝐨𝐳-𝐆𝐞𝐧𝐞𝐫𝐚𝐥", access: "voice" },
        { key: "voice-support", name: "🎧│𝐕𝐨𝐳-𝐒𝐨𝐩𝐨𝐫𝐭𝐞", access: "voice" }
      ]
    }
  ]
});

export const bixieServerSetupSlashCommand = new SlashCommandBuilder()
  .setName("bixie-setup")
  .setDescription("Prepara la estructura oficial de canales, roles, paneles y filtros de Bixie.")
  .toJSON();

function permissionOverwrites(guild, roles, mode) {
  const everyone = { id: guild.id, allow: [], deny: [] };
  const bot = {
    id: guild.client.user.id,
    allow: [
      PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages,
      PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.EmbedLinks,
      PermissionFlagsBits.AttachFiles, PermissionFlagsBits.ManageMessages
    ],
    deny: []
  };
  const allowRole = (role, permissions) => role?.id ? { id: role.id, allow: permissions, deny: [] } : null;
  const staff = [
    allowRole(roles.developer, STAFF_TEXT_PERMS),
    allowRole(roles.administrator, STAFF_TEXT_PERMS),
    allowRole(roles.moderator, STAFF_TEXT_PERMS)
  ].filter(Boolean);

  if (mode === "private-staff" || mode === "private-dev" || mode === "private-mod") {
    everyone.deny = [PermissionFlagsBits.ViewChannel];
    const visible = mode === "private-dev"
      ? [roles.developer, roles.administrator]
      : mode === "private-mod"
        ? [roles.developer, roles.administrator, roles.moderator]
        : [roles.developer, roles.administrator, roles.moderator, roles.support];
    return [
      everyone,
      ...visible.filter(Boolean).map(role => allowRole(role, STAFF_TEXT_PERMS)),
      bot
    ];
  }
  if (mode === "read-only") {
    everyone.allow = [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ReadMessageHistory];
    everyone.deny = [PermissionFlagsBits.SendMessages, PermissionFlagsBits.SendMessagesInThreads, PermissionFlagsBits.CreatePublicThreads];
    return [everyone, ...staff, bot];
  }
  if (mode === "voice") {
    everyone.allow = [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.Connect, PermissionFlagsBits.Speak];
    return [everyone, ...staff, bot];
  }
  everyone.allow = [
    PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages,
    PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.AddReactions,
    PermissionFlagsBits.AttachFiles
  ];
  return [everyone, ...staff, bot];
}

async function ensureRole(guild, definition, existing, results) {
  let role = existing.find(item => item.name === definition.name);
  if (role) {
    results.reusedRoles++;
    return role;
  }
  role = await guild.roles.create({
    name: definition.name,
    color: definition.color,
    hoist: definition.hoist,
    mentionable: false,
    permissions: definition.permissions,
    reason: "Bixie · preparar estructura oficial"
  });
  existing.push(role);
  results.createdRoles++;
  return role;
}

async function ensureCategory(guild, definition, roles, results) {
  let category = guild.channels.cache.find(item =>
    item.type === ChannelType.GuildCategory && item.name === definition.name
  );
  const overwrites = permissionOverwrites(guild, roles, definition.access);
  if (category) {
    results.reusedCategories++;
    await category.permissionOverwrites.set(overwrites, "Bixie · actualizar permisos de categoría oficial").catch(error => {
      results.warnings.push("No se pudieron actualizar permisos de " + definition.name + ": " + String(error.message || "error").slice(0, 120));
    });
    return category;
  }
  category = await guild.channels.create({
    name: definition.name,
    type: ChannelType.GuildCategory,
    permissionOverwrites: overwrites,
    reason: "Bixie · preparar estructura oficial"
  });
  results.createdCategories++;
  return category;
}

async function ensureChannel(guild, category, definition, roles, results) {
  const type = definition.access === "voice" ? ChannelType.GuildVoice : ChannelType.GuildText;
  let channel = guild.channels.cache.find(item => item.name === definition.name && item.type === type);
  const overwrites = permissionOverwrites(guild, roles, definition.access);
  if (channel) {
    results.reusedChannels++;
    if (channel.parentId !== category.id) {
      results.warnings.push("Se conservó " + definition.name + " en su categoría actual para no mover un canal existente.");
    }
    if (type === ChannelType.GuildText && (!channel.topic || !channel.topic.includes("[BIXIE-SETUP:"))) {
      await channel.setTopic("Canal oficial de Bixie · " + definition.key + " · [BIXIE-SETUP:" + definition.key + "]").catch(error => {
        results.warnings.push("No se pudo actualizar el tema de " + definition.name + ": " + String(error.message || "error").slice(0, 120));
      });
    }
    await channel.permissionOverwrites.set(overwrites, "Bixie · actualizar permisos de canal oficial").catch(error => {
      results.warnings.push("No se pudieron actualizar permisos de " + definition.name + ": " + String(error.message || "error").slice(0, 120));
    });
    return channel;
  }
  channel = await guild.channels.create({
    name: definition.name,
    type,
    parent: category.id,
    topic: type === ChannelType.GuildText ? "Canal oficial de Bixie · " + definition.key + " · [BIXIE-SETUP:" + definition.key + "]" : undefined,
    permissionOverwrites: overwrites,
    reason: "Bixie · preparar estructura oficial"
  });
  results.createdChannels++;
  return channel;
}

function makePanel(guild, key, title, description, fields = []) {
  const embed = new EmbedBuilder()
    .setColor(BIXIE_COLORS.brand)
    .setTitle(title)
    .setDescription(description)
    .addFields(fields)
    .setFooter({ text: "Bixie · Comunidad oficial · [BIXIE-SETUP:" + key + "]" })
    .setTimestamp();
  const avatar = guild.client.user?.displayAvatarURL?.({ extension: guild.client.user.avatar?.startsWith("a_") ? "gif" : "png", size: 128 });
  const banner = guild.client.user?.bannerURL?.({ extension: guild.client.user.banner?.startsWith("a_") ? "gif" : "png", size: 1024 });
  if (avatar) embed.setThumbnail(avatar);
  if (banner && ["welcome", "announcements", "updates"].includes(key)) embed.setImage(banner);
  return embed;
}

function buildPanels(guild) {
  const base = "https://bixie.go.altare.global";
  return {
    welcome: makePanel(guild, "welcome", "¡Hellows! Bienvenido a Bixie", "Este es el hogar oficial de Bixie. Aquí encontrarás novedades, ayuda, herramientas y una comunidad para compartir ideas.", [
      { name: "Empieza aquí", value: "Lee las reglas y sigue la guía de entrada antes de participar." },
      { name: "Ayuda", value: "Consulta el canal de ayuda o abre un ticket si necesitas soporte." },
      { name: "Web oficial", value: base }
    ]),
    rules: makePanel(guild, "rules", "Reglas de la comunidad", [
      "1. Respeta a las demás personas; no se permiten acoso, amenazas ni discriminación.",
      "2. Evita spam, flood, menciones masivas y publicidad no autorizada.",
      "3. No compartas datos privados, credenciales, tokens ni enlaces sospechosos.",
      "4. Publica cada tema en su canal y sigue las indicaciones del equipo.",
      "5. No publiques contenido explícito, ilegal o que ponga en riesgo a otros.",
      "6. Usa los canales de soporte para problemas y reportes; no expongas casos privados en público.",
      "7. Las decisiones de moderación pueden apelarse mediante un ticket respetuoso."
    ].join("\n")),
    announcements: makePanel(guild, "announcements", "Anuncios oficiales", "Aquí se publican versiones, mantenimientos, funciones nuevas y avisos importantes de Bixie. Este canal es de solo lectura para mantener los avisos fáciles de encontrar."),
    guide: makePanel(guild, "guide", "Empieza aquí", "1. Lee las reglas.\\n2. Completa la verificación cuando el equipo publique el panel.\\n3. Consulta los comandos y elige los canales que te interesan.\\n4. Para ayuda privada, abre un ticket.\\n5. Respeta la privacidad de los demás."),
    verification: makePanel(guild, "verification", "Verificación", "Este canal se reserva para el panel de verificación de Bixie. El equipo debe publicar el CAPTCHA desde el dashboard de Seguridad → Verificación y asignar el rol Verificado. No compartas códigos, contraseñas ni tokens."),
    commands: makePanel(guild, "commands", "Guía de comandos", "Bixie acepta comandos Slash y comandos con prefijo. Usa /help para consultar el catálogo actualizado. Prefijos compatibles: b;, b!, bix y bixie. Las descripciones de los comandos están en español."),
    help: makePanel(guild, "help", "Centro de ayuda", "Documentación, tutoriales y paneles de administración.", [
      { name: "Manual", value: base + "/help", inline: true },
      { name: "Dashboard", value: base + "/dashboard", inline: true },
      { name: "Creador web", value: base + "/builder", inline: true },
      { name: "Torre de Babel", value: base + "/babel", inline: true }
    ]),
    updates: makePanel(guild, "updates", "Novedades de Bixie", "Sigue las actualizaciones y mejoras de Bixie desde la web oficial: " + base + "/"),
    status: makePanel(guild, "status", "Estado de Bixie", "Estado del bot y de los servicios: " + base + "/api/public-status"),
    "create-channel": makePanel(guild, "create-channel", "Crear canales y roles", "Los administradores pueden usar /channel-template para preparar una edición por lotes de los canales de una categoría y /role-template para cambiar nombres de roles. Los comandos comprueban los permisos antes de aplicar cambios."),
    roles: makePanel(guild, "roles", "Roles de la comunidad", "Los roles de equipo son asignados por el personal. El rol Verificado se entrega desde el sistema de Seguridad una vez que el panel de CAPTCHA esté configurado. No solicites permisos administrativos."),
    introductions: makePanel(guild, "introductions", "Preséntate", "Cuéntanos cómo te gustaría que te llamemos, qué funciones de Bixie te interesan y qué tipo de proyectos construyes. No compartas información personal sensible."),
    suggestions: makePanel(guild, "suggestions", "Sugerencias", "Describe tu idea, el problema que resolvería y a quién ayudaría. Para errores o problemas de cuenta, usa el canal de reportes o un ticket."),
    babel: makePanel(guild, "babel", "Torre de Babel", "Cada aportación suma un bloque a la torre global. Puedes leer los mensajes, ver su progreso y dejar una aportación desde la página oficial: " + base + "/babel"),
    tickets: makePanel(guild, "tickets", "Centro de soporte", "Para consultas privadas, abre un ticket y describe el problema con el contexto necesario. No incluyas contraseñas, tokens ni datos de pago."),
    report: makePanel(guild, "report", "Reportar un error", "Indica qué estabas haciendo, qué esperabas que ocurriera y qué sucedió. No publiques tokens, enlaces privados ni capturas con información sensible."),
    security: makePanel(guild, "security", "Centro de seguridad", "Los registros de seguridad y moderación son privados. Para completar la protección del servidor, activa Community, Rules Screening y AutoMod en los ajustes de Discord y configura CAPTCHA y Honeypot desde el dashboard de Bixie.")
  };
}

async function upsertPanel(channel, key, embed, results) {
  const messages = await channel.messages.fetch({ limit: 50 }).catch(() => null);
  const marker = "[BIXIE-SETUP:" + key + "]";
  const existing = messages?.find(message =>
    message.author?.id === channel.client.user.id &&
    message.embeds?.some(item => String(item.footer?.text || "").includes(marker))
  );
  if (existing) {
    await existing.edit({ embeds: [embed], allowedMentions: { parse: [] } });
    results.updatedPanels++;
  } else {
    await channel.send({ embeds: [embed], allowedMentions: { parse: [] } });
    results.createdPanels++;
  }
}

async function setupAutoMod(guild, roles, results) {
  const manager = guild.autoModerationRules;
  if (!manager?.fetch || !manager?.create) {
    results.warnings.push("AutoMod no está disponible con esta versión de Discord.js.");
    return;
  }
  let existing;
  try { existing = await manager.fetch(); }
  catch (error) {
    results.warnings.push("No se pudo consultar AutoMod: " + String(error.message || "error").slice(0, 160));
    return;
  }
  const definitions = [
    { name: "Bixie · Anti-menciones masivas", triggerType: 5, triggerMetadata: { mentionTotalLimit: 5 } },
    { name: "Bixie · Anti-spam", triggerType: 3, triggerMetadata: {} }
  ];
  for (const item of definitions) {
    if (existing.some(rule => rule.name === item.name)) continue;
    try {
      await manager.create({
        name: item.name,
        eventType: 1,
        triggerType: item.triggerType,
        triggerMetadata: item.triggerMetadata,
        actions: [{ type: 1, metadata: { customMessage: "Tu mensaje fue bloqueado por el filtro de seguridad de Bixie." } }],
        enabled: true,
        exemptRoles: [roles.developer.id, roles.administrator.id, roles.moderator.id],
        reason: "Bixie · filtros básicos de seguridad"
      });
      results.autoModCreated++;
    } catch (error) {
      results.warnings.push(item.name + ": " + String(error.message || "Discord rechazó la regla").slice(0, 160));
    }
  }
}

export async function setupOfficialBixieServer(guild) {
  if (!guild?.id) throw new Error("No se encontró el servidor.");
  const homeGuildId = String(process.env.BIXIE_HOME_GUILD_ID || DEFAULT_HOME_GUILD_ID);
  if (String(guild.id) !== homeGuildId) throw new Error("Esta plantilla solo se puede ejecutar en el servidor oficial de Bixie.");
  const botMember = await guild.members.fetchMe().catch(() => null);
  if (!botMember) throw new Error("No pude consultar los permisos de Bixie en este servidor.");
  const missing = [
    !botMember.permissions.has(PermissionFlagsBits.ManageChannels) && "Gestionar canales",
    !botMember.permissions.has(PermissionFlagsBits.ManageRoles) && "Gestionar roles",
    !botMember.permissions.has(PermissionFlagsBits.ManageGuild) && "Gestionar servidor"
  ].filter(Boolean);
  if (missing.length) throw new Error("Bixie necesita estos permisos para completar la estructura: " + missing.join(", ") + ".");
  await Promise.all([guild.channels.fetch(), guild.roles.fetch()]);

  const results = {
    createdRoles: 0, reusedRoles: 0, createdCategories: 0, reusedCategories: 0,
    createdChannels: 0, reusedChannels: 0, assignedDevelopers: 0,
    createdPanels: 0, updatedPanels: 0, autoModCreated: 0, warnings: []
  };
  const existingRoles = [...guild.roles.cache.values()];
  const roles = {};
  for (const definition of BIXIE_SERVER_SETUP_PLAN.roles) {
    roles[definition.key] = await ensureRole(guild, definition, existingRoles, results);
  }

  const categories = {};
  const channels = {};
  for (const categoryDef of BIXIE_SERVER_SETUP_PLAN.categories) {
    const category = await ensureCategory(guild, categoryDef, roles, results);
    categories[categoryDef.key] = category;
    for (const channelDef of categoryDef.channels) {
      channels[channelDef.key] = await ensureChannel(guild, category, channelDef, roles, results);
    }
  }

  for (const userId of getBixieDeveloperIds()) {
    const member = await guild.members.fetch(userId).catch(() => null);
    if (member && !member.roles.cache.has(roles.developer.id)) {
      await member.roles.add(roles.developer, "Bixie · lista verificada de desarrolladores");
      results.assignedDevelopers++;
    }
  }

  const panels = buildPanels(guild);
  for (const [key, embed] of Object.entries(panels)) {
    const definition = BIXIE_SERVER_SETUP_PLAN.categories.flatMap(item => item.channels).find(item => item.panel === key);
    const channel = definition ? channels[definition.key] : null;
    if (channel) await upsertPanel(channel, key, embed, results);
  }

  await setupAutoMod(guild, roles, results);
  return { results, roles, categories, channels };
}

export async function handleBixieServerSetupSlash(interaction) {
  if (!interaction?.isChatInputCommand?.() || interaction.commandName !== "bixie-setup") return false;
  if (!interaction.guild) {
    await interaction.reply({ content: "Usa este comando dentro del servidor oficial de Bixie.", ephemeral: true });
    return true;
  }
  if (!isBixieDeveloper(interaction.user?.id)) {
    await interaction.reply({ content: "Este comando está reservado a los desarrolladores verificados de Bixie.", ephemeral: true });
    return true;
  }
  const homeGuildId = String(process.env.BIXIE_HOME_GUILD_ID || DEFAULT_HOME_GUILD_ID);
  if (String(interaction.guild.id) !== homeGuildId) {
    await interaction.reply({ content: "La configuración automática solo está habilitada en el servidor oficial de Bixie.", ephemeral: true });
    return true;
  }
  await interaction.deferReply({ ephemeral: true });
  try {
    const output = await setupOfficialBixieServer(interaction.guild);
    const item = output.results;
    const embed = new EmbedBuilder()
      .setColor(BIXIE_COLORS.brand)
      .setTitle("Estructura oficial de Bixie actualizada")
      .setDescription("Se preparó la estructura sin borrar mensajes, roles ni canales existentes.")
      .addFields(
        { name: "Roles", value: item.createdRoles + " creados · " + item.reusedRoles + " reutilizados", inline: true },
        { name: "Categorías", value: item.createdCategories + " creadas · " + item.reusedCategories + " reutilizadas", inline: true },
        { name: "Canales", value: item.createdChannels + " creados · " + item.reusedChannels + " reutilizados", inline: true },
        { name: "Paneles", value: item.createdPanels + " publicados · " + item.updatedPanels + " actualizados", inline: true },
        { name: "Desarrolladores", value: item.assignedDevelopers + " roles asignados", inline: true },
        { name: "AutoMod", value: item.autoModCreated + " reglas nuevas", inline: true }
      );
    if (item.warnings.length) embed.addFields({ name: "Pendiente de revisar", value: item.warnings.slice(0, 6).map(value => "• " + value).join("\n").slice(0, 1000) });
    embed.setFooter({ text: "Bixie · Configuración idempotente" });
    await interaction.editReply({ embeds: [embed] });
  } catch (error) {
    await interaction.editReply({ content: String(error.message || "No se pudo completar la configuración.").slice(0, 1800) }).catch(() => {});
  }
  return true;
}
