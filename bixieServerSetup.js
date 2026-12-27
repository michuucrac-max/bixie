import {
  ActionRowBuilder, ButtonBuilder, ButtonStyle, ChannelType, EmbedBuilder,
  PermissionFlagsBits, MessageFlags, SlashCommandBuilder
} from "discord.js";
import { BIXIE_COLORS } from "./bixiePresentation.js";
import { getBixieDeveloperIds, isBixieDeveloper } from "./bixieDevelopers.js";
import { getDiscordJsonStorageStatus } from "./discordJsonStorage.js";
import { isPostgresReady } from "./database.js";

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
    { key: "developer", name: "🧪│𝑫𝒆𝒔𝒂𝒓𝒓𝒐𝒍𝒍𝒂𝒅𝒐𝒓", legacyNames: ["🧪│𝐃𝐞𝐬𝐚𝐫𝐫𝐨𝐥𝐥𝐚𝐝𝐨𝐫"], color: 0x9B87E8, hoist: true, permissions: [
      PermissionFlagsBits.ManageGuild, PermissionFlagsBits.ManageChannels, PermissionFlagsBits.ManageRoles,
      PermissionFlagsBits.ManageMessages, PermissionFlagsBits.ViewAuditLog, PermissionFlagsBits.ModerateMembers,
      PermissionFlagsBits.ManageWebhooks
    ] },
    { key: "administrator", name: "🛡️│𝑨𝒅𝒎𝒊𝒏𝒊𝒔𝒕𝒓𝒂𝒅𝒐𝒓", legacyNames: ["🛡️│𝐀𝐝𝐦𝐢𝐧𝐢𝐬𝐭𝐫𝐚𝐝𝐨𝐫"], color: 0xE58A9B, hoist: true, permissions: [PermissionFlagsBits.Administrator] },
    { key: "moderator", name: "🔨│𝑴𝒐𝒅𝒆𝒓𝒂𝒅𝒐𝒓", legacyNames: ["🔨│𝐌𝐨𝐝𝐞𝐫𝐚𝐝𝐨𝐫"], color: 0x6E9DE0, hoist: true, permissions: [
      PermissionFlagsBits.ManageMessages, PermissionFlagsBits.ModerateMembers, PermissionFlagsBits.KickMembers,
      PermissionFlagsBits.BanMembers, PermissionFlagsBits.ViewAuditLog, PermissionFlagsBits.ManageThreads
    ] },
    { key: "support", name: "🎫│𝑺𝒐𝒑𝒐𝒓𝒕𝒆", legacyNames: ["🎫│𝐒𝐨𝐩𝐨𝐫𝐭𝐞"], color: 0x69B7A4, hoist: true, permissions: [] },
    { key: "verified", name: "✅│𝑽𝒆𝒓𝒊𝒇𝒊𝒄𝒂𝒅𝒐", legacyNames: ["✅│𝐕𝐞𝐫𝐢𝐟𝐢𝐜𝐚𝐝𝐨"], color: 0x000000, hoist: false, permissions: [] },
    { key: "member", name: "🌸│𝑴𝒊𝒆𝒎𝒃𝒓𝒐", legacyNames: ["🌸│𝐌𝐢𝐞𝐦𝐛𝐫𝐨"], color: 0x000000, hoist: false, permissions: [] },
    { key: "bots", name: "🤖│𝑩𝒐𝒕𝒔", legacyNames: ["🤖│Bots"], color: 0x000000, hoist: false, permissions: [] },
    { key: "bixie-bot", name: "💜│𝑩𝒊𝒙𝒊𝒆", legacyNames: ["🤖│Bixie"], color: 0xA98DF3, hoist: true, permissions: [] },
    { key: "contributor", name: "⭐│𝑪𝒐𝒍𝒂𝒃𝒐𝒓𝒂𝒅𝒐𝒓", legacyNames: ["🌟│𝐂𝐨𝐥𝐚𝐛𝐨𝐫𝐚𝐝𝐨𝐫"], color: 0x000000, hoist: false, permissions: [] },
    { key: "artist", name: "🎨│𝑨𝒓𝒕𝒊𝒔𝒕𝒂", legacyNames: ["🎨│𝐀𝐫𝐭𝐢𝐬𝐭𝐚"], color: 0x000000, hoist: false, permissions: [] },
    { key: "developer-interest", name: "🧩│𝑫𝒆𝒔𝒂𝒓𝒓𝒐𝒍𝒍𝒐", legacyNames: ["🧩│𝐃𝐞𝐬𝐚𝐫𝐫𝐨𝐥𝐥𝐨"], color: 0x000000, hoist: false, permissions: [] },
    { key: "gamer", name: "🎮│𝑽𝒊𝒅𝒆𝒐𝒋𝒖𝒆𝒈𝒐𝒔", legacyNames: ["🎮│𝐉𝐮𝐞𝐠𝐨𝐬"], color: 0x000000, hoist: false, permissions: [] },
    { key: "news", name: "📣│𝑨𝒗𝒊𝒔𝒐𝒔", legacyNames: ["📣│𝐀𝐯𝐢𝐬𝐨𝐬"], color: 0x000000, hoist: false, permissions: [] },
    { key: "music", name: "🎵│𝑴𝒖𝒔𝒊𝒄𝒂", legacyNames: [], color: 0x000000, hoist: false, permissions: [] },
    { key: "anime", name: "🍥│𝑨𝒏𝒊𝒎𝒆", legacyNames: [], color: 0x000000, hoist: false, permissions: [] },
    { key: "events", name: "🎉│𝑬𝒗𝒆𝒏𝒕𝒐𝒔", legacyNames: [], color: 0x000000, hoist: false, permissions: [] },
    { key: "booster", name: "🚀│𝑰𝒎𝒑𝒖𝒍𝒔𝒐𝒓", legacyNames: ["💜 Booster", "✨ Impulsor"], color: 0x000000, hoist: true, permissions: [] },
    { key: "color-orange", name: "🧡│𝑵𝒂𝒓𝒂𝒏𝒋𝒂", legacyNames: ["🎨 Durazno"], color: 0xF28C28, hoist: false, permissions: [] },
    { key: "color-yellow", name: "💛│𝑨𝒎𝒂𝒓𝒊𝒍𝒍𝒐", legacyNames: ["🎨 Dorado"], color: 0xF1C40F, hoist: false, permissions: [] },
    { key: "color-blue", name: "💙│𝑨𝒛𝒖𝒍", legacyNames: ["🎨 Cielo"], color: 0x3498DB, hoist: false, permissions: [] },
    { key: "color-red", name: "❤️│𝑹𝒐𝒋𝒐", legacyNames: ["🎨 Rosa"], color: 0xE74C3C, hoist: false, permissions: [] },
    { key: "color-black", name: "🖤│𝑵𝒆𝒈𝒓𝒐", legacyNames: ["🎨 Plata"], color: 0x232323, hoist: false, permissions: [] },
    { key: "color-purple", name: "💜│𝑴𝒐𝒓𝒂", legacyNames: ["🎨 Violeta"], color: 0x8E44AD, hoist: false, permissions: [] },
    { key: "color-pink", name: "🩷│𝑹𝒐𝒔𝒂", legacyNames: ["🎨 Lavanda"], color: 0xF48FB1, hoist: false, permissions: [] },
    { key: "color-green", name: "💚│𝑽𝒆𝒓𝒅𝒆", legacyNames: ["🎨 Menta"], color: 0x2ECC71, hoist: false, permissions: [] },
    { key: "color-brown", name: "🤎│𝑪𝒂𝒇𝒆́", legacyNames: [], color: 0x8D6E63, hoist: false, permissions: [] },
    { key: "rank-10", name: "🌱│𝑺𝒆𝒎𝒊𝒍𝒍𝒂 · 10", legacyNames: [], color: 0x000000, hoist: false, permissions: [] },
    { key: "rank-50", name: "🌿│𝑩𝒓𝒐𝒕𝒆 · 50", legacyNames: [], color: 0x000000, hoist: false, permissions: [] },
    { key: "rank-100", name: "🌸│𝑭𝒍𝒐𝒓𝒆𝒄𝒊𝒆𝒏𝒕𝒆 · 100", legacyNames: [], color: 0x000000, hoist: false, permissions: [] },
    { key: "rank-150", name: "🌷│𝑭𝒍𝒐𝒓 𝒅𝒆 𝒍𝒖𝒏𝒂 · 150", legacyNames: [], color: 0x000000, hoist: false, permissions: [] },
    { key: "rank-200", name: "⭐│𝑬𝒔𝒕𝒓𝒆𝒍𝒍𝒂 · 200", legacyNames: [], color: 0x000000, hoist: false, permissions: [] },
    { key: "rank-250", name: "💎│𝑪𝒓𝒊𝒔𝒕𝒂𝒍 · 250", legacyNames: [], color: 0x000000, hoist: false, permissions: [] },
    { key: "rank-300", name: "✨│𝑪𝒐𝒏𝒔𝒕𝒆𝒍𝒂𝒄𝒊ó𝒏 · 300", legacyNames: [], color: 0x000000, hoist: false, permissions: [] },
    { key: "separator-staff", name: "━━━━ EQUIPO ━━━━", legacyNames: ["──── EQUIPO ────"], color: 0x000000, hoist: true, permissions: [] },
    { key: "separator-community", name: "━━━━ COMUNIDAD ━━━━", legacyNames: ["──── COMUNIDAD ────"], color: 0x000000, hoist: true, permissions: [] },
    { key: "separator-creators", name: "━━━━ CREADORES ━━━━", legacyNames: ["──── CREADORES ────"], color: 0x000000, hoist: true, permissions: [] },
    { key: "separator-colors", name: "━━━━ COLORES ━━━━", legacyNames: [], color: 0x000000, hoist: true, permissions: [] },
    { key: "separator-ranks", name: "━━━━ RANGOS ━━━━", legacyNames: [], color: 0x000000, hoist: true, permissions: [] },
    { key: "separator-supporters", name: "━━━━ APOYOS ━━━━", legacyNames: [], color: 0x000000, hoist: true, permissions: [] }
  ],
  categories: [
    {
      key: "start", name: "📌│EMPIEZA AQUÍ", legacyNames: ["📌│𝐄𝐌𝐏𝐈𝐄𝐙𝐀-𝐀𝐐𝐔Í"], access: "public",
      channels: [
        { key: "welcome", name: "👋│bienvenida", legacyNames: ["👋│𝐁𝐢𝐞𝐧𝐯𝐞𝐧𝐢𝐝𝐚"], description: "Este es el primer paso para conocer la comunidad. Aquí encontrarás la bienvenida, una ruta sencilla para verificarte y los enlaces oficiales de Bixie. Revisa la información antes de continuar.", access: "read-only", panel: "welcome" },
        { key: "rules", name: "📜│reglas", legacyNames: ["📜│𝐑𝐞𝐠𝐥𝐚𝐬"], description: "Consulta aquí las normas de convivencia, privacidad, seguridad, publicaciones y moderación. La participación en la comunidad implica respetar estas reglas y las condiciones de Discord.", access: "read-only", panel: "rules" },
        { key: "guide", name: "🧭│guía-de-inicio", legacyNames: ["🧭│𝐄𝐦𝐩𝐢𝐞𝐳𝐚-𝐀𝐪𝐮í"], description: "Guía práctica para completar la verificación, elegir roles mediante reacciones, encontrar canales y contactar con soporte. Sigue los pasos a tu ritmo y pide ayuda si algo no funciona.", access: "read-only", panel: "guide" },
        { key: "verification", name: "✅│verificación", legacyNames: ["✅│𝐕𝐞𝐫𝐢𝐟𝐢𝐜𝐚𝐜𝐢ó𝐧"], description: "Completa el desafío privado de Bixie para confirmar el acceso. El código es de un solo uso: no lo compartas, no lo publiques y nunca entregues contraseñas o tokens.", access: "read-only", panel: "verification" },
        { key: "announcements", name: "📢│anuncios", legacyNames: ["📢│𝐀𝐧𝐮𝐧𝐜𝐢𝐨𝐬"], description: "Comunicados oficiales sobre cambios, mantenimientos, novedades y avisos importantes. Este canal es de solo lectura para mantener la información visible y ordenada.", access: "read-only", panel: "announcements" }
      ]
    },
    {
      key: "bixie", name: "🤖│BIXIE", legacyNames: ["🤖│𝐁𝐈𝐗𝐈𝐄"], access: "verified",
      channels: [
        { key: "commands", name: "📚│comandos", legacyNames: ["📚│𝐂𝐨𝐦𝐚𝐧𝐝𝐨𝐬"], description: "Consulta los comandos disponibles, sus descripciones y ejemplos de uso. Prueba las funciones en el espacio adecuado y recuerda que algunos comandos requieren permisos específicos.", access: "read-only", panel: "commands" },
        { key: "help", name: "🆘│ayuda", legacyNames: ["🆘│𝐀𝐲𝐮𝐝𝐚"], description: "Encuentra orientación para configurar Bixie, resolver problemas y entender sus herramientas. Cuando una guía no resuelva tu duda, abre un ticket con el contexto necesario.", access: "read-only", panel: "help" },
        { key: "updates", name: "📰│novedades", legacyNames: ["📰│𝐍𝐨𝐯𝐞𝐝𝐚𝐝𝐞𝐬"], description: "Registro de funciones nuevas, mejoras y correcciones de Bixie. Cada publicación debe indicar qué cambió, cuándo se aplicó y si los administradores necesitan realizar alguna acción.", access: "read-only", panel: "updates" },
        { key: "status", name: "📡│estado-de-bixie", legacyNames: ["📡│𝐄𝐬𝐭𝐚𝐝𝐨-𝐝𝐞-𝐁𝐢𝐱𝐢𝐞"], description: "Estado operativo actualizado de Bixie: conexión con Discord, almacenamiento principal, latencia, servidores atendidos y tiempo activo. Los datos se refrescan automáticamente.", access: "read-only", panel: "status" },
        { key: "reaction-roles", name: "🎭│roles-y-colores", legacyNames: ["🎭│elige-tus-roles", "🎭│𝐄𝐥𝐢𝐠𝐞-𝐓𝐮𝐬-𝐑𝐨𝐥𝐞𝐬", "🎟️│roles-por-reacción"], description: "Reacciona a las opciones del panel para activar intereses y avisos. En la sección de colores elige una sola opción; al cambiarla, Bixie retirará el color anterior. Quitar una reacción retira su rol asociado. Estas opciones no otorgan permisos de equipo.", access: "read-only", panel: "reaction-roles" }
      ]
    },
    {
      key: "community", name: "💬│COMUNIDAD", legacyNames: ["💬│𝐂𝐎𝐌𝐔𝐍𝐈𝐃𝐀𝐃"], access: "verified",
      channels: [
        { key: "general", name: "💬│chat-general", legacyNames: ["💬│𝐂𝐡𝐚𝐭-𝐆𝐞𝐧𝐞𝐫𝐚𝐥"], description: "Conversación principal de la comunidad. Comparte novedades, ideas y experiencias; para mantener el chat claro, lleva cada tema específico a su canal correspondiente.", access: "public" },
        { key: "off-topic", name: "☕│fuera-de-tema", legacyNames: [], description: "Conversaciones informales y temas cotidianos que no encajan en otro espacio. Mantén un trato respetuoso, evita el spam y no publiques datos que permitan identificarte fuera de Discord.", access: "public" },
        { key: "questions", name: "❔│preguntas", legacyNames: [], description: "Formula preguntas sobre Bixie, Discord o la comunidad. Incluye el comando o la función que estabas usando y describe el resultado esperado sin compartir credenciales ni información privada.", access: "public" },
        { key: "introductions", name: "🌷│presentaciones", legacyNames: ["🌷│𝐏𝐫𝐞𝐬𝐞𝐧𝐭𝐚𝐜𝐢𝐨𝐧𝐞𝐬"], description: "Preséntate con el nombre o apodo que prefieras, tus intereses y los temas que te gustaría conocer. No publiques edad exacta, dirección, centro educativo, teléfono ni datos que permitan localizarte.", access: "public", panel: "introductions" },
        { key: "goodbye", name: "🌙│despedidas", legacyNames: ["🌙│𝐃𝐞𝐬𝐩𝐞𝐝𝐢𝐝𝐚𝐬"], description: "Registro de despedidas de la comunidad. Mantén el respeto hacia quienes se marchan y evita especular sobre sus motivos o compartir conversaciones privadas.", access: "read-only" },
        { key: "boosts", name: "✨│impulsos", legacyNames: ["✨│𝐁𝐨𝐨𝐬𝐭𝐬"], description: "Mensajes de agradecimiento a quienes impulsan el servidor. Aquí se reconoce el apoyo y se informa de las novedades relacionadas con las ventajas de la comunidad.", access: "read-only" },
        { key: "media", name: "🎨│galería", legacyNames: ["🎨│𝐌𝐞𝐝𝐢𝐚"], description: "Comparte ilustraciones, capturas y proyectos propios. Acredita las obras ajenas, respeta sus licencias y solicita permiso antes de republicar contenido de otra persona.", access: "public" },
        { key: "events", name: "🎉│eventos", legacyNames: ["🎉│𝐄𝐯𝐞𝐧𝐭𝐨𝐬"], description: "Agenda de actividades y encuentros. Cada convocatoria debe incluir objetivo, fecha, hora con zona horaria, lugar, requisitos y forma de participar.", access: "public", panel: "events" },
        { key: "suggestions", name: "💡│sugerencias", legacyNames: ["💡│𝐒𝐮𝐠𝐞𝐫𝐞𝐧𝐜𝐢𝐚𝐬"], description: "Propón cambios concretos para Bixie o para la comunidad. Explica qué problema resuelve tu idea y revisa las propuestas existentes antes de publicar otra similar.", access: "public", panel: "suggestions" },
        { key: "babel", name: "🗼│torre-de-babel", legacyNames: ["🗼│𝐓𝐨𝐫𝐫𝐞-𝐃𝐞-𝐁𝐚𝐛𝐞𝐥"], description: "Espacio de acceso a la Torre de Babel global. Cada aportación se convierte en un bloque compartido; consulta el intervalo entre publicaciones y evita incluir información personal.", access: "public", panel: "babel" },
        { key: "invites", name: "📨│invitaciones", legacyNames: ["📨│𝐈𝐧𝐯𝐢𝐭𝐚𝐜𝐢𝐨𝐧𝐞𝐬"], description: "Consulta cómo se registran las invitaciones y revisa tus estadísticas. No envíes invitaciones repetidas, engañosas ni mensajes masivos para aumentar los conteos.", access: "read-only", panel: "invites" }
      ]
    },
    {
      key: "interests", name: "🎨│INTERESES Y AFICIONES", legacyNames: [], access: "verified",
      channels: [
        { key: "video-games", name: "🎮│videojuegos", legacyNames: [], description: "Comparte partidas, recomendaciones, noticias y capturas de videojuegos. Usa avisos de spoiler cuando corresponda y respeta los gustos, límites y tiempos de los demás.", access: "public" },
        { key: "anime-manga", name: "🍥│anime-y-manga", legacyNames: [], description: "Conversaciones sobre anime, manga, personajes y estrenos. Señala los spoilers con claridad y evita publicar filtraciones o contenido que no corresponda a la comunidad.", access: "public" },
        { key: "music", name: "🎵│música", legacyNames: [], description: "Comparte artistas, canciones, álbumes y recomendaciones. Añade contexto a tus publicaciones y respeta los derechos de autor y las preferencias musicales de cada persona.", access: "public" },
        { key: "memes", name: "😂│memes-y-humor", legacyNames: [], description: "Publica humor y memes que puedan disfrutar los demás. Evita el contenido discriminatorio, el acoso dirigido, el spam y las bromas que expongan información privada.", access: "public" },
        { key: "creations", name: "🧵│taller-creativo", legacyNames: [], description: "Muestra bocetos, procesos, proyectos y trabajos en desarrollo. Acredita recursos ajenos y procura que los comentarios sean constructivos y respetuosos.", access: "public" },
        { key: "recommendations", name: "💌│recomendaciones", legacyNames: [], description: "Recomienda juegos, herramientas, música, series y actividades. Explica por qué las sugieres y avisa si una publicación contiene spoilers o temas delicados.", access: "public" }
      ]
    },
    {
      key: "support", name: "🎫│SOPORTE", legacyNames: ["💌│AYUDA Y SOPORTE", "🎫│𝐒𝐎𝐏𝐎𝐑𝐓𝐄"], access: "verified",
      channels: [
        { key: "tickets", name: "🎫│crear-ticket", legacyNames: ["🎫│𝐂𝐫𝐞𝐚𝐫-𝐓𝐢𝐜𝐤𝐞𝐭"], description: "Abre una conversación privada seleccionando la categoría adecuada. Describe tu consulta con claridad y adjunta solo las pruebas necesarias; el acceso queda limitado al personal autorizado.", access: "read-only", panel: "tickets" },
        { key: "report", name: "🚩│reportar-un-problema", legacyNames: ["🐛│𝐑𝐞𝐩𝐨𝐫𝐭𝐚𝐫-𝐄𝐫𝐫𝐨𝐫"], description: "Envía reportes de errores, problemas de seguridad o conductas que incumplan las reglas. Explica qué ocurrió, dónde y cuándo; evita publicar pruebas privadas en canales públicos.", access: "read-only", panel: "report" }
      ]
    },
    {
      key: "ticket-rooms", name: "🎟️│TICKETS", legacyNames: ["🎟️│Tickets"], access: "private-staff", channels: []
    },
    {
      key: "stats", name: "📊│ESTADÍSTICAS Y RANGOS", legacyNames: ["📈│𝐄𝐒𝐓𝐀𝐃Í𝐒𝐓𝐈𝐂𝐀𝐒"], access: "verified",
      channels: [
        { key: "level-ups", name: "🏆│rangos-y-logros", legacyNames: [], description: "Anuncios de hitos de experiencia y reconocimientos por actividad. Los rangos son decorativos, se obtienen de forma automática y no conceden permisos de moderación.", access: "read-only", panel: "level-ups" }
      ]
    },
    {
      key: "security", name: "🔐│SEGURIDAD", legacyNames: ["🔐│𝐒𝐄𝐆𝐔𝐑𝐈𝐃𝐀𝐃"], access: "private-mod",
      channels: [
        { key: "security-alerts", name: "🚨│alertas-de-seguridad", legacyNames: ["🚨│𝐀𝐥𝐞𝐫𝐭𝐚𝐬-𝐒𝐞𝐠𝐮𝐫𝐢𝐝𝐚𝐝"], description: "Alertas privadas sobre eventos de seguridad, bloqueos de AutoMod y actividad que requiere revisión. Registra hechos verificables y limita la información personal a lo estrictamente necesario.", access: "private-mod", panel: "security" },
        { key: "mod-log", name: "📋│registro-de-moderación", legacyNames: ["📋│𝐑𝐞𝐠𝐢𝐬𝐭𝐫𝐨𝐬-𝐌𝐨𝐝𝐞𝐫𝐚𝐜𝐢ó𝐧"], description: "Historial privado de acciones de moderación y cambios relevantes. Registra el motivo y el contexto de cada medida para mantener continuidad y facilitar revisiones justas.", access: "private-mod" },
        { key: "reports-log", name: "📨│registro-de-reportes", legacyNames: ["📨│𝐑𝐞𝐩𝐨𝐫𝐭𝐞𝐬"], description: "Bandeja privada de reportes y casos derivados de soporte. Conserva únicamente las pruebas necesarias, evita reenviar datos personales y limita el acceso al equipo responsable.", access: "private-staff" }
      ]
    },
    {
      key: "staff", name: "🔒│EQUIPO", legacyNames: ["🔒│𝐄𝐐𝐔𝐈𝐏𝐎"], access: "private-staff",
      channels: [
        { key: "staff-chat", name: "💬│chat-del-equipo", legacyNames: ["💬│𝐂𝐡𝐚𝐭-𝐒𝐭𝐚𝐟𝐟"], description: "Coordinación diaria del equipo. Utiliza este espacio para consultas operativas y deja las decisiones importantes documentadas en el canal de planificación.", access: "private-staff" },
        { key: "staff-planning", name: "🗓️│planificación", legacyNames: ["🗓️│𝐏𝐥𝐚𝐧𝐢𝐟𝐢𝐜𝐚𝐜𝐢ó𝐧"], description: "Organiza tareas, responsables, fechas y prioridades. Registra acuerdos y avances para que cada integrante del equipo disponga del mismo contexto.", access: "private-staff" },
        { key: "dev-lab", name: "🧰│laboratorio-dev", legacyNames: ["🧰│𝐃𝐞𝐯-𝐋𝐚𝐛"], description: "Entorno privado para probar cambios, reproducir errores y documentar resultados antes de publicar. Nunca guardes contraseñas, tokens ni secretos en mensajes o archivos.", access: "private-dev" }
      ]
    },
    {
      key: "voice", name: "🎙️│VOZ", legacyNames: ["🎙️│𝐕𝐎𝐙"], access: "verified",
      channels: [
        { key: "voice-general", name: "🔊│voz-general", legacyNames: ["🔊│𝐕𝐨𝐳-𝐆𝐞𝐧𝐞𝐫𝐚𝐥"], description: "Sala de voz para conversar, conocerse o trabajar en compañía. Respeta los turnos, evita sonidos molestos y solicita permiso antes de grabar o transmitir a otras personas.", access: "voice" },
        { key: "voice-games", name: "🎮│voz-y-juegos", legacyNames: ["🎮│𝐕𝐨𝐳-𝐒𝐨𝐩𝐨𝐫𝐭𝐞"], description: "Sala para partidas y actividades cooperativas. Indica qué juego propones, respeta las decisiones del grupo y evita presionar a quienes no quieran participar.", access: "voice" },
        { key: "voice-create", name: "➕│crear-sala", legacyNames: ["➕│Crear-sala"], description: "Entra para abrir una sala temporal desde el panel de Bixie. Podrás ajustar nombre, límite y privacidad; la sala se elimina cuando queda vacía.", access: "voice" }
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
      PermissionFlagsBits.AttachFiles, PermissionFlagsBits.AddReactions, PermissionFlagsBits.ManageMessages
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
      colors: { primaryColor: definition.color },
      hoist: Boolean(definition.hoist),
      mentionable: false,
      permissions: definition.permissions
    }, "Bixie · normalizar rol de la comunidad");
    results.reusedRoles++;
    return role;
  }
  role = await guild.roles.create({
    name: definition.name,
    colors: { primaryColor: definition.color },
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
    guild.client.user?.bannerURL?.({ extension: guild.client.user.banner?.startsWith("a_") ? "gif" : "png", size: 1024 }) ||
    getBixiePublicBaseUrl() + "/assets/molly-banner.webp";
  if (avatar) embed.setThumbnail(avatar);
  if (banner && ["welcome", "rules", "announcements", "updates", "reaction-roles", "events", "status"].includes(key)) embed.setImage(banner);
  return embed;
}

function getBixiePublicBaseUrl() {
  const fallback = "https://bixie.go.altare.global";
  try {
    const parsed = new URL(String(process.env.PUBLIC_BASE_URL || fallback));
    return parsed.protocol === "https:" ? parsed.origin : fallback;
  } catch {
    return fallback;
  }
}

function buildPanels(guild) {
  const base = getBixiePublicBaseUrl();
  const client = guild.client;
  const storage = getDiscordJsonStorageStatus();
  const primaryStorageReady = storage.primary ? storage.ready : isPostgresReady();
  const ready = Boolean(client?.isReady?.() && primaryStorageReady);
  const latency = client?.isReady?.() && Number.isFinite(client.ws?.ping) ? Math.max(0, Math.round(client.ws.ping)) : null;
  const guildCount = client?.isReady?.() ? client.guilds.cache.size : 0;
  const memberCount = client?.isReady?.()
    ? client.guilds.cache.reduce((sum, entry) => sum + (Number(entry.memberCount) || 0), 0)
    : 0;
  const uptimeSeconds = Math.floor(process.uptime());
  const uptimeLabel = uptimeSeconds < 3600
    ? Math.floor(uptimeSeconds / 60) + " min"
    : Math.floor(uptimeSeconds / 3600) + " h " + Math.floor((uptimeSeconds % 3600) / 60) + " min";
  return {
    welcome: makePanel(guild, "welcome", "🌷 Bienvenido a bixie’s heaven | factory", "Te damos la bienvenida a la comunidad oficial de Bixie. Este servidor es el punto de información y comunicación del proyecto: aquí encontrarás novedades, documentación, asistencia, sugerencias y espacios para compartir tus ideas.", [
      { name: "¿Qué es Bixie?", value: "Bixie es un bot de Discord que reúne herramientas de administración, moderación, seguridad, automatización y entretenimiento. Su dashboard web permite configurar las funciones del bot y consultar la información de cada servidor." },
      { name: "Antes de empezar", value: "Lee las reglas, completa el CAPTCHA y revisa el panel de roles por reacción. Puedes presentarte con el apodo que prefieras; no necesitas publicar tu edad, ubicación ni datos personales." },
      { name: "Documentos y enlaces oficiales", value: "[Página web](" + base + ") · [Dashboard](" + base + "/dashboard)\n[Términos de servicio](" + base + "/terms) · [Privacidad y cookies](" + base + "/privacy)\n[Donaciones](" + base + "/donate) · [Repositorio oficial](https://github.com/michuucrac-max/molly)\n[Servidor oficial](https://discord.gg/Ep5PucrYQP)" }
    ]),
    rules: makePanel(guild, "rules", "📜 Reglas de bixie’s heaven | factory", [
      "**01 · Respeto y convivencia.** Trata a todas las personas con educación. No se permiten acoso, amenazas, discriminación, humillaciones ni ataques personales.",
      "**02 · Privacidad primero.** No solicites ni publiques direcciones, teléfonos, centro educativo, ubicación, edad exacta, documentos, contraseñas, tokens o conversaciones privadas. Comparte solo lo imprescindible.",
      "**03 · Seguridad y protección.** No envíes phishing, archivos sospechosos, enlaces engañosos, suplantaciones ni instrucciones para perjudicar cuentas o servidores. Informa los riesgos al equipo mediante un ticket.",
      "**04 · Contenido apropiado.** Mantén el contenido dentro de las normas de Discord y de la temática de cada canal. No publiques material sexual, íntimo, explotador o que sexualice a menores.",
      "**05 · Consentimiento y límites.** Respeta un “no”, una petición de parar y los límites que indique otra persona. No presiones a nadie para compartir imágenes, datos, conversaciones privadas o continuar una interacción.",
      "**06 · Canales correctos.** Publica cada tema en el canal correspondiente. Utiliza avisos de spoiler y no conviertas los espacios de soporte o anuncios en chats generales.",
      "**07 · Sin spam ni publicidad no autorizada.** Evita flood, menciones masivas, mensajes repetidos, invitaciones insistentes y promociones sin permiso del equipo.",
      "**08 · Identidad e integridad.** No suplantes a miembros, moderadores ni a Bixie. No uses cuentas alternativas para evadir sanciones ni manipules reportes, sorteos o sistemas de actividad.",
      "**09 · Voz y actividades.** No interrumpas deliberadamente, no reproduzcas sonidos molestos y no grabes ni difundas conversaciones sin permiso de quienes participan.",
      "**10 · Creaciones y derechos.** Acredita el trabajo ajeno, respeta las licencias y no presentes contenido de otras personas como propio.",
      "**11 · Reportes responsables.** Envía pruebas relevantes por los canales privados. No publiques acusaciones, datos personales ni capturas sensibles en el chat general.",
      "**12 · Moderación y apelaciones.** El equipo puede retirar contenido, limitar funciones o aplicar sanciones proporcionales según la gravedad y los antecedentes. Si consideras que hubo un error, solicita una revisión privada."
    ].join("\n\n") + "\n\n**Documentación:** [Términos de servicio](" + base + "/terms) · [Política de privacidad](" + base + "/privacy)"),
    announcements: makePanel(guild, "announcements", "Anuncios oficiales", "Este canal reúne los avisos importantes de la comunidad: cambios de organización, novedades, mantenimientos y comunicados del equipo. Es un espacio de solo lectura para que la información oficial no se pierda entre conversaciones. Revisa las fechas de cada publicación y consulta el centro de ayuda cuando necesites contexto."),
    guide: makePanel(guild, "guide", "🧭 Guía de llegada", "**1 · Conoce el espacio.** Lee las reglas y utiliza cada canal para el tema que le corresponde.\n\n**2 · Verifica tu cuenta.** Entra en verificación y completa el CAPTCHA privado. Bixie nunca te pedirá tu contraseña, token ni códigos de autenticación.\n\n**3 · Personaliza tu perfil.** Elige intereses, avisos y un color para tu nombre. Puedes cambiarlo cuando quieras.\n\n**4 · Encuentra tu lugar.** Preséntate, participa en conversaciones, comparte proyectos o entra a las salas de voz.\n\n**5 · Participa en actividades.** Consulta eventos, retos y la Torre de Babel global.\n\n**6 · Pide ayuda.** Abre un ticket privado para consultas y utiliza reportes para avisar de errores o problemas de seguridad."),
    verification: makePanel(guild, "verification", "Verificación", "Este espacio está reservado para el CAPTCHA de entrada. Pulsa **Verificarme** en el panel interactivo y sigue las instrucciones que recibas por privado. Cuando termines correctamente, Bixie asignará el rol **Verificado** y permitirá el acceso a los canales de la comunidad.\n\nBixie nunca te pedirá tu contraseña ni tu token. No compartas códigos de un solo uso con otras personas."),
    commands: makePanel(guild, "commands", "Guía de comandos", "Puedes utilizar los comandos Slash desde el menú de Discord o escribir un comando con alguno de estos prefijos: \x60b;\x60, \x60b!\x60, \x60bix\x60 o \x60bixie\x60. Las descripciones de los comandos están en español. Usa \x60/help\x60 para consultar la lista disponible y recuerda que algunos comandos solo aparecen cuando el servidor o tu rol tienen los permisos correspondientes."),
    help: makePanel(guild, "help", "🆘 Centro de ayuda de Bixie", "¿Tienes una duda sobre comandos, configuración o seguridad? Empieza por el manual. Si necesitas administrar un servidor, abre el dashboard con tu cuenta de Discord. Para un problema que requiera atención del equipo, crea un ticket privado desde este servidor.", [
      { name: "📖 Manual oficial", value: base + "/help", inline: true },
      { name: "⚙️ Dashboard", value: base + "/dashboard", inline: true },
      { name: "🗼 Torre de Babel", value: base + "/babel", inline: true }
    ]),
    updates: makePanel(guild, "updates", "Novedades de Bixie", "Aquí se publican nuevas funciones, mejoras y correcciones. Cada aviso debe explicar qué cambió y si administradores o miembros tienen que hacer algo. Consulta el manual actualizado y el registro de cambios en: " + base + "/help"),
    status: makePanel(guild, "status", ready ? "🟢 Bixie está en línea" : "🟠 Bixie está iniciando o tiene una incidencia", ready
      ? "Estado calculado desde la conexión real con Discord y el almacenamiento principal. El panel se actualiza automáticamente; consulta la API pública para ver la última lectura."
      : "Bixie aún no confirma todos los servicios principales. El panel volverá a comprobar el estado automáticamente cuando la conexión y el almacenamiento estén disponibles.", [
        { name: "Conexión de Discord", value: ready ? "Conectada" : "No disponible", inline: true },
        { name: "Almacenamiento principal", value: primaryStorageReady ? (storage.primary ? "Discord · disponible" : "PostgreSQL · disponible") : "No disponible", inline: true },
        { name: "Latencia de Gateway", value: latency === null ? "Sin medición" : latency + " ms", inline: true },
        { name: "Servidores", value: String(guildCount), inline: true },
        { name: "Miembros aproximados", value: memberCount.toLocaleString("es-CO"), inline: true },
        { name: "Tiempo activo", value: uptimeLabel, inline: true },
        { name: "Comprobación pública", value: "[Consultar estado en vivo](" + base + "/api/public-status)", inline: false }
      ]),
    invites: makePanel(guild, "invites", "Invitaciones de la comunidad", "Bixie registra las invitaciones para mostrar la participación de cada persona en el crecimiento del servidor. Usa \x60/invites status\x60 para consultar tus estadísticas. El registro distingue los usos totales de las personas únicas y no convierte las invitaciones en permisos especiales ni en una obligación para participar."),
    introductions: makePanel(guild, "introductions", "Preséntate", "¡Te damos la bienvenida! Comparte cómo quieres que te llamemos, tus intereses y qué espacios de la comunidad te gustaría conocer. Puedes hablar de tus proyectos o juegos favoritos, pero evita publicar datos personales, enlaces privados o información que permita localizarte fuera de Discord."),
    suggestions: makePanel(guild, "suggestions", "Sugerencias", "Explica qué te gustaría mejorar, qué problema resolvería tu propuesta y cómo podría funcionar. Mantén una idea por mensaje para que el equipo pueda revisarla y responder con claridad. Los errores de funcionamiento y los problemas que incluyan información privada deben enviarse mediante el canal de reportes o un ticket."),
    babel: makePanel(guild, "babel", "Torre de Babel", "La Torre de Babel es una construcción global formada por bloques de mensajes de la comunidad. Puedes explorar las aportaciones y consultar cómo crece desde la página oficial. Cada persona dispone de un intervalo de una hora entre aportaciones para que más miembros puedan participar: " + base + "/babel"),
    tickets: makePanel(guild, "tickets", "Centro de soporte", "Selecciona una categoría en el menú para abrir una conversación privada con el equipo. Describe tu consulta con contexto suficiente y adjunta solo la información necesaria. El canal será visible para ti y para el personal autorizado; puedes añadir participantes cuando sea necesario. No incluyas contraseñas, tokens ni datos de pago."),
    report: makePanel(guild, "report", "Reportar un problema", "Utiliza el botón de reporte para enviar una incidencia al equipo sin publicarla en el chat general. Describe qué estabas haciendo, qué esperabas que ocurriera y qué sucedió. Puedes adjuntar capturas o archivos de prueba. No incluyas contraseñas, códigos, tokens ni datos personales de terceros."),
    security: makePanel(guild, "security", "🔐 Centro de seguridad", "Área privada para alertas, revisiones y registros del equipo autorizado. La entrada se protege con CAPTCHA y las reglas de AutoMod ayudan a frenar spam y menciones masivas. Los reportes de miembros se revisan con discreción. No compartas capturas con datos personales fuera de los canales privados autorizados."),
    "reaction-roles": makePanel(guild, "reaction-roles", "🎭 Intereses y colores", "Reacciona directamente a este mensaje para configurar tu perfil. En intereses puedes elegir varias opciones y añadir o retirar las reacciones cuando quieras. En colores puedes elegir una sola opción: al reaccionar a otro color, Bixie retirará el anterior. Si eliminas una reacción, también se elimina su rol. Ninguna elección da permisos de moderación o administración.", [
      { name: "Intereses y avisos · puedes elegir varios", value: "🎨 Arte y diseño\n💻 Desarrollo y tecnología\n🎮 Videojuegos\n🎵 Música\n🍥 Anime y manga\n🎉 Eventos\n📣 Novedades" },
      { name: "Colores · solo uno a la vez", value: "🧡 Naranja\n💛 Amarillo\n💙 Azul\n❤️ Rojo\n🖤 Negro\n💜 Mora\n🩷 Rosa\n💚 Verde\n🤎 Café" }
    ]),
    "events": makePanel(guild, "events", "Agenda de la comunidad", "Consulta aquí los encuentros, actividades y convocatorias de Bixie. Cada publicación debe incluir una descripción, fecha, hora con zona horaria, lugar, requisitos y forma de participar. Activa la reacción de Eventos en el panel de roles para recibir avisos."),
    "level-ups": makePanel(guild, "level-ups", "🏆 Rangos y logros", "Tu participación positiva suma experiencia y permite desbloquear reconocimientos en determinados hitos. Bixie asigna automáticamente los rangos 10, 50, 100, 150, 200, 250 y 300. Son roles decorativos: no sustituyen la verificación ni conceden permisos de equipo o moderación.")  };
}

function buildPanelComponents(guild, key, channels) {
  const channelUrl = channelKey => channels[channelKey]
    ? "https://discord.com/channels/" + guild.id + "/" + channels[channelKey].id
    : "";
  const web = getBixiePublicBaseUrl();
  const links = {
    welcome: [["Abrir reglas", channelUrl("rules")]],
    guide: [["Ir a verificación", channelUrl("verification")]],
    commands: [["Consultar manual", web + "/help"]],
    help: [["Abrir dashboard", web + "/dashboard"], ["Consultar manual", web + "/help"]],
    status: [["Consultar estado", web + "/api/public-status"]],
    invites: [["Abrir dashboard", web + "/dashboard"]],
    babel: [["Abrir la Torre de Babel", web + "/babel"]],
    security: [["Abrir dashboard de Bixie", web + "/dashboard"]]
  };
  const rows = [];
  if (key === "report") {
    rows.push(new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId("bixie_quick_report").setLabel("Enviar reporte").setStyle(ButtonStyle.Primary)
    ));
    return rows;
  }
  const buttons = (links[key] || []).filter(([, url]) => url).slice(0, 2).map(([label, url]) =>
    new ButtonBuilder().setLabel(label).setStyle(ButtonStyle.Link).setURL(url)
  );
  if (buttons.length) rows.push(new ActionRowBuilder().addComponents(...buttons));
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
  const messages = await channel.messages.fetch({ limit: 100 }).catch(() => null);
  const markers = [setupPanelMarker(key), "[BIXIE-SETUP:" + key + "]"];
  const matches = [...(messages?.values?.() || [])].filter(message =>
    message.author?.id === channel.client.user.id &&
    message.embeds?.some(item => markers.some(marker => String(item.footer?.text || "").includes(marker)))
  );
  const existing = matches[0] || null;
  let panelMessage = existing;
  if (existing) {
    panelMessage = await existing.edit({ embeds: [embed], components, allowedMentions: { parse: [] } });
    results.updatedPanels++;
    for (const duplicate of matches.slice(1)) {
      try {
        await duplicate.delete("Bixie · eliminar panel duplicado y conservar la versión actualizada");
        results.deletedDuplicatePanels++;
      } catch (error) {
        results.warnings.push("No se pudo retirar un panel duplicado de " + key + ": " + String(error.message || error).slice(0, 100));
      }
    }
  } else {
    panelMessage = await channel.send({ embeds: [embed], components, allowedMentions: { parse: [] } });
    results.createdPanels++;
  }
  return panelMessage;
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

function bogotaDateKey(value) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return null;
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Bogota", year: "numeric", month: "2-digit", day: "2-digit"
  }).formatToParts(date);
  const fields = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return fields.year + "-" + fields.month + "-" + fields.day;
}

