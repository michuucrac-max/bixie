import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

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

test("private welcome and goodbye previews and live messages also use event embeds", () => {
  const sender = sectionBetween(features, "const sendPrivatePreview = async", "if (event === \"welcomeDm\")");
  const joins = sectionBetween(features, "export async function handleGuildMemberAdd", "export async function handleGuildMemberRemove");
  const leaves = sectionBetween(features, "export async function handleGuildMemberRemove", "function applyDiscordNicknameFont");
  assert.match(sender, /buildDefaultCommunityEventEmbed\(type, guild, member\)/);
  assert.match(joins, /buildDefaultCommunityEventEmbed\("welcome", member\.guild, member\)/);
  assert.match(leaves, /buildDefaultCommunityEventEmbed\("goodbye", member\.guild, member\)/);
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
