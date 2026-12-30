import { randomUUID, createHash, randomBytes, scryptSync, createCipheriv, createDecipheriv } from "node:crypto";
import { isBixieDeveloper } from "./bixieDevelopers.js";
import { gzipSync, gunzipSync } from "node:zlib";
import { PermissionFlagsBits, ChannelType } from "discord.js";
import { getStoredJson, setStoredJson } from "./database.js";
import { sanitizePageExtensions, buildPageExtensionRuntime } from "./pageBuilderExtensions.js";

const STORAGE_TOPIC_PREFIX = "BIXIE_PAGE_BUILDER_STORAGE_V1|";
const STORAGE_MARKER = "BIXIE_PAGE_BUILDER_V1";
const MAX_PROJECTS_PER_USER = 5;
const MAX_PROJECT_BYTES_PER_USER = 10_000_000;
const MAX_PROJECT_BYTES = 2_000_000;
const MAX_SITE_PAGES = 30;
const MAX_SITE_CATEGORIES = 20;
const MAX_HISTORY_PAGES = 100;
const PAGE_SHORT_LINKS_KEY = "bixie-page-short-links.json";
const PAGE_EXTENSION_MARKETPLACE_KEY = "bixie-page-extension-marketplace.json";
const VALID_BLOCK_TYPES = new Set([
  "hero", "heading", "text", "image", "button", "cards", "divider", "spacer",
  "footer", "video", "quote", "list", "faq", "notice", "pageLink", "gallery",
  "columns", "accordion", "cta", "stat", "timeline", "testimonials"
]);
const VALID_FONT_FAMILIES = new Set([
  "Inter, ui-sans-serif, system-ui, sans-serif",
  "system-ui, sans-serif",
  "Georgia, serif",
  "Arial, sans-serif",
  "ui-monospace, SFMono-Regular, Consolas, monospace"
]);
const BLOCK_TEXT_KEYS = [
  "title", "subtitle", "text", "label", "url", "src", "alt", "caption",
  "buttonText", "buttonUrl", "eyebrow", "level", "align", "theme", "author",
  "poster", "variant", "pageId", "category", "value", "date", "role"
];
let discordClient = null;
let pageBuilderInviteCounter = () => 0;
const PAGE_BUILDER_REQUIRED_INVITES = 0;
const DEFAULT_BIXIE_HOME_GUILD_ID = "1578155596480249927";
let pageBuilderHomeInviteCache = { url: "", expiresAt: 0 };
const projectCache = new Map();
const projectLoads = new Map();
const projectQueues = new Map();
const channelCache = new Map();
const channelLoads = new Map();
const recordsIndexes = new Map();
const recordsIndexLoads = new Map();
let pageShortLinksCache = null;
let pageShortLinksLoad = null;
let pageShortLinksQueue = Promise.resolve();
let pageExtensionMarketplaceCache = null;
let pageExtensionMarketplaceLoad = null;
let pageExtensionMarketplaceQueue = Promise.resolve();

const validSnowflake = value => /^[0-9]{17,20}$/.test(String(value || ""));
const clone = value => structuredClone(value);
const plainText = (value, max = 4000) => String(value ?? "")
  .replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "")
  .trim()
  .slice(0, max);
const sha256 = value => createHash("sha256").update(value).digest("hex");
const storageKey = (guildId, userId) => String(guildId) + ":" + String(userId);

export function configurePageBuilderInviteCounter(counter) {
  pageBuilderInviteCounter = typeof counter === "function" ? counter : () => 0;
}
function normalizeOfficialInviteUrl(value) {
  try {
    const url = new URL(String(value || "").trim());
    if (url.protocol !== "https:" || url.username || url.password) return "";
    const host = url.hostname.toLowerCase();
    if (host === "discord.gg" && /^\/[a-z0-9-]+\/?$/i.test(url.pathname)) return url.href;
    if ((host === "discord.com" || host === "www.discord.com") && /^\/invite\/[a-z0-9-]+\/?$/i.test(url.pathname)) return url.href;
    return "";
  } catch { return ""; }
}
async function getPageBuilderHomeInvite(homeGuild) {
  const configured = normalizeOfficialInviteUrl(process.env.BIXIE_HOME_GUILD_INVITE);
  if (configured) return configured;
  if (pageBuilderHomeInviteCache.expiresAt > Date.now()) return pageBuilderHomeInviteCache.url;
  let inviteUrl = "";
  try {
    const invites = await homeGuild.invites.fetch();
    const active = [...invites.values()].filter(invite =>
      invite?.code && (!invite.expiresTimestamp || invite.expiresTimestamp > Date.now())
    );
    active.sort((left, right) => {
      const leftPermanent = Number(left.maxAge) === 0 && Number(left.maxUses) === 0 ? 0 : 1;
      const rightPermanent = Number(right.maxAge) === 0 && Number(right.maxUses) === 0 ? 0 : 1;
      return leftPermanent - rightPermanent;
    });
    const selected = active[0];
    if (selected) inviteUrl = normalizeOfficialInviteUrl(selected.url || "https://discord.gg/" + selected.code);
  } catch {}
  pageBuilderHomeInviteCache = { url: inviteUrl, expiresAt: Date.now() + 10 * 60 * 1000 };
  return inviteUrl;
}
async function getPageBuilderInviteStatus(userId) {
  const inviterId = String(userId || "");
  const homeGuildId = String(process.env.BIXIE_HOME_GUILD_ID || DEFAULT_BIXIE_HOME_GUILD_ID);
  if (!validSnowflake(inviterId)) {
    return {
      enabled: true, unlocked: false, invitedCount: 0,
      requiredInvites: PAGE_BUILDER_REQUIRED_INVITES, homeGuildId, inviteUrl: "",
      reason: "La cuenta de Discord no es válida. Vuelve a iniciar sesión."
    };
  }
  if (PAGE_BUILDER_REQUIRED_INVITES <= 0) {
    return {
      enabled: false, unlocked: true, invitedCount: 0,
      requiredInvites: 0, homeGuildId, inviteUrl: "",
      reason: "Bixie Studio está disponible sin cuotas de invitaciones."
    };
  }
  if (isBixieDeveloper(inviterId)) {
    return {
      enabled: true, unlocked: true, developerBypass: true,
      invitedCount: 0, requiredInvites: PAGE_BUILDER_REQUIRED_INVITES,
      homeGuildId, inviteUrl: "", reason: "Acceso de desarrollador verificado."
    };
  }
  if (!discordClient?.isReady?.()) {
    return {
      enabled: true, unlocked: false, invitedCount: 0,
      requiredInvites: PAGE_BUILDER_REQUIRED_INVITES, homeGuildId, inviteUrl: "",
      reason: "Bixie todavía no puede verificar las invitaciones. Inténtalo de nuevo cuando el bot esté conectado."
    };
  }
  if (!validSnowflake(homeGuildId)) {
    return {
      enabled: true, unlocked: false, invitedCount: 0,
      requiredInvites: PAGE_BUILDER_REQUIRED_INVITES, homeGuildId, inviteUrl: "",
      reason: "El servidor oficial no está configurado correctamente. Contacta con el equipo de Bixie."
    };
  }
  const homeGuild = discordClient.guilds.cache.get(homeGuildId) ||
    await discordClient.guilds.fetch(homeGuildId).catch(() => null);
  let inviteUrl = normalizeOfficialInviteUrl(process.env.BIXIE_HOME_GUILD_INVITE);
  if (!homeGuild) {
    return {
      enabled: true, unlocked: false, invitedCount: 0,
      requiredInvites: PAGE_BUILDER_REQUIRED_INVITES, homeGuildId, inviteUrl,
      reason: "Bixie no puede comprobar el servidor oficial en este momento. Vuelve a intentarlo más tarde."
    };
  }
  if (!inviteUrl) inviteUrl = await getPageBuilderHomeInvite(homeGuild);
  const member = await homeGuild.members.fetch({ user: inviterId, force: true }).catch(() => null);
  const invitedCount = Math.max(0, Number(pageBuilderInviteCounter(homeGuildId, inviterId)) || 0);
  const requiredInvites = PAGE_BUILDER_REQUIRED_INVITES;
  const unlocked = Boolean(member && invitedCount >= requiredInvites);
  let reason = "";
  if (!member) reason = "Primero debes entrar en el servidor oficial de Bixie.";
  else if (invitedCount < requiredInvites) reason = "Invita a " + requiredInvites + " personas al servidor oficial desde un enlace de invitación creado por ti. Llevas " + invitedCount + " de " + requiredInvites + ".";
  return { enabled: true, unlocked, invitedCount, requiredInvites, homeGuildId, inviteUrl, reason };
}
async function assertPageBuilderInviteAccess(userId) {
  const access = await getPageBuilderInviteStatus(userId);
  if (access.enabled && !access.unlocked) {
    throw Object.assign(new Error(access.reason || "Completa los requisitos de invitación para usar Bixie Studio."), {
      status: 403, access
    });
  }
  return access;
}

export function configurePageBuilder(discord) {
  discordClient = discord;
  projectCache.clear();
  projectLoads.clear();
  projectQueues.clear();
  channelCache.clear();
  channelLoads.clear();
  recordsIndexes.clear();
  recordsIndexLoads.clear();
}

function encryptionSecret() {
  const secret = String(process.env.BIXIE_STORAGE_SECRET || "");
  if (secret.length < 32) {
    throw new Error("Falta BIXIE_STORAGE_SECRET (mínimo 32 caracteres) para proteger los proyectos almacenados en Discord.");
  }
  return secret;
}

function encryptProjects(guildId, userId, projects) {
  const plain = Buffer.from(JSON.stringify(projects), "utf8");
  const compressed = gzipSync(plain, { level: 9 });
  const salt = randomBytes(16);
  const nonce = randomBytes(12);
  const key = scryptSync(encryptionSecret(), salt, 32);
  const aad = Buffer.from(STORAGE_MARKER + "|" + guildId + "|" + userId, "utf8");
  const cipher = createCipheriv("aes-256-gcm", key, nonce);
  cipher.setAAD(aad);
  const encrypted = Buffer.concat([cipher.update(compressed), cipher.final()]);
  return Buffer.from(JSON.stringify({
    version: 1,
    salt: salt.toString("base64"),
    nonce: nonce.toString("base64"),
    tag: cipher.getAuthTag().toString("base64"),
    digest: sha256(plain),
    data: encrypted.toString("base64")
  }), "utf8");
}

