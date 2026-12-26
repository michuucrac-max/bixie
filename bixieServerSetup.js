import {
  ActionRowBuilder, ButtonBuilder, ButtonStyle, ChannelType, EmbedBuilder, StringSelectMenuBuilder,
  PermissionFlagsBits, SlashCommandBuilder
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
    { key: "developer", name: "🧪 Desarrollador", legacyNames: ["🧪│𝐃𝐞𝐬𝐚𝐫𝐫𝐨𝐥𝐥𝐚𝐝𝐨𝐫"], color: 0x9B87E8, hoist: true, permissions: [
      PermissionFlagsBits.ManageGuild, PermissionFlagsBits.ManageChannels, PermissionFlagsBits.ManageRoles,
      PermissionFlagsBits.ManageMessages, PermissionFlagsBits.ViewAuditLog, PermissionFlagsBits.ModerateMembers,
      PermissionFlagsBits.ManageWebhooks
    ] },
    { key: "administrator", name: "🛡️ Administrador", legacyNames: ["🛡️│𝐀𝐝𝐦𝐢𝐧𝐢𝐬𝐭𝐫𝐚𝐝𝐨𝐫"], color: 0xE58A9B, hoist: true, permissions: [PermissionFlagsBits.Administrator] },
    { key: "moderator", name: "🔨 Moderador", legacyNames: ["🔨│𝐌𝐨𝐝𝐞𝐫𝐚𝐝𝐨𝐫"], color: 0x6E9DE0, hoist: true, permissions: [
      PermissionFlagsBits.ManageMessages, PermissionFlagsBits.ModerateMembers, PermissionFlagsBits.KickMembers,
      PermissionFlagsBits.BanMembers, PermissionFlagsBits.ViewAuditLog, PermissionFlagsBits.ManageThreads
    ] },
    { key: "support", name: "🎫 Soporte", legacyNames: ["🎫│𝐒𝐨𝐩𝐨𝐫𝐭𝐞"], color: 0x69B7A4, hoist: true, permissions: [] },
    { key: "verified", name: "✅ Verificado", legacyNames: ["✅│𝐕𝐞𝐫𝐢𝐟𝐢𝐜𝐚𝐝𝐨"], color: 0x75B995, hoist: false, permissions: [] },
    { key: "member", name: "🌸 Miembro", legacyNames: ["🌸│𝐌𝐢𝐞𝐦𝐛𝐫𝐨"], color: 0xB99BE8, hoist: false, permissions: [] },
    { key: "bots", name: "🤖 Bots", legacyNames: ["🤖│Bots"], color: 0x8791A8, hoist: false, permissions: [] },
    { key: "bixie-bot", name: "💜 Bixie", legacyNames: ["🤖│Bixie"], color: 0xA98DF3, hoist: true, permissions: [] },
    { key: "contributor", name: "⭐ Colaborador", legacyNames: ["🌟│𝐂𝐨𝐥𝐚𝐛𝐨𝐫𝐚𝐝𝐨𝐫"], color: 0xE4B77C, hoist: false, permissions: [] },
    { key: "artist", name: "🎨 Artista", legacyNames: ["🎨│𝐀𝐫𝐭𝐢𝐬𝐭𝐚"], color: 0xE6A8CB, hoist: false, permissions: [] },
    { key: "developer-interest", name: "🧩 Desarrollo", legacyNames: ["🧩│𝐃𝐞𝐬𝐚𝐫𝐫𝐨𝐥𝐥𝐨"], color: 0x8CA8E8, hoist: false, permissions: [] },
    { key: "gamer", name: "🎮 Videojuegos", legacyNames: ["🎮│𝐉𝐮𝐞𝐠𝐨𝐬"], color: 0x91B8A2, hoist: false, permissions: [] },
    { key: "news", name: "📣 Avisos", legacyNames: ["📣│𝐀𝐯𝐢𝐬𝐨𝐬"], color: 0xD6B47C, hoist: false, permissions: [] }
  ],
  categories: [
    {
      key: "start", name: "📌│EMPIEZA AQUÍ", legacyNames: ["📌│𝐄𝐌𝐏𝐈𝐄𝐙𝐀-𝐀𝐐𝐔Í"], access: "public",
      channels: [
        { key: "welcome", name: "👋│bienvenida", legacyNames: ["👋│𝐁𝐢𝐞𝐧𝐯𝐞𝐧𝐢𝐝𝐚"], description: "Información de entrada y primeros pasos de la comunidad.", access: "read-only", panel: "welcome" },
        { key: "rules", name: "📜│reglas", legacyNames: ["📜│𝐑𝐞𝐠𝐥𝐚𝐬"], description: "Normas de convivencia, privacidad y uso de los espacios.", access: "read-only", panel: "rules" },
        { key: "guide", name: "🧭│guía-de-inicio", legacyNames: ["🧭│𝐄𝐦𝐩𝐢𝐞𝐳𝐚-𝐀𝐪𝐮í"], description: "Pasos para verificar tu cuenta y conocer la comunidad.", access: "read-only", panel: "guide" },
        { key: "verification", name: "✅│verificación", legacyNames: ["✅│𝐕𝐞𝐫𝐢𝐟𝐢𝐜𝐚𝐜𝐢ó𝐧"], description: "Completa el CAPTCHA de Bixie para acceder a los canales de la comunidad.", access: "read-only", panel: "verification" },
        { key: "announcements", name: "📢│anuncios", legacyNames: ["📢│𝐀𝐧𝐮𝐧𝐜𝐢𝐨𝐬"], description: "Anuncios oficiales, mantenimientos y cambios importantes.", access: "read-only", panel: "announcements" }
      ]
    },
    {
      key: "bixie", name: "🤖│BIXIE", legacyNames: ["🤖│𝐁𝐈𝐗𝐈𝐄"], access: "verified",
      channels: [
        { key: "commands", name: "📚│comandos", legacyNames: ["📚│𝐂𝐨𝐦𝐚𝐧𝐝𝐨𝐬"], description: "Guía de comandos Slash y prefijos disponibles.", access: "read-only", panel: "commands" },
        { key: "help", name: "🆘│ayuda", legacyNames: ["🆘│𝐀𝐲𝐮𝐝𝐚"], description: "Manuales, enlaces útiles y orientación para usar Bixie.", access: "read-only", panel: "help" },
        { key: "updates", name: "📰│novedades", legacyNames: ["📰│𝐍𝐨𝐯𝐞𝐝𝐚𝐝𝐞𝐬"], description: "Nuevas funciones y notas de versión de Bixie.", access: "read-only", panel: "updates" },
        { key: "status", name: "📡│estado-de-bixie", legacyNames: ["📡│𝐄𝐬𝐭𝐚𝐝𝐨-𝐝𝐞-𝐁𝐢𝐱𝐢𝐞"], description: "Disponibilidad de Bixie y sus servicios públicos.", access: "read-only", panel: "status" },
        { key: "choose-roles", name: "🎭│elige-tus-roles", legacyNames: ["🎭│𝐄𝐥𝐢𝐠𝐞-𝐓𝐮𝐬-𝐑𝐨𝐥𝐞𝐬"], description: "Selecciona intereses opcionales sin obtener permisos de moderación.", access: "read-only", panel: "roles" }
      ]
    },
    {
      key: "community", name: "💬│COMUNIDAD", legacyNames: ["💬│𝐂𝐎𝐌𝐔𝐍𝐈𝐃𝐀𝐃"], access: "verified",
      channels: [
        { key: "general", name: "💬│chat-general", legacyNames: ["💬│𝐂𝐡𝐚𝐭-𝐆𝐞𝐧𝐞𝐫𝐚𝐥"], description: "Conversación diaria y convivencia.", access: "public" },
        { key: "introductions", name: "🌷│presentaciones", legacyNames: ["🌷│𝐏𝐫𝐞𝐬𝐞𝐧𝐭𝐚𝐜𝐢𝐨𝐧𝐞𝐬"], description: "Preséntate y comparte tus intereses sin publicar datos privados.", access: "public", panel: "introductions" },
        { key: "media", name: "🎨│galería", legacyNames: ["🎨│𝐌𝐞𝐝𝐢𝐚"], description: "Ilustraciones, capturas y creaciones de la comunidad.", access: "public" },
        { key: "events", name: "🎉│eventos", legacyNames: ["🎉│𝐄𝐯𝐞𝐧𝐭𝐨𝐬"], description: "Actividades, eventos y encuentros comunitarios.", access: "public" },
        { key: "suggestions", name: "💡│sugerencias", legacyNames: ["💡│𝐒𝐮𝐠𝐞𝐫𝐞𝐧𝐜𝐢𝐚𝐬"], description: "Ideas para mejorar Bixie y la comunidad.", access: "public", panel: "suggestions" },
        { key: "babel", name: "🗼│torre-de-babel", legacyNames: ["🗼│𝐓𝐨𝐫𝐫𝐞-𝐃𝐞-𝐁𝐚𝐛𝐞𝐥"], description: "Aporta un mensaje a la torre global y consulta su crecimiento.", access: "public", panel: "babel" },
        { key: "invites", name: "📨│invitaciones", legacyNames: ["📨│𝐈𝐧𝐯𝐢𝐭𝐚𝐜𝐢𝐨𝐧𝐞𝐬"], description: "Información sobre invitaciones y participación en el crecimiento de la comunidad.", access: "read-only", panel: "invites" }
      ]
    },
    {
      key: "support", name: "💌│AYUDA Y SOPORTE", legacyNames: ["🎫│𝐒𝐎𝐏𝐎𝐑𝐓𝐄"], access: "verified",
      channels: [
        { key: "tickets", name: "🎫│crear-ticket", legacyNames: ["🎫│𝐂𝐫𝐞𝐚𝐫-𝐓𝐢𝐜𝐤𝐞𝐭"], description: "Abre una solicitud privada; Bixie creará el canal dentro de la categoría Tickets.", access: "read-only", panel: "tickets" },
        { key: "report", name: "🚩│reportar-un-problema", legacyNames: ["🐛│𝐑𝐞𝐩𝐨𝐫𝐭𝐚𝐫-𝐄𝐫𝐫𝐨𝐫"], description: "Envía un reporte privado al equipo sin exponer detalles públicamente.", access: "read-only", panel: "report" }
      ]
    },
    {
      key: "ticket-rooms", name: "🎟️│TICKETS", legacyNames: ["🎟️│Tickets"], access: "private-staff", channels: []
    },
    {
      key: "stats", name: "📊│ESTADÍSTICAS", legacyNames: ["📈│𝐄𝐒𝐓𝐀𝐃Í𝐒𝐓𝐈𝐂𝐀𝐒"], access: "verified", channels: []
    },
    {
      key: "security", name: "🔐│SEGURIDAD", legacyNames: ["🔐│𝐒𝐄𝐆𝐔𝐑𝐈𝐃𝐀𝐃"], access: "private-mod",
      channels: [
        { key: "security-alerts", name: "🚨│alertas-de-seguridad", legacyNames: ["🚨│𝐀𝐥𝐞𝐫𝐭𝐚𝐬-𝐒𝐞𝐠𝐮𝐫𝐢𝐝𝐚𝐝"], description: "Alertas y avisos de seguridad para el equipo de moderación.", access: "private-mod", panel: "security" },
        { key: "mod-log", name: "📋│registro-de-moderación", legacyNames: ["📋│𝐑𝐞𝐠𝐢𝐬𝐭𝐫𝐨𝐬-𝐌𝐨𝐝𝐞𝐫𝐚𝐜𝐢ó𝐧"], description: "Registro interno de acciones y eventos de moderación.", access: "private-mod" },
        { key: "reports-log", name: "📨│registro-de-reportes", legacyNames: ["📨│𝐑𝐞𝐩𝐨𝐫𝐭𝐞𝐬"], description: "Recepción privada de reportes enviados mediante los paneles de Bixie.", access: "private-staff" }
      ]
    },
    {
      key: "staff", name: "🔒│EQUIPO", legacyNames: ["🔒│𝐄𝐐𝐔𝐈𝐏𝐎"], access: "private-staff",
      channels: [
        { key: "staff-chat", name: "💬│chat-del-equipo", legacyNames: ["💬│𝐂𝐡𝐚𝐭-𝐒𝐭𝐚𝐟𝐟"], description: "Coordinación diaria del equipo.", access: "private-staff" },
        { key: "staff-planning", name: "🗓️│planificación", legacyNames: ["🗓️│𝐏𝐥𝐚𝐧𝐢𝐟𝐢𝐜𝐚𝐜𝐢ó𝐧"], description: "Tareas, reuniones y planificación interna.", access: "private-staff" },
        { key: "dev-lab", name: "🧰│laboratorio-dev", legacyNames: ["🧰│𝐃𝐞𝐯-𝐋𝐚𝐛"], description: "Pruebas técnicas y herramientas internas. Solo desarrolladores y administración.", access: "private-dev" }
      ]
    },
    {
      key: "voice", name: "🎙️│VOZ", legacyNames: ["🎙️│𝐕𝐎𝐙"], access: "verified",
      channels: [
        { key: "voice-general", name: "🔊│voz-general", legacyNames: ["🔊│𝐕𝐨𝐳-𝐆𝐞𝐧𝐞𝐫𝐚𝐥"], description: "Sala de voz abierta para conversar.", access: "voice" },
        { key: "voice-games", name: "🎮│voz-y-juegos", legacyNames: ["🎮│𝐕𝐨𝐳-𝐒𝐨𝐩𝐨𝐫𝐭𝐞"], description: "Sala para jugar y conversar en grupo.", access: "voice" },
        { key: "voice-create", name: "➕│crear-sala", legacyNames: ["➕│Crear-sala"], description: "Abre el chat de este canal de voz y usa el menú de Bixie para crear una sala temporal.", access: "voice" }
      ]
    },
    {
      key: "temporary-rooms", name: "🔊│SALAS TEMPORALES", legacyNames: ["🔊│Canales temporales"], access: "verified", channels: []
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
  if (["verified", "verified-read-only", "verified-voice"].includes(mode)) {
    everyone.deny = [PermissionFlagsBits.ViewChannel];
    const support = allowRole(roles.support, STAFF_TEXT_PERMS);
    const bots = allowRole(roles.bots, mode === "verified-read-only"
      ? [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ReadMessageHistory]
      : mode === "verified-voice"
        ? [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.Connect, PermissionFlagsBits.Speak]
        : [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.AddReactions, PermissionFlagsBits.AttachFiles, PermissionFlagsBits.EmbedLinks]);
    const verified = roles.verified?.id ? {
      id: roles.verified.id,
      allow: mode === "verified-read-only"
        ? [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ReadMessageHistory]
        : mode === "verified-voice"
          ? [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.Connect, PermissionFlagsBits.Speak]
          : [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.AddReactions, PermissionFlagsBits.AttachFiles],
      deny: mode === "verified-read-only"
        ? [PermissionFlagsBits.SendMessages, PermissionFlagsBits.SendMessagesInThreads, PermissionFlagsBits.CreatePublicThreads]
        : []
    } : null;
    return [everyone, ...staff, ...(support ? [support] : []), ...(verified ? [verified] : []), ...(bots ? [bots] : []), bot];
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
  const names = new Set([definition.name, ...(definition.legacyNames || [])]);
  let role = existing.find(item => names.has(item.name));
  if (role) {
    if (role.managed) {
      results.warnings.push("No se modificó el rol administrado por Discord " + role.name + ".");
      return role;
    }
    await role.edit({
      name: definition.name,
      color: definition.color,
      hoist: Boolean(definition.hoist),
      mentionable: false,
      permissions: definition.permissions
    }, "Bixie · normalizar rol de la comunidad");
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
  const names = new Set([definition.name, ...(definition.legacyNames || [])]);
  let category = guild.channels.cache.find(item =>
    item.type === ChannelType.GuildCategory && names.has(item.name)
  );
  const overwrites = permissionOverwrites(guild, roles, definition.access);
  if (category) {
    await category.edit({
      name: definition.name,
      permissionOverwrites: overwrites
    }, "Bixie · normalizar categoría de la comunidad");
    results.reusedCategories++;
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

async function ensureChannel(guild, category, definition, roles, results, categoryDefinition = {}) {
  const type = definition.access === "voice" ? ChannelType.GuildVoice : ChannelType.GuildText;
  const marker = "[BIXIE-SETUP:" + definition.key + "]";
  const names = new Set([definition.name, ...(definition.legacyNames || [])]);
  let channel = guild.channels.cache.find(item => item.type === type && names.has(item.name)) ||
    (type === ChannelType.GuildText
      ? guild.channels.cache.find(item => item.type === type && String(item.topic || "").includes(marker))
      : null);
  const accessMode = categoryDefinition.access === "verified"
    ? (definition.access === "read-only" ? "verified-read-only"
      : definition.access === "voice" ? "verified-voice"
      : String(definition.access || "").startsWith("private-") ? definition.access
      : "verified")
    : definition.access;
  const overwrites = permissionOverwrites(guild, roles, accessMode);
  const topic = "Canal oficial de Bixie · " + definition.key +
    (definition.description ? " · " + String(definition.description).slice(0, 700) : "") + " · " + marker;
  if (channel) {
    results.reusedChannels++;
    const changes = { name: definition.name, parent: category.id, permissionOverwrites: overwrites };
    if (type === ChannelType.GuildText && channel.topic !== topic) changes.topic = topic;
    await channel.edit(changes, "Bixie · sincronizar canal oficial sin borrar mensajes");
    results.syncedChannels++;
    return channel;
  }
  channel = await guild.channels.create({
    name: definition.name,
    type,
    parent: category.id,
    ...(type === ChannelType.GuildText ? { topic } : {}),
    permissionOverwrites: overwrites,
    reason: "Bixie · preparar estructura oficial"
  });
  results.createdChannels++;
  return channel;
}

function setupPanelMarker(key) {
  const binary = [...String(key || "")].map(char =>
    char.charCodeAt(0).toString(2).padStart(8, "0")
  ).join("");
  return "\u2063" + binary.replace(/0/g, "\u200b").replace(/1/g, "\u200c") + "\u2063";
}

function makePanel(guild, key, title, description, fields = []) {
  const embed = new EmbedBuilder()
    .setColor(BIXIE_COLORS.brand)
    .setTitle(String(title || "Bixie").slice(0, 256))
    .setDescription(String(description || "").slice(0, 4096))
    .addFields(...fields)
    .setFooter({ text: "Bixie · Comunidad oficial · " + setupPanelMarker(key) })
    .setTimestamp();
  const avatar = guild.client.user?.displayAvatarURL?.({ extension: guild.client.user.avatar?.startsWith("a_") ? "gif" : "png", size: 128 });
  const banner = guild.bannerURL?.({ size: 1024 }) ||
    guild.client.user?.bannerURL?.({ extension: guild.client.user.banner?.startsWith("a_") ? "gif" : "png", size: 1024 });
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
    guide: makePanel(guild, "guide", "Empieza aquí", "1. Lee las reglas.\n2. Pulsa **Verificarme** en el CAPTCHA de este servidor.\n3. Al completar la prueba recibirás el rol Verificado y podrás entrar a los demás canales.\n4. Consulta los comandos y abre un ticket si necesitas ayuda.\n5. Respeta la privacidad de las demás personas."),
    verification: makePanel(guild, "verification", "Verificación", "Este canal contiene el CAPTCHA interactivo de Bixie. Pulsa **Verificarme** y sigue las instrucciones para recibir tu código por privado. Al completarlo, Bixie asignará el rol Verificado y desbloqueará la comunidad. No compartas códigos, contraseñas ni tokens."),
    commands: makePanel(guild, "commands", "Guía de comandos", "Bixie acepta comandos Slash y comandos con prefijo. Usa /help para consultar el catálogo actualizado. Prefijos compatibles: b;, b!, bix y bixie. Las descripciones de los comandos están en español."),
    help: makePanel(guild, "help", "Centro de ayuda", "Documentación, tutoriales y paneles de administración.", [
      { name: "Manual", value: base + "/help", inline: true },
      { name: "Dashboard", value: base + "/dashboard", inline: true },
      { name: "Creador web", value: base + "/builder", inline: true },
      { name: "Torre de Babel", value: base + "/babel", inline: true }
    ]),
    updates: makePanel(guild, "updates", "Novedades de Bixie", "Sigue las actualizaciones y mejoras de Bixie desde la web oficial: " + base + "/"),
    status: makePanel(guild, "status", "Estado de Bixie", "Estado del bot y de los servicios: " + base + "/api/public-status"),
    roles: makePanel(guild, "roles", "Elige tus roles", "Después de verificarte puedes elegir tus intereses desde el botón **Elegir mis roles**. Son roles opcionales y no conceden permisos de administración ni moderación."),
    invites: makePanel(guild, "invites", "Invitaciones de la comunidad", "Consulta tus estadísticas con /invites status. Cuando alguien entre con tu enlace, Bixie registrará a quién invitaste y cuántas invitaciones únicas llevas."),
    introductions: makePanel(guild, "introductions", "Preséntate", "Cuéntanos cómo te gustaría que te llamemos, qué funciones de Bixie te interesan y qué tipo de proyectos construyes. No compartas información personal sensible."),
    suggestions: makePanel(guild, "suggestions", "Sugerencias", "Describe tu idea, el problema que resolvería y a quién ayudaría. Para errores o problemas de cuenta, usa el canal de reportes o un ticket."),
    babel: makePanel(guild, "babel", "Torre de Babel", "Cada aportación suma un bloque a la torre global. Puedes leer los mensajes, ver su progreso y dejar una aportación desde la página oficial: " + base + "/babel"),
    tickets: makePanel(guild, "tickets", "Centro de soporte", "Para consultas privadas, abre un ticket y describe el problema con el contexto necesario. No incluyas contraseñas, tokens ni datos de pago."),
    report: makePanel(guild, "report", "Reportar un error", "Indica qué estabas haciendo, qué esperabas que ocurriera y qué sucedió. No publiques tokens, enlaces privados ni capturas con información sensible."),
    security: makePanel(guild, "security", "Centro de seguridad", "Los registros de seguridad y moderación son privados. El CAPTCHA de entrada ya está conectado. El propietario debe activar Community y Rules Screening desde Discord; el equipo puede revisar AutoMod y configurar Honeypot desde el dashboard de Bixie.")
  };
}

function buildPanelComponents(guild, key, channels) {
  const channelUrl = channelKey => channels[channelKey]
    ? "https://discord.com/channels/" + guild.id + "/" + channels[channelKey].id
    : "";
  const links = {
    welcome: [["Leer las reglas", channelUrl("rules")], ["Guía de entrada", channelUrl("guide")]],
    rules: [["Verificar cuenta", channelUrl("verification")], ["Centro de ayuda", channelUrl("help")]],
    guide: [["Verificar cuenta", channelUrl("verification")], ["Ver comandos", channelUrl("commands")], ["Abrir ticket", channelUrl("tickets")]],
    commands: [["Centro de ayuda", "https://bixie.go.altare.global/help"], ["Usar Bixie", channelUrl("help")]],
    help: [["Crear ticket", channelUrl("tickets")], ["Dashboard", "https://bixie.go.altare.global/dashboard"], ["Creador web", "https://bixie.go.altare.global/builder"], ["Torre de Babel", "https://bixie.go.altare.global/babel"]],
    announcements: [["Novedades", "https://bixie.go.altare.global/"], ["Estado del bot", "https://bixie.go.altare.global/api/public-status"]],
    updates: [["Novedades", "https://bixie.go.altare.global/"], ["Centro de ayuda", "https://bixie.go.altare.global/help"]],
    status: [["Ver estado", "https://bixie.go.altare.global/api/public-status"], ["Ayuda", "https://bixie.go.altare.global/help"]],
    invites: [["Ver estadísticas", "https://bixie.go.altare.global/dashboard"]],
    roles: [["Gestión de roles", "https://bixie.go.altare.global/dashboard"], ["Guía de la comunidad", channelUrl("guide")], ["Ayuda", channelUrl("help")]],
    introductions: [["Leer reglas", channelUrl("rules")]],
    suggestions: [["Reportar un error", channelUrl("report")]],
    babel: [["Abrir Torre de Babel", "https://bixie.go.altare.global/babel"]],
    report: [["Crear ticket privado", channelUrl("tickets")]],
    security: [["Abrir seguridad y CAPTCHA", "https://bixie.go.altare.global/dashboard"], ["Guía de seguridad", "https://bixie.go.altare.global/help"]]
  };
  const rows = [];
  if (key === "roles") rows.push(new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId("bixie_self_roles_open").setLabel("Elegir mis roles").setEmoji("🎭").setStyle(ButtonStyle.Primary)
  ));
  const buttons = (links[key] || []).filter(([,url]) => url).slice(0, 4).map(([label,url]) =>
    new ButtonBuilder().setLabel(label).setStyle(ButtonStyle.Link).setURL(url)
  );
  if (key === "report") buttons.unshift(
    new ButtonBuilder().setCustomId("bixie_quick_report").setLabel("Enviar reporte").setEmoji("🚩").setStyle(ButtonStyle.Secondary)
  );
  if (buttons.length) rows.push(new ActionRowBuilder().addComponents(...buttons.slice(0, 5)));
  return rows;
}

async function removeManagedPanel(channel, key, results) {
  if (!channel?.isTextBased?.()) return;
  const messages = await channel.messages.fetch({ limit: 100 }).catch(() => null);
  if (!messages) {
    results.warnings.push("No se pudo buscar el panel antiguo de Bixie (" + key + "); se conservó.");
    return;
  }
  const markers = [setupPanelMarker(key), "[BIXIE-SETUP:" + key + "]"];
  const owned = messages.filter(message =>
    message.author?.id === channel.client.user.id &&
    message.embeds?.some(item => markers.some(marker => String(item.footer?.text || "").includes(marker)))
  );
  for (const message of owned.values()) {
    await message.delete("Bixie · sustituir panel informativo por la función interactiva");
    results.deletedPanels++;
  }
}

async function upsertPanel(channel, key, embed, results, components = []) {
  const messages = await channel.messages.fetch({ limit: 50 }).catch(() => null);
  const markers = [setupPanelMarker(key), "[BIXIE-SETUP:" + key + "]"];
  const existing = messages?.find(message =>
    message.author?.id === channel.client.user.id &&
    message.embeds?.some(item => markers.some(marker => String(item.footer?.text || "").includes(marker)))
  );
  if (existing) {
    await existing.edit({ embeds: [embed], components, allowedMentions: { parse: [] } });
    results.updatedPanels++;
  } else {
    await channel.send({ embeds: [embed], components, allowedMentions: { parse: [] } });
    results.createdPanels++;
  }
}

async function syncManagedCategories(guild, categories, roles, results) {
  for (const definition of BIXIE_SERVER_SETUP_PLAN.categories) {
    const category = categories[definition.key];
    if (!category || ["stats", "ticket-rooms", "temporary-rooms"].includes(definition.key)) continue;
    const expected = new Map(definition.channels.map(item => [item.name, item]));
    const children = guild.channels.cache.filter(channel => channel.parentId === category.id);
    if (!children.size) continue;
    const entirelyManaged = children.every(channel => {
      const channelDefinition = expected.get(channel.name);
      if (!channelDefinition) return false;
      if (channel.type === ChannelType.GuildText) {
        return String(channel.topic || "").includes("[BIXIE-SETUP:" + channelDefinition.key + "]");
      }
      return channel.type === ChannelType.GuildVoice && channelDefinition.access === "voice";
    });
    if (!entirelyManaged) {
      results.warnings.push("Se conservó la categoría " + definition.name + " porque contiene canales ajenos a la plantilla.");
      continue;
    }
    await category.edit({
      name: definition.name,
      permissionOverwrites: permissionOverwrites(guild, roles, definition.access)
    }, "Bixie · sincronizar permisos de categoría");
    results.syncedCategories++;
  }
}

async function cleanupDuplicateManagedCategories(guild, categories, results) {
  for (const definition of BIXIE_SERVER_SETUP_PLAN.categories) {
    const canonical = categories[definition.key];
    if (!canonical) continue;
    const names = new Set([definition.name, ...(definition.legacyNames || [])]);
    const duplicates = [...guild.channels.cache.values()].filter(channel =>
      channel.type === ChannelType.GuildCategory &&
      channel.id !== canonical.id &&
      names.has(channel.name)
    );
    for (const duplicate of duplicates) {
      const children = guild.channels.cache.filter(channel => channel.parentId === duplicate.id);
      if (children.size) {
        results.preservedDuplicateCategories++;
        results.warnings.push("Se conservó la categoría duplicada " + duplicate.name + " porque aún contiene canales.");
        continue;
      }
      try {
        await duplicate.delete("Bixie · retirar categoría duplicada vacía después de sincronizar la plantilla");
        results.deletedDuplicateCategories++;
      } catch (error) {
        results.preservedDuplicateCategories++;
        results.warnings.push("No se pudo eliminar la categoría duplicada " + duplicate.name + ": " + String(error.message || error).slice(0, 100));
      }
    }
  }
}

async function canSafelyRemoveManagedTextChannel(channel, guild, results, label) {
  const messages = await channel.messages.fetch({ limit: 100 }).catch(() => null);
  if (!messages) {
    results.warnings.push("No se pudo revisar " + label + " " + channel.name + "; se conservó por seguridad.");
    return false;
  }
  if (messages.size >= 100) {
    results.warnings.push("Se conservó " + label + " " + channel.name + " porque su historial supera la revisión segura de 100 mensajes.");
    return false;
  }
  const botId = guild.client.user.id;
  const hasMemberMessages = messages.some(message => message.author?.id !== botId);
  if (hasMemberMessages) {
    results.warnings.push("Se conservó " + label + " " + channel.name + " porque contiene mensajes de miembros.");
    return false;
  }
  return true;
}

async function cleanupLegacyManagedChannels(guild, results) {
  const validKeys = new Set(BIXIE_SERVER_SETUP_PLAN.categories.flatMap(category => category.channels.map(channel => channel.key)));
  for (const channel of [...guild.channels.cache.values()]) {
    if (channel.type !== ChannelType.GuildText) continue;
    const match = String(channel.topic || "").match(/\[BIXIE-SETUP:([a-z0-9_-]+)\]/i);
    if (!match || validKeys.has(match[1])) continue;
    if (["create-channel", "legacy-dev-tools"].includes(match[1])) {
      results.legacyChannelsPreserved++;
      continue;
    }
    const safe = await canSafelyRemoveManagedTextChannel(channel, guild, results, "canal antiguo");
    if (!safe) {
      results.legacyChannelsPreserved++;
      continue;
    }
    try {
      await channel.delete("Bixie · retirar canal propio, antiguo y con historial exclusivo del bot");
      results.deletedLegacyChannels++;
    } catch (error) {
      results.legacyChannelsPreserved++;
      results.warnings.push("No se pudo eliminar el canal antiguo " + channel.name + ": " + String(error.message || error).slice(0, 100));
    }
  }
}

async function cleanupDuplicateManagedChannels(guild, channels, results) {
  for (const category of BIXIE_SERVER_SETUP_PLAN.categories) {
    for (const definition of category.channels) {
      if (definition.access === "voice") continue;
      const canonical = channels[definition.key];
      if (!canonical) continue;
      const names = new Set([definition.name, ...(definition.legacyNames || [])]);
      const marker = "[BIXIE-SETUP:" + definition.key + "]";
      const duplicates = [...guild.channels.cache.values()].filter(channel =>
        channel.type === ChannelType.GuildText &&
        channel.id !== canonical.id &&
        (names.has(channel.name) || String(channel.topic || "").includes(marker))
      );
      for (const duplicate of duplicates) {
        if (!await canSafelyRemoveManagedTextChannel(duplicate, guild, results, "canal duplicado")) {
          results.preservedDuplicateChannels++;
          continue;
        }
        try {
          await duplicate.delete("Bixie · retirar canal de texto duplicado sin mensajes de miembros");
          results.deletedDuplicateChannels++;
        } catch (error) {
          results.preservedDuplicateChannels++;
          results.warnings.push("No se pudo eliminar el canal duplicado " + duplicate.name + ": " + String(error.message || error).slice(0, 100));
        }
      }
    }
  }
}

async function secureLegacyDeveloperChannels(guild, categories, roles, results) {
  const target = categories.staff;
  if (!target) return;
  for (const channel of guild.channels.cache.values()) {
    if (channel.type !== ChannelType.GuildText ||
        !String(channel.topic || "").includes("[BIXIE-SETUP:create-channel]")) continue;
    try {
      await channel.edit({
        name: "🧰│herramientas-internas",
        parent: target.id,
        permissionOverwrites: permissionOverwrites(guild, roles, "private-dev"),
        topic: "Canal interno de administración técnica. [BIXIE-SETUP:legacy-dev-tools]"
      }, "Bixie · retirar acceso público a herramientas internas");
      results.securedLegacyDeveloperChannels++;
    } catch (error) {
      results.warnings.push("No se pudo restringir el antiguo canal de herramientas: " + String(error.message || error).slice(0, 120));
    }
  }
}

async function assignAutomaticCommunityRoles(guild, roles, botMember, results) {
  let members;
  try { members = await guild.members.fetch(); }
  catch (error) {
    results.warnings.push("No se pudo cargar la lista completa de miembros para asignar roles base: " + String(error.message || error).slice(0, 120));
    return;
  }
  const entries = [...members.values()];
  for (let index = 0; index < entries.length; index += 20) {
    const batch = entries.slice(index, index + 20);
    await Promise.all(batch.map(async member => {
      const baseRole = member.user.bot ? roles.bots : roles.member;
      try {
        if (baseRole && !member.roles.cache.has(baseRole.id)) {
          await member.roles.add(baseRole, "Bixie · asignación automática del rol base");
          if (member.user.bot) results.assignedBots++;
          else results.assignedMembers++;
        }
        if (member.id === botMember.id && roles["bixie-bot"] && !member.roles.cache.has(roles["bixie-bot"].id)) {
          await member.roles.add(roles["bixie-bot"], "Bixie · identificar el bot oficial");
          results.assignedBixie++;
        }
      } catch (error) {
        results.warnings.push("No se pudo asignar el rol base a " + member.user.tag + ": " + String(error.message || error).slice(0, 100));
      }
    }));
  }
}

async function cleanupDuplicateManagedRoles(guild, roles, botMember, results) {
  try {
    await guild.members.fetch();
  } catch (error) {
    results.warnings.push("No se pudieron revisar los miembros para retirar roles duplicados; se conservaron: " + String(error.message || error).slice(0, 120));
    return;
  }
  for (const definition of BIXIE_SERVER_SETUP_PLAN.roles) {
    const primary = roles[definition.key];
    if (!primary || primary.managed) continue;
    const names = new Set([definition.name, ...(definition.legacyNames || [])]);
    const duplicates = [...guild.roles.cache.values()].filter(role =>
      role.id !== primary.id && !role.managed && names.has(role.name)
    );
    for (const duplicate of duplicates) {
      if (duplicate.position >= botMember.roles.highest.position) {
        results.preservedDuplicateRoles++;
        results.warnings.push("Se conservó el rol duplicado " + duplicate.name + " porque está por encima de Bixie.");
        continue;
      }
      let failed = false;
      const members = [...duplicate.members.values()];
      for (const member of members) {
        try {
          if (!member.roles.cache.has(primary.id)) {
            await member.roles.add(primary, "Bixie · migrar miembro desde un rol duplicado");
          }
          await member.roles.remove(duplicate, "Bixie · retirar rol duplicado después de migrar");
          results.migratedDuplicateRoleMembers++;
        } catch (error) {
          failed = true;
          results.warnings.push("No se pudo migrar el rol " + duplicate.name + " de " + member.user.tag + ": " + String(error.message || error).slice(0, 100));
        }
      }
      if (failed) {
        results.preservedDuplicateRoles++;
        continue;
      }
      try {
        await duplicate.delete("Bixie · eliminar rol duplicado después de migrar sus miembros");
        results.deletedDuplicateRoles++;
      } catch (error) {
        results.preservedDuplicateRoles++;
        results.warnings.push("No se pudo eliminar el rol duplicado " + duplicate.name + ": " + String(error.message || error).slice(0, 100));
      }
    }
  }
}

export async function handleBixieServerMemberAdd(member) {
  if (!member?.guild?.id ||
      String(member.guild.id) !== String(process.env.BIXIE_HOME_GUILD_ID || DEFAULT_HOME_GUILD_ID)) return false;
  const definitions = BIXIE_SERVER_SETUP_PLAN.roles;
  const baseKey = member.user?.bot ? "bots" : "member";
  const baseDefinition = definitions.find(item => item.key === baseKey);
  const role = member.guild.roles.cache.find(item =>
    item.name === baseDefinition?.name || (baseDefinition?.legacyNames || []).includes(item.name)
  );
  const botRoleDef = definitions.find(item => item.key === "bixie-bot");
  const bixieRole = member.id === member.client.user?.id
    ? member.guild.roles.cache.find(item => item.name === botRoleDef?.name || (botRoleDef?.legacyNames || []).includes(item.name))
    : null;
  try {
    if (role && !member.roles.cache.has(role.id)) await member.roles.add(role, "Bixie · rol base automático al entrar");
    if (bixieRole && !member.roles.cache.has(bixieRole.id)) await member.roles.add(bixieRole, "Bixie · identificar el bot oficial");
    return true;
  } catch (error) {
    console.warn("[BIXIE][SERVER-SETUP] No se pudo asignar el rol automático:", member.id, error.message);
    return false;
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
  // Load feature modules only when setup runs. This avoids a module cycle:
  // communityFeatures imports serverToolsFeatures, which imports this module.
  const {
    updateWebGuildEventSettings,
    updateWebVerificationSettings,
    publishWebVerificationPanel
  } = await import("./communityFeatures.js");
  const {
    updateTicketDashboardSettings,
    publishTicketDashboardPanel,
    moveOpenTicketsToConfiguredCategory
  } = await import("./ticketFeatures.js");
  const { configureOfficialBixieCounters } = await import("./serverToolsFeatures.js");
  const { configureOfficialTemporaryVoice } = await import("./temporaryVoiceFeatures.js");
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
    createdChannels: 0, reusedChannels: 0, syncedChannels: 0, syncedCategories: 0, assignedDevelopers: 0,
    createdPanels: 0, updatedPanels: 0, deletedPanels: 0, autoModCreated: 0,
    deletedLegacyChannels: 0, legacyChannelsPreserved: 0, securedLegacyDeveloperChannels: 0,
    deletedDuplicateChannels: 0, preservedDuplicateChannels: 0,
    deletedDuplicateCategories: 0, preservedDuplicateCategories: 0,
    assignedMembers: 0, assignedBots: 0, assignedBixie: 0,
    deletedDuplicateRoles: 0, migratedDuplicateRoleMembers: 0, preservedDuplicateRoles: 0,
    descriptionUpdated: 0, welcomeScreenUpdated: 0, communityChannelsConnected: 0,
    ticketsConnected: 0, verificationConnected: 0, welcomeConnected: 0,
    countersCreated: 0, countersUpdated: 0, voiceConnected: 0, warnings: []
  };
  try {
    const description = "Comunidad oficial de Bixie · novedades, soporte, herramientas y comunidad. Lee las reglas y verifica tu cuenta.";
    if (guild.description !== description) {
      await guild.edit({ description });
      results.descriptionUpdated++;
    }
  } catch (error) {
    results.warnings.push("No se pudo actualizar la descripción del servidor; revisa que Discord permita editarla: " + String(error.message || error).slice(0, 120));
  }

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
      channels[channelDef.key] = await ensureChannel(guild, category, channelDef, roles, results, categoryDef);
    }
  }

  await assignAutomaticCommunityRoles(guild, roles, botMember, results);
  for (const userId of getBixieDeveloperIds()) {
    const member = await guild.members.fetch(userId).catch(() => null);
    if (member && !member.roles.cache.has(roles.developer.id)) {
      await member.roles.add(roles.developer, "Bixie · lista verificada de desarrolladores");
      results.assignedDevelopers++;
    }
  }
  await cleanupDuplicateManagedRoles(guild, roles, botMember, results);

  await cleanupLegacyManagedChannels(guild, results);
  await cleanupDuplicateManagedChannels(guild, channels, results);
  await cleanupDuplicateManagedCategories(guild, categories, results);
  await secureLegacyDeveloperChannels(guild, categories, roles, results);
  await syncManagedCategories(guild, categories, roles, results);

  if (guild.features?.includes("COMMUNITY")) {
    const communityTargets = [
      ["canal de reglas", () => guild.setRulesChannel(channels.rules)],
      ["canal de anuncios", () => guild.setPublicUpdatesChannel(channels.announcements)],
      ["canal de alertas de seguridad", () => guild.setSafetyAlertsChannel(channels["security-alerts"])]
    ];
    for (const [label, action] of communityTargets) {
      try {
        await action();
        results.communityChannelsConnected++;
      } catch (error) {
        results.warnings.push("No se pudo configurar el " + label + ": " + String(error.message || error).slice(0, 120));
      }
    }
  } else {
    results.warnings.push("Activa Comunidad en Ajustes del servidor para conectar el canal de reglas, anuncios comunitarios y alertas de seguridad de Discord.");
  }

  try {
    if (typeof guild.editWelcomeScreen === "function") {
      await guild.editWelcomeScreen({
        enabled: true,
        description: "¡Hellows! Lee las reglas, verifica tu cuenta y descubre la comunidad de Bixie.",
        welcomeChannels: [
          { channel: channels.welcome.id, description: "Conoce la comunidad y sus primeros pasos." },
          { channel: channels.rules.id, description: "Consulta las normas de convivencia." },
          { channel: channels.guide.id, description: "Sigue la guía para empezar." },
          { channel: channels.verification.id, description: "Completa el CAPTCHA de entrada." },
          { channel: channels.announcements.id, description: "Novedades y avisos oficiales." }
        ]
      });
      results.welcomeScreenUpdated++;
    }
  } catch (error) {
    results.warnings.push("Pantalla de bienvenida de Discord: " + String(error.message || error).slice(0, 160) + ". Comprueba que Comunidad esté activada.");
  }

  try {
    await updateWebGuildEventSettings(guild.id, {
      welcomeChannelId: channels.welcome.id,
      welcomeMode: "both",
      welcomeMessage: "¡Hellows {member}! Bienvenido/a a {server}. Lee las reglas y completa la verificación para entrar a la comunidad.",
      welcomeEmbedTitle: "¡Te damos la bienvenida, {member}!",
      welcomeEmbedDescription: "Ya estás en **{server}**. Empieza por las reglas y el CAPTCHA; después podrás explorar la comunidad de Bixie.",
      welcomeEmbedColor: "A98DF3",
      welcomeDmMessage: "¡Hellows {member}! Gracias por unirte a {server}. Desde aquí puedes leer las reglas, verificarte y conocer las funciones de Bixie.",
      welcomeDmEmbedTitle: "Tu bienvenida a {server}",
      welcomeDmEmbedDescription: "Lee las reglas del servidor y completa el CAPTCHA en Discord para acceder a todos los canales.",
      welcomeDmEmbedColor: "A98DF3",
      goodbyeChannelId: channels.welcome.id,
      goodbyeMode: "both",
      goodbyeMessage: "Hasta luego, {member}. Gracias por compartir un rato con {server}.",
      goodbyeEmbedTitle: "Una despedida de Bixie",
      goodbyeEmbedDescription: "{member} ha salido de la comunidad. ¡Gracias por habernos acompañado!",
      goodbyeEmbedColor: "A98DF3",
      goodbyeDmMessage: "Hasta luego, {member}. Gracias por formar parte de {server}. Te deseamos lo mejor.",
      invitesEnabled: true,
      invitesChannelId: channels.invites.id,
      invitesMessage: "{member} se unió con la invitación de {inviter}. Ahora llevas {inviteCount} usos y {uniqueInviteCount} personas invitadas únicas."
    });
    results.welcomeConnected++;
  } catch (error) {
    results.warnings.push("Bienvenida/despedida: " + String(error.message || error).slice(0, 150));
  }

  try {
    await removeManagedPanel(channels.verification, "verification", results);
    await updateWebVerificationSettings(guild.id, {
      enabled: true, profileType: "entry", channelId: channels.verification.id,
      roleId: roles.verified.id,
      challengeStyle: "code", expiresSeconds: 300, maxAttempts: 5,
      panelId: "main", panelTitle: "🔐 Verificación de Bixie",
      panelDescription: "Pulsa **Verificarme** para recibir por privado un código de un solo uso. Completa el desafío para desbloquear los canales de la comunidad. Nunca compartas códigos, contraseñas ni tokens.",
      panelColor: "A98DF3"
    });
    await publishWebVerificationPanel(guild, "default", "main");
    results.verificationConnected++;
  } catch (error) {
    results.warnings.push("CAPTCHA: " + String(error.message || error).slice(0, 180));
  }

  try {
    await removeManagedPanel(channels.tickets, "tickets", results);
    await updateTicketDashboardSettings(guild.id, {
      panelChannelId: channels.tickets.id, categoryId: categories["ticket-rooms"].id,
      logsChannelId: channels["reports-log"].id, reportChannelId: channels["reports-log"].id,
      supportRoleIds: [roles.support.id, roles.moderator.id, roles.administrator.id, roles.developer.id]
    });
    const movedTickets = await moveOpenTicketsToConfiguredCategory(guild);
    if (movedTickets.skipped) results.warnings.push(movedTickets.skipped + " tickets abiertos no se pudieron mover a la categoría Tickets.");
    await publishTicketDashboardPanel(guild);
    results.ticketsConnected++;
  } catch (error) {
    results.warnings.push("Tickets y reportes: " + String(error.message || error).slice(0, 180));
  }

  try {
    const counters = await configureOfficialBixieCounters(guild, categories.stats, roles);
    results.countersCreated = counters.created;
    results.countersUpdated = counters.updated;
  } catch (error) {
    results.warnings.push("Contadores: " + String(error.message || error).slice(0, 180));
  }

  try {
    await configureOfficialTemporaryVoice(
      guild, channels["voice-create"], categories["temporary-rooms"], roles.verified,
      [roles.developer, roles.administrator, roles.moderator, roles.support]
    );
    results.voiceConnected++;
  } catch (error) {
    results.warnings.push("Voz temporal: " + String(error.message || error).slice(0, 180));
  }

  const panels = buildPanels(guild);
  for (const [key, embed] of Object.entries(panels)) {
    const categoryDefinition = BIXIE_SERVER_SETUP_PLAN.categories.find(item => item.channels.some(channel => channel.panel === key));
    const definition = categoryDefinition?.channels.find(item => item.panel === key);
    const channel = definition ? channels[definition.key] : null;
    const expectedCategory = categoryDefinition ? categories[categoryDefinition.key] : null;
    if (channel && channel.parentId === expectedCategory?.id) {
      if (key === "tickets" || key === "verification") continue;
      await upsertPanel(channel, key, embed, results, buildPanelComponents(guild, key, channels));
    } else if (channel) results.warnings.push("No se publicó el panel " + key + " porque el canal existente está en otra categoría.");
  }

  await setupAutoMod(guild, roles, results);
  return { results, roles, categories, channels };
}

const BIXIE_SELF_ROLE_KEYS = ["artist", "developer-interest", "gamer", "news"];
const BIXIE_SELF_ROLE_LABELS = Object.freeze({
  artist: { label: "Arte y diseño", description: "Ilustración, diseño y proyectos creativos." },
  "developer-interest": { label: "Desarrollo", description: "Programación, creación web y tecnología." },
  gamer: { label: "Videojuegos", description: "Juegos, eventos y comunidades gaming." },
  news: { label: "Avisos de novedades", description: "Recibir avisos sobre cambios y novedades de Bixie." }
});
export async function handleBixieSelfRoleInteraction(interaction) {
  const customId = String(interaction?.customId || "");
  if (!["bixie_self_roles_open", "bixie_self_roles_select"].includes(customId)) return false;
  if (!interaction.guild || String(interaction.guild.id) !== String(process.env.BIXIE_HOME_GUILD_ID || DEFAULT_HOME_GUILD_ID)) {
    await interaction.reply({ content: "Este selector solo está disponible en la comunidad oficial de Bixie.", ephemeral: true }).catch(() => {});
    return true;
  }
  const member = await interaction.guild.members.fetch(interaction.user.id).catch(() => null);
  const bot = interaction.guild.members.me || await interaction.guild.members.fetchMe().catch(() => null);
  if (!member || !bot || !bot.permissions.has(PermissionFlagsBits.ManageRoles)) {
    await interaction.reply({ content: "Bixie no puede administrar roles ahora mismo. Comprueba su permiso Gestionar roles.", ephemeral: true }).catch(() => {});
    return true;
  }
  const definitions = BIXIE_SERVER_SETUP_PLAN.roles.filter(role => BIXIE_SELF_ROLE_KEYS.includes(role.key));
  const available = definitions.map(definition => {
    const role = interaction.guild.roles.cache.find(entry => entry.name === definition.name);
    if (!role || role.managed || role.permissions.bitfield !== 0n || role.position >= bot.roles.highest.position) return null;
    return { definition, role };
  });
  if (available.some(item => !item)) {
    await interaction.reply({ content: "No se pudo cargar uno de los roles opcionales. El equipo debe revisar que existan y estén por debajo del rol de Bixie.", ephemeral: true }).catch(() => {});
    return true;
  }
  if (customId === "bixie_self_roles_open") {
    const menu = new StringSelectMenuBuilder()
      .setCustomId("bixie_self_roles_select")
      .setPlaceholder("Selecciona los roles que quieres tener")
      .setMinValues(0)
      .setMaxValues(available.length)
      .addOptions(available.map(({ definition, role }) => ({
        label: BIXIE_SELF_ROLE_LABELS[definition.key].label,
        description: BIXIE_SELF_ROLE_LABELS[definition.key].description,
        value: definition.key,
        default: member.roles.cache.has(role.id)
      })));
    await interaction.reply({
      content: "Elige tus intereses. Puedes seleccionar varios, cambiar tu elección o dejar el menú vacío para retirar estos roles opcionales. Estos roles no conceden permisos de administración ni moderación.",
      components: [new ActionRowBuilder().addComponents(menu)],
      ephemeral: true,
      allowedMentions: { parse: [] }
    }).catch(() => {});
    return true;
  }
  const chosen = new Set(Array.isArray(interaction.values) ? interaction.values : []);
  if ([...chosen].some(key => !BIXIE_SELF_ROLE_KEYS.includes(key))) {
    await interaction.reply({ content: "Una de las opciones ya no es válida. Abre de nuevo el selector de roles.", ephemeral: true }).catch(() => {});
    return true;
  }
  const added = [], removed = [];
  try {
    for (const { definition, role } of available) {
      const hasRole = member.roles.cache.has(role.id);
      if (chosen.has(definition.key) && !hasRole) { await member.roles.add(role, "Bixie · elección de rol opcional"); added.push(role); }
      else if (!chosen.has(definition.key) && hasRole) { await member.roles.remove(role, "Bixie · actualización de roles opcionales"); removed.push(role); }
    }
    await interaction.update({
      content: "Tus roles opcionales se actualizaron. Añadidos: **" + added.length + "** · retirados: **" + removed.length + "**.",
      components: [], embeds: [], allowedMentions: { parse: [] }
    }).catch(() => {});
  } catch (error) {
    console.error("[BIXIE][SELF-ROLES] No se pudo aplicar la selección:", error.message);
    await interaction.reply({ content: "No se pudo completar toda la selección. Comprueba la jerarquía de roles y vuelve a intentarlo.", ephemeral: true }).catch(() => {});
  }
  return true;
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
      .setDescription("Se sincronizaron los canales propios, se conectaron bienvenida, CAPTCHA y soporte, y solo se retiraron canales antiguos de Bixie que estaban vacíos y marcados.")
      .addFields(
        { name: "Roles", value: item.createdRoles + " creados · " + item.reusedRoles + " reutilizados", inline: true },
        { name: "Categorías", value: item.createdCategories + " creadas · " + item.reusedCategories + " reutilizadas", inline: true },
        { name: "Canales", value: item.createdChannels + " creados · " + item.reusedChannels + " reutilizados · " + item.syncedChannels + " canales · " + item.syncedCategories + " categorías sincronizadas", inline: true },
        { name: "Limpieza", value: item.deletedLegacyChannels + " canales antiguos · " + item.deletedDuplicateChannels + " duplicados · " + item.deletedDuplicateCategories + " categorías vacías retiradas · " + item.securedLegacyDeveloperChannels + " internos restringidos. Conservados: " + item.legacyChannelsPreserved + " antiguos, " + item.preservedDuplicateChannels + " duplicados y " + item.preservedDuplicateCategories + " categorías.", inline: true },
        { name: "Funciones", value: item.welcomeConnected + " bienvenida · " + item.verificationConnected + " CAPTCHA · " + item.ticketsConnected + " tickets · " + item.countersCreated + " contadores creados · " + item.countersUpdated + " actualizados", inline: true },
        { name: "Paneles", value: item.createdPanels + " publicados · " + item.updatedPanels + " actualizados · " + item.deletedPanels + " paneles informativos propios sustituidos", inline: true },
        { name: "Roles automáticos", value: item.assignedMembers + " miembros · " + item.assignedBots + " bots · " + item.assignedBixie + " Bixie · " + item.assignedDevelopers + " desarrolladores", inline: true },
        { name: "Entrada y Comunidad", value: (item.descriptionUpdated ? "Descripción actualizada" : "Descripción sin cambios") + " · " + (item.welcomeScreenUpdated ? "pantalla de bienvenida lista" : "pantalla nativa no modificada") + " · " + item.communityChannelsConnected + "/3 canales nativos configurados", inline: true },
        { name: "Roles duplicados", value: item.migratedDuplicateRoleMembers + " miembros migrados · " + item.deletedDuplicateRoles + " roles retirados · " + item.preservedDuplicateRoles + " conservados", inline: true },
        { name: "Funciones", value: item.voiceConnected + " voz temporal · " + item.countersCreated + " contadores creados · " + item.countersUpdated + " actualizados · " + item.autoModCreated + " reglas AutoMod nuevas", inline: true }
      );
    if (item.warnings.length) embed.addFields({ name: "Pendiente de revisar", value: item.warnings.slice(0, 6).map(value => "• " + value).join("\n").slice(0, 1000) });
    embed.setFooter({ text: "Bixie · Configuración idempotente" });
    await interaction.editReply({ embeds: [embed] });
  } catch (error) {
    await interaction.editReply({ content: String(error.message || "No se pudo completar la configuración.").slice(0, 1800) }).catch(() => {});
  }
  return true;
}
