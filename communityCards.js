import { AttachmentBuilder } from "discord.js";
import { createCanvas, loadImage, GlobalFonts } from "@napi-rs/canvas";

const WIDTH = 960;
const HEIGHT = 340;
const AVATAR_HOSTS = new Set(["cdn.discordapp.com", "media.discordapp.net"]);
const CARD_FONT_PREFERENCE = [
  "Poppins", "Montserrat", "Inter", "Nunito", "Lato", "Roboto",
  "Open Sans", "Source Sans 3", "Ubuntu", "Noto Sans",
  "DejaVu Sans", "Liberation Sans", "Arial", "Helvetica"
];

export function getAvailableCommunityCardFonts(fontEntries = GlobalFonts.families) {
  const entries = Array.isArray(fontEntries) ? fontEntries : [];
  const names = entries
    .map(entry => typeof entry === "string" ? entry : entry?.family)
    .map(value => String(value || "").trim())
    .filter(value => value && value.length <= 100);
  return [...new Set(names)].sort((left, right) => left.localeCompare(right, "es"));
}

export function resolveCommunityCardFontFamily(preferred = "", fontEntries = GlobalFonts.families) {
  const available = getAvailableCommunityCardFonts(fontEntries);
  const requested = String(preferred || "").trim().toLocaleLowerCase("es");
  if (requested) {
    const exact = available.find(family => family.toLocaleLowerCase("es") === requested);
    if (exact) return exact;
  }
  for (const candidate of CARD_FONT_PREFERENCE) {
    const match = available.find(family => family.toLocaleLowerCase("es") === candidate.toLocaleLowerCase("es"));
    if (match) return match;
  }
  return available[0] || "sans-serif";
}