function decryptProjects(guildId, userId, bytes) {
  const envelope = JSON.parse(bytes.toString("utf8"));
  if (envelope?.version !== 1 || !envelope.salt || !envelope.nonce || !envelope.tag || !envelope.digest || !envelope.data) {
    throw new Error("El archivo de proyectos de Discord no tiene un formato válido.");
  }
  const salt = Buffer.from(envelope.salt, "base64");
  const nonce = Buffer.from(envelope.nonce, "base64");
  const tag = Buffer.from(envelope.tag, "base64");
  if (salt.length !== 16 || nonce.length !== 12 || tag.length !== 16) {
    throw new Error("Los metadatos de cifrado de los proyectos son inválidos.");
  }
  const key = scryptSync(encryptionSecret(), salt, 32);
  const decipher = createDecipheriv("aes-256-gcm", key, nonce);
  decipher.setAAD(Buffer.from(STORAGE_MARKER + "|" + guildId + "|" + userId, "utf8"));
  decipher.setAuthTag(tag);
  const compressed = Buffer.concat([decipher.update(Buffer.from(envelope.data, "base64")), decipher.final()]);
  const plain = gunzipSync(compressed);
  if (sha256(plain) !== envelope.digest) throw new Error("La integridad del archivo de proyectos no coincide.");
  return JSON.parse(plain.toString("utf8"));
}

async function authorizePageBuilderGuild(userId, guildId) {
  const ownerId = String(userId || "");
  const id = String(guildId || "");
  if (!validSnowflake(ownerId) || !validSnowflake(id)) {
    throw Object.assign(new Error("Selecciona un servidor de Discord válido."), { status: 400 });
  }
  if (!discordClient?.isReady?.()) {
    throw Object.assign(new Error("Bixie todavía se está conectando a Discord. Vuelve a intentarlo en unos segundos."), { status: 503 });
  }
  const guild = discordClient.guilds.cache.get(id) || await discordClient.guilds.fetch(id).catch(() => null);
  if (!guild) {
    throw Object.assign(new Error("Bixie no está instalada en ese servidor. Añádela y vuelve a seleccionarlo."), { status: 403 });
  }
  const member = await guild.members.fetch({ user: ownerId, force: true }).catch(() => null);
  if (!member) {
    throw Object.assign(new Error("Tu cuenta ya no pertenece a ese servidor."), { status: 403 });
  }
  const botMember = await guild.members.fetchMe().catch(() => null);
  if (!botMember?.permissions.has(PermissionFlagsBits.ManageChannels)) {
    throw Object.assign(new Error("Bixie necesita el permiso Gestionar canales para crear su espacio privado de almacenamiento en este servidor."), { status: 403 });
  }
  return { guild, member, botMember };
}

export async function getPageBuilderAccess(userId, guildId) {
  const { guild } = await authorizePageBuilderGuild(userId, guildId);
  const invitation = await getPageBuilderInviteStatus(userId);
  return {
    ...invitation,
    canUse: invitation.unlocked,
    guildId: String(guild.id),
    guildName: String(guild.name || "Servidor de Discord"),
    storage: "discord-guild"
  };
}

async function resolveStorageChannel(guild, createIfMissing = true) {
  const id = String(guild.id);
  if (channelCache.has(id)) return channelCache.get(id);
  if (channelLoads.has(id)) return channelLoads.get(id);
  const loading = (async () => {
    const channels = await guild.channels.fetch();
    let channel = [...channels.values()].find(item =>
      item?.type === ChannelType.GuildText &&
      String(item.topic || "").startsWith(STORAGE_TOPIC_PREFIX + id)
    ) || null;
    if (!channel && !createIfMissing) return null;
    if (!channel) {
      const botMember = await guild.members.fetchMe();
      const required = [PermissionFlagsBits.ManageChannels, PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.AttachFiles];
      if (required.some(permission => !botMember.permissions.has(permission))) {
        throw new Error("Bixie necesita Gestionar canales, Ver canales, Enviar mensajes, Leer historial y Adjuntar archivos para crear su almacenamiento privado.");
      }
      channel = await guild.channels.create({
        name: "bixie-pages-data",
        type: ChannelType.GuildText,
        topic: STORAGE_TOPIC_PREFIX + id + "|No eliminar: almacenamiento cifrado de Bixie Studio.",
        permissionOverwrites: [
          { id: guild.id, deny: [PermissionFlagsBits.ViewChannel] },
          { id: discordClient.user.id, allow: [
            PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages,
            PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.AttachFiles,
            PermissionFlagsBits.ManageMessages
          ] }
        ],
        reason: "Crear almacenamiento privado de proyectos para Bixie Studio"
      });
    }
    const everyone = channel.permissionOverwrites.cache.get(guild.id);
    if (!everyone?.deny.has(PermissionFlagsBits.ViewChannel)) {
      throw new Error("El canal de datos de Bixie no es privado. Se detuvo la operación para no exponer proyectos.");
    }
    const resolvedBotMember = await guild.members.fetchMe().catch(() => null);
    const permissions = resolvedBotMember ? channel.permissionsFor(resolvedBotMember) : null;
    const required = [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages,
      PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.AttachFiles];
    if (required.some(permission => !permissions?.has(permission))) {
      throw new Error("Faltan permisos de Bixie en #bixie-pages-data.");
    }
    channelCache.set(id, channel);
    return channel;
  })();
  channelLoads.set(id, loading);
  try { return await loading; }
  finally { if (channelLoads.get(id) === loading) channelLoads.delete(id); }
}

function parseProjectMarker(message) {
  const parts = String(message.content || "").trim().split("|");
  if (parts.length !== 3 || parts[0] !== STORAGE_MARKER || !validSnowflake(parts[1]) || !/^[a-f0-9]{64}$/.test(parts[2])) return null;
  return { userId: parts[1], digest: parts[2] };
}

async function buildRecordsIndex(guild, channel) {
  const guildId = String(guild.id);
  if (recordsIndexes.has(guildId)) return recordsIndexes.get(guildId);
  if (recordsIndexLoads.has(guildId)) return recordsIndexLoads.get(guildId);
  const loading = (async () => {
    const index = new Map();
    let before = null;
    for (let page = 0; page < MAX_HISTORY_PAGES; page++) {
      const batch = await channel.messages.fetch({ limit: 100, ...(before ? { before } : {}) });
      if (!batch.size) break;
      for (const message of batch.values()) {
        if (message.author?.id !== discordClient.user.id) continue;
        const marker = parseProjectMarker(message);
        if (marker && !index.has(marker.userId)) index.set(marker.userId, { message, marker });
      }
      if (batch.size < 100) break;
      before = [...batch.values()].reduce((oldest, item) =>
        !oldest || BigInt(item.id) < BigInt(oldest.id) ? item : oldest, null)?.id;
      if (!before) break;
    }
    recordsIndexes.set(guildId, index);
    return index;
  })();
  recordsIndexLoads.set(guildId, loading);
  try { return await loading; }
  finally { if (recordsIndexLoads.get(guildId) === loading) recordsIndexLoads.delete(guildId); }
}

async function readUserDocument(guild, channel, userId) {
  const index = await buildRecordsIndex(guild, channel);
  const record = index.get(String(userId));
  if (!record) return { projects: [] };
  const attachment = record.message.attachments.first();
  if (!attachment) throw new Error("El registro de Bixie Studio no contiene su archivo de datos.");
  const response = await fetch(attachment.url, { signal: AbortSignal.timeout(30_000) });
  if (!response.ok) throw new Error("No se pudo descargar el archivo de Bixie Studio desde Discord (HTTP " + response.status + ").");
  const bytes = Buffer.from(await response.arrayBuffer());
  if (sha256(bytes) !== record.marker.digest) throw new Error("El archivo almacenado en Discord no coincide con su marcador de integridad.");
  const stored = decryptProjects(String(guild.id), String(userId), bytes);
  const projects = Array.isArray(stored?.projects) ? stored.projects : [];
  return { projects: projects.filter(project =>
    project && typeof project === "object" &&
    String(project.ownerId) === String(userId) &&
    String(project.guildId) === String(guild.id)
  ) };
}

async function persistUserDocument(guild, channel, userId, state) {
  const bytes = encryptProjects(String(guild.id), String(userId), state);
  const digest = sha256(bytes);
  const payload = {
    content: STORAGE_MARKER + "|" + String(userId) + "|" + digest,
    files: [{ attachment: bytes, name: "bixie-studio-" + String(userId) + ".bjson" }],
    attachments: [],
    allowedMentions: { parse: [] }
  };
  const index = await buildRecordsIndex(guild, channel);
  const previous = index.get(String(userId));
  const saved = previous
    ? await previous.message.edit(payload)
    : await channel.send(payload);
  if (!saved.attachments.first()) throw new Error("Discord no confirmó el archivo de proyectos de Bixie Studio.");
  index.set(String(userId), { message: saved, marker: { userId: String(userId), digest } });
}

async function loadUserProjects(guildId, userId) {
  const key = storageKey(guildId, userId);
  if (projectCache.has(key)) return projectCache.get(key);
  if (projectLoads.has(key)) return projectLoads.get(key);
  const loading = (async () => {
    const { guild } = await authorizePageBuilderGuild(userId, guildId);
    const channel = await resolveStorageChannel(guild);
    const state = await readUserDocument(guild, channel, userId);
    projectCache.set(key, state);
    return state;
  })();
  projectLoads.set(key, loading);
  try { return await loading; }
  finally { if (projectLoads.get(key) === loading) projectLoads.delete(key); }
}

function queueProjectWrite(key, work) {
  const previous = projectQueues.get(key) || Promise.resolve();
  const next = previous.catch(() => {}).then(work);
  projectQueues.set(key, next);
  return next.finally(() => {
    if (projectQueues.get(key) === next) projectQueues.delete(key);
  });
}

export function normalizePageSlug(value) {
  return plainText(value, 100)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48)
    .replace(/-+$/g, "");
}

function safeHttpUrl(value) {
  const raw = plainText(value, 2000);
  if (!raw) return "";
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "https:" ? parsed.href : "";
  } catch {
    return "";
  }
}

