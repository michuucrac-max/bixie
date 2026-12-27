import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import {
  ActionRowBuilder,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelSelectMenuBuilder,
  ChannelType,
  EmbedBuilder,
  FileUploadBuilder,
  LabelBuilder,
  MessageFlags,
  ModalBuilder,
  PermissionFlagsBits,
  RoleSelectMenuBuilder,
  StringSelectMenuBuilder,
  TextInputBuilder,
  TextInputStyle
} from "discord.js";
import { getStoredJson, setStoredJson, isDatabaseReady } from "./database.js";
import { buildBixieEmbed, BIXIE_COLORS } from "./bixiePresentation.js";

const STORAGE_KEY = "interactive-buttons.json";
const LOCAL_FILE = path.resolve("./interactive-buttons.json");
const MAX_BUTTONS_PER_GUILD = 25;
const MAX_ROLES_PER_BUTTON = 10;
const MAX_FORM_QUESTIONS = 3;
const MAX_FORM_IMAGE_BYTES = 8 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set(["image/png", "image/jpeg", "image/gif", "image/webp"]);
const STYLE_MAP = Object.freeze({
  primary: ButtonStyle.Primary,
  secondary: ButtonStyle.Secondary,
  success: ButtonStyle.Success,
  danger: ButtonStyle.Danger
});
const PROTECTED_ROLE_PERMISSIONS = [
  PermissionFlagsBits.Administrator,
  PermissionFlagsBits.ManageGuild,
  PermissionFlagsBits.ManageRoles,
  PermissionFlagsBits.ManageChannels,
  PermissionFlagsBits.ManageMessages,
  PermissionFlagsBits.ManageWebhooks,
  PermissionFlagsBits.BanMembers,
  PermissionFlagsBits.KickMembers,
  PermissionFlagsBits.ModerateMembers
];

let state = { version: 1, guilds: {} };
const pendingWrites = [];
const pendingPublishes = new Map();

function normalizeUrl(value) {
  try {
    const url = new URL(String(value || "").trim());
    if (url.protocol !== "https:" || url.username || url.password) return "";
    return url.toString();
  } catch {
    return "";
  }
}

function normalizeButton(raw, index = 0) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const id = String(raw.id || "").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 32);
  const label = String(raw.label || "").replace(/[\r\n]/g, " ").trim().slice(0, 80);
  if (!id || !label) return null;
  const action = ["add_roles", "remove_roles", "channel", "url", "form"].includes(raw.action)
    ? raw.action
    : "";
  const roleIds = [...new Set((Array.isArray(raw.roleIds) ? raw.roleIds : [])
    .map(value => String(value))
    .filter(value => /^\d{17,20}$/.test(value)))].slice(0, MAX_ROLES_PER_BUTTON);
  const rawForm = raw.form && typeof raw.form === "object" && !Array.isArray(raw.form) ? raw.form : {};
  const questions = (Array.isArray(rawForm.questions) ? rawForm.questions : [])
    .slice(0, MAX_FORM_QUESTIONS)
    .map((question, questionIndex) => ({
      id: "q" + (questionIndex + 1),
      prompt: String(question?.prompt || "").replace(/[\r\n]/g, " ").trim().slice(0, 45)
    }))
    .filter(question => question.prompt);
  const form = {
    title: String(rawForm.title || label).trim().slice(0, 45) || label.slice(0, 45),
    description: String(rawForm.description || "").trim().slice(0, 1000),
    questions,
    allowImage: rawForm.allowImage !== false,
    resultChannelId: /^\d{17,20}$/.test(String(rawForm.resultChannelId || ""))
      ? String(rawForm.resultChannelId)
      : ""
  };
  return {
    id,
    label,
    emoji: String(raw.emoji || "").trim().slice(0, 80),
    style: Object.hasOwn(STYLE_MAP, raw.style) ? raw.style : "primary",
    action,
    roleIds,
    channelId: /^\d{17,20}$/.test(String(raw.channelId || "")) ? String(raw.channelId) : "",
    url: normalizeUrl(raw.url),
    form,
    createdAt: Number(raw.createdAt) || Date.now(),
    updatedAt: Number(raw.updatedAt) || Date.now()
  };
}

export function normalizeInteractiveButtonState(value) {
  const source = value && typeof value === "object" && !Array.isArray(value) ? value : {};
  const rawGuilds = source.guilds && typeof source.guilds === "object" && !Array.isArray(source.guilds)
    ? source.guilds
    : {};
  const guilds = {};
  for (const [guildId, rawEntry] of Object.entries(rawGuilds)) {
    if (!/^\d{17,20}$/.test(guildId)) continue;
    const rawButtons = Array.isArray(rawEntry?.buttons) ? rawEntry.buttons : [];
    const seen = new Set();
    const buttons = [];
    for (const raw of rawButtons) {
      const button = normalizeButton(raw, buttons.length);
      if (!button || seen.has(button.id)) continue;
      seen.add(button.id);
      buttons.push(button);
      if (buttons.length >= MAX_BUTTONS_PER_GUILD) break;
    }
    guilds[guildId] = { buttons };
  }
  return { version: 1, guilds };
}

function readLocalState() {
  try {
    return normalizeInteractiveButtonState(JSON.parse(fs.readFileSync(LOCAL_FILE, "utf8")));
  } catch {
    return { version: 1, guilds: {} };
  }
}

function writeLocalState(snapshot) {
  const temporary = LOCAL_FILE + ".tmp";
  try {
    fs.writeFileSync(temporary, JSON.stringify(snapshot, null, 2), "utf8");
    fs.renameSync(temporary, LOCAL_FILE);
    return true;
  } catch (error) {
    try { if (fs.existsSync(temporary)) fs.unlinkSync(temporary); } catch {}
    console.error("[BIXIE][BUTTONS] No se pudo guardar el respaldo local:", error.message);
    return false;
  }
}

function persistState() {
  const snapshot = normalizeInteractiveButtonState(state);
  state = snapshot;
  writeLocalState(snapshot);
  if (!isDatabaseReady()) return;
  const pending = setStoredJson(STORAGE_KEY, structuredClone(snapshot))
    .catch(error => console.error("[BIXIE][BUTTONS][DB] No se pudo guardar la configuración:", error.message));
  pendingWrites.push(pending);
  pending.finally(() => {
    const index = pendingWrites.indexOf(pending);
    if (index >= 0) pendingWrites.splice(index, 1);
  }).catch(() => {});
}

export async function initializeInteractiveButtons() {
  const local = readLocalState();
  state = local;
  if (isDatabaseReady()) {
    try {
      const stored = await getStoredJson(STORAGE_KEY, null);
      if (stored && typeof stored === "object") {
        state = normalizeInteractiveButtonState(stored);
        writeLocalState(state);
      } else {
        persistState();
      }
    } catch (error) {
      console.warn("[BIXIE][BUTTONS][DB] Se conservará el respaldo local:", error.message);
    }
  }
  console.info("[BIXIE][BUTTONS] Configuración cargada:", {
    guilds: Object.keys(state.guilds).length,
    buttons: Object.values(state.guilds).reduce((total, entry) => total + entry.buttons.length, 0)
  });
  return true;
}

export async function flushInteractiveButtonStorage() {
  await Promise.all(pendingWrites);
}

function getGuildButtons(guildId) {
  return state.guilds[String(guildId)]?.buttons || [];
}

function getButton(guildId, id) {
  return getGuildButtons(guildId).find(item => item.id === String(id)) || null;
}

