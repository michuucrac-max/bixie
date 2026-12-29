import { EmbedBuilder } from "discord.js";
import { resolveBixieEmojiText } from "./emojiLibrary.js";

export const BIXIE_COLORS = Object.freeze({
  brand: 0x8962D4,
  loading: 0xA58BE8,
  success: 0x69C6A2,
  warning: 0xE9BD68,
  error: 0xE47F99,
  info: 0x7FA9EA
});

const FOOTER_EMOJI_KEYS = Object.freeze({
  loading: "loading", success: "success", warning: "warning", error: "error",
  info: "info", security: "security", moderation: "moderation", tools: "tools",
  economy: "economy", community: "community", tickets: "tickets", support: "support",
  experience: "experience", roles: "roles", social: "social", profile: "profile",
  avatar: "avatar", race: "collectibles", collectibles: "collectibles", media: "media",
  birthday: "birthday", general: "general"
});
const CUSTOM_EMOJI_TAG = /<(a?):([a-z0-9_]{2,32}):(\d{17,20})>/i;
const CUSTOM_EMOJI_TAG_GLOBAL = /<a?:[a-z0-9_]{2,32}:\d{17,20}>/gi;

/**
 * Discord does not render custom emoji markup reliably in embed footers.
 * Use the same emoji as the footer's image icon and keep only readable text.
 */
export function buildBixieFooterPayload(value, _emojiKey = "general") {
  const text = String(value ?? "")
    .replace(CUSTOM_EMOJI_TAG_GLOBAL, " ")
    .replace(/[\\p{Extended_Pictographic}\\p{Emoji_Presentation}]/gu, " ")
    .replace(/[\\uFE0E\\uFE0F\\u200D\\u{1F3FB}-\\u{1F3FF}]/gu, "")
    .replace(/[ \\t]{2,}/g, " ")
    .replace(/^[\\s·•|—–:]+|[\\s·•|—–:]+$/g, "")
    .trim();
  return { text: (text || "Bixie").slice(0, 2048) };
}

export function setBixieFooter(embed, value, emojiKey = "general") {
  if (!embed || typeof embed.setFooter !== "function") return embed;
  embed.setFooter(buildBixieFooterPayload(value, emojiKey));
  return embed;
}


/** Build stable CDN URLs that preserve animated profile media when Discord provides GIF hashes. */
export function getBixieAnimatedMediaUrls(user, { avatarSize = 128, bannerSize = 1024 } = {}) {
  const extensionFor = hash => String(hash || "").startsWith("a_") ? "gif" : "png";
  return {
    avatarUrl: user?.displayAvatarURL?.({
      extension: extensionFor(user.avatar),
      size: avatarSize
    }) || "",
    bannerUrl: user?.bannerURL?.({
      extension: extensionFor(user.banner),
      size: bannerSize
    }) || ""
  };
}

const PROCESS_LABELS = Object.freeze({
  "verification setup": "Setting up verification",
  "verification disable": "Updating verification settings",
  "verification status": "Checking verification settings",
  "verification": "Checking verification",
  "mod": "Preparing moderation",
  "voice": "Preparing voice connection",
  "birthday": "Preparing birthdays",
  "giveaway": "Preparing giveaway",
  "avatar": "Opening profile picture",
  "profile": "Opening profile",
  "rank": "Checking rank",
  "leaderboard": "Loading the leaderboard",
  "social": "Opening social features",
  "experience": "Preparing experience settings",
  "prefix": "Updating the command prefix",
  "automod": "Checking AutoMod",
  "mod purge": "Clearing the channel",
  "mod purgeall": "Clearing the channel",
  "embed": "Opening the embed editor",
  "dashboard": "Opening the dashboard",
  "economy": "Loading economy settings",
  "tts": "Preparing text-to-speech",
  "tickets": "Opening support tools",
  "race": "Checking collection",
  "roles": "Updating roles",
  "community": "Loading community settings",
  "security": "Checking server security",
  "server": "Loading server details",
  "register": "Registering the server"
});

function getInteractionPath(interaction) {
  if (interaction?.isChatInputCommand?.()) {
    const parts = [String(interaction.commandName || "").toLowerCase()];
    try {
      const group = interaction.options?.getSubcommandGroup?.(false);
      const subcommand = interaction.options?.getSubcommand?.(false);
      if (group) parts.push(String(group).toLowerCase());
      if (subcommand) parts.push(String(subcommand).toLowerCase());
    } catch {}
    return parts.join(" ");
  }
  return String(interaction?.customId || "").toLowerCase();
}

function getProcessTitle(interaction) {
  const path = getInteractionPath(interaction);
  if (path.startsWith("molly_verify_")) return "Preparing verification";
  if (path.startsWith("molly_dash_") || path.startsWith("molly_dashboard_")) return "Updating the dashboard";
  if (path.startsWith("molly:embed:")) return "Updating the embed";
  if (PROCESS_LABELS[path]) return PROCESS_LABELS[path];
  const root = path.split(" ")[0];
  return PROCESS_LABELS[root] || "Processing request";
}