function normalizeHexColor(value, fallback) {
  const color = plainText(value, 12);
  return /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(color) ? color.toLowerCase() : fallback;
}

function sanitizeEnvironment(input = {}) {
  const sanitizeMap = value => {
    const output = {};
    for (const [rawKey, rawValue] of Object.entries(value && typeof value === "object" && !Array.isArray(value) ? value : {}).slice(0, 24)) {
      const key = String(rawKey || "").trim();
      if (!/^[A-Z][A-Z0-9_]{0,47}$/.test(key)) continue;
      output[key] = plainText(rawValue, 1200);
    }
    return output;
  };
  return { public: sanitizeMap(input.public), private: sanitizeMap(input.private) };
}

function sanitizeJsonValue(value, depth = 0) {
  if (depth > 6) return null;
  if (value === null || typeof value === "boolean") return value;
  if (typeof value === "string") return value.slice(0, 5000);
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (Array.isArray(value)) return value.slice(0, 80).map(item => sanitizeJsonValue(item, depth + 1));
  if (value && typeof value === "object") {
    const result = {};
    for (const [key, item] of Object.entries(value).slice(0, 60)) {
      const safeKey = plainText(key, 64);
      if (safeKey) result[safeKey] = sanitizeJsonValue(item, depth + 1);
    }
    return result;
  }
  return null;
}

function sanitizeProjectDatabase(input = {}) {
  const collections = [];
  const seen = new Set();
  for (const item of (Array.isArray(input.collections) ? input.collections : []).slice(0, 24)) {
    const name = plainText(item?.name, 32).replace(/[^a-zA-Z0-9_]/g, "");
    if (!/^[a-zA-Z][a-zA-Z0-9_]{0,30}$/.test(name) || seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());
    const records = (Array.isArray(item.records) ? item.records : []).slice(0, 300).map((record, index) => ({
      id: plainText(record?.id, 80) || ("record-" + (index + 1)),
      value: sanitizeJsonValue(record?.value ?? record),
      updatedAt: Math.max(0, Number(record?.updatedAt) || 0)
    }));
    collections.push({ name, publicRead: Boolean(item.publicRead), records });
  }
  return { enabled: Boolean(input.enabled), provider: "discord-json", collections };
}

function sanitizeTheme(input = {}) {
  const backgroundType = ["solid", "gradient", "image"].includes(input.backgroundType)
    ? input.backgroundType : "gradient";
  const fontFamily = VALID_FONT_FAMILIES.has(String(input.fontFamily || ""))
    ? String(input.fontFamily) : "Inter, ui-sans-serif, system-ui, sans-serif";
  const contentWidth = ["narrow", "standard", "wide"].includes(input.contentWidth)
    ? input.contentWidth : "standard";
  const rawOverlay = Number(input.overlayOpacity);
  const rawRadius = Number(input.radius);
  return {
    backgroundType,
    backgroundColor: normalizeHexColor(input.backgroundColor, "#11132e"),
    backgroundSecondary: normalizeHexColor(input.backgroundSecondary, "#2b1947"),
    backgroundImage: safeHttpUrl(input.backgroundImage),
    overlayOpacity: Number.isFinite(rawOverlay) ? Math.max(0, Math.min(90, Math.round(rawOverlay))) : 35,
    textColor: normalizeHexColor(input.textColor, "#f5f4ff"),
    mutedColor: normalizeHexColor(input.mutedColor, "#c0c3e4"),
    accentColor: normalizeHexColor(input.accentColor, "#a99af3"),
    surfaceColor: normalizeHexColor(input.surfaceColor, "#20264b"),
    fontFamily,
    contentWidth,
    radius: Number.isFinite(rawRadius) ? Math.max(0, Math.min(32, Math.round(rawRadius))) : 16
  };
}

function sanitizeBlock(value) {
  if (!value || typeof value !== "object" || !VALID_BLOCK_TYPES.has(String(value.type))) return null;
  const block = { id: plainText(value.id, 80) || randomUUID(), type: String(value.type) };
  for (const key of BLOCK_TEXT_KEYS) {
    if (value[key] !== undefined) {
      const cleaned = plainText(value[key], key === "text" ? 5000 : 1000);
      block[key] = ["url", "src", "buttonUrl", "poster"].includes(key) ? safeHttpUrl(cleaned) : cleaned;
    }
  }
  if (Array.isArray(value.items)) {
    block.items = value.items.slice(0, 16).map(item => ({
      title: plainText(item?.title, 120),
      text: plainText(item?.text, 800),
      url: safeHttpUrl(item?.url),
      src: safeHttpUrl(item?.src),
      alt: plainText(item?.alt, 180),
      pageId: plainText(item?.pageId, 80),
      value: plainText(item?.value, 80),
      date: plainText(item?.date, 60),
      role: plainText(item?.role, 80),
      description: plainText(item?.description, 800)
    }));
  }
  if (value.layout && typeof value.layout === "object") {
    const number = (raw, fallback, min, max) => {
      const parsed = Number(raw);
      return Number.isFinite(parsed) ? Math.max(min, Math.min(max, parsed)) : fallback;
    };
    const width = number(value.layout.width, 84, 5, 100);
    block.layout = {
      x: Math.min(number(value.layout.x, 8, 0, 100), 100 - width),
      y: number(value.layout.y, 40, 0, 30000),
      width,
      height: number(value.layout.height, 120, 30, 2400)
    };
  }
  if (value.style && typeof value.style === "object" && !Array.isArray(value.style)) {
    const style = value.style;
    const number = (raw, fallback, min, max) => {
      const parsed = Number(raw);
      return Number.isFinite(parsed) ? Math.max(min, Math.min(max, Math.round(parsed))) : fallback;
    };
    const textAlign = ["left", "center", "right"].includes(style.textAlign) ? style.textAlign : "left";
    block.style = {
      backgroundColor: normalizeHexColor(style.backgroundColor, ""),
      textColor: normalizeHexColor(style.textColor, ""),
      accentColor: normalizeHexColor(style.accentColor, ""),
      borderColor: normalizeHexColor(style.borderColor, ""),
      textAlign,
      padding: number(style.padding, 18, 0, 80),
      radius: number(style.radius, 12, 0, 50),
      fontSize: number(style.fontSize, 16, 10, 56),
      borderWidth: number(style.borderWidth, 0, 0, 10),
      shadow: Boolean(style.shadow)
    };
  }
  return block;
}

function sanitizeCategories(input) {
  const result = [];
  const seenIds = new Set();
  const seenNames = new Set();
  for (const item of (Array.isArray(input) ? input : []).slice(0, MAX_SITE_CATEGORIES)) {
    const name = plainText(item?.name, 42);
    const id = plainText(item?.id, 80) || randomUUID();
    const key = name.toLocaleLowerCase("es");
    if (!name || seenIds.has(id) || seenNames.has(key)) continue;
    seenIds.add(id);
    seenNames.add(key);
    result.push({ id, name, slug: normalizePageSlug(item?.slug || name) || "categoria" });
  }
  if (!result.length) result.push({ id: "general", name: "General", slug: "general" });
  return result;
}

function sanitizePageRecord(input, categories, index) {
  const title = plainText(input?.title, 70) || ("Página " + (index + 2));
  const id = plainText(input?.id, 80) || randomUUID();
  const mode = input?.mode === "blocks" ? "blocks" : "html";
  const categoryId = categories.some(item => item.id === String(input?.categoryId))
    ? String(input.categoryId) : categories[0].id;
  const blocks = Array.isArray(input?.blocks) ? input.blocks.map(sanitizeBlock).filter(Boolean).slice(0, 80) : [];
  const html = plainText(input?.html, 1_200_000);
  const htmlOrigin = input?.htmlOrigin === "generated" ? "generated" : (html ? "imported" : "generated");
  return {
    id,
    title,
    slug: normalizePageSlug(input?.slug || title) || ("pagina-" + (index + 2)),
    categoryId,
    mode,
    html,
    htmlOrigin,
    css: plainText(input?.css, 220_000),
    js: plainText(input?.js, 220_000),
    blocks,
    extensions: sanitizePageExtensions(input?.extensions)
  };
}

export function sanitizePageBuilderProject(input = {}) {
  const title = plainText(input.title, 70);
  if (!title) throw new Error("Escribe un nombre para tu sitio.");
  const slug = normalizePageSlug(input.slug || title);
  if (!slug) throw new Error("El enlace debe contener al menos una letra o un número.");
  const mode = input.mode === "blocks" ? "blocks" : "html";
  const html = plainText(input.html, 1_200_000);
  const htmlOrigin = input.htmlOrigin === "generated" ? "generated" : (html ? "imported" : "generated");
  const css = plainText(input.css, 220_000);
  const js = plainText(input.js, 220_000);
  const description = plainText(input.description, 180);
  const faviconUrl = safeHttpUrl(input.faviconUrl);
  const logoUrl = safeHttpUrl(input.logoUrl);
  const blocks = Array.isArray(input.blocks) ? input.blocks.map(sanitizeBlock).filter(Boolean).slice(0, 80) : [];
  if (mode === "blocks" && !blocks.length) throw new Error("Añade al menos un bloque para construir la página.");
  const categories = sanitizeCategories(input.categories);
  const pageIds = new Set();
  const pageSlugs = new Set([slug]);
  const pages = [];
  for (const [index, item] of (Array.isArray(input.pages) ? input.pages : []).slice(0, MAX_SITE_PAGES - 1).entries()) {
    const page = sanitizePageRecord(item, categories, index);
    if (pageIds.has(page.id)) page.id = randomUUID();
    let candidate = page.slug;
    let suffix = 2;
    while (pageSlugs.has(candidate)) candidate = page.slug + "-" + suffix++;
    page.slug = candidate;
    pageIds.add(page.id);
    pageSlugs.add(candidate);
    pages.push(page);
  }
  const project = {
    title, slug, description, faviconUrl, logoUrl, mode, html, htmlOrigin, css, js, blocks,
    extensions: sanitizePageExtensions(input.extensions),
    homePageTitle: plainText(input.homePageTitle, 70) || "Inicio",
    pages, categories,
    theme: sanitizeTheme(input.theme),
    environment: sanitizeEnvironment(input.environment),
    database: sanitizeProjectDatabase(input.database)
  };
  if (Buffer.byteLength(JSON.stringify(project), "utf8") > MAX_PROJECT_BYTES) {
    throw new Error("El sitio supera el tamaño máximo permitido. Reduce imágenes incrustadas, código o páginas.");
  }
  return project;
}