function saveButton(guildId, button) {
  const id = String(guildId || "");
  if (!/^\d{17,20}$/.test(id)) throw new Error("No se encontró el servidor de esta configuración.");
  const current = [...getGuildButtons(id)];
  const normalized = normalizeButton({ ...button, updatedAt: Date.now() });
  if (!normalized) throw new Error("La configuración del botón no es válida.");
  const index = current.findIndex(item => item.id === normalized.id);
  if (index < 0 && current.length >= MAX_BUTTONS_PER_GUILD) {
    throw new Error("Este servidor ya tiene el máximo de " + MAX_BUTTONS_PER_GUILD + " botones configurados.");
  }
  if (index < 0) current.push(normalized);
  else current[index] = normalized;
  state.guilds[id] = { buttons: current };
  persistState();
  return normalized;
}

function deleteButton(guildId, buttonId) {
  const id = String(guildId || "");
  const before = getGuildButtons(id);
  const next = before.filter(item => item.id !== String(buttonId));
  if (next.length === before.length) return false;
  state.guilds[id] = { buttons: next };
  persistState();
  return true;
}

function canManageButtons(interaction) {
  const permissions = interaction.memberPermissions || interaction.member?.permissions;
  return Boolean(
    permissions?.has?.(PermissionFlagsBits.ManageMessages) ||
    permissions?.has?.(PermissionFlagsBits.ManageGuild) ||
    permissions?.has?.(PermissionFlagsBits.Administrator) ||
    interaction.guild?.ownerId === interaction.user?.id
  );
}

function requireGuild(interaction) {
  if (interaction.guild?.id) return true;
  return false;
}

function actionLabel(button) {
  if (!button?.action) return "Sin acción";
  if (button.action === "add_roles") return "Asignar roles";
  if (button.action === "remove_roles") return "Retirar roles";
  if (button.action === "channel") return "Abrir canal";
  if (button.action === "url") return "Abrir página web";
  if (button.action === "form") return "Cuestionario";
  return "Sin acción";
}

function buttonDetails(button) {
  if (!button) return "";
  if (button.action === "add_roles" || button.action === "remove_roles") {
    return button.roleIds.length
      ? button.roleIds.map(id => "<@&" + id + ">").join(", ")
      : "Faltan los roles que se aplicarán.";
  }
  if (button.action === "channel") return button.channelId ? "<#" + button.channelId + ">" : "Falta seleccionar un canal.";
  if (button.action === "url") return button.url || "Falta una URL HTTPS.";
  if (button.action === "form") {
    return "Preguntas: " + button.form.questions.length +
      " · Imagen: " + (button.form.allowImage ? "permitida" : "desactivada") +
      " · Resultados: " + (button.form.resultChannelId ? "<#" + button.form.resultChannelId + ">" : "sin canal");
  }
  return "Selecciona una acción para configurar este botón.";
}

function isPublishable(button) {
  if (!button?.action) return false;
  if (button.action === "add_roles" || button.action === "remove_roles") return button.roleIds.length > 0;
  if (button.action === "channel") return Boolean(button.channelId);
  if (button.action === "url") return Boolean(button.url);
  if (button.action === "form") return button.form.questions.length > 0 && Boolean(button.form.resultChannelId);
  return false;
}

function managerEmbed(guildId, selectedId) {
  const buttons = getGuildButtons(guildId);
  const selected = buttons.find(item => item.id === selectedId) || null;
  const lines = [
    "Crea botones aquí y úsalos en un mensaje nuevo o vincúlalos mediante el ID de un mensaje existente, incluidos embeds. El editor de embeds no tiene una función propia para añadir botones.",
    "",
    "**Botones configurados:** " + buttons.length + "/" + MAX_BUTTONS_PER_GUILD,
    "Los paneles publicados conservan sus acciones aunque Bixie se reinicie."
  ];
  if (selected) {
    lines.push("", "**Seleccionado:** " + selected.label, "**Acción:** " + actionLabel(selected), "**Configuración:** " + buttonDetails(selected));
  } else if (buttons.length) {
    lines.push("", "Selecciona un botón para editar su acción, apariencia o cuestionario.");
  } else {
    lines.push("", "Todavía no hay botones. Crea el primero para empezar.");
  }
  return buildBixieEmbed({
    title: "Herramientas · Botones independientes",
    description: lines.join("\n"),
    color: BIXIE_COLORS.brand,
    category: "tools",
    footer: "Bixie · Los botones se publican por separado de los embeds"
  });
}

function makeManagerPayload(guildId, userId, selectedId = null) {
  const buttons = getGuildButtons(guildId);
  const selected = buttons.find(item => item.id === selectedId) || null;
  const components = [];
  if (buttons.length) {
    components.push(new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId("bixie_buttons_pick")
        .setPlaceholder(selected ? "Botón: " + selected.label.slice(0, 70) : "Selecciona un botón configurado")
        .addOptions(buttons.slice(0, 25).map(button => ({
          label: button.label.slice(0, 100),
          value: button.id,
          description: (actionLabel(button) + " · " + (isPublishable(button) ? "Listo para publicar" : "Pendiente de configurar")).slice(0, 100),
          default: button.id === selectedId
        })))
    ));
  }
  components.push(new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId("bixie_buttons_create").setLabel("Crear botón").setStyle(ButtonStyle.Success)
      .setDisabled(buttons.length >= MAX_BUTTONS_PER_GUILD),
    new ButtonBuilder().setCustomId("bixie_buttons_publish").setLabel("Publicar / vincular").setStyle(ButtonStyle.Primary)
      .setDisabled(!buttons.some(isPublishable))
  ));
  if (selected) {
    components.push(new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId("bixie_buttons_action:" + selected.id)
        .setPlaceholder("Configurar qué hace el botón")
        .addOptions([
          { label: "Asignar uno o varios roles", value: "add_roles", description: "Entrega hasta diez roles al pulsarlo" },
          { label: "Retirar uno o varios roles", value: "remove_roles", description: "Retira hasta diez roles al pulsarlo" },
          { label: "Abrir un canal del servidor", value: "channel", description: "Abre el canal seleccionado en Discord" },
          { label: "Abrir una página web", value: "url", description: "Abre una dirección HTTPS" },
          { label: "Abrir un cuestionario", value: "form", description: "Formulario nativo de Discord con resultados en un canal" }
        ])
    ));
    if (selected.action === "form") {
      components.push(new ActionRowBuilder().addComponents(
        new ChannelSelectMenuBuilder()
          .setCustomId("bixie_buttons_form_channel:" + selected.id)
          .setPlaceholder("Canal donde se recibirán las respuestas")
          .setChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
          .setMinValues(1)
          .setMaxValues(1)
      ));
    }
    const controls = [
      new ButtonBuilder().setCustomId("bixie_buttons_appearance:" + selected.id).setLabel("Editar texto y estilo").setStyle(ButtonStyle.Secondary),
      ...(selected.action === "form" ? [
        new ButtonBuilder().setCustomId("bixie_buttons_image_toggle:" + selected.id)
          .setLabel(selected.form.allowImage ? "Desactivar imagen" : "Permitir imagen")
          .setStyle(selected.form.allowImage ? ButtonStyle.Danger : ButtonStyle.Success)
      ] : []),
      new ButtonBuilder().setCustomId("bixie_buttons_delete:" + selected.id).setLabel("Eliminar").setStyle(ButtonStyle.Danger),
      new ButtonBuilder().setCustomId("molly_dashboard_return:tools:welcome").setLabel("Volver a Herramientas").setStyle(ButtonStyle.Secondary)
    ];
    components.push(new ActionRowBuilder().addComponents(...controls));
  } else {
    components.push(new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId("molly_dashboard_return:tools:welcome").setLabel("Volver a Herramientas").setStyle(ButtonStyle.Secondary)
    ));
  }
  return {
    content: "Gestiona los botones de este servidor desde aquí.",
    embeds: [managerEmbed(guildId, selectedId)],
    components
  };
}

