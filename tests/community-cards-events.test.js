import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {
  getAvailableCommunityCardFonts,
  resolveCommunityCardFontFamily
} from "../communityCards.js";

const features = fs.readFileSync(new URL("../communityFeatures.js", import.meta.url), "utf8");
const cards = fs.readFileSync(new URL("../communityCards.js", import.meta.url), "utf8");

function sectionBetween(source, startMarker, endMarker) {
  const start = source.indexOf(startMarker);
  const end = source.indexOf(endMarker, start);
  assert.ok(start >= 0 && end > start, "No se encontró la sección de código esperada.");
  return source.slice(start, end);
}

test("personalized community cards render the member's display name", () => {
  assert.match(cards, /const displayName = sanitizeCardText\(user\.globalName \|\| user\.username \|\| "Miembro", 48\)/);
  assert.match(cards, /ctx\.fillText\(displayName, 310, 192\)/);
});

test("welcome, goodbye and boost have default embeds with their personalized cards", () => {
  const defaults = sectionBetween(features, "function buildDefaultCommunityEventEmbed", "async function buildCommunityEventCard");
  const sender = sectionBetween(features, "async function sendGuildEvent", "function fillEventText");
  assert.match(defaults, /¡Bienvenido\/a,/);
  assert.match(defaults, /¡Hasta pronto,/);
  assert.match(defaults, /¡Gracias por el boost,/);
  assert.match(sender, /buildDefaultCommunityEventEmbed\(type, guild, member\)/);
  assert.match(sender, /setImage\("attachment:\/\/bixie-community-card\.png"\)/);
  assert.match(sender, /payload\.embeds = \[eventEmbed\]/);
});

test("community event test previews publish in configured channels and never send DMs", () => {
  const previews = sectionBetween(features, "export async function sendCommunityEventTest", "function queueInviteGuildTask");
  const joins = sectionBetween(features, "export async function handleGuildMemberAdd", "export async function handleGuildMemberRemove");
  const leaves = sectionBetween(features, "export async function handleGuildMemberRemove", "function applyDiscordNicknameFont");
  assert.match(previews, /welcomeDm:[\\s\\S]*?channelId: settings\.welcomeChannelId/);
  assert.match(previews, /goodbyeDm:[\\s\\S]*?channelId: settings\.goodbyeChannelId/);
  assert.match(previews, /const channelId = spec\.channelId \|\| requestedChannelId/);
  assert.match(previews, /sendGuildEvent\(channel, settings, spec\.prefix/);
  assert.match(previews, /No se envió ningún mensaje privado/);
  assert.doesNotMatch(previews, /member\.user\.send/);
  assert.match(joins, /buildDefaultCommunityEventEmbed\("welcome", member\.guild, member\)/);
  assert.match(joins, /member\.user\.send/);
  assert.match(leaves, /buildDefaultCommunityEventEmbed\("goodbye", member\.guild, member\)/);
  assert.match(leaves, /member\.user\.send/);
});

test("rank-up notifications always send a detailed embed and link the level card", () => {
  const rankup = sectionBetween(features, "export async function sendRankupMessage", "export async function handleInteractionRoleReaction");
  assert.match(rankup, /¡Nivel \{level\} alcanzado!/);
  assert.match(rankup, /name: "Nivel anterior"/);
  assert.match(rankup, /name: "Nivel alcanzado"/);
  assert.match(rankup, /name: "Experiencia"/);
  assert.match(rankup, /announcementEmbed\.setImage\("attachment:\/\/bixie-community-card\.png"\)/);
  assert.match(rankup, /payload\.embeds = \[announcementEmbed\]/);
  assert.match(rankup, /payload\.files = \[card\]/);
});


test("community cards detect installed font families and safely resolve a selected face", () => {
  const detected = getAvailableCommunityCardFonts([
    { family: "Poppins", styles: ["normal", "bold"] },
    { family: "Inter", styles: ["normal"] },
    { family: "Poppins", styles: ["italic"] },
    "Lato"
  ]);
  assert.deepEqual(detected, ["Inter", "Lato", "Poppins"]);
  assert.equal(resolveCommunityCardFontFamily("lato", detected), "Lato");
  assert.equal(resolveCommunityCardFontFamily("Missing Font", detected), "Poppins");
  assert.equal(resolveCommunityCardFontFamily("", []), "sans-serif");
});

test("community cards omit descriptions and all server identity details", () => {
  assert.match(cards, /GlobalFonts\.families/);
  assert.match(cards, /resolveCommunityCardFontFamily\(fontFamily\)/);
  assert.match(cards, /cardFont\("bold", 29, selectedFontFamily\)/);
  assert.match(cards, /ctx\.font = cardFont\("bold", nameFontSize, selectedFontFamily\)/);
  assert.doesNotMatch(cards, /const description = sanitizeCardText\(subtitle/);
  assert.doesNotMatch(cards, /guild\?\.name/);
  assert.doesNotMatch(cards, /guild\?\.memberCount/);
  assert.doesNotMatch(cards, /ctx\.fillText\(footer/);
});