const PAGE_EXTENSION_CATEGORIES = new Set([
  "Animaciones", "Páginas", "Textos", "Media", "Seguridad",
  "Contenido", "Navegación", "Compartir", "Otros"
]);
export function sanitizePageExtensionPackage(input = {}) {
  const title = plainText(input.title, 60);
  if (!title) throw new Error("Escribe un nombre para la extensión.");
  const id = normalizePageSlug(input.id || title);
  if (!id || id.length < 3) throw new Error("El nombre de la extensión debe tener al menos tres caracteres.");
  const blocks = (Array.isArray(input.blocks) ? input.blocks : [])
    .slice(0, 12).map(sanitizeBlock).filter(Boolean);
  if (!blocks.length) throw new Error("Añade al menos un objeto al paquete de extensión.");
  const category = PAGE_EXTENSION_CATEGORIES.has(String(input.category || ""))
    ? String(input.category) : "Otros";
  return {
    id,
    title,
    description: plainText(input.description, 180),
    category,
    blocks
  };
}
async function loadPageExtensionMarketplace() {
  if (pageExtensionMarketplaceCache) return pageExtensionMarketplaceCache;
  if (pageExtensionMarketplaceLoad) return pageExtensionMarketplaceLoad;
  const loading = (async () => {
    const stored = await getStoredJson(PAGE_EXTENSION_MARKETPLACE_KEY, { extensions: [] });
    const extensions = Array.isArray(stored?.extensions)
      ? stored.extensions.filter(item => item && typeof item === "object" && item.published === true)
      : [];
    pageExtensionMarketplaceCache = { extensions };
    return pageExtensionMarketplaceCache;
  })();
  pageExtensionMarketplaceLoad = loading;
  try { return await loading; }
  finally { if (pageExtensionMarketplaceLoad === loading) pageExtensionMarketplaceLoad = null; }
}
async function savePageExtensionMarketplace(next) {
  const operation = pageExtensionMarketplaceQueue.catch(() => {}).then(async () => {
    await setStoredJson(PAGE_EXTENSION_MARKETPLACE_KEY, next);
    pageExtensionMarketplaceCache = next;
  });
  pageExtensionMarketplaceQueue = operation.catch(() => {});
  return operation;
}
export async function getPageBuilderExtensionMarketplace(userId, guildId) {
  await assertPageBuilderInviteAccess(userId);
  await authorizePageBuilderGuild(userId, guildId);
  const store = await loadPageExtensionMarketplace();
  return clone(store.extensions)
    .sort((a, b) => Number(b.downloads || 0) - Number(a.downloads || 0) || Number(b.createdAt || 0) - Number(a.createdAt || 0))
    .map(({ installedBy, ...item }) => ({
      ...item,
      isOwner: String(item.ownerId) === String(userId),
      isInstalled: Array.isArray(installedBy) && installedBy.some(entry =>
        String(entry?.userId) === String(userId) && String(entry?.guildId) === String(guildId)
      )
    }));
}
export async function publishPageBuilderExtension(userId, guildId, input) {
  await assertPageBuilderInviteAccess(userId);
  await authorizePageBuilderGuild(userId, guildId);
  const draft = sanitizePageExtensionPackage(input);
  const store = await loadPageExtensionMarketplace();
  const existing = store.extensions.find(item => item.id === draft.id);
  if (existing && String(existing.ownerId) !== String(userId)) {
    throw Object.assign(new Error("Ya existe una extensión publicada con ese nombre. Elige otro."), { status: 409 });
  }
  const ownPublished = store.extensions.filter(item => String(item.ownerId) === String(userId)).length;
  if (!existing && ownPublished >= 10) {
    throw new Error("Puedes publicar hasta diez extensiones. Retira una antes de crear otra.");
  }
  const now = Date.now();
  const extension = {
    ...draft,
    ownerId: String(userId),
    guildId: String(guildId),
    published: true,
    downloads: Math.max(0, Number(existing?.downloads) || 0),
    installedBy: Array.isArray(existing?.installedBy) ? existing.installedBy.slice(0, 2000) : [],
    createdAt: existing?.createdAt || now,
    updatedAt: now
  };
  const next = clone(store);
  if (existing) {
    const index = next.extensions.findIndex(item => item.id === draft.id);
    next.extensions[index] = extension;
  } else {
    if (next.extensions.length >= 500) throw new Error("La tienda ha alcanzado su capacidad temporal. Contacta con el equipo de Bixie.");
    next.extensions.push(extension);
  }
  await savePageExtensionMarketplace(next);
  const published = clone(extension);
  delete published.installedBy;
  return published;
}
export async function installPageBuilderExtension(userId, guildId, extensionId) {
  await assertPageBuilderInviteAccess(userId);
  await authorizePageBuilderGuild(userId, guildId);
  const store = await loadPageExtensionMarketplace();
  const extension = store.extensions.find(item => item.id === String(extensionId) && item.published === true);
  if (!extension) throw Object.assign(new Error("La extensión ya no está disponible en la tienda."), { status: 404 });
  const next = clone(store);
  const target = next.extensions.find(item => item.id === String(extensionId));
  target.installedBy = Array.isArray(target.installedBy) ? target.installedBy : [];
  const alreadyInstalled = target.installedBy.some(entry =>
    String(entry?.userId) === String(userId) && String(entry?.guildId) === String(guildId)
  );
  if (!alreadyInstalled) {
    target.installedBy.push({ userId: String(userId), guildId: String(guildId), installedAt: Date.now() });
    target.downloads = Math.max(0, Number(target.downloads) || 0) + 1;
  }
  target.updatedAt = Date.now();
  await savePageExtensionMarketplace(next);
  const result = clone(target);
  delete result.installedBy;
  return { ...result, alreadyInstalled };
}

export async function deletePageBuilderExtension(userId, guildId, extensionId) {
  await assertPageBuilderInviteAccess(userId);
  await authorizePageBuilderGuild(userId, guildId);
  const store = await loadPageExtensionMarketplace();
  const extension = store.extensions.find(item => item.id === String(extensionId));
  if (!extension) throw Object.assign(new Error("La extensión no existe o ya fue retirada."), { status: 404 });
  if (String(extension.ownerId) !== String(userId)) {
    throw Object.assign(new Error("Solo quien publicó la extensión puede retirarla."), { status: 403 });
  }
  const next = clone(store);
  next.extensions = next.extensions.filter(item => item.id !== String(extensionId));
  await savePageExtensionMarketplace(next);
  return true;
}

export async function getPageBuilderProjects(userId, guildId) {
  await assertPageBuilderInviteAccess(userId);
  await authorizePageBuilderGuild(userId, guildId);
  const state = await loadUserProjects(guildId, userId);
  return clone(state.projects).sort((a, b) => Number(b.updatedAt) - Number(a.updatedAt));
}

export async function savePageBuilderProject(userId, guildId, input, projectId = "") {
  await assertPageBuilderInviteAccess(userId);
  const ownerId = String(userId || "");
  const serverId = String(guildId || "");
  const { guild } = await authorizePageBuilderGuild(ownerId, serverId);
  if (!validSnowflake(ownerId)) throw new Error("La cuenta de Discord no es válida.");
  const next = sanitizePageBuilderProject(input);
  const state = await loadUserProjects(serverId, ownerId);
  const currentIndex = projectId
    ? state.projects.findIndex(item => item.id === String(projectId) && item.ownerId === ownerId && item.guildId === serverId)
    : -1;
  if (projectId && currentIndex < 0) throw new Error("No se encontró ese proyecto en este servidor.");
  if (currentIndex < 0 && state.projects.length >= MAX_PROJECTS_PER_USER) {
    throw new Error("Puedes guardar hasta " + MAX_PROJECTS_PER_USER + " proyectos por servidor. Elimina uno antes de crear otro.");
  }
  const duplicate = state.projects.find(item => item.slug === next.slug &&
    item.id !== (currentIndex >= 0 ? state.projects[currentIndex].id : ""));
  if (duplicate) throw new Error("Ya tienes una página con ese enlace en este servidor. Elige otra dirección.");
  const now = Date.now();
  const previous = currentIndex >= 0 ? state.projects[currentIndex] : null;
  if (previous?.published && previous.slug !== next.slug) {
    throw new Error("Retira la página de publicación antes de cambiar su dirección para no romper el enlace corto.");
  }
  const project = {
    id: previous?.id || randomUUID(),
    guildId: serverId,
    ownerId,
    ...next,
    createdAt: previous?.createdAt || now,
    updatedAt: now,
    publishedAt: previous?.publishedAt || null,
    published: Boolean(previous?.published)
  };
  const updatedProjects = [...state.projects];
  if (currentIndex >= 0) updatedProjects[currentIndex] = project;
  else updatedProjects.push(project);
  if (Buffer.byteLength(JSON.stringify(updatedProjects), "utf8") > MAX_PROJECT_BYTES_PER_USER) {
    throw new Error("Tus proyectos superan el espacio asignado en este servidor. Reduce el tamaño o elimina páginas antiguas.");
  }
  const key = storageKey(serverId, ownerId);
  await queueProjectWrite(key, async () => {
    const latest = await loadUserProjects(serverId, ownerId);
    const oldProjects = latest.projects;
    latest.projects = updatedProjects;
    try {
      const channel = await resolveStorageChannel(guild);
      await persistUserDocument(guild, channel, ownerId, latest);
      projectCache.set(key, latest);
    } catch (error) {
      latest.projects = oldProjects;
      projectCache.set(key, latest);
      throw error;
    }
  });
  return clone(project);
}