async function showManager(interaction, selectedId = null) {
  const payload = makeManagerPayload(interaction.guild.id, interaction.user.id, selectedId);
  if (interaction.isModalSubmit?.() && interaction.message) {
    return interaction.update(payload);
  }
  if (interaction.deferred) return interaction.editReply(payload);
  if (interaction.replied) return interaction.followUp({ ...payload, flags: MessageFlags.Ephemeral });
  if (interaction.message && typeof interaction.deferUpdate === "function") {
    await interaction.deferUpdate();
    return interaction.editReply(payload);
  }
  return interaction.reply({ ...payload, flags: MessageFlags.Ephemeral });
}

async function showConfigurationPane(interaction, button, action) {
  const description = action === "add_roles"
    ? "Selecciona hasta diez roles que se asignarán a quien pulse el botón."
    : action === "remove_roles"
      ? "Selecciona hasta diez roles que se retirarán a quien pulse el botón."
      : "Selecciona el canal de texto que abrirá el botón.";
  const row = action === "channel"
    ? new ActionRowBuilder().addComponents(
        new ChannelSelectMenuBuilder()
          .setCustomId("bixie_buttons_channel:" + button.id)
          .setPlaceholder("Selecciona un canal de este servidor")
          .setChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
          .setMinValues(1)
          .setMaxValues(1)
      )
    : new ActionRowBuilder().addComponents(
        new RoleSelectMenuBuilder()
          .setCustomId("bixie_buttons_roles:" + button.id + ":" + action)
          .setPlaceholder(action === "add_roles" ? "Roles que se asignarán" : "Roles que se retirarán")
          .setMinValues(1)
          .setMaxValues(MAX_ROLES_PER_BUTTON)
      );
  return interaction.update({
    content: "Configura la acción de **" + button.label + "**.",
    embeds: [buildBixieEmbed({
      title: "Bixie · Configuración del botón",
      description,
      color: BIXIE_COLORS.brand,
      category: "tools",
      footer: "Bixie · Los roles siempre respetan los permisos y la jerarquía del bot"
    })],
    components: [
      row,
      new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId("bixie_buttons_back:" + button.id).setLabel("Volver al gestor").setStyle(ButtonStyle.Secondary)
      )
    ]
  });
}

function makeTextLabel(label, id, style, value = "", required = false, maxLength = 1000, placeholder = "") {
  const input = new TextInputBuilder()
    .setCustomId(id)
    .setStyle(style)
    .setRequired(required)
    .setMaxLength(maxLength);
  if (value) input.setValue(String(value).slice(0, maxLength));
  if (placeholder) input.setPlaceholder(placeholder.slice(0, 100));
  return new LabelBuilder().setLabel(label.slice(0, 45)).setTextInputComponent(input);
}

function createButtonModal() {
  return new ModalBuilder()
    .setCustomId("bixie_buttons_create_modal")
    .setTitle("Crear un botón")
    .addLabelComponents(
      makeTextLabel("Texto del botón", "label", TextInputStyle.Short, "", true, 80, "Ejemplo: Obtener rol"),
      makeTextLabel("Emoji (opcional)", "emoji", TextInputStyle.Short, "", false, 80, "Emoji Unicode o personalizado")
    );
}

function appearanceModal(button) {
  return new ModalBuilder()
    .setCustomId("bixie_buttons_appearance_modal:" + button.id)
    .setTitle("Editar apariencia")
    .addLabelComponents(
      makeTextLabel("Texto del botón", "label", TextInputStyle.Short, button.label, true, 80),
      makeTextLabel("Emoji (opcional)", "emoji", TextInputStyle.Short, button.emoji, false, 80),
      makeTextLabel("Estilo", "style", TextInputStyle.Short, button.style, true, 20, "primary, secondary, success o danger")
    );
}

function urlModal(button) {
  return new ModalBuilder()
    .setCustomId("bixie_buttons_url_modal:" + button.id)
    .setTitle("Configurar enlace web")
    .addLabelComponents(
      makeTextLabel("Dirección HTTPS", "url", TextInputStyle.Short, button.url, true, 1000, "https://ejemplo.com")
    );
}

function questionnaireModal(button) {
  const form = button.form || {};
  const questions = Array.isArray(form.questions) ? form.questions : [];
  const q1 = questions[0]?.prompt || "";
  const q2 = questions[1]?.prompt || "";
  const q3 = questions[2]?.prompt || "";
  return new ModalBuilder()
    .setCustomId("bixie_buttons_form_modal:" + button.id)
    .setTitle("Editar cuestionario")
    .addLabelComponents(
      makeTextLabel("Título del cuestionario", "form_title", TextInputStyle.Short, form.title || button.label, true, 45),
      makeTextLabel("Descripción", "form_description", TextInputStyle.Paragraph, form.description || "", false, 1000),
      makeTextLabel("Pregunta 1", "form_q1", TextInputStyle.Paragraph, q1, true, 45, "Primera pregunta"),
      makeTextLabel("Pregunta 2 (opcional)", "form_q2", TextInputStyle.Paragraph, q2, false, 45),
      makeTextLabel("Pregunta 3 (opcional)", "form_q3", TextInputStyle.Paragraph, q3, false, 45)
    );
}

function publishModal() {
  return new ModalBuilder()
    .setCustomId("bixie_buttons_publish_modal")
    .setTitle("Publicar panel nuevo")
    .addLabelComponents(
      makeTextLabel("Mensaje que acompañará los botones", "content", TextInputStyle.Paragraph, "", false, 1900, "Puedes dejarlo vacío para usar el mensaje predeterminado.")
    );
}

function existingMessageModal() {
  return new ModalBuilder()
    .setCustomId("bixie_buttons_existing_message_modal")
    .setTitle("Vincular botones mediante ID")
    .addLabelComponents(
      makeTextLabel("ID del mensaje", "message_id", TextInputStyle.Short, "", true, 20, "Pega el ID del mensaje de Discord"),
      makeTextLabel("Texto del panel de respuesta (si hace falta)", "reply_content", TextInputStyle.Paragraph, "", false, 500, "Solo se usará si Discord no permite editar el mensaje original.")
    );
}

async function validateSelfRoleSelection(guild, roleIds) {
  const botMember = guild.members.me || await guild.members.fetchMe().catch(() => null);
  if (!botMember?.permissions.has(PermissionFlagsBits.ManageRoles)) {
    throw new Error("Bixie necesita el permiso Gestionar roles para ejecutar estas acciones.");
  }
  const unique = [...new Set(roleIds.map(String))].slice(0, MAX_ROLES_PER_BUTTON);
  if (!unique.length) throw new Error("Selecciona al menos un rol.");
  for (const roleId of unique) {
    const role = guild.roles.cache.get(roleId) || await guild.roles.fetch(roleId).catch(() => null);
    if (!role || role.id === guild.id || role.managed) {
      throw new Error("Uno de los roles ya no existe o está administrado por una integración.");
    }
    if (role.position >= botMember.roles.highest.position) {
      throw new Error("Bixie no puede gestionar **" + role.name + "** porque está por encima de su rol más alto.");
    }
    if (PROTECTED_ROLE_PERMISSIONS.some(permission => role.permissions.has(permission))) {
      throw new Error("El rol **" + role.name + "** tiene permisos administrativos o de moderación y no puede usarse en botones públicos.");
    }
  }
  return unique;
}

function getValidButtons(guildId) {
  return getGuildButtons(guildId).filter(isPublishable).slice(0, MAX_BUTTONS_PER_GUILD);
}