export function isDiscordChannelCreatedToday(channel, now = Date.now()) {
  const createdAt = Number(channel?.createdTimestamp || channel?.createdAt?.getTime?.() || 0);
  return createdAt > 0 && bogotaDateKey(createdAt) === bogotaDateKey(now);
}

async function cleanupOldEmptyChannelsAndCategories(guild, channels, categories, results) {
  const canonicalChannelIds = new Set(Object.values(channels).filter(Boolean).map(channel => String(channel.id)));
  const canonicalCategoryIds = new Set(Object.values(categories).filter(Boolean).map(category => String(category.id)));
  for (const channel of [...guild.channels.cache.values()]) {
    if (![ChannelType.GuildText, ChannelType.GuildVoice].includes(channel.type)) continue;
    if (canonicalChannelIds.has(String(channel.id)) || isDiscordChannelCreatedToday(channel)) continue;
    if (String(channel.topic || "").startsWith("Ticket #")) {
      results.preservedOldChannels++;
      continue;
    }
    if (channel.type === ChannelType.GuildVoice && Number(channel.members?.size || 0) > 0) {
      results.preservedOldChannels++;
      continue;
    }
    const safe = await canSafelyRemoveManagedTextChannel(channel, guild, results, "canal anterior a la actualización");
    if (!safe) {
      results.preservedOldChannels++;
      continue;
    }
    try {
      await channel.delete("Bixie · retirar canal antiguo vacío durante la limpieza de la estructura oficial");
      results.deletedOldEmptyChannels++;
    } catch (error) {
      results.preservedOldChannels++;
      results.warnings.push("No se pudo retirar el canal antiguo " + channel.name + ": " + String(error.message || error).slice(0, 100));
    }
  }

  for (const category of [...guild.channels.cache.values()]) {
    if (category.type !== ChannelType.GuildCategory ||
        canonicalCategoryIds.has(String(category.id)) ||
        isDiscordChannelCreatedToday(category)) continue;
    const children = guild.channels.cache.filter(channel => channel.parentId === category.id);
    if (children.size) {
      results.preservedOldCategories++;
      continue;
    }
    try {
      await category.delete("Bixie · retirar categoría antigua vacía durante la limpieza de la estructura oficial");
      results.deletedOldEmptyCategories++;
    } catch (error) {
      results.preservedOldCategories++;
      results.warnings.push("No se pudo retirar la categoría antigua " + category.name + ": " + String(error.message || error).slice(0, 100));
    }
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
        if (roles["separator-community"] && !member.roles.cache.has(roles["separator-community"].id)) {
          await member.roles.add(roles["separator-community"], "Bixie · agrupar miembros de la comunidad");
        }
        const hasStaffRole = ["developer", "administrator", "moderator", "support"].some(key => roles[key] && member.roles.cache.has(roles[key].id));
        if (hasStaffRole && roles["separator-staff"] && !member.roles.cache.has(roles["separator-staff"].id)) {
          await member.roles.add(roles["separator-staff"], "Bixie · agrupar al equipo");
        }
        const hasCreatorRole = ["artist", "contributor"].some(key => roles[key] && member.roles.cache.has(roles[key].id));
        if (hasCreatorRole && roles["separator-creators"] && !member.roles.cache.has(roles["separator-creators"].id)) {
          await member.roles.add(roles["separator-creators"], "Bixie · agrupar creadores");
        }
        const colorRoleKeys = ["color-rose", "color-peach", "color-gold", "color-mint", "color-sky", "color-lavender", "color-violet", "color-silver"];
        if (colorRoleKeys.some(key => roles[key] && member.roles.cache.has(roles[key].id)) && roles["separator-colors"] && !member.roles.cache.has(roles["separator-colors"].id)) {
          await member.roles.add(roles["separator-colors"], "Bixie · agrupar perfiles con color");
        }
        const rankRoleKeys = ["rank-10", "rank-50", "rank-100", "rank-150", "rank-200", "rank-250", "rank-300"];
        if (rankRoleKeys.some(key => roles[key] && member.roles.cache.has(roles[key].id)) && roles["separator-ranks"] && !member.roles.cache.has(roles["separator-ranks"].id)) {
          await member.roles.add(roles["separator-ranks"], "Bixie · agrupar rangos");
        }
        if (member.premiumSince && roles.booster) {
          if (!member.roles.cache.has(roles.booster.id)) {
            await member.roles.add(roles.booster, "Bixie · reconocimiento por boost activo");
            results.assignedBoosters++;
          }
          if (roles["separator-supporters"] && !member.roles.cache.has(roles["separator-supporters"].id)) {
            await member.roles.add(roles["separator-supporters"], "Bixie · agrupar apoyos activos");
          }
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
  const findRole = key => {
    const definition = definitions.find(item => item.key === key);
    return definition
      ? member.guild.roles.cache.find(item => item.name === definition.name || (definition.legacyNames || []).includes(item.name))
      : null;
  };
  const botMember = member.guild.members.me || await member.guild.members.fetchMe().catch(() => null);
  if (!botMember?.permissions.has(PermissionFlagsBits.ManageRoles)) return false;
  const canAssign = role => Boolean(role && !role.managed && role.id !== member.guild.id && role.position < botMember.roles.highest.position);
  const addRole = async (role, reason) => {
    if (!canAssign(role) || member.roles.cache.has(role.id)) return false;
    await member.roles.add(role, reason);
    return true;
  };
  try {
    const baseRole = findRole(member.user?.bot ? "bots" : "member");
    await addRole(baseRole, "Bixie · rol base automático al entrar");

    const developerRole = findRole("developer");
    const isListedDeveloper = getBixieDeveloperIds().map(String).includes(String(member.id));
    if (isListedDeveloper && await addRole(developerRole, "Bixie · lista verificada de desarrolladores")) {
      const staffSeparator = findRole("separator-staff");
      await addRole(staffSeparator, "Bixie · agrupar al equipo");
    }

    const communitySeparator = findRole("separator-community");
    await addRole(communitySeparator, "Bixie · agrupar miembros de la comunidad");

    const boosterRole = member.premiumSince ? findRole("booster") : null;
    let hasBoosterRole = Boolean(boosterRole && member.roles.cache.has(boosterRole.id));
    if (boosterRole && canAssign(boosterRole) && !hasBoosterRole) {
      hasBoosterRole = await addRole(boosterRole, "Bixie · reconocimiento por boost activo");
    }
    if (hasBoosterRole) {
      const supporterSeparator = findRole("separator-supporters");
      await addRole(supporterSeparator, "Bixie · agrupar apoyos activos");
    }

    if (member.id === member.client.user?.id) {
      await addRole(findRole("bixie-bot"), "Bixie · identificar el bot oficial");
    }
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
    publishWebVerificationPanel,
    configureOfficialBixieRoleSystems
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
    createdPanels: 0, updatedPanels: 0, deletedPanels: 0, deletedDuplicatePanels: 0, autoModCreated: 0,
    deletedLegacyChannels: 0, legacyChannelsPreserved: 0, securedLegacyDeveloperChannels: 0,
    deletedOldEmptyChannels: 0, preservedOldChannels: 0, deletedOldEmptyCategories: 0, preservedOldCategories: 0,
    deletedDuplicateChannels: 0, preservedDuplicateChannels: 0,
    deletedDuplicateCategories: 0, preservedDuplicateCategories: 0,
    assignedMembers: 0, assignedBots: 0, assignedBixie: 0, assignedBoosters: 0,
    deletedDuplicateRoles: 0, migratedDuplicateRoleMembers: 0, preservedDuplicateRoles: 0,
    nameUpdated: 0, descriptionUpdated: 0, welcomeScreenUpdated: 0, communityChannelsConnected: 0,
    ticketsConnected: 0, verificationConnected: 0, welcomeConnected: 0,
    countersCreated: 0, countersUpdated: 0, voiceConnected: 0,
    rankRewardsConfigured: 0, reactionRolesConfigured: 0, warnings: []
  };
  try {
    const name = "bixie’s heaven | factory";
    const description = "Comunidad oficial de Bixie: participa en actividades, comparte tus proyectos, conoce a otras personas y descubre todas las funciones del bot. Lee las reglas y verifica tu cuenta para empezar.";
    const changes = {};
    if (guild.name !== name) changes.name = name;
    if (guild.description !== description) changes.description = description;
    if (Object.keys(changes).length) {
      await guild.edit(changes);
      if (changes.name) results.nameUpdated++;
      if (changes.description) results.descriptionUpdated++;
    }
  } catch (error) {
    results.warnings.push("No se pudo actualizar el nombre o la descripción del servidor; revisa que Discord permita editarlo: " + String(error.message || error).slice(0, 120));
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

  for (const userId of getBixieDeveloperIds()) {
    const member = await guild.members.fetch(userId).catch(() => null);
    if (member && !member.roles.cache.has(roles.developer.id)) {
      await member.roles.add(roles.developer, "Bixie · lista verificada de desarrolladores");
      results.assignedDevelopers++;
    }
  }
  await assignAutomaticCommunityRoles(guild, roles, botMember, results);
  await cleanupDuplicateManagedRoles(guild, roles, botMember, results);

  await cleanupLegacyManagedChannels(guild, results);
  await cleanupDuplicateManagedChannels(guild, channels, results);
  await cleanupDuplicateManagedCategories(guild, categories, results);
  await cleanupOldEmptyChannelsAndCategories(guild, channels, categories, results);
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
      welcomeMessage: "🌷 ¡Hellows, {member}! Te damos la bienvenida a **{server}**. Revisa las reglas, completa la verificación y configura tus roles para encontrar los espacios que más disfrutes. ¡La comunidad ya tiene un lugar para ti!",
      welcomeEmbedTitle: "🌷 ¡Qué bueno tenerte aquí, {member}!",
      welcomeEmbedDescription: "¡Has llegado a **{server}**! Nos alegra que formes parte de esta comunidad.\n\n**Tu ruta de llegada**\n① Lee las reglas en <#"+channels.rules.id+">.\n② Completa el CAPTCHA en <#"+channels.verification.id+"> para desbloquear los canales.\n③ Elige intereses y color en <#"+channels["choose-roles"].id+">.\n④ Preséntate en <#"+channels.introductions.id+"> cuando te apetezca.\n\n**Explora a tu ritmo**\nConversaciones, proyectos, juegos, eventos, voz y la Torre de Babel global. Si necesitas ayuda, abre un ticket privado en <#"+channels.tickets.id+">. 💜",
      welcomeEmbedColor: "A98DF3",
      welcomeEmbedThumbnail: guild.iconURL({ size: 256 }) || "",
      welcomeEmbedImage: guild.bannerURL({ size: 1024 }) || "",
      welcomeEmbedFooter: "Bixie · Primeros pasos, sin prisas",
      welcomeDmMessage: "¡Hellows, {member}! 🌷 Gracias por unirte a **{server}**. Empieza por las reglas y el CAPTCHA de entrada. Bixie nunca te pedirá contraseñas, tokens ni códigos privados. Cuando tengas acceso, elige tus roles y participa a tu ritmo. ¡Que disfrutes tu estancia!",
      welcomeDmEmbedTitle: "💜 Tu primer mapa en {server}",
      welcomeDmEmbedDescription: "① Lee las reglas.\n② Completa el CAPTCHA desde el canal de verificación.\n③ Elige tus intereses y color.\n④ Explora la comunidad y abre un ticket si necesitas ayuda.\n\nNo compartas códigos de acceso, contraseñas ni tokens con nadie.",
      welcomeDmEmbedColor: "A98DF3",
      welcomeDmEmbedThumbnail: guild.iconURL({ size: 256 }) || "",
      goodbyeChannelId: channels.goodbye.id,
      goodbyeMode: "public",
      goodbyeMessage: "🌙 {member} ha salido de **{server}**. Gracias por compartir un tramo de esta comunidad con nosotros. ¡Te deseamos lo mejor en lo que venga!",
      goodbyeEmbedTitle: "🌙 Una visita que recordaremos",
      goodbyeEmbedDescription: "{member} ha dejado la comunidad. Gracias por el tiempo, las conversaciones y los momentos compartidos. No hay presión ni reproches: las puertas siguen abiertas si algún día decides volver.",
      goodbyeEmbedColor: "7D78AE",
      goodbyeEmbedThumbnail: guild.iconURL({ size: 256 }) || "",
      goodbyeEmbedFooter: "Bixie · Las puertas siguen aquí",
      boostChannelId: channels.boosts.id,
      boostRoleId: roles.booster.id,
      boostMessage: "🚀 ¡{member} acaba de impulsar **{server}**! Gracias por apoyar a la comunidad y ayudar a que este espacio siga creciendo. ¡Este reconocimiento es para ti!",
      boostEmbedTitle: "🚀 ¡Nuevo impulso para {server}!",
      boostEmbedDescription: "¡Muchísimas gracias, {member}! 💜\n\nTu apoyo contribuye a desbloquear ventajas de Discord y a mantener este espacio en crecimiento. Como agradecimiento, recibirás el rol **Impulsor** mientras mantengas tu boost activo. ¡Qué alegría tenerte de nuestro lado!",
      boostEmbedColor: "D8A1E8",
      boostEmbedThumbnail: guild.iconURL({ size: 256 }) || "",
      boostEmbedImage: guild.bannerURL({ size: 1024 }) || "",
      boostEmbedFooter: "Bixie · Gracias por darle energía a la comunidad",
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

  await removeManagedPanel(channels["reaction-roles"], "roles", results);
  const panels = buildPanels(guild);
  const publishedPanels = {};
  for (const [key, embed] of Object.entries(panels)) {
    const categoryDefinition = BIXIE_SERVER_SETUP_PLAN.categories.find(item => item.channels.some(channel => channel.panel === key));
    const definition = categoryDefinition?.channels.find(item => item.panel === key);
    const channel = definition ? channels[definition.key] : null;
    const expectedCategory = categoryDefinition ? categories[categoryDefinition.key] : null;
    if (channel && channel.parentId === expectedCategory?.id) {
      if (key === "tickets" || key === "verification") continue;
      publishedPanels[key] = await upsertPanel(channel, key, embed, results, buildPanelComponents(guild, key, channels));
    } else if (channel) results.warnings.push("No se publicó el panel " + key + " porque el canal existente está en otra categoría.");
  }

  try {
    const reactionPanel = publishedPanels["reaction-roles"];
    const reactionChannel = channels["reaction-roles"];
    const reactionDefinitions = [
      ["🎨", roles.artist], ["💻", roles["developer-interest"]], ["🎮", roles.gamer],
      ["🎵", roles.music], ["🍥", roles.anime], ["🎉", roles.events], ["📣", roles.news],
      ["🧡", roles["color-orange"], "colors"], ["💛", roles["color-yellow"], "colors"],
      ["💙", roles["color-blue"], "colors"], ["❤️", roles["color-red"], "colors"],
      ["🖤", roles["color-black"], "colors"], ["💜", roles["color-purple"], "colors"],
      ["🩷", roles["color-pink"], "colors"], ["💚", roles["color-green"], "colors"],
      ["🤎", roles["color-brown"], "colors"]
    ].filter(([, role]) => role && !role.managed && role.permissions.bitfield === 0n && role.position < botMember.roles.highest.position);
    const reactionRules = [];
    if (reactionPanel && reactionChannel) {
      for (const [emoji, role, exclusiveGroup] of reactionDefinitions) {
        await reactionPanel.react(emoji);
        reactionRules.push({
          channelId: reactionChannel.id,
          messageId: reactionPanel.id,
          emoji,
          roleId: role.id,
          ...(exclusiveGroup ? { exclusiveGroup } : {})
        });
      }
    }
    const rewards = [10, 50, 100, 150, 200, 250, 300]
      .map(level => ({ level, roleId: roles["rank-" + level]?.id || "" }))
      .filter(item => item.roleId);
    const roleSystems = await configureOfficialBixieRoleSystems(guild.id, channels["level-ups"].id, rewards, reactionRules);
    results.rankRewardsConfigured = roleSystems.rewards;
    results.reactionRolesConfigured = roleSystems.reactionRules;
  } catch (error) {
    results.warnings.push("Roles por reacción y rangos: " + String(error.message || error).slice(0, 160));
  }

  await setupAutoMod(guild, roles, results);
  return { results, roles, categories, channels };
}

const BIXIE_SELF_ROLE_KEYS = ["artist", "developer-interest", "gamer", "music", "anime", "events", "news"];
const BIXIE_SELF_ROLE_LABELS = Object.freeze({
  artist: { label: "Arte y diseño", description: "Ilustración, diseño y proyectos creativos." },
  "developer-interest": { label: "Desarrollo", description: "Programación, tecnología y proyectos digitales." },
  gamer: { label: "Videojuegos", description: "Juegos, partidas y actividades gaming." },
  music: { label: "Música", description: "Conversaciones y actividades relacionadas con música." },
  anime: { label: "Anime", description: "Anime, manga y cultura japonesa." },
  events: { label: "Eventos", description: "Recibir avisos de actividades y encuentros." },
  news: { label: "Novedades", description: "Avisos de cambios y anuncios importantes de Bixie." }
});
const BIXIE_SELF_COLOR_KEYS = ["color-rose", "color-peach", "color-gold", "color-mint", "color-sky", "color-lavender", "color-violet", "color-silver"];
const BIXIE_SELF_COLOR_LABELS = Object.freeze({
  "color-rose": "Rosa", "color-peach": "Durazno", "color-gold": "Dorado", "color-mint": "Menta",
  "color-sky": "Cielo", "color-lavender": "Lavanda", "color-violet": "Violeta", "color-silver": "Plata"
});
export async function handleBixieSelfRoleInteraction(interaction) {
  const customId = String(interaction?.customId || "");
  if (!["bixie_self_roles_open", "bixie_self_roles_select", "bixie_self_colors_open", "bixie_self_colors_select"].includes(customId)) return false;
  if (!interaction.guild || String(interaction.guild.id) !== String(process.env.BIXIE_HOME_GUILD_ID || DEFAULT_HOME_GUILD_ID)) {
    await interaction.reply({ content: "Este selector solo está disponible en la comunidad oficial de Bixie.", flags: MessageFlags.Ephemeral }).catch(() => {});
    return true;
  }
  const member = await interaction.guild.members.fetch(interaction.user.id).catch(() => null);
  const bot = interaction.guild.members.me || await interaction.guild.members.fetchMe().catch(() => null);
  if (!member || !bot || !bot.permissions.has(PermissionFlagsBits.ManageRoles)) {
    await interaction.reply({ content: "Bixie no puede administrar roles ahora mismo. Comprueba su permiso Gestionar roles.", flags: MessageFlags.Ephemeral }).catch(() => {});
    return true;
  }
  const colorMode = customId.startsWith("bixie_self_colors_");
  const allowedKeys = colorMode ? BIXIE_SELF_COLOR_KEYS : BIXIE_SELF_ROLE_KEYS;
  const definitions = BIXIE_SERVER_SETUP_PLAN.roles.filter(role => allowedKeys.includes(role.key));
  const available = definitions.map(definition => {
    const role = interaction.guild.roles.cache.find(entry => entry.name === definition.name);
    if (!role || role.managed || role.permissions.bitfield !== 0n || role.position >= bot.roles.highest.position) return null;
    return { definition, role };
  });
  if (available.some(item => !item)) {
    await interaction.reply({ content: "No se pudo cargar uno de los roles opcionales. El equipo debe revisar que existan y estén por debajo del rol de Bixie.", flags: MessageFlags.Ephemeral }).catch(() => {});
    return true;
  }
  if (customId === "bixie_self_roles_open" || customId === "bixie_self_colors_open") {
    const selectedColorRoleId = colorMode
      ? available.find(({ role }) => member.roles.cache.has(role.id))?.role.id || ""
      : "";
    const menu = new StringSelectMenuBuilder()
      .setCustomId(colorMode ? "bixie_self_colors_select" : "bixie_self_roles_select")
      .setPlaceholder(colorMode ? "Elige un color para tu nombre" : "Selecciona tus intereses y avisos")
      .setMinValues(0)
      .setMaxValues(colorMode ? 1 : available.length)
      .addOptions(available.map(({ definition, role }) => ({
        label: colorMode ? BIXIE_SELF_COLOR_LABELS[definition.key] : BIXIE_SELF_ROLE_LABELS[definition.key].label,
        description: colorMode ? "Color opcional para tu nombre." : BIXIE_SELF_ROLE_LABELS[definition.key].description,
        value: definition.key,
        default: colorMode
          ? role.id === selectedColorRoleId
          : member.roles.cache.has(role.id)
      })));
    await interaction.reply({
      content: colorMode
        ? "Elige un solo color. Al seleccionar otro, Bixie retirará el anterior. Deja el menú vacío para volver al color predeterminado."
        : "Elige los temas que te interesan y los avisos que quieres recibir. Puedes seleccionar varios o dejarlo vacío para retirar todos estos roles. Ninguno concede permisos especiales.",
      components: [new ActionRowBuilder().addComponents(menu)],
      flags: MessageFlags.Ephemeral,
      allowedMentions: { parse: [] }
    }).catch(() => {});
    return true;
  }
  const chosen = new Set(Array.isArray(interaction.values) ? interaction.values : []);
  if ([...chosen].some(key => !allowedKeys.includes(key))) {
    await interaction.reply({ content: "Una de las opciones ya no es válida. Abre de nuevo el selector de roles.", flags: MessageFlags.Ephemeral }).catch(() => {});
    return true;
  }
  const added = [], removed = [];
  try {
    for (const { definition, role } of available) {
      const hasRole = member.roles.cache.has(role.id);
      if (chosen.has(definition.key) && !hasRole) { await member.roles.add(role, colorMode ? "Bixie · color elegido" : "Bixie · elección de interés"); added.push(role); }
      else if (!chosen.has(definition.key) && hasRole) { await member.roles.remove(role, colorMode ? "Bixie · color actualizado" : "Bixie · interés retirado"); removed.push(role); }
    }
    const separatorName = colorMode ? "━━━━ COLORES ━━━━" : "━━━━ CREADORES ━━━━";
    const separator = interaction.guild.roles.cache.find(role => role.name === separatorName);
    const contributorRole = interaction.guild.roles.cache.find(role => role.name === "⭐ Colaborador");
    const shouldHaveSeparator = colorMode
      ? chosen.size > 0
      : chosen.has("artist") || Boolean(contributorRole && member.roles.cache.has(contributorRole.id));
    if (separator && separator.position < bot.roles.highest.position) {
      if (shouldHaveSeparator && !member.roles.cache.has(separator.id)) await member.roles.add(separator, "Bixie · organizar roles de perfil");
      else if (!shouldHaveSeparator && member.roles.cache.has(separator.id)) await member.roles.remove(separator, "Bixie · actualizar grupo de perfil");
    }
    await interaction.update({
      content: (colorMode ? "Tu color se actualizó." : "Tus intereses y avisos se actualizaron.") + " Añadidos: **" + added.length + "** · retirados: **" + removed.length + "**.",
      components: [], embeds: [], allowedMentions: { parse: [] }
    }).catch(() => {});
  } catch (error) {
    console.error("[BIXIE][SELF-ROLES] No se pudo aplicar la selección:", error.message);
    await interaction.reply({ content: "No se pudo completar toda la selección. Comprueba la jerarquía de roles y vuelve a intentarlo.", flags: MessageFlags.Ephemeral }).catch(() => {});
  }
  return true;
}

export async function handleBixieServerSetupSlash(interaction) {
  if (!interaction?.isChatInputCommand?.() || interaction.commandName !== "bixie-setup") return false;
  if (!interaction.guild) {
    await interaction.reply({ content: "Usa este comando dentro del servidor oficial de Bixie.", flags: MessageFlags.Ephemeral });
    return true;
  }
  if (!isBixieDeveloper(interaction.user?.id)) {
    await interaction.reply({ content: "Este comando está reservado a los desarrolladores verificados de Bixie.", flags: MessageFlags.Ephemeral });
    return true;
  }
  const homeGuildId = String(process.env.BIXIE_HOME_GUILD_ID || DEFAULT_HOME_GUILD_ID);
  if (String(interaction.guild.id) !== homeGuildId) {
    await interaction.reply({ content: "La configuración automática solo está habilitada en el servidor oficial de Bixie.", flags: MessageFlags.Ephemeral });
    return true;
  }
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  try {
    const output = await setupOfficialBixieServer(interaction.guild);
    const item = output.results;
    const embed = new EmbedBuilder()
      .setColor(BIXIE_COLORS.brand)
      .setTitle("Estructura oficial de Bixie actualizada")
      .setDescription("Se actualizaron los paneles existentes, se corrigieron sus controles y se retiraron los espacios antiguos vacíos. Los canales con mensajes de miembros o tickets se conservaron.")
      .addFields(
        { name: "Roles", value: item.createdRoles + " creados · " + item.reusedRoles + " reutilizados", inline: true },
        { name: "Categorías", value: item.createdCategories + " creadas · " + item.reusedCategories + " reutilizadas", inline: true },
        { name: "Canales", value: item.createdChannels + " creados · " + item.reusedChannels + " reutilizados · " + item.syncedChannels + " canales · " + item.syncedCategories + " categorías sincronizadas", inline: true },
        { name: "Limpieza", value: item.deletedLegacyChannels + " canales Bixie antiguos · " + item.deletedOldEmptyChannels + " canales vacíos antiguos · " + item.deletedDuplicateChannels + " duplicados · " + item.deletedDuplicateCategories + " categorías duplicadas · " + item.deletedOldEmptyCategories + " categorías vacías antiguas. Conservados: " + item.legacyChannelsPreserved + " antiguos, " + item.preservedOldChannels + " canales con historial o actividad y " + item.preservedOldCategories + " categorías con contenido.", inline: false },
        { name: "Funciones", value: item.welcomeConnected + " bienvenida · " + item.verificationConnected + " CAPTCHA · " + item.ticketsConnected + " tickets · " + item.countersCreated + " contadores creados · " + item.countersUpdated + " actualizados", inline: true },
        { name: "Paneles", value: item.createdPanels + " publicados · " + item.updatedPanels + " actualizados · " + item.deletedPanels + " paneles informativos propios sustituidos", inline: true },
        { name: "Roles automáticos", value: item.assignedMembers + " miembros · " + item.assignedBots + " bots · " + item.assignedBixie + " Bixie · " + item.assignedBoosters + " impulsores · " + item.assignedDevelopers + " desarrolladores", inline: true },
        { name: "Entrada y Comunidad", value: (item.nameUpdated ? "Nombre oficial actualizado" : "Nombre sin cambios") + " · " + (item.descriptionUpdated ? "descripción actualizada" : "descripción sin cambios") + " · " + (item.welcomeScreenUpdated ? "pantalla de bienvenida lista" : "pantalla nativa no modificada") + " · " + item.communityChannelsConnected + "/3 canales nativos configurados", inline: true },
        { name: "Roles duplicados", value: item.migratedDuplicateRoleMembers + " miembros migrados · " + item.deletedDuplicateRoles + " roles retirados · " + item.preservedDuplicateRoles + " conservados", inline: true },
        { name: "Roles y seguridad", value: item.voiceConnected + " voz temporal · " + item.rankRewardsConfigured + " rangos · " + item.reactionRolesConfigured + " roles por reacción · " + item.autoModCreated + " reglas AutoMod nuevas", inline: true }
      );
    if (item.warnings.length) embed.addFields({ name: "Pendiente de revisar", value: item.warnings.slice(0, 6).map(value => "• " + value).join("\n").slice(0, 1000) });
    embed.setFooter({ text: "Bixie · Configuración idempotente" });
    await interaction.editReply({ embeds: [embed] });
  } catch (error) {
    await interaction.editReply({ content: String(error.message || "No se pudo completar la configuración.").slice(0, 1800) }).catch(() => {});
  }
  return true;
}