export async function deletePageBuilderProject(userId, guildId, projectId) {
  await assertPageBuilderInviteAccess(userId);
  const ownerId = String(userId || "");
  const serverId = String(guildId || "");
  const { guild } = await authorizePageBuilderGuild(ownerId, serverId);
  const state = await loadUserProjects(serverId, ownerId);
  const previous = state.projects;
  state.projects = previous.filter(item => item.id !== String(projectId) || item.ownerId !== ownerId);
  if (state.projects.length === previous.length) throw new Error("No se encontró ese proyecto.");
  const key = storageKey(serverId, ownerId);
  try {
    const channel = await resolveStorageChannel(guild);
    await queueProjectWrite(key, async () => persistUserDocument(guild, channel, ownerId, state));
    projectCache.set(key, state);
  } catch (error) {
    state.projects = previous;
    throw error;
  }
  const removed = previous.find(item => item.id === String(projectId) && item.published);
  if (removed) await updatePageShortLink(removed.slug, { guildId: serverId, ownerId }, false).catch(error =>
    console.warn("[BIXIE][PAGE-BUILDER] No se pudo liberar el enlace corto:", error.message)
  );
  return true;
}

export async function setPageBuilderProjectPublished(userId, guildId, projectId, published) {
  await assertPageBuilderInviteAccess(userId);
  const ownerId = String(userId || "");
  const serverId = String(guildId || "");
  const { guild } = await authorizePageBuilderGuild(ownerId, serverId);
  const state = await loadUserProjects(serverId, ownerId);
  const project = state.projects.find(item => item.id === String(projectId) && item.ownerId === ownerId && item.guildId === serverId);
  if (!project) throw new Error("No se encontró ese proyecto.");
  const previous = { published: project.published, publishedAt: project.publishedAt, updatedAt: project.updatedAt };
  project.published = Boolean(published);
  project.publishedAt = published ? (project.publishedAt || Date.now()) : null;
  project.updatedAt = Date.now();
  if (published) {
    try {
      await updatePageShortLink(project.slug, { guildId: serverId, ownerId }, true);
    } catch (error) {
      Object.assign(project, previous);
      throw error;
    }
  }
  const channel = await resolveStorageChannel(guild);
  try {
    await queueProjectWrite(storageKey(serverId, ownerId), async () => persistUserDocument(guild, channel, ownerId, state));
    projectCache.set(storageKey(serverId, ownerId), state);
  } catch (error) {
    Object.assign(project, previous);
    if (published && !previous.published) {
      await updatePageShortLink(project.slug, { guildId: serverId, ownerId }, false).catch(() => {});
    }
    throw error;
  }
  if (!published && previous.published) {
    await updatePageShortLink(project.slug, { guildId: serverId, ownerId }, false).catch(error =>
      console.warn("[BIXIE][PAGE-BUILDER] No se pudo liberar el enlace corto:", error.message)
    );
  }
  return clone(project);
}

export async function getPublishedPage(guildId, ownerId, slug, pageSlug = "") {
  if (!validSnowflake(guildId) || !validSnowflake(ownerId)) return null;
  const normalizedSlug = normalizePageSlug(slug);
  if (!normalizedSlug || !discordClient?.isReady?.()) return null;
  const guild = discordClient.guilds.cache.get(String(guildId)) || await discordClient.guilds.fetch(String(guildId)).catch(() => null);
  if (!guild) return null;
  const channel = await resolveStorageChannel(guild, false);
  if (!channel) return null;
  const state = await readUserDocument(guild, channel, String(ownerId));
  const project = state.projects.find(item => item.published === true && item.slug === normalizedSlug);
  if (!project) return null;
  if (!pageSlug) return { ...clone(project), activePageId: "home" };
  const normalizedPageSlug = normalizePageSlug(pageSlug);
  const page = (project.pages || []).find(item => item.slug === normalizedPageSlug);
  return page ? { ...clone(project), activePageId: page.id } : null;
}


export async function getPublicPageBuilderCollection(guildId, ownerId, slug, collectionName) {
  const project = await getPublishedPage(guildId, ownerId, slug);
  if (!project || !project.database?.enabled) return null;
  const name = plainText(collectionName, 32);
  const collection = project.database.collections?.find(item => item.name === name && item.publicRead);
  if (!collection) return null;
  return clone(collection.records || []);
}