export function buildPublishedButtonRows(guildId, buttons) {
  const rows = [];
  const usable = (Array.isArray(buttons) ? buttons : []).filter(isPublishable).slice(0, MAX_BUTTONS_PER_GUILD);
  for (let offset = 0; offset < usable.length; offset += 5) {
    const components = usable.slice(offset, offset + 5).map(button => {
      const builder = new ButtonBuilder().setLabel(button.label.slice(0, 80));
      if (button.emoji) {
        try { builder.setEmoji(button.emoji); } catch {}
      }
      if (button.action === "url") {
        return builder.setStyle(ButtonStyle.Link).setURL(button.url);
      }
      if (button.action === "channel") {
        return builder.setStyle(ButtonStyle.Link)
          .setURL("https://discord.com/channels/" + String(guildId) + "/" + button.channelId);
      }
      return builder.setStyle(STYLE_MAP[button.style] || ButtonStyle.Primary)
        .setCustomId("bixie_btn:" + button.id);
    });
    rows.push(new ActionRowBuilder().addComponents(...components));
  }
  return rows;
}

async function checkBotCanSend(channel, guild, requireFiles = false, requireEmbed = false, requireHistory = false) {
  const botMember = guild.members.me || await guild.members.fetchMe().catch(() => null);
  const permissions = botMember ? channel.permissionsFor(botMember) : null;
  const required = [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages];
  if (requireFiles) required.push(PermissionFlagsBits.AttachFiles);
  if (requireEmbed) required.push(PermissionFlagsBits.EmbedLinks);
  if (requireHistory) required.push(PermissionFlagsBits.ReadMessageHistory);
  if (!permissions?.has(required)) throw new Error("Bixie no tiene todos los permisos necesarios en ese canal.");
}

async function sendQuestionnaireResult(interaction, button) {
  const form = button.form;
  if (!form?.resultChannelId || !form.questions?.length) {
    throw new Error("El cuestionario no tiene preguntas o canal de resultados configurado.");
  }
  const channel = await interaction.guild.channels.fetch(form.resultChannelId).catch(() => null);
  if (!channel || ![ChannelType.GuildText, ChannelType.GuildAnnouncement].includes(channel.type)) {
    throw new Error("El canal de resultados ya no existe o no es un canal de texto.");
  }
  await checkBotCanSend(channel, interaction.guild, Boolean(form.allowImage), true);
  const answers = form.questions.map(question => ({
    name: question.prompt.slice(0, 256),
    value: String(interaction.fields.getTextInputValue(question.id) || "").trim().slice(0, 1000) || "—"
  }));
  const embed = new EmbedBuilder()
    .setColor(BIXIE_COLORS.brand)
    .setTitle(form.title.slice(0, 256))
    .setDescription("Nueva respuesta de **" + String(interaction.user.username || "miembro").slice(0, 80) + "**.")
    .addFields(
      { name: "Usuario", value: String(interaction.user.tag || interaction.user.username || interaction.user.id).slice(0, 256), inline: true },
      { name: "ID", value: String(interaction.user.id), inline: true },
      ...answers
    )
    .setFooter({ text: "Bixie · Respuesta de cuestionario" })
    .setTimestamp();

  const uploaded = form.allowImage
    ? interaction.fields.getUploadedFiles("uploaded_image", false)?.first?.() || null
    : null;
  const payload = { embeds: [embed], allowedMentions: { parse: [] } };
  if (uploaded) {
    if (!ALLOWED_IMAGE_TYPES.has(String(uploaded.contentType || "").toLowerCase())) {
      throw new Error("El archivo adjunto debe ser PNG, JPEG, GIF o WebP.");
    }
    if (Number(uploaded.size) > MAX_FORM_IMAGE_BYTES) {
      throw new Error("La imagen supera el límite de 8 MB para este cuestionario.");
    }
    const url = new URL(uploaded.url);
    if (url.protocol !== "https:" || !["cdn.discordapp.com", "media.discordapp.net"].includes(url.hostname.toLowerCase()) ||
        !(/^\/(?:attachments|ephemeral-attachments)\//.test(url.pathname))) {
      throw new Error("Discord no devolvió un enlace válido para la imagen adjunta.");
    }
    const response = await fetch(url, { signal: AbortSignal.timeout(15_000) });
    if (!response.ok) throw new Error("No se pudo recuperar la imagen adjunta desde Discord.");
    const bytes = Buffer.from(await response.arrayBuffer());
    if (!bytes.length || bytes.length > MAX_FORM_IMAGE_BYTES) throw new Error("La imagen adjunta no tiene un tamaño válido.");
    const extension = String(uploaded.name || "").match(/\.(png|jpe?g|gif|webp)$/i)?.[0]?.toLowerCase() || ".png";
    const fileName = "bixie-respuesta-" + button.id + "-" + Date.now() + extension;
    embed.setImage("attachment://" + fileName);
    payload.files = [new AttachmentBuilder(bytes, { name: fileName })];
  }
  await channel.send(payload);
}

async function publishPanel(interaction, channelId, contentText) {
  const guildId = interaction.guild.id;
  const channel = await interaction.guild.channels.fetch(channelId).catch(() => null);
  if (!channel || ![ChannelType.GuildText, ChannelType.GuildAnnouncement].includes(channel.type)) {
    throw new Error("Selecciona un canal de texto del servidor actual.");
  }
  const actor = await interaction.guild.members.fetch(interaction.user.id).catch(() => null);
  const actorPermissions = actor ? channel.permissionsFor(actor) : null;
  if (!actorPermissions?.has(PermissionFlagsBits.ManageMessages) &&
      !actorPermissions?.has(PermissionFlagsBits.ManageGuild) &&
      !actorPermissions?.has(PermissionFlagsBits.Administrator) &&
      interaction.guild.ownerId !== interaction.user.id) {
    throw new Error("Necesitas Administrar mensajes o Administrar servidor en el canal seleccionado.");
  }
  await checkBotCanSend(channel, interaction.guild);
  const buttons = getValidButtons(guildId);
  if (!buttons.length) throw new Error("No hay botones configurados y listos para publicar.");
  const components = buildPublishedButtonRows(guildId, buttons);
  await channel.send({
    content: String(contentText || "").trim().slice(0, 1900) || "Selecciona una opción:",
    components,
    allowedMentions: { parse: [] }
  });
  return { channelId: channel.id, count: buttons.length };
}

export function mergePublishedButtonRows(existingComponents, generatedRows, configuredButtons = [], guildId = "") {
  const normalized = (Array.isArray(existingComponents) ? existingComponents : [])
    .map(row => row?.toJSON?.() || row)
    .filter(row => row && Array.isArray(row.components));
  const managedLinkSignatures = new Set();
  for (const button of configuredButtons) {
    if (button?.action === "url" && button.url) {
      managedLinkSignatures.add(String(button.label) + "|" + String(button.url));
    } else if (button?.action === "channel" && button.channelId) {
      managedLinkSignatures.add(String(button.label) + "|https://discord.com/channels/" + String(guildId) + "/" + String(button.channelId));
    }
  }
  const isManagedComponent = component => {
    const customId = String(component.custom_id || component.customId || "");
    if (customId.startsWith("bixie_btn:")) return true;
    const url = String(component.url || "");
    return Boolean(url && managedLinkSignatures.has(String(component.label || "") + "|" + url));
  };
  // Replace a prior Bixie row (including URL/channel-only buttons) while preserving unrelated rows.
  const kept = normalized.filter(row => !row.components.length || !row.components.every(isManagedComponent));
  const additions = (Array.isArray(generatedRows) ? generatedRows : [])
    .map(row => row?.toJSON?.() || row)
    .filter(Boolean);
  if (kept.length + additions.length > 5) {
    throw new Error("Ese mensaje ya utiliza demasiadas filas de componentes. Discord permite un máximo de cinco; retira alguna fila existente o publica el panel como respuesta.");
  }
  return [...kept, ...additions];
}

async function validateTargetChannelPermissions(interaction, channel) {
  const actor = await interaction.guild.members.fetch(interaction.user.id).catch(() => null);
  const actorPermissions = actor ? channel.permissionsFor(actor) : null;
  if (!actorPermissions?.has(PermissionFlagsBits.ManageMessages) &&
      !actorPermissions?.has(PermissionFlagsBits.ManageGuild) &&
      !actorPermissions?.has(PermissionFlagsBits.Administrator) &&
      interaction.guild.ownerId !== interaction.user.id) {
    throw new Error("Necesitas Administrar mensajes o Administrar servidor en el canal seleccionado.");
  }
}

async function publishToExistingMessage(interaction, channelId, messageId, replyContent = "") {
  if (!/^\\d{17,20}$/.test(String(messageId || ""))) {
    throw new Error("El ID del mensaje debe tener entre 17 y 20 dígitos.");
  }
  const channel = await interaction.guild.channels.fetch(channelId).catch(() => null);
  if (!channel || ![ChannelType.GuildText, ChannelType.GuildAnnouncement].includes(channel.type) ||
      typeof channel.messages?.fetch !== "function") {
    throw new Error("El canal seleccionado no admite la búsqueda de mensajes.");
  }
  await validateTargetChannelPermissions(interaction, channel);
  await checkBotCanSend(channel, interaction.guild, false, false, true);
  const message = await channel.messages.fetch(String(messageId)).catch(() => null);
  if (!message || message.guildId !== interaction.guildId || message.channelId !== channel.id) {
    throw new Error("No encontré ese mensaje en el canal seleccionado. Comprueba el ID y el canal.");
  }
  const buttons = getValidButtons(interaction.guildId);
  if (!buttons.length) throw new Error("No hay botones configurados y listos para vincular.");
  const generatedRows = buildPublishedButtonRows(interaction.guildId, buttons);
  const isComponentsV2 = Boolean(
    message.flags?.has?.(32768) ||
    ((Number(message.flags?.bitfield) || 0) & 32768) !== 0
  );

  if (message.author?.id === interaction.client.user.id && !isComponentsV2) {
    const components = mergePublishedButtonRows(message.components || [], generatedRows, buttons, interaction.guildId);
    await message.edit({ components, allowedMentions: { parse: [] } });
    return { channelId: channel.id, count: buttons.length, mode: "attached", messageId: message.id };
  }

  const content = String(replyContent || "").trim().slice(0, 500) ||
    "Panel de botones vinculado a este mensaje mediante Bixie:";
  const reply = await message.reply({
    content,
    components: generatedRows,
    allowedMentions: { parse: [] },
    failIfNotExists: true
  });
  return {
    channelId: channel.id,
    count: buttons.length,
    mode: "reply",
    messageId: message.id,
    replyId: reply.id,
    reason: isComponentsV2 ? "components-v2" : "different-author"
  };
}

function managerKey(guildId, userId) {
  return String(guildId) + ":" + String(userId);
}

async function handleRoleButton(interaction, button) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  const botMember = interaction.guild.members.me || await interaction.guild.members.fetchMe().catch(() => null);
  if (!botMember?.permissions.has(PermissionFlagsBits.ManageRoles)) {
    await interaction.editReply({ content: "Bixie necesita Gestionar roles para completar esta acción." });
    return true;
  }
  const member = await interaction.guild.members.fetch(interaction.user.id).catch(() => null);
  if (!member) {
    await interaction.editReply({ content: "No pude recuperar tu miembro del servidor." });
    return true;
  }
  const roles = [];
  for (const roleId of button.roleIds) {
    const role = interaction.guild.roles.cache.get(roleId) || await interaction.guild.roles.fetch(roleId).catch(() => null);
    if (!role || role.id === interaction.guild.id || role.managed ||
        role.position >= botMember.roles.highest.position ||
        PROTECTED_ROLE_PERMISSIONS.some(permission => role.permissions.has(permission))) {
      await interaction.editReply({ content: "Uno de los roles configurados ya no se puede gestionar. Avísale a un administrador para revisar el botón." });
      return true;
    }
    roles.push(role);
  }
  if (!roles.length) {
    await interaction.editReply({ content: "Este botón no tiene roles configurados." });
    return true;
  }
  if (button.action === "add_roles") {
    const missing = roles.filter(role => !member.roles.cache.has(role.id));
    if (missing.length) await member.roles.add(missing.map(role => role.id), "Botón independiente de Bixie");
    await interaction.editReply({ content: missing.length ? "Listo, se asignaron los roles configurados." : "Ya tienes todos los roles de este botón." });
  } else {
    const present = roles.filter(role => member.roles.cache.has(role.id));
    if (present.length) await member.roles.remove(present.map(role => role.id), "Botón independiente de Bixie");
    await interaction.editReply({ content: present.length ? "Listo, se retiraron los roles configurados." : "No tenías ninguno de los roles de este botón." });
  }
  return true;
}