/** Creates a friendly, consistent embed for Bixie's own messages. */
export function buildBixieEmbed({
  title = "",
  description = "",
  color = BIXIE_COLORS.brand,
  category = "general",
  footer = "Bixie",
  fields = [],
  thumbnail = null,
  image = null
} = {}) {
  const embed = new EmbedBuilder().setColor(color);
  const emojiKey = FOOTER_EMOJI_KEYS[String(category || "general").toLowerCase()] || "general";
  const resolvedTitle = resolveBixieEmojiText(String(title || ""));
  const resolvedDescription = resolveBixieEmojiText(String(description || ""));
  const titleStartsWithEmoji = /^(?:\s*<a?:[a-z0-9_]{2,32}:\d{17,20}>|\s*\p{Extended_Pictographic})/u.test(resolvedTitle);
  if (resolvedTitle) embed.setTitle(titleStartsWithEmoji ? resolvedTitle : getBixieSystemEmoji(emojiKey, "✨") + " " + resolvedTitle);
  if (resolvedDescription) embed.setDescription(resolvedDescription);
  if (Array.isArray(fields) && fields.length) {
    embed.addFields(fields.map(field => ({
      ...field,
      name: resolveBixieEmojiText(String(field.name || "")),
      value: resolveBixieEmojiText(String(field.value || ""))
    })));
  }
  if (thumbnail) embed.setThumbnail(thumbnail);
  if (image) embed.setImage(image);
  if (footer) setBixieFooter(embed, footer, emojiKey);
  return embed;
}

/** Shows real stages without inventing percentages or pretending work is complete. */
export function buildBixieProgressEmbed({
  title = "Processing request",
  description = "The request is being processed.",
  steps = [],
  currentStep = 0,
  color = BIXIE_COLORS.loading,
  footer = "Bixie"
} = {}) {
  const lines = steps.slice(0, 6).map((rawStep, index) => {
    const step = typeof rawStep === "string" ? { label: rawStep } : rawStep || {};
    const status = step.status || (index < currentStep ? "done" : index === currentStep ? "active" : "pending");
    const label = status === "done" ? "Complete" : status === "active" ? "In progress" : "Pending";
    return "[" + label + "] **" + String(step.label || "Preparing").slice(0, 100) + "**";
  });
  const body = [description, lines.length ? lines.join("\n") : ""].filter(Boolean).join("\n\n");
  return buildBixieEmbed({
    title,
    description: body,
    color,
    category: "loading",
    footer
  });
}

/** Initial feedback shown whenever a command defers its Discord interaction. */
export function buildBixieLoadingEmbed(interaction) {
  const title = getProcessTitle(interaction);
  return buildBixieEmbed({
    title,
    description: "Your request has been received. This message will update when the operation is complete.",
    color: BIXIE_COLORS.loading,
    category: "loading",
    footer: "Bixie"
  });
}

/**
 * Adds a friendly loading card after deferReply. The handler's own editReply
 * replaces it with the real result (or with a more detailed progress view).
 */
export function installBixieDeferredReplyFeedback(interaction) {
  if (!interaction || typeof interaction.deferReply !== "function" ||
      typeof interaction.editReply !== "function" || interaction.__bixieLoadingFeedbackInstalled) {
    return false;
  }

  const originalDeferReply = interaction.deferReply.bind(interaction);
  const originalEditReply = interaction.editReply.bind(interaction);
  const clearObsoleteLoadingEmbed = payload => {
    if (typeof payload === "string") return { content: payload, embeds: [] };
    if (payload && typeof payload === "object" &&
        Object.prototype.hasOwnProperty.call(payload, "content") &&
        !Object.prototype.hasOwnProperty.call(payload, "embeds")) {
      return { ...payload, embeds: [] };
    }
    return payload;
  };
  try {
    Object.defineProperty(interaction, "__bixieLoadingFeedbackInstalled", {
      value: true,
      configurable: false,
      enumerable: false
    });
    Object.defineProperty(interaction, "__bixieLoadingFeedbackShown", {
      value: false,
      writable: true,
      configurable: false,
      enumerable: false
    });
    interaction.editReply = async payload => originalEditReply(clearObsoleteLoadingEmbed(payload));
    interaction.deferReply = async (...args) => {
      const result = await originalDeferReply(...args);
      try {
        await originalEditReply({
          embeds: [buildBixieLoadingEmbed(interaction)],
          allowedMentions: { parse: [] }
        });
        interaction.__bixieLoadingFeedbackShown = true;
      } catch {}
      return result;
    };
    return true;
  } catch {
    return false;
  }
}