export function buildBlockPage(blocks = [], context = {}) {
  const esc = value => String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
  const link = value => {
    const safe = safeHttpUrl(value);
    return safe ? esc(safe) : "#";
  };
  const pageUrl = pageId => context.pages?.find(page => page.id === String(pageId))?.url || "";
  const normalizedBlocks = (Array.isArray(blocks) ? blocks : []).map(sanitizeBlock).filter(Boolean);
  const hasFreeLayout = normalizedBlocks.some(block => Boolean(block.layout));
  const positionedBlocks = hasFreeLayout ? normalizedBlocks.map((block, index) => ({
    ...block,
    layout: block.layout || { x: 8, y: 40 + index * 160, width: 84, height: 120 }
  })) : normalizedBlocks;
  const canvasHeight = hasFreeLayout
    ? Math.max(720, ...positionedBlocks.map(block => block.layout.y + block.layout.height + 100))
    : 0;
  const markup = positionedBlocks.map((value, index) => {
    const rendered = (() => {
      switch (value.type) {
      case "hero":
        return '<header class="builder-hero"><span class="builder-eyebrow">' + esc(value.eyebrow || "TU SITIO") +
          '</span><h1>' + esc(value.title || "Tu nueva página") + '</h1><p>' +
          esc(value.text || "Una presentación para tu proyecto.") + '</p>' +
          (value.buttonText ? '<a class="builder-button" href="' + link(value.buttonUrl) + '">' + esc(value.buttonText) + '</a>' : "") +
          '</header>';
      case "heading": {
        const level = /^h[1-6]$/.test(value.level || "") ? value.level : "h2";
        return '<section class="builder-section"><' + level + '>' + esc(value.title || "Título") + '</' + level + '></section>';
      }
      case "text":
        return '<section class="builder-section">' + (value.title ? '<h2>' + esc(value.title) + '</h2>' : "") +
          '<p>' + esc(value.text || "Escribe aquí el contenido de tu página.") + '</p></section>';
      case "image": {
        const src = safeHttpUrl(value.src);
        return src ? '<figure class="builder-image"><img loading="lazy" src="' + esc(src) + '" alt="' +
          esc(value.alt || "") + '">' + (value.caption ? '<figcaption>' + esc(value.caption) + '</figcaption>' : "") + '</figure>' : "";
      }
      case "video": {
        const src = safeHttpUrl(value.src);
        return src ? '<figure class="builder-video"><video controls preload="metadata" poster="' + esc(safeHttpUrl(value.poster)) +
          '"><source src="' + esc(src) + '"></video>' + (value.caption ? '<figcaption>' + esc(value.caption) + '</figcaption>' : "") + '</figure>' : "";
      }
      case "button":
        return '<div class="builder-action"><a class="builder-button" href="' + link(value.url) + '">' + esc(value.label || "Abrir enlace") + '</a></div>';
      case "cards": {
        const cards = (value.items || []).map(item => {
          const image = safeHttpUrl(item.src)
            ? '<img class="builder-card-image" loading="lazy" decoding="async" src="' + esc(safeHttpUrl(item.src)) +
              '" alt="' + esc(item.alt || item.title || "") + '">'
            : "";
          return '<article>' + image + '<h3>' + esc(item.title || "Tarjeta") + '</h3><p>' + esc(item.text || "") + '</p>' +
            (item.url ? '<a href="' + link(item.url) + '" target="_blank" rel="noopener noreferrer">' + esc("Ver más") + ' ↗</a>' : "") + '</article>';
        }).join("");
        return '<section class="builder-section"><h2>' + esc(value.title || "Descubre más") + '</h2><div class="builder-cards">' + cards + '</div></section>';
      }
      case "quote":
        return '<blockquote class="builder-quote"><p>' + esc(value.text || "Escribe una cita.") +
          '</p>' + (value.author ? '<cite>' + esc(value.author) + '</cite>' : "") + '</blockquote>';
      case "list": {
        const items = (value.items || []).map(item => '<li>' + esc(item.text || item.title) + '</li>').join("");
        return '<section class="builder-section">' + (value.title ? '<h2>' + esc(value.title) + '</h2>' : "") +
          '<ul class="builder-list">' + items + '</ul></section>';
      }
      case "faq":
      case "accordion": {
        const items = (value.items || []).map(item =>
          '<details class="builder-faq-item"><summary>' + esc(item.title || "Pregunta") + '</summary><p>' + esc(item.text || "") + '</p></details>'
        ).join("");
        return '<section class="builder-section"><h2>' + esc(value.title || "Preguntas frecuentes") +
          '</h2><div class="builder-faq">' + items + '</div></section>';
      }
      case "notice":
        return '<aside class="builder-notice"><strong>' + esc(value.title || "Información") + '</strong><p>' + esc(value.text || "") + '</p></aside>';
      case "gallery": {
        const images = (value.items || []).filter(item => item.src).map(item =>
          '<figure><img loading="lazy" src="' + esc(item.src) + '" alt="' + esc(item.alt || item.title || "") +
          '">' + (item.title ? '<figcaption>' + esc(item.title) + '</figcaption>' : "") + '</figure>'
        ).join("");
        return images ? '<section class="builder-section"><h2>' + esc(value.title || "Galería") +
          '</h2><div class="builder-gallery">' + images + '</div></section>' : "";
      }
      case "columns": {
        const cols = (value.items || []).map(item =>
          '<article><h3>' + esc(item.title || "Columna") + '</h3><p>' + esc(item.text || "") + '</p></article>'
        ).join("");
        return '<section class="builder-section"><div class="builder-columns">' + cols + '</div></section>';
      }
      case "pageLink": {
        const target = pageUrl(value.pageId);
        return target ? '<div class="builder-page-link"><a href="' + esc(target) + '">' +
          esc(value.label || value.title || "Abrir página") + ' ↗</a></div>' : "";
      }
      case "cta":
        return '<section class="builder-cta"><div><h2>' + esc(value.title || "¿Empezamos?") + '</h2><p>' +
          esc(value.text || "") + '</p></div>' + (value.buttonText ? '<a class="builder-button" href="' + link(value.buttonUrl) +
          '">' + esc(value.buttonText) + '</a>' : "") + '</section>';
      case "stat":
        return '<div class="builder-stat"><strong>' + esc(value.value || "0") + '</strong><span>' + esc(value.label || "Dato destacado") + '</span></div>';
      case "timeline": {
        const items = (value.items || []).map(item =>
          '<li><time>' + esc(item.date || "") + '</time><div><h3>' + esc(item.title || "Hito") + '</h3><p>' + esc(item.text || "") + '</p></div></li>'
        ).join("");
        return '<section class="builder-section builder-timeline"><h2>' + esc(value.title || "Línea de tiempo") + '</h2><ol>' + items + '</ol></section>';
      }
      case "testimonials": {
        const items = (value.items || []).map(item =>
          '<figure><blockquote>' + esc(item.text || "") + '</blockquote><figcaption>' +
          (safeHttpUrl(item.src) ? '<img loading="lazy" src="' + esc(safeHttpUrl(item.src)) + '" alt="">' : "") +
          '<span><strong>' + esc(item.author || item.title || "Persona") + '</strong>' +
          (item.role ? '<small>' + esc(item.role) + '</small>' : "") + '</span></figcaption></figure>'
        ).join("");
        return '<section class="builder-section builder-testimonials"><h2>' + esc(value.title || "Testimonios") + '</h2><div>' + items + '</div></section>';
      }
      case "divider": return '<hr class="builder-divider">';
      case "spacer": return '<div class="builder-spacer" aria-hidden="true"></div>';
      case "footer": return '<footer class="builder-footer">' + esc(value.text || "Hecho con Bixie") + '</footer>';
      default: return "";
      }
    })();
    const style = value.style || {};
    const styleParts = [];
    if (value.layout) styleParts.push("left:" + value.layout.x + "%", "top:" + value.layout.y + "px",
      "width:" + value.layout.width + "%", "height:" + value.layout.height + "px");
    if (style.backgroundColor) styleParts.push("background-color:" + style.backgroundColor);
    if (style.textColor) styleParts.push("color:" + style.textColor);
    if (style.accentColor) styleParts.push("--bixie-block-accent:" + style.accentColor);
    if (style.textAlign) styleParts.push("text-align:" + style.textAlign);
    if (Number.isFinite(style.padding)) styleParts.push("padding:" + style.padding + "px");
    if (Number.isFinite(style.radius)) styleParts.push("border-radius:" + style.radius + "px");
    if (Number.isFinite(style.fontSize)) styleParts.push("font-size:" + style.fontSize + "px");
    if (style.borderWidth > 0) styleParts.push("border:" + style.borderWidth + "px solid " + (style.borderColor || "currentColor"));
    if (style.shadow) styleParts.push("box-shadow:0 12px 34px rgba(0,0,0,.2)");
    const layoutStyle = styleParts.length
      ? (value.layout ? ' data-bixie-layout="true"' : "") + ' style="' + styleParts.join(";") + '"'
      : (value.layout ? ' data-bixie-layout="true"' : "");
    return rendered ? '<div class="bixie-canvas-block" data-bixie-block="' + index + '"' + layoutStyle + '>' + rendered + '</div>' : "";
  }).join("\n");
  const css = [
    hasFreeLayout
      ? ".bixie-free-canvas{position:relative!important;min-height:" + canvasHeight + "px!important;padding-top:24px!important;padding-bottom:40px!important}.bixie-free-canvas>.bixie-canvas-block[data-bixie-layout]{position:absolute;box-sizing:border-box;min-width:0;min-height:0;margin:0!important}.bixie-canvas-block[data-bixie-layout]>*{max-width:100%}"
      : "",
    ":root{color-scheme:dark;font-family:Inter,system-ui,sans-serif;background:#111026;color:#f5f1fb}",
    "*{box-sizing:border-box}body{margin:0;min-height:100vh;background:linear-gradient(135deg,#111026 0%,#172344 52%,#24143a 100%);color:#f5f1fb}",
    "a{color:#c6b6ff}main{width:min(1080px,calc(100% - 36px));margin:auto}",
    ".builder-hero{min-height:340px;padding:clamp(44px,9vw,110px) 0;display:flex;flex-direction:column;align-items:flex-start;justify-content:center;gap:15px}",
    ".builder-card-image{display:block;width:100%;max-height:180px;object-fit:cover;border-radius:10px;margin:0 0 14px}",
    ".builder-eyebrow{color:#b8adff;font-size:.75rem;letter-spacing:.18em;font-weight:800}.builder-hero h1{font-size:clamp(2.6rem,7vw,5.8rem);line-height:.98;letter-spacing:-.06em;margin:0;max-width:900px}.builder-hero p{color:#c8c8e3;font-size:1.12rem;line-height:1.7;max-width:680px}",
    ".builder-button{display:inline-flex;padding:13px 19px;border:1px solid #9f9cff;border-radius:999px;color:#fff;text-decoration:none;font-weight:800;background:linear-gradient(115deg,#536ec2,#7650ad)}.builder-section{padding:22px 0 30px;line-height:1.7}.builder-section h2{font-size:clamp(1.5rem,4vw,2.5rem);letter-spacing:-.04em}.builder-section p{color:#d0cfea;max-width:760px}",
    ".builder-image,.builder-video{margin:34px 0}.builder-image img,.builder-video video{max-width:100%;width:auto;height:auto;max-height:620px;object-fit:cover;border-radius:18px}.builder-image figcaption,.builder-video figcaption{color:#b9b7d7;margin-top:8px}",
    ".builder-action{padding:18px 0}.builder-cards,.builder-columns{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:14px}.builder-cards article,.builder-columns article{padding:22px;border:1px solid #ffffff20;border-radius:16px;background:#24234b80}.builder-cards p,.builder-columns p{color:#c8c8e3}.builder-gallery{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:12px}.builder-gallery img{width:100%;height:190px;object-fit:cover;border-radius:12px}.builder-gallery figcaption{color:#b9b7d7}",
    ".builder-divider{border:0;border-top:1px solid #ffffff28;margin:28px 0}.builder-spacer{height:64px}.builder-footer{padding:28px 0 44px;border-top:1px solid #ffffff25;color:#bcaec9}",
    ".builder-quote,.builder-notice{margin:26px 0;padding:22px 25px;border-left:3px solid #9d9bff;background:#25244c88;border-radius:0 14px 14px 0}.builder-quote p{font-size:1.2rem}.builder-quote cite{color:#c7c4e7}.builder-list{padding-left:1.4rem;color:#d8d6f0}.builder-faq{display:grid;gap:9px}.builder-faq-item{padding:14px 17px;border:1px solid #ffffff22;border-radius:12px;background:#24234b80}.builder-faq-item summary{cursor:pointer;font-weight:800}.builder-faq-item p{margin-bottom:0}",
    ".builder-page-link{padding:14px 0}.builder-page-link a{font-weight:800}.builder-cta{display:flex;justify-content:space-between;align-items:center;gap:24px;margin:24px 0;padding:24px;border:1px solid #ffffff24;border-radius:16px;background:#24234b80}.builder-stat{display:grid;gap:5px;padding:18px;border:1px solid #ffffff24;border-radius:14px;background:#24234b80}.builder-stat strong{font-size:2.5rem}.builder-stat span{color:#c8c8e3}",
    ".builder-timeline ol{list-style:none;margin:22px 0;padding:0;border-left:2px solid #8880cf55}.builder-timeline li{position:relative;display:grid;grid-template-columns:minmax(70px,110px) 1fr;gap:18px;padding:0 0 26px 22px}.builder-timeline li:before{content:'';position:absolute;left:-7px;top:5px;width:12px;height:12px;border-radius:50%;background:#aaa1ff;box-shadow:0 0 0 5px #aaa1ff22}.builder-timeline time{color:#b7afe9;font-size:.85rem}.builder-timeline h3{margin:0 0 4px}.builder-timeline p{margin:0;color:#cecae8}",
    ".bixie-canvas-block[style*='--bixie-block-accent'] a{color:var(--bixie-block-accent)!important}.bixie-canvas-block[style*='--bixie-block-accent'] .builder-button{background:var(--bixie-block-accent)!important;border-color:var(--bixie-block-accent)!important}.bixie-canvas-block[style*='--bixie-block-accent'] summary:focus-visible{outline:2px solid var(--bixie-block-accent);outline-offset:4px}",
    ".builder-testimonials>div{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:14px}.builder-testimonials figure{margin:0;padding:22px;border:1px solid #ffffff22;border-radius:16px;background:#24234b80}.builder-testimonials blockquote{margin:0 0 18px;line-height:1.7}.builder-testimonials figcaption{display:flex;align-items:center;gap:10px;color:#f5f4ff}.builder-testimonials figcaption img{width:36px;height:36px;object-fit:cover;border-radius:50%}.builder-testimonials figcaption span{display:grid;gap:2px}.builder-testimonials figcaption small{color:#bdb8db}",
    "a:focus-visible{outline:2px solid #c6b6ff;outline-offset:4px}@media(max-width:600px){main{width:min(100% - 26px,1080px)}.builder-hero{min-height:280px}.builder-cta{align-items:flex-start;flex-direction:column}}"
  ].join("\n");
  return { html: '<main' + (hasFreeLayout ? ' class="bixie-free-canvas"' : '') + '>' + markup + "</main>", css, js: "" };
}

function buildSiteNavigation(project, activePageId = "home") {
  const esc = escapeAttribute;
  const pages = Array.isArray(project?.pages) ? project.pages : [];
  if (!pages.length) return "";
  const base = getPageBuilderPublicUrl(project.guildId, project.ownerId, project.slug);
  const groups = (project.categories || []).map(category => {
    const entries = pages.filter(page => page.categoryId === category.id);
    if (!entries.length) return "";
    return '<div class="bixie-site-category"><span>' + esc(category.name) + '</span>' +
      entries.map(page => '<a href="' + esc(base + "/" + encodeURIComponent(page.slug)) + '"' +
        (page.id === activePageId ? ' aria-current="page"' : "") + '>' + esc(page.title) + '</a>').join("") +
      '</div>';
  }).join("");
  const homeActive = activePageId === "home" ? ' aria-current="page"' : "";
  const logo = safeHttpUrl(project.logoUrl);
  return '<nav class="bixie-site-nav" aria-label="Navegación del sitio"><a class="bixie-site-home" href="' +
    esc(base) + '"' + homeActive + '>' + (logo ? '<img src="' + esc(logo) + '" alt="" loading="lazy">' : "") +
    '<span>' + esc(project.homePageTitle || "Inicio") + '</span></a>' + groups + '</nav>';
}