export function questionnaireModalForMember(button) {
  const form = button.form;
  const components = [];
  for (const [index, question] of form.questions.slice(0, MAX_FORM_QUESTIONS).entries()) {
    const input = new TextInputBuilder()
      .setCustomId(question.id)
      .setStyle(TextInputStyle.Paragraph)
      .setRequired(true)
      .setMaxLength(1000)
      .setPlaceholder("Escribe tu respuesta aquí.");
    const label = new LabelBuilder().setLabel(question.prompt);
    if (index === 0) {
      const intro = ["Las respuestas se envían al canal configurado por la administración.", String(form.description || "").trim()].filter(Boolean).join(" ");
      label.setDescription(intro.slice(0, 100));
    }
    components.push(label.setTextInputComponent(input));
  }
  if (form.allowImage) {
    const upload = new FileUploadBuilder({
      custom_id: "uploaded_image",
      min_values: 0,
      max_values: 1,
      required: false,
      file_types: ["image"]
    });
    components.push(new LabelBuilder()
      .setLabel("Imagen opcional")
      .setDescription("Adjunta una imagen PNG, JPEG, GIF o WebP si ayuda a explicar tu respuesta.")
      .setFileUploadComponent(upload));
  }
  return new ModalBuilder()
    .setCustomId("bixie_button_questionnaire:" + button.id)
    .setTitle(form.title.slice(0, 45))
    .addLabelComponents(...components);
}

async function showDeleteConfirmation(interaction, button) {
  return interaction.update({
    content: "¿Eliminar el botón **" + button.label + "**? Los mensajes que ya fueron publicados conservarán el componente, pero dejará de ejecutar su acción.",
    embeds: [],
    components: [new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId("bixie_buttons_delete_confirm:" + button.id).setLabel("Confirmar eliminación").setStyle(ButtonStyle.Danger),
      new ButtonBuilder().setCustomId("bixie_buttons_back:" + button.id).setLabel("Cancelar").setStyle(ButtonStyle.Secondary)
    )]
  });
}