function cardFont(weight, size, family) {
  const safeFamily = String(family || "sans-serif").replace(/\\/g, "\\\\").replace(/"/g, '\\"');
  const cssFamily = safeFamily === "sans-serif" ? "sans-serif" : '"' + safeFamily + '", sans-serif';
  return String(weight) + " " + String(size) + "px " + cssFamily;
}
const EVENT_THEMES = Object.freeze({
  welcome: { label: "NEW MEMBER", title: "¡Bienvenido/a!", accent: "#BCA7FF", start: "#29204D", end: "#11192F" },
  goodbye: { label: "UNTIL NEXT TIME", title: "Hasta pronto", accent: "#91B7E8", start: "#1C304B", end: "#101A2C" },
  boost: { label: "SERVER BOOST", title: "¡Gracias por el boost!", accent: "#F49AD8", start: "#432044", end: "#1B1734" },
  rankup: { label: "LEVEL UP", title: "¡Nuevo nivel!", accent: "#F3D37A", start: "#46361F", end: "#1B1B36" }
});

function clampText(value, limit = 180) {
  return String(value ?? "")
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/<@!?\d+>|<@&\d+>|<#\d+>/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, limit);
}

export function sanitizeCardText(value, limit = 180) {
  const text = clampText(value, limit);
  // Avoid missing-glyph boxes on hosts without a colour-emoji font.
  return text.replace(/\p{Extended_Pictographic}(?:\uFE0F|\uFE0E)?/gu, "").replace(/\s+/g, " ").trim();
}

function roundedRect(ctx, x, y, width, height, radius) {
  const r = Math.max(0, Math.min(radius, width / 2, height / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawWrappedText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 2) {
  const words = String(text || "").split(/\s+/).filter(Boolean);
  const lines = [];
  let line = "";
  for (const word of words) {
    const candidate = line ? line + " " + word : word;
    if (ctx.measureText(candidate).width <= maxWidth || !line) {
      line = candidate;
    } else {
      lines.push(line);
      line = word;
      if (lines.length >= maxLines) break;
    }
  }
  if (line && lines.length < maxLines) lines.push(line);
  const consumed = lines.join(" ").length;
  if (consumed < String(text || "").length && lines.length) {
    let last = lines[lines.length - 1];
    while (last && ctx.measureText(last + "…").width > maxWidth) last = last.slice(0, -1).trimEnd();
    lines[lines.length - 1] = last + "…";
  }
  lines.forEach((item, index) => ctx.fillText(item, x, y + index * lineHeight));
}

async function loadDiscordAvatar(user) {
  const url = user?.displayAvatarURL?.({ extension: "png", size: 256, forceStatic: true });
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" || !AVATAR_HOSTS.has(parsed.hostname)) return null;
    const response = await fetch(parsed, { signal: AbortSignal.timeout(5000) });
    if (!response.ok) return null;
    const length = Number(response.headers.get("content-length") || 0);
    if (length > 5 * 1024 * 1024) return null;
    const bytes = new Uint8Array(await response.arrayBuffer());
    if (!bytes.length || bytes.byteLength > 5 * 1024 * 1024) return null;
    return await loadImage(Buffer.from(bytes));
  } catch {
    return null;
  }
}

function drawFallbackAvatar(ctx, user, accent) {
  const name = sanitizeCardText(user?.globalName || user?.username || "B", 2);
  const initial = Array.from(name)[0] || "B";
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(168, 170, 86, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#17162B";
  ctx.font = "bold 92px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(initial.toUpperCase(), 168, 174);
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
}

function drawAvatar(ctx, avatar, user, accent) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(168, 170, 91, 0, Math.PI * 2);
  ctx.clip();
  if (avatar) {
    const scale = Math.max(182 / avatar.width, 182 / avatar.height);
    const width = avatar.width * scale;
    const height = avatar.height * scale;
    ctx.drawImage(avatar, 168 - width / 2, 170 - height / 2, width, height);
  } else {
    drawFallbackAvatar(ctx, user, accent);
  }
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 7;
  ctx.shadowColor = accent;
  ctx.shadowBlur = 22;
  ctx.beginPath();
  ctx.arc(168, 170, 96, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

export async function generateCommunityCard({
  user,
  guild,
  type = "welcome",
  title,
  subtitle,
  accentColor,
  eventLabel,
  fontFamily
} = {}) {
  if (!user) throw new TypeError("A Discord user is required to generate a community card.");
  const theme = EVENT_THEMES[type] || EVENT_THEMES.welcome;
  const accent = /^#?[0-9a-f]{6}$/i.test(String(accentColor || ""))
    ? (String(accentColor).startsWith("#") ? String(accentColor) : "#" + accentColor)
    : theme.accent;
  const canvas = createCanvas(WIDTH, HEIGHT);
  const ctx = canvas.getContext("2d");
  ctx.lang = "es";
  const selectedFontFamily = resolveCommunityCardFontFamily(fontFamily);


  const background = ctx.createLinearGradient(0, 0, WIDTH, HEIGHT);
  background.addColorStop(0, theme.start);
  background.addColorStop(0.55, "#171B35");
  background.addColorStop(1, theme.end);
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Layered abstract shapes keep the card visually rich without a required local image.
  ctx.save();
  ctx.globalAlpha = 0.18;
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(850, -24, 210, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(730, 365, 145, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 0.09;
  for (let x = 500; x < WIDTH; x += 42) {
    for (let y = 30; y < HEIGHT; y += 42) {
      ctx.beginPath();
      ctx.arc(x, y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  roundedRect(ctx, 18, 18, WIDTH - 36, HEIGHT - 36, 30);
  ctx.strokeStyle = "rgba(255,255,255,0.18)";
  ctx.lineWidth = 2;
  ctx.stroke();

  const avatar = await loadDiscordAvatar(user);
  drawAvatar(ctx, avatar, user, accent);

  roundedRect(ctx, 310, 54, 235, 34, 17);
  ctx.fillStyle = "rgba(255,255,255,0.10)";
  ctx.fill();
  ctx.fillStyle = accent;
  ctx.font = cardFont("bold", 15, selectedFontFamily);
  ctx.textBaseline = "middle";
  ctx.fillText(sanitizeCardText(eventLabel || theme.label, 32).toUpperCase(), 330, 71);

  const heading = sanitizeCardText(title || theme.title, 60) || theme.title;
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = accent;
  ctx.font = cardFont("bold", 29, selectedFontFamily);
  drawWrappedText(ctx, heading, 310, 132, 590, 36, 1);

  const displayName = sanitizeCardText(user.globalName || user.username || "Miembro", 48) || "Miembro";
  let nameFontSize = 47;
  ctx.font = cardFont("bold", nameFontSize, selectedFontFamily);
  while (nameFontSize > 30 && ctx.measureText(displayName).width > 600) {
    nameFontSize -= 2;
    ctx.font = "bold " + nameFontSize + "px sans-serif";
  }
  ctx.fillStyle = "#FFFFFF";
  ctx.fillText(displayName, 310, 192);

  return new AttachmentBuilder(await canvas.encode("png"), { name: "bixie-community-card.png" });
}