function themeCss(themeInput) {
  const theme = sanitizeTheme(themeInput);
  const width = theme.contentWidth === "narrow" ? "780px" : theme.contentWidth === "wide" ? "1440px" : "1080px";
  const imageLayer = theme.backgroundType === "image" && theme.backgroundImage
    ? 'linear-gradient(rgba(8,10,25,' + (theme.overlayOpacity / 100) + '),rgba(8,10,25,' + (theme.overlayOpacity / 100) + ')),url(' + JSON.stringify(theme.backgroundImage) + ')'
    : "";
  const background = theme.backgroundType === "solid" ? theme.backgroundColor
    : imageLayer || ('linear-gradient(132deg,' + theme.backgroundColor + ',' + theme.backgroundSecondary + ')');
  return ':root{--bixie-bg:' + theme.backgroundColor + ';--bixie-text:' + theme.textColor +
    ';--bixie-muted:' + theme.mutedColor + ';--bixie-accent:' + theme.accentColor +
    ';--bixie-surface:' + theme.surfaceColor + ';--bixie-radius:' + theme.radius + 'px}' +
    'html,body{background:' + background + '!important;background-size:cover!important;background-position:center!important;background-attachment:fixed!important;color:' +
    theme.textColor + '!important;font-family:' + theme.fontFamily + '!important}' +
    'main{width:min(' + width + ',calc(100% - 36px))!important;margin-inline:auto!important}' +
    'p,figcaption,.builder-list{color:' + theme.mutedColor + '!important}' +
    'a{color:' + theme.accentColor + '!important}' +
    '.builder-cards article,.builder-columns article,.builder-faq-item,.builder-notice,.builder-quote,.builder-cta,.builder-stat{background:' +
    theme.surfaceColor + 'bb!important;border-color:' + theme.accentColor + '35!important;border-radius:' + theme.radius + 'px!important}' +
    '.builder-button{background:' + theme.accentColor + '!important;border-color:' + theme.accentColor + '!important;color:#fff!important;border-radius:' +
    Math.min(theme.radius + 8, 40) + 'px!important}' +
    '.bixie-site-nav{display:flex;align-items:center;flex-wrap:wrap;gap:10px;max-width:' + width +
    ';margin:0 auto;padding:18px 0;border-bottom:1px solid ' + theme.accentColor + '40;font:600 .88rem system-ui}' +
    '.bixie-site-nav a{display:inline-flex;align-items:center;padding:7px 10px;border-radius:8px;text-decoration:none}' +
    '.bixie-site-home{gap:9px;font-weight:850}.bixie-site-home img{width:34px;height:34px;object-fit:cover;border-radius:10px}' +
    '.bixie-site-nav a[aria-current=page]{background:' + theme.surfaceColor + ';color:' + theme.textColor + '!important}' +
    '.bixie-site-category{display:flex;align-items:center;gap:4px;padding-left:10px;border-left:1px solid ' + theme.accentColor + '50}' +
    '.bixie-site-category>span{font-size:.68rem;opacity:.7;margin-right:3px}';
}

export function buildPageDocument(project, pageId = "home", options = {}) {
  const selectedPage = pageId && pageId !== "home"
    ? (project?.pages || []).find(page => page.id === String(pageId)) : null;
  const active = selectedPage || project || {};
  const extensionRuntime = buildPageExtensionRuntime(active.extensions);
  const generated = active.mode === "blocks"
    ? buildBlockPage(active.blocks, {
      pages: (project?.pages || []).map(page => ({
        id: page.id,
        url: getPageBuilderPublicUrl(project.guildId, project.ownerId, project.slug) + "/" + encodeURIComponent(page.slug)
      }))
    })
    : { html: String(active.html || ""), css: String(active.css || ""), js: String(active.js || "") };
  const importedBlockCss = active.mode === "blocks" ? String(active.css || "") : "";
  const importedBlockJs = active.mode === "blocks" ? String(active.js || "") : "";
  let source = generated.html || "<main><h1>Mi página</h1></main>";
  if (!/<html[\s>]/i.test(source)) source = "<!doctype html><html lang=\"es\"><head></head><body>" + source + "</body></html>";
  const title = plainText(active.title || project?.title, 70) || "Mi página";
  const description = plainText(project?.description, 180);
  const favicon = safeHttpUrl(project?.faviconUrl);
  let dataOrigin = "https://bixie.go.altare.global";
  try { dataOrigin = new URL(String(process.env.PUBLIC_BASE_URL || dataOrigin)).origin; } catch {}
  const policy = "default-src 'none'; img-src https: data: blob:; media-src https: data: blob:; style-src 'unsafe-inline' https:; script-src 'unsafe-inline' https:; font-src https: data:; connect-src 'self' https: " + dataOrigin + "; frame-src https:; form-action https:; base-uri https:; object-src 'none'";
  const publicBase = project?.guildId && project?.ownerId
    ? getPageBuilderPublicUrl(project.guildId, project.ownerId, project.slug) + "/"
    : "";
  const headContent = '<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    (publicBase ? '<base href="' + escapeAttribute(publicBase) + '">' : "") +
    '<meta name="description" content="' + escapeAttribute(description) + '">' +
    '<meta name="theme-color" content="' + escapeAttribute(sanitizeTheme(project?.theme).backgroundColor) + '">' +
    (favicon ? '<link rel="icon" href="' + escapeAttribute(favicon) + '">' : "") +
    '<meta http-equiv="Content-Security-Policy" content="' + policy + '"><style>' +
    (generated.css + "\n" + importedBlockCss).replace(/<\/style/gi, "<\\/style") + "\n" + extensionRuntime.css +
    (active.mode === "blocks" ? "\n" + themeCss(project?.theme) : "") + "</style>";
  if (/<head[\s>]/i.test(source)) {
    source = source.replace(/<head[^>]*>/i, match => match + "<title>" + escapeAttribute(title) + "</title>" + headContent);
  } else {
    source = source.replace(/<html[^>]*>/i, match => match + "<head><title>" + escapeAttribute(title) + "</title>" + headContent + "</head>");
  }
  const navigation = buildSiteNavigation(project, selectedPage?.id || "home");
  if (navigation && /<body[^>]*>/i.test(source)) source = source.replace(/<body[^>]*>/i, match => match + navigation);
  const canvasPreviewScript = options.preview ? String.raw`(() => {
    const parentWindow = window.parent;
    const notify = data => parentWindow.postMessage(data, "*");
    const style = document.createElement("style");
    style.textContent = ".bixie-canvas-block{min-height:1px}.bixie-canvas-block:hover{outline:1px dashed #a7b2ff88;outline-offset:3px}.bixie-canvas-picked{outline:2px solid #9baeff!important;outline-offset:4px!important;border-radius:3px}.bixie-canvas-move{position:absolute;left:-7px;top:-7px;width:19px;height:19px;padding:0;border:2px solid white;border-radius:5px;background:#8b79f6;color:white;font-size:12px;line-height:14px;cursor:grab;z-index:20;box-shadow:0 1px 4px #0008}.bixie-canvas-resize{position:absolute;right:-7px;bottom:-7px;width:15px;height:15px;padding:0;border:2px solid white;border-radius:4px;background:#8b79f6;cursor:nwse-resize;z-index:20;box-shadow:0 1px 4px #0008}.bixie-canvas-block:not(.bixie-canvas-picked) .bixie-canvas-resize,.bixie-canvas-block:not(.bixie-canvas-picked) .bixie-canvas-move{opacity:0;pointer-events:none}.bixie-canvas-block.bixie-canvas-picked .bixie-canvas-resize,.bixie-canvas-block.bixie-canvas-picked .bixie-canvas-move{opacity:1;pointer-events:auto}.bixie-free-canvas .bixie-canvas-block{touch-action:auto}";
    document.head.append(style);
    const highlight = index => {
      document.querySelectorAll(".bixie-canvas-picked").forEach(node => node.classList.remove("bixie-canvas-picked"));
      const selected = document.querySelector('[data-bixie-block="' + Number(index) + '"]');
      if (selected) selected.classList.add("bixie-canvas-picked");
    };
    const selectorPath = node => {
      if (!node || node === document.body) return "body";
      const parts = [];
      let current = node;
      while (current && current !== document.body && parts.length < 7) {
        let part = current.tagName.toLowerCase();
        const parent = current.parentElement;
        if (parent) {
          const siblings = [...parent.children].filter(item => item.tagName === current.tagName);
          if (siblings.length > 1) part += ":nth-of-type(" + (siblings.indexOf(current) + 1) + ")";
        }
        parts.unshift(part);
        current = parent;
      }
      return "body" + (parts.length ? " > " + parts.join(" > ") : "");
    };
    const canvas = document.querySelector(".bixie-free-canvas");
    let gesture = null;
    if (canvas) {
      const ensureHandle = block => {
        if (block.querySelector(".bixie-canvas-resize")) return;
        const move = document.createElement("button");
        move.type = "button";
        move.className = "bixie-canvas-move";
        move.setAttribute("aria-label", "Mover objeto");
        move.textContent = "✥";
        move.tabIndex = -1;
        block.prepend(move);
        const handle = document.createElement("button");
        handle.type = "button";
        handle.className = "bixie-canvas-resize";
        handle.setAttribute("aria-label", "Cambiar tamaño del objeto");
        handle.tabIndex = -1;
        block.append(handle);
      };
      canvas.querySelectorAll("[data-bixie-layout]").forEach(ensureHandle);
      const toLayout = block => ({
        x: Math.max(0, Math.min(100, Number.parseFloat(block.style.left) || 0)),
        y: Math.max(0, Math.round(Number.parseFloat(block.style.top) || 0)),
        width: Math.max(5, Math.min(100, Number.parseFloat(block.style.width) || 84)),
        height: Math.max(30, Math.round(Number.parseFloat(block.style.height) || 120))
      });
      document.addEventListener("pointerdown", event => {
        const block = event.target.closest?.(".bixie-canvas-block[data-bixie-layout]");
        if (!block || event.button !== 0) return;
        const resize = Boolean(event.target.closest(".bixie-canvas-resize"));
        const move = Boolean(event.target.closest(".bixie-canvas-move"));
        if (!resize && !move) return;
        const bounds = canvas.getBoundingClientRect();
        block.setPointerCapture?.(event.pointerId);
        gesture = {
          block, pointerId: event.pointerId,
          startX: event.clientX, startY: event.clientY,
          start: toLayout(block),
          canvasWidth: Math.max(1, bounds.width), resize
        };
        event.preventDefault();
        event.stopPropagation();
      }, true);
      document.addEventListener("pointermove", event => {
        if (!gesture || event.pointerId !== gesture.pointerId) return;
        const dx = event.clientX - gesture.startX;
        const dy = event.clientY - gesture.startY;
        const next = { ...gesture.start };
        if (gesture.resize) {
          next.width = Math.max(5, Math.min(100 - next.x, gesture.start.width + dx / gesture.canvasWidth * 100));
          next.height = Math.max(30, Math.min(2400, gesture.start.height + dy));
        } else {
          next.x = Math.max(0, Math.min(100 - next.width, gesture.start.x + dx / gesture.canvasWidth * 100));
          next.y = Math.max(0, Math.min(30000, gesture.start.y + dy));
        }
        gesture.block.style.left = next.x + "%";
        gesture.block.style.top = Math.round(next.y) + "px";
        gesture.block.style.width = next.width + "%";
        gesture.block.style.height = Math.round(next.height) + "px";
      }, true);
      const finishGesture = event => {
        if (!gesture || (event.pointerId !== undefined && event.pointerId !== gesture.pointerId)) return;
        const current = gesture;
        gesture = null;
        notify({ type: "bixie-canvas-layout", blockIndex: Number(current.block.dataset.bixieBlock), layout: toLayout(current.block) });
      };
      document.addEventListener("pointerup", finishGesture, true);
      document.addEventListener("pointercancel", finishGesture, true);
    }
    document.addEventListener("click", event => {
      const clicked = event.target instanceof Element ? event.target : null;
      if (clicked?.closest(".bixie-canvas-resize, .bixie-canvas-move")) { event.preventDefault(); event.stopPropagation(); return; }
      if (!clicked || clicked.closest("[data-bixie-extension]")) return;
      const block = clicked.closest("[data-bixie-block]");
      const selected = block || clicked.closest("h1,h2,h3,h4,section,article,header,footer,p,button,a,figure,main,div") || clicked;
      const label = (selected.innerText || selected.getAttribute("aria-label") || selected.tagName.toLowerCase()).trim().replace(/\s+/g, " ").slice(0, 90);
      notify({ type: "bixie-canvas-target", selector: selectorPath(selected), label: label || selected.tagName.toLowerCase() });
      if (block) notify({ type: "bixie-canvas-select", blockIndex: Number(block.dataset.bixieBlock) });
    }, true);
    document.addEventListener("click", event => {
      const anchor = event.target.closest("a[href]");
      if (!anchor) return;
      const rawHref = anchor.getAttribute("href") || "";
      if (!rawHref || rawHref.startsWith("#") || /^(mailto:|tel:|javascript:)/i.test(rawHref)) return;
      let destination;
      try { destination = new URL(rawHref, document.baseURI); } catch { event.preventDefault(); return; }
      const base = new URL(document.querySelector("base")?.href || document.baseURI);
      if (destination.origin !== base.origin) {
        event.preventDefault();
        notify({ type: "bixie-preview-external", href: destination.href });
        return;
      }
      event.preventDefault();
      notify({ type: "bixie-preview-navigate", href: destination.href, base: base.href });
    }, true);
    window.addEventListener("message", event => {
      if (event.source !== parentWindow || event.data?.type !== "bixie-canvas-focus") return;
      highlight(event.data.blockIndex);
    });
  })();` : "";
  const publicEnvironment = JSON.stringify(active.environment?.public || project?.environment?.public || {})
    .replace(/</g, "\\u003c");
  const environmentRuntime = "window.BIXIE_ENV=Object.freeze(" + publicEnvironment + ");";
  const databaseEndpoint = project?.database?.enabled && validSnowflake(project.guildId) && validSnowflake(project.ownerId)
    ? dataOrigin + "/api/public-sites/" + encodeURIComponent(project.guildId) + "/" +
      encodeURIComponent(project.ownerId) + "/" + encodeURIComponent(normalizePageSlug(project.slug)) + "/data/"
    : "";
  const databaseRuntime = databaseEndpoint
    ? "window.BIXIE_DB=Object.freeze({collection:async function(name){const url=" +
      JSON.stringify(databaseEndpoint) + "+encodeURIComponent(String(name||''));const response=await fetch(url,{mode:'cors',credentials:'omit'});" +
      "if(!response.ok)throw new Error('No se pudo consultar esta colección.');const data=await response.json();" +
      "return Array.isArray(data.records)?data.records:[];}});"
    : "window.BIXIE_DB=Object.freeze({collection:async function(){throw new Error('Activa la base de datos de este sitio y publica una colección.');}});";
  const scripts = [environmentRuntime, databaseRuntime, generated.js, importedBlockJs, canvasPreviewScript, extensionRuntime.script].filter(Boolean).map(code =>
    "<script>" + code.replace(/<\/script/gi, "<\\/script") + "</script>"
  ).join("");
  if (/<\/body>/i.test(source)) source = source.replace(/<\/body>/i, scripts + "</body>");
  else source += scripts;
  return source;
}