async function handleModal(interaction) {
  const customId = String(interaction.customId || "");
  if (customId === "bixie_buttons_create_modal") {
    if (!canManageButtons(interaction)) {
      await interaction.reply({ content: "Necesitas Administrar mensajes para crear botones.", flags: MessageFlags.Ephemeral });
      return true;
    }
    const label = String(interaction.fields.getTextInputValue("label") || "").replace(/[\r\n]/g, " ").trim().slice(0, 80);
    const emoji = String(interaction.fields.getTextInputValue("emoji") || "").trim().slice(0, 80);
    if (!label) {
      await interaction.reply({ content: "Escribe el texto que tendrá el botón.", flags: MessageFlags.Ephemeral });
      return true;
    }
    const button = {
      id: randomUUID().replaceAll("-", "").slice(0, 16),
      label,
      emoji,
      style: "primary",
      action: "",
      roleIds: [],
      channelId: "",
      url: "",
      form: { title: label.slice(0, 45), description: "", questions: [], allowImage: true, resultChannelId: "" },
      createdAt: Date.now(),
      updatedAt: Date.now()
    };
    try {
      saveButton(interaction.guild.id, button);
      await showManager(interaction, button.id);
    } catch (error) {
      await interaction.reply({ content: String(error.message || "No se pudo crear el botón.").slice(0, 1800), flags: MessageFlags.Ephemeral }).catch(() => {});
    }
    return true;
  }

  if (customId.startsWith("bixie_buttons_appearance_modal:")) {
    if (!canManageButtons(interaction)) {
      await interaction.reply({ content: "No tienes permiso para editar estos botones.", flags: MessageFlags.Ephemeral });
      return true;
    }
    const id = customId.split(":")[1];
    const button = getButton(interaction.guildId, id);
    if (!button) {
      await interaction.reply({ content: "Ese botón ya no existe.", flags: MessageFlags.Ephemeral });
      return true;
    }
    const label = String(interaction.fields.getTextInputValue("label") || "").replace(/[\r\n]/g, " ").trim().slice(0, 80);
    const emoji = String(interaction.fields.getTextInputValue("emoji") || "").trim().slice(0, 80);
    const style = String(interaction.fields.getTextInputValue("style") || "primary").trim().toLowerCase();
    if (!label || !Object.hasOwn(STYLE_MAP, style)) {
      await interaction.reply({ content: "Usa un texto y uno de estos estilos: primary, secondary, success o danger.", flags: MessageFlags.Ephemeral });
      return true;
    }
    try {
      saveButton(interaction.guildId, { ...button, label, emoji, style });
      await showManager(interaction, id);
    } catch (error) {
      await interaction.reply({ content: String(error.message || "No se pudo actualizar el botón.").slice(0, 1800), flags: MessageFlags.Ephemeral }).catch(() => {});
    }
    return true;
  }

  if (customId.startsWith("bixie_buttons_url_modal:")) {
    if (!canManageButtons(interaction)) {
      await interaction.reply({ content: "No tienes permiso para editar estos botones.", flags: MessageFlags.Ephemeral });
      return true;
    }
    const id = customId.split(":")[1];
    const button = getButton(interaction.guildId, id);
    const url = normalizeUrl(interaction.fields.getTextInputValue("url"));
    if (!button || !url) {
      await interaction.reply({ content: "Introduce una URL HTTPS válida y vuelve a intentarlo.", flags: MessageFlags.Ephemeral });
      return true;
    }
    saveButton(interaction.guildId, { ...button, action: "url", url, roleIds: [], channelId: "" });
    await showManager(interaction, id);
    return true;
  }

  if (customId.startsWith("bixie_buttons_form_modal:")) {
    if (!canManageButtons(interaction)) {
      await interaction.reply({ content: "No tienes permiso para editar estos botones.", flags: MessageFlags.Ephemeral });
      return true;
    }
    const id = customId.split(":")[1];
    const button = getButton(interaction.guildId, id);
    if (!button) {
      await interaction.reply({ content: "Ese botón ya no existe.", flags: MessageFlags.Ephemeral });
      return true;
    }
    const title = String(interaction.fields.getTextInputValue("form_title") || "").trim().slice(0, 45);
    const description = String(interaction.fields.getTextInputValue("form_description") || "").trim().slice(0, 1000);
    const prompts = [
      interaction.fields.getTextInputValue("form_q1"),
      interaction.fields.getTextInputValue("form_q2"),
      interaction.fields.getTextInputValue("form_q3")
    ].map(value => String(value || "").trim().slice(0, 45)).filter(Boolean);
    if (!title || !prompts.length) {
      await interaction.reply({ content: "El cuestionario necesita un título y al menos una pregunta.", flags: MessageFlags.Ephemeral });
      return true;
    }
    const questions = prompts.slice(0, MAX_FORM_QUESTIONS).map((prompt, index) => ({ id: "q" + (index + 1), prompt }));
    saveButton(interaction.guildId, {
      ...button,
      action: "form",
      form: {
        ...button.form,
        title,
        description,
        questions,
        allowImage: button.form?.allowImage !== false
      },
      roleIds: [],
      channelId: "",
      url: ""
    });
    await showManager(interaction, id);
    return true;
  }

  if (customId === "bixie_buttons_publish_modal") {
    if (!canManageButtons(interaction)) {
      await interaction.reply({ content: "No tienes permiso para publicar paneles.", flags: MessageFlags.Ephemeral });
      return true;
    }
    const key = managerKey(interaction.guildId, interaction.user.id);
    const pending = pendingPublishes.get(key);
    if (!pending?.channelId || pending.mode !== "new" || pending.expiresAt < Date.now()) {
      await interaction.reply({ content: "La selección del canal venció. Vuelve a pulsar Publicar / vincular.", flags: MessageFlags.Ephemeral });
      return true;
    }
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    try {
      const content = String(interaction.fields.getTextInputValue("content") || "");
      const result = await publishPanel(interaction, pending.channelId, content);
      pendingPublishes.delete(key);
      await interaction.editReply({ content: "Panel publicado en <#" + result.channelId + "> con " + result.count + " botones." });
    } catch (error) {
      await interaction.editReply({ content: String(error.message || "No se pudo publicar el panel.").slice(0, 1800) });
    }
    return true;
  }

  if (customId === "bixie_buttons_existing_message_modal") {
    if (!canManageButtons(interaction)) {
      await interaction.reply({ content: "No tienes permiso para vincular botones a mensajes.", flags: MessageFlags.Ephemeral });
      return true;
    }
    const key = managerKey(interaction.guildId, interaction.user.id);
    const pending = pendingPublishes.get(key);
    if (!pending?.channelId || pending.mode !== "existing" || pending.expiresAt < Date.now()) {
      await interaction.reply({ content: "La selección del canal venció. Vuelve a pulsar Publicar / vincular.", flags: MessageFlags.Ephemeral });
      return true;
    }
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    try {
      const messageId = String(interaction.fields.getTextInputValue("message_id") || "").trim();
      const replyContent = String(interaction.fields.getTextInputValue("reply_content") || "");
      const result = await publishToExistingMessage(interaction, pending.channelId, messageId, replyContent);
      pendingPublishes.delete(key);
      if (result.mode === "attached") {
        await interaction.editReply({
          content: "Se añadieron " + result.count + " botones directamente al mensaje [ID " + result.messageId + "](https://discord.com/channels/" +
            interaction.guildId + "/" + result.channelId + "/" + result.messageId + "). Su texto y sus embeds se conservaron."
        });
      } else {
        await interaction.editReply({
          content: "Discord no permite editar los componentes de mensajes enviados por otra cuenta. Para mantener la relación con el mensaje original, publiqué un panel como respuesta a [ese mensaje](https://discord.com/channels/" +
            interaction.guildId + "/" + result.channelId + "/" + result.messageId + ")."
        });
      }
    } catch (error) {
      await interaction.editReply({ content: String(error.message || "No se pudieron vincular los botones.").slice(0, 1800) });
    }
    return true;
  }

  if (customId.startsWith("bixie_button_questionnaire:")) {
    const id = customId.split(":")[1];
    const button = getButton(interaction.guildId, id);
    if (!button || button.action !== "form") {
      await interaction.reply({ content: "Este cuestionario ya no está disponible. Avísale a un administrador.", flags: MessageFlags.Ephemeral });
      return true;
    }
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    try {
      await sendQuestionnaireResult(interaction, button);
      await interaction.editReply({ content: "Tu respuesta se envió correctamente. Gracias por participar." });
    } catch (error) {
      console.error("[BIXIE][BUTTONS][FORM] No se pudo enviar una respuesta:", error.message);
      await interaction.editReply({ content: String(error.message || "No se pudo enviar la respuesta.").slice(0, 1800) }).catch(() => {});
    }
    return true;
  }
  return false;
}