function escapeAttribute(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

export function renderPublishedPageWrapper(project) {
  const title = escapeAttribute(plainText(project?.title, 70) || "Página creada con Bixie");
  const documentSource = escapeAttribute(buildPageDocument(project, project?.activePageId || "home"));
  return '<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<meta name="robots" content="index,follow"><title>' + title + '</title><style>' +
    '*{box-sizing:border-box}html,body{margin:0;min-height:100%;background:#111026;color:#f5f1fb;font-family:system-ui,sans-serif}' +
    'body{min-height:100vh;background:linear-gradient(135deg,#111026 0%,#172344 52%,#24143a 100%)}iframe{display:block;width:100%;height:100vh;min-height:100vh;border:0;background:transparent}' +
    '</style></head><body><iframe title="' + title + '" sandbox="allow-scripts allow-forms allow-popups" ' +
    'referrerpolicy="no-referrer" srcdoc="' + documentSource + '"></iframe></body></html>';
}

function normalizeShortDomain() {
  const raw = String(process.env.BIXIE_SHORT_DOMAIN || "").trim().toLowerCase().replace(/^\.+|\.+$/g, "");
  if (!raw || raw.length > 253 || !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/.test(raw)) return "";
  return raw;
}
export function getPageBuilderShortUrl(slug, pageSlug = "") {
  const normalized = normalizePageSlug(slug);
  if (!normalized) return "";
  const normalizedPageSlug = pageSlug ? normalizePageSlug(pageSlug) : "";
  if (pageSlug && !normalizedPageSlug) return "";
  const pagePath = normalizedPageSlug ? "/" + encodeURIComponent(normalizedPageSlug) : "";
  const domain = normalizeShortDomain();
  if (domain) return "https://" + encodeURIComponent(normalized) + "." + domain + pagePath;
  const base = String(process.env.PUBLIC_BASE_URL || "https://bixie.go.altare.global").replace(/\/+$/, "");
  return base + "/s/" + encodeURIComponent(normalized) + pagePath;
}
async function loadPageShortLinks() {
  if (pageShortLinksCache) return pageShortLinksCache;
  if (pageShortLinksLoad) return pageShortLinksLoad;
  const loading = (async () => {
    const stored = await getStoredJson(PAGE_SHORT_LINKS_KEY, { links: {} });
    const links = stored?.links && typeof stored.links === "object" && !Array.isArray(stored.links)
      ? stored.links : {};
    pageShortLinksCache = { links };
    return pageShortLinksCache;
  })();
  pageShortLinksLoad = loading;
  try { return await loading; }
  finally { if (pageShortLinksLoad === loading) pageShortLinksLoad = null; }
}
async function updatePageShortLink(slug, target, enabled) {
  const normalized = normalizePageSlug(slug);
  if (!normalized) throw new Error("El nombre del enlace corto no es válido.");
  const operation = pageShortLinksQueue.catch(() => {}).then(async () => {
    const current = await loadPageShortLinks();
    const next = clone(current);
    const existing = next.links[normalized];
    const sameTarget = existing &&
      String(existing.guildId) === String(target.guildId) &&
      String(existing.ownerId) === String(target.ownerId);
    if (enabled) {
      if (existing && !sameTarget) {
        throw new Error("Ese nombre corto ya está reservado por otra página publicada. Elige otro enlace.");
      }
      next.links[normalized] = {
        guildId: String(target.guildId),
        ownerId: String(target.ownerId),
        projectSlug: normalized,
        updatedAt: Date.now()
      };
    } else if (sameTarget) {
      delete next.links[normalized];
    }
    await setStoredJson(PAGE_SHORT_LINKS_KEY, next);
    pageShortLinksCache = next;
    return true;
  });
  pageShortLinksQueue = operation.catch(() => {});
  return operation;
}
export async function getPublishedPageByShortSlug(shortSlug, pageSlug = "") {
  const normalized = normalizePageSlug(shortSlug);
  if (!normalized) return null;
  const normalizedPageSlug = pageSlug ? normalizePageSlug(pageSlug) : "";
  if (pageSlug && !normalizedPageSlug) return null;
  const state = await loadPageShortLinks();
  const target = state.links[normalized];
  if (!target || !validSnowflake(target.guildId) || !validSnowflake(target.ownerId)) return null;
  const project = await getPublishedPage(
    target.guildId,
    target.ownerId,
    target.projectSlug || normalized,
    normalizedPageSlug
  );
  if (!project) return null;
  const baseUrl = getPageBuilderPublicUrl(target.guildId, target.ownerId, project.slug);
  return {
    project,
    url: normalizedPageSlug ? baseUrl + "/" + encodeURIComponent(normalizedPageSlug) : baseUrl
  };
}
export function getPageBuilderPublicUrl(guildId, ownerId, slug) {
  const base = String(process.env.PUBLIC_BASE_URL || "https://bixie.go.altare.global").replace(/\/+$/, "");
  return base + "/p/" + encodeURIComponent(String(guildId)) + "/" +
    encodeURIComponent(String(ownerId)) + "/" + encodeURIComponent(normalizePageSlug(slug));
}