export async function openInteractiveButtonManager(interaction) {
  if (!requireGuild(interaction)) {
    const payload = { content: "El gestor de botones solo funciona dentro de un servidor.", flags: MessageFlags.Ephemeral };
    if (interaction.deferred || interaction.replied) await interaction.followUp(payload).catch(() => {});
    else await interaction.reply(payload).catch(() => {});
    return true;
  }
  if (!canManageButtons(interaction)) {
    const payload = { content: "Necesitas Administrar mensajes o Administrar servidor para configurar botones.", flags: MessageFlags.Ephemeral };
    if (interaction.deferred || interaction.replied) await interaction.followUp(payload).catch(() => {});
    else await interaction.reply(payload).catch(() => {});
    return true;
  }
  await showManager(interaction, null);
  return true;
}

export async function handleInteractiveButtons(interaction) {
  const customId = String(interaction.customId || "");
  try {
    if (interaction.isModalSubmit?.()) return await handleModal(interaction);

    if (interaction.isStringSelectMenu?.() && customId === "bixie_buttons_pick") {
      if (!canManageButtons(interaction)) {
        await interaction.reply({ content: "No tienes permiso para editar estos botones.", flags: MessageFlags.Ephemeral });
        return true;
      }
      const id = String(interaction.values?.[0] || "");
      if (!getButton(interaction.guildId, id)) {
        await interaction.reply({ content: "Ese botón ya no existe.", flags: MessageFlags.Ephemeral });
        return true;
      }
      await interaction.update(makeManagerPayload(interaction.guildId, interaction.user.id, id));
      return true;
    }

    if (interaction.isButton?.() && customId === "bixie_buttons_create") {
      if (!canManageButtons(interaction)) {
        await interaction.reply({ content: "No tienes permiso para crear botones.", flags: MessageFlags.Ephemeral });
        return true;
      }
      await interaction.showModal(createButtonModal());
      return true;
    }

    if (interaction.isButton?.() && customId === "bixie_buttons_publish") {
      if (!canManageButtons(interaction)) {
        await interaction.reply({ content: "No tienes permiso para publicar paneles.", flags: MessageFlags.Ephemeral });
        return true;
      }
      if (!getValidButtons(interaction.guildId).length) {
        await interaction.reply({ content: "Configura al menos un botón válido antes de publicar o vincular.", flags: MessageFlags.Ephemeral });
        return true;
      }
      await interaction.update({
        content: "Elige cómo quieres utilizar los botones configurados.",
        embeds: [buildBixieEmbed({
          title: "Bixie · Publicar o vincular botones",
          description: "Puedes crear un mensaje nuevo o seleccionar un mensaje existente mediante su ID. Si el mensaje pertenece a Bixie, los botones se añadirán directamente sin cambiar el texto ni los embeds. Si pertenece a otra cuenta, Discord solo permite publicar el panel como respuesta.",
          color: BIXIE_COLORS.brand,
          category: "tools"
        })],
        components: [
          new ActionRowBuilder().addComponents(
            new StringSelectMenuBuilder()
              .setCustomId("bixie_buttons_publish_mode")
              .setPlaceholder("Elige dónde colocar los botones")
              .addOptions([
                { label: "Publicar un mensaje nuevo", value: "new", description: "Crea un mensaje de Bixie con los botones" },
                { label: "Vincular a un mensaje mediante ID", value: "existing", description: "Añade los botones a un mensaje de Bixie o responde al mensaje si es de otra cuenta" }
              ])
          ),
          new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId("bixie_buttons_back:").setLabel("Volver al gestor").setStyle(ButtonStyle.Secondary)
          )
        ]
      });
      return true;
    }

    if (interaction.isStringSelectMenu?.() && customId === "bixie_buttons_publish_mode") {
      if (!canManageButtons(interaction)) {
        await interaction.reply({ content: "No tienes permiso para publicar paneles.", flags: MessageFlags.Ephemeral });
        return true;
      }
      const mode = String(interaction.values?.[0] || "");
      if (!["new", "existing"].includes(mode)) {
        await interaction.reply({ content: "Selecciona un modo de publicación válido.", flags: MessageFlags.Ephemeral });
        return true;
      }
      await interaction.update({
        content: mode === "new"
          ? "Selecciona el canal donde se publicará el mensaje nuevo."
          : "Selecciona el canal que contiene el mensaje cuyo ID quieres utilizar.",
        embeds: [buildBixieEmbed({
          title: mode === "new" ? "Bixie · Nuevo panel" : "Bixie · Vincular mediante ID",
          description: mode === "new"
            ? "Bixie publicará un mensaje independiente con los botones configurados."
            : "Elige primero el canal y después pega el ID del mensaje. Los embeds y el texto originales se conservan.",
          color: BIXIE_COLORS.brand,
          category: "tools"
        })],
        components: [
          new ActionRowBuilder().addComponents(
            new ChannelSelectMenuBuilder()
              .setCustomId("bixie_buttons_publish_channel:" + mode)
              .setPlaceholder("Selecciona un canal de texto")
              .setChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
              .setMinValues(1)
              .setMaxValues(1)
          ),
          new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId("bixie_buttons_back:").setLabel("Volver al gestor").setStyle(ButtonStyle.Secondary)
          )
        ]
      });
      return true;
    }

    if (interaction.isStringSelectMenu?.() && customId.startsWith("bixie_buttons_action:")) {
      if (!canManageButtons(interaction)) {
        await interaction.reply({ content: "No tienes permiso para cambiar las acciones de los botones.", flags: MessageFlags.Ephemeral });
        return true;
      }
      const id = customId.split(":")[1];
      const button = getButton(interaction.guildId, id);
      if (!button) {
        await interaction.reply({ content: "Ese botón ya no existe.", flags: MessageFlags.Ephemeral });
        return true;
      }
      const action = String(interaction.values?.[0] || "");
      if (["add_roles", "remove_roles", "channel"].includes(action)) {
        await showConfigurationPane(interaction, button, action);
        return true;
      }
      if (action === "url") {
        await interaction.showModal(urlModal(button));
        return true;
      }
      if (action === "form") {
        await interaction.showModal(questionnaireModal(button));
        return true;
      }
      await interaction.reply({ content: "Selecciona una acción válida.", flags: MessageFlags.Ephemeral });
      return true;
    }

    if (interaction.isRoleSelectMenu?.() && customId.startsWith("bixie_buttons_roles:")) {
      if (!canManageButtons(interaction)) {
        await interaction.reply({ content: "No tienes permiso para configurar estos roles.", flags: MessageFlags.Ephemeral });
        return true;
      }
      const [, id, action] = customId.split(":");
      const button = getButton(interaction.guildId, id);
      if (!button || !["add_roles", "remove_roles"].includes(action)) {
        await interaction.reply({ content: "La configuración de roles ya no está disponible.", flags: MessageFlags.Ephemeral });
        return true;
      }
      await interaction.deferUpdate();
      try {
        const roleIds = await validateSelfRoleSelection(interaction.guild, interaction.values || []);
        saveButton(interaction.guildId, { ...button, action, roleIds, channelId: "", url: "" });
        await interaction.editReply(makeManagerPayload(interaction.guildId, interaction.user.id, id));
      } catch (error) {
        await interaction.followUp({ content: String(error.message || "No se pudieron guardar los roles.").slice(0, 1800), flags: MessageFlags.Ephemeral }).catch(() => {});
        await interaction.editReply(makeManagerPayload(interaction.guildId, interaction.user.id, id)).catch(() => {});
      }
      return true;
    }

    if (interaction.isChannelSelectMenu?.() && customId.startsWith("bixie_buttons_channel:")) {
      if (!canManageButtons(interaction)) {
        await interaction.reply({ content: "No tienes permiso para configurar este canal.", flags: MessageFlags.Ephemeral });
        return true;
      }
      const id = customId.split(":")[1];
      const button = getButton(interaction.guildId, id);
      await interaction.deferUpdate();
      const channelId = String(interaction.values?.[0] || "");
      const channel = interaction.channels?.get?.(channelId) ||
        interaction.guild.channels.cache.get(channelId) ||
        await interaction.guild.channels.fetch(channelId).catch(() => null);
      if (!button || !channel || ![ChannelType.GuildText, ChannelType.GuildAnnouncement].includes(channel.type)) {
        await interaction.followUp({ content: "Selecciona un canal de texto válido del servidor.", flags: MessageFlags.Ephemeral }).catch(() => {});
        await interaction.editReply(makeManagerPayload(interaction.guildId, interaction.user.id, id || null)).catch(() => {});
        return true;
      }
      saveButton(interaction.guildId, { ...button, action: "channel", channelId, roleIds: [], url: "" });
      await interaction.editReply(makeManagerPayload(interaction.guildId, interaction.user.id, id));
      return true;
    }

    if (interaction.isChannelSelectMenu?.() && customId.startsWith("bixie_buttons_form_channel:")) {
      if (!canManageButtons(interaction)) {
        await interaction.reply({ content: "No tienes permiso para cambiar el canal de resultados.", flags: MessageFlags.Ephemeral });
        return true;
      }
      const id = customId.split(":")[1];
      const button = getButton(interaction.guildId, id);
      await interaction.deferUpdate();
      const channelId = String(interaction.values?.[0] || "");
      const channel = interaction.channels?.get?.(channelId) ||
        interaction.guild.channels.cache.get(channelId) ||
        await interaction.guild.channels.fetch(channelId).catch(() => null);
      if (!button || button.action !== "form" || !channel ||
          ![ChannelType.GuildText, ChannelType.GuildAnnouncement].includes(channel.type)) {
        await interaction.followUp({ content: "Selecciona un canal de texto válido para recibir los resultados.", flags: MessageFlags.Ephemeral }).catch(() => {});
        await interaction.editReply(makeManagerPayload(interaction.guildId, interaction.user.id, id || null)).catch(() => {});
        return true;
      }
      try {
        await checkBotCanSend(channel, interaction.guild, button.form.allowImage, true);
        saveButton(interaction.guildId, {
          ...button,
          form: { ...button.form, resultChannelId: channelId }
        });
        await interaction.editReply(makeManagerPayload(interaction.guildId, interaction.user.id, id));
      } catch (error) {
        await interaction.followUp({ content: String(error.message || "Bixie no puede usar ese canal.").slice(0, 1800), flags: MessageFlags.Ephemeral }).catch(() => {});
        await interaction.editReply(makeManagerPayload(interaction.guildId, interaction.user.id, id)).catch(() => {});
      }
      return true;
    }

    if (interaction.isChannelSelectMenu?.() && customId.startsWith("bixie_buttons_publish_channel:")) {
      if (!canManageButtons(interaction)) {
        await interaction.reply({ content: "No tienes permiso para publicar paneles.", flags: MessageFlags.Ephemeral });
        return true;
      }
      const mode = customId.split(":")[1];
      const channelId = String(interaction.values?.[0] || "");
      const channel = interaction.channels?.get?.(channelId) || interaction.guild.channels.cache.get(channelId);
      if (!channel || ![ChannelType.GuildText, ChannelType.GuildAnnouncement].includes(channel.type) || !["new", "existing"].includes(mode)) {
        await interaction.reply({ content: "Selecciona un canal de texto válido del servidor.", flags: MessageFlags.Ephemeral });
        return true;
      }
      pendingPublishes.set(managerKey(interaction.guildId, interaction.user.id), {
        channelId,
        mode,
        expiresAt: Date.now() + 10 * 60_000
      });
      await interaction.showModal(mode === "existing" ? existingMessageModal() : publishModal());
      return true;
    }

    if (interaction.isButton?.() && customId.startsWith("bixie_buttons_appearance:")) {
      if (!canManageButtons(interaction)) {
        await interaction.reply({ content: "No tienes permiso para editar botones.", flags: MessageFlags.Ephemeral });
        return true;
      }
      const id = customId.split(":")[1];
      const button = getButton(interaction.guildId, id);
      if (!button) {
        await interaction.reply({ content: "Ese botón ya no existe.", flags: MessageFlags.Ephemeral });
        return true;
      }
      await interaction.showModal(appearanceModal(button));
      return true;
    }

    if (interaction.isButton?.() && customId.startsWith("bixie_buttons_image_toggle:")) {
      if (!canManageButtons(interaction)) {
        await interaction.reply({ content: "No tienes permiso para editar el cuestionario.", flags: MessageFlags.Ephemeral });
        return true;
      }
      const id = customId.split(":")[1];
      const button = getButton(interaction.guildId, id);
      if (!button || button.action !== "form") {
        await interaction.reply({ content: "Ese cuestionario ya no está disponible.", flags: MessageFlags.Ephemeral });
        return true;
      }
      saveButton(interaction.guildId, {
        ...button,
        form: { ...button.form, allowImage: !button.form.allowImage }
      });
      await showManager(interaction, id);
      return true;
    }

    if (interaction.isButton?.() && customId.startsWith("bixie_buttons_delete:")) {
      if (!canManageButtons(interaction)) {
        await interaction.reply({ content: "No tienes permiso para eliminar botones.", flags: MessageFlags.Ephemeral });
        return true;
      }
      const id = customId.split(":")[1];
      const button = getButton(interaction.guildId, id);
      if (!button) {
        await interaction.reply({ content: "Ese botón ya no existe.", flags: MessageFlags.Ephemeral });
        return true;
      }
      await showDeleteConfirmation(interaction, button);
      return true;
    }

    if (interaction.isButton?.() && customId.startsWith("bixie_buttons_delete_confirm:")) {
      if (!canManageButtons(interaction)) {
        await interaction.reply({ content: "No tienes permiso para eliminar botones.", flags: MessageFlags.Ephemeral });
        return true;
      }
      const id = customId.split(":")[1];
      deleteButton(interaction.guildId, id);
      await showManager(interaction, null);
      return true;
    }

    if (interaction.isButton?.() && customId.startsWith("bixie_buttons_back:")) {
      await showManager(interaction, customId.split(":")[1] || null);
      return true;
    }

    if (interaction.isButton?.() && customId.startsWith("bixie_btn:")) {
      if (!interaction.guild || !interaction.guildId) {
        await interaction.reply({ content: "Este botón solo funciona dentro de su servidor.", flags: MessageFlags.Ephemeral });
        return true;
      }
      const id = customId.split(":")[1];
      const button = getButton(interaction.guildId, id);
      if (!button) {
        await interaction.reply({ content: "Este botón ya no está disponible. Avísale a un administrador.", flags: MessageFlags.Ephemeral });
        return true;
      }
      if (button.action === "add_roles" || button.action === "remove_roles") {
        return handleRoleButton(interaction, button);
      }
      if (button.action === "form") {
        if (!isPublishable(button)) {
          await interaction.reply({ content: "Este cuestionario todavía no está listo. Avísale a un administrador.", flags: MessageFlags.Ephemeral });
          return true;
        }
        await interaction.showModal(questionnaireModalForMember(button));
        return true;
      }
      await interaction.reply({ content: "Este botón no tiene una acción interactiva configurada.", flags: MessageFlags.Ephemeral });
      return true;
    }

    return false;
  } catch (error) {
    console.error("[BIXIE][BUTTONS] Error procesando una interacción:", error);
    if (!interaction.replied && !interaction.deferred) {
      await interaction.reply({
        content: "No se pudo completar esa acción. El error quedó registrado para revisarlo.",
        flags: MessageFlags.Ephemeral
      }).catch(() => {});
    } else if (interaction.deferred) {
      await interaction.editReply({ content: "No se pudo completar esa acción. El error quedó registrado para revisarlo." }).catch(() => {});
    }
    return true;
  }
}
