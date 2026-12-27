import test from "node:test";
import fs from "node:fs";
import assert from "node:assert/strict";
import { PermissionFlagsBits } from "discord.js";
import { getBixieDeveloperIds } from "../bixieDevelopers.js";
import { handleBixieServerSetupSlash } from "../bixieServerSetup.js";
import {
  BIXIE_SERVER_SETUP_PLAN,
  bixieServerSetupSlashCommand,
  isDiscordChannelCreatedToday
} from "../bixieServerSetup.js";

test("official Bixie server setup is exposed as a dedicated Slash command", () => {
  assert.equal(bixieServerSetupSlashCommand.name, "bixie-setup");
  assert.ok(bixieServerSetupSlashCommand.description.length <= 100);
});

test("official server structure includes public help, security, support, community and voice areas", () => {
  const categories = BIXIE_SERVER_SETUP_PLAN.categories;
  const keys = categories.map(category => category.key);
  for (const key of ["start", "bixie", "community", "interests", "support", "ticket-rooms", "stats", "security", "staff", "voice", "temporary-rooms"]) {
    assert.ok(keys.includes(key), "missing category " + key);
  }
  const channels = categories.flatMap(category => category.channels);
  for (const key of ["welcome", "rules", "announcements", "verification", "commands", "help", "choose-roles", "general", "babel", "tickets", "report", "security-alerts", "mod-log", "staff-chat", "dev-lab", "voice-general", "voice-games", "voice-create", "invites"]) {
    assert.ok(channels.some(channel => channel.key === key), "missing channel " + key);
  }
  assert.ok(!channels.some(channel => channel.key === "create-channel"), "developer tools must not be listed publicly");
  assert.equal(categories.find(category => category.key === "ticket-rooms")?.name, "🎟️│TICKETS");
  assert.equal(categories.find(category => category.key === "ticket-rooms")?.access, "private-staff");
  assert.equal(categories.find(category => category.key === "temporary-rooms")?.access, "verified");
  for (const key of ["verification", "help", "choose-roles", "tickets", "report"]) {
    assert.equal(channels.find(channel => channel.key === key)?.access, "read-only", key + " should be read-only for members");
  }
  for (const key of ["bixie", "community", "support", "voice"]) {
    assert.equal(categories.find(category => category.key === key)?.access, "verified", key + " stays closed until CAPTCHA succeeds");
  }
  assert.equal(channels.find(channel => channel.key === "general")?.access, "public");
  assert.equal(channels.find(channel => channel.key === "voice-general")?.access, "voice");
  for (const channel of channels) {
    assert.ok(channel.description && channel.description.length >= 35, "channel needs a useful description: " + channel.key);
  }
  for (const key of ["security-alerts", "mod-log", "reports-log", "staff-chat", "staff-planning", "dev-lab", "voice-general", "voice-games", "voice-create"]) {
    assert.ok(channels.find(channel => channel.key === key)?.description.length >= 80, "internal channel guidance must be specific: " + key);
  }
});

test("official counters are only members and bots and do not wipe custom counters", () => {
  const source = fs.readFileSync(new URL("../serverToolsFeatures.js", import.meta.url), "utf8");
  const start = source.indexOf("export async function configureOfficialBixieCounters");
  const end = source.indexOf("\nexport async function handleServerToolsMemberAdd", start);
  assert.ok(start >= 0 && end > start);
  const body = source.slice(start, end);
  assert.match(body, /official-members/);
  assert.match(body, /official-bots/);
  assert.doesNotMatch(body, /official-(?:humans|boosts|boosters|bans|channels|roles)/);
  assert.match(body, /config\.counters=previous\.filter/);
});

test("bot accounts can access verified community channels without receiving staff access", () => {
  const source = fs.readFileSync(new URL("../bixieServerSetup.js", import.meta.url), "utf8");
  assert.match(source, /const bots = allowRole\(roles\.bots/);
  assert.match(source, /mode === "verified-read-only"/);
  assert.match(source, /mode === "verified-voice"/);
  assert.match(source, /:\s*\[PermissionFlagsBits\.ViewChannel, PermissionFlagsBits\.SendMessages, PermissionFlagsBits\.ReadMessageHistory/);
  assert.match(source, /mode === "private-staff" \|\| mode === "private-dev" \|\| mode === "private-mod"/);
});

test("new members and bots receive the automatic base role", () => {
  const source = fs.readFileSync(new URL("../index.js", import.meta.url), "utf8");
  assert.match(source, /handleBixieServerMemberAdd/);
  assert.match(source, /roles automáticos del servidor/);
});

test("legacy channels and duplicate text channels are deleted only when their complete history belongs to Bixie", () => {
  const source = fs.readFileSync(new URL("../bixieServerSetup.js", import.meta.url), "utf8");
  assert.match(source, /async function canSafelyRemoveManagedTextChannel/);
  assert.match(source, /messages\.fetch\(\{ limit: 100 \}\)/);
  assert.match(source, /messages\.some\(message => message\.author\?\.id !== botId\)/);
  assert.match(source, /messages\.size >= 100/);
  assert.match(source, /cleanupDuplicateManagedChannels/);
  assert.match(source, /"legacy-dev-tools"/);
});

test("administrator role exists but setup does not grant it automatically", () => {
  const adminRole = BIXIE_SERVER_SETUP_PLAN.roles.find(role => role.key === "administrator");
  const developerRole = BIXIE_SERVER_SETUP_PLAN.roles.find(role => role.key === "developer");
  assert.ok(adminRole.permissions.includes(PermissionFlagsBits.Administrator));
  assert.ok(developerRole.permissions.includes(PermissionFlagsBits.ManageRoles));
  assert.ok(!BIXIE_SERVER_SETUP_PLAN.roles.some(role => role.autoAssign === "administrator"));
});


test("only verified developers can invoke the official server setup", async () => {
  let reply = null;
  const handled = await handleBixieServerSetupSlash({
    isChatInputCommand: () => true,
    commandName: "bixie-setup",
    guild: { id: "1578155596480249927" },
    user: { id: "123456789012345678" },
    reply: async value => { reply = value; }
  });
  assert.equal(handled, true);
  assert.match(reply.content, /desarrolladores verificados/i);
});

test("a verified developer cannot run the setup in a different guild", async () => {
  const developerId = getBixieDeveloperIds()[0];
  assert.ok(developerId);
  let reply = null;
  const handled = await handleBixieServerSetupSlash({
    isChatInputCommand: () => true,
    commandName: "bixie-setup",
    guild: { id: "123456789012345678" },
    user: { id: developerId },
    reply: async value => { reply = value; }
  });
  assert.equal(handled, true);
  assert.match(reply.content, /servidor oficial/i);
});

test("optional interests, color palette, booster and rank roles are permission-safe", () => {
  for (const key of ["artist", "developer-interest", "gamer", "music", "anime", "events", "news", "booster",
    "color-rose", "color-peach", "color-gold", "color-mint", "color-sky", "color-lavender", "color-violet", "color-silver",
    "rank-10", "rank-50", "rank-100", "rank-150", "rank-200", "rank-250", "rank-300"]) {
    const role = BIXIE_SERVER_SETUP_PLAN.roles.find(item => item.key === key);
    assert.ok(role, "missing optional role " + key);
    assert.equal(role.permissions.length, 0, key + " must not grant permissions");
  }
  const inviteChannel = BIXIE_SERVER_SETUP_PLAN.categories.flatMap(category => category.channels).find(channel => channel.key === "invites");
  assert.equal(inviteChannel?.access, "read-only");
  const channels = BIXIE_SERVER_SETUP_PLAN.categories.flatMap(category => category.channels);
  for (const key of ["reaction-roles", "level-ups", "off-topic", "questions", "video-games", "anime-manga", "music", "memes", "creations", "recommendations"]) {
    assert.ok(channels.some(channel => channel.key === key), "missing channel " + key);
  }
  for (const key of ["separator-staff", "separator-community", "separator-creators", "separator-colors", "separator-ranks", "separator-supporters"]) {
    const role = BIXIE_SERVER_SETUP_PLAN.roles.find(item => item.key === key);
    assert.ok(role?.hoist, key + " should separate its member group");
    assert.equal(role.color, 0, key + " must not override the chosen profile color");
    assert.equal(role.permissions.length, 0, key + " must not grant permissions");
  }
  for (const key of ["color-rose", "color-peach", "color-gold", "color-mint", "color-sky", "color-lavender", "color-violet", "color-silver"]) {
    assert.ok(BIXIE_SERVER_SETUP_PLAN.roles.find(item => item.key === key).color > 0, key + " needs a visible color");
  }
  const setupSource = fs.readFileSync(new URL("../bixieServerSetup.js", import.meta.url), "utf8");
  assert.match(setupSource, /bixie’s heaven \\| factory/);
  assert.match(setupSource, /boostRoleId: roles\\.booster\\.id/);
  assert.match(setupSource, /welcomeMode: "both"/);
  assert.match(setupSource, /goodbyeMode: "public"/);
  assert.match(setupSource, /setLabel\("Ir a verificación"\)/);
  const communitySource = fs.readFileSync(new URL("../communityFeatures.js", import.meta.url), "utf8");
  assert.match(communitySource, /separator-supporters/);
  assert.match(communitySource, /finalizó el boost activo/);
  assert.match(setupSource, /bixie_self_colors_open/);
  assert.match(setupSource, /bixie_self_roles_open/);
  assert.match(setupSource, /reactionPanel\.react\(emoji\)/);
  assert.match(setupSource, /configureOfficialBixieRoleSystems/);
  assert.match(setupSource, /boostRoleId: roles\.booster\.id/);
  assert.ok(BIXIE_SERVER_SETUP_PLAN.categories.some(category => category.key === "stats"));
});
test("the web page creator is absent from the public portal and its assets", () => {
  const portal = fs.readFileSync(new URL("../web/portal.js", import.meta.url), "utf8");
  const entry = fs.readFileSync(new URL("../index.js", import.meta.url), "utf8");
  assert.doesNotMatch(portal, /pageBuilderFeatures/);
  assert.doesNotMatch(portal, /app\.get\(["']\/builder/);
  assert.match(portal, /status\(410\)/);
  assert.match(entry, /api\/page-builder/);
  assert.match(entry, /api\/public-sites/);
  assert.match(entry, /status\(410\)/);
  assert.equal(fs.existsSync(new URL("../web/public/builder.html", import.meta.url)), false);
});


test("old and new official-server channels are compared by the Bogota calendar date", () => {
  const now = Date.parse("2026-12-26T12:00:00-05:00");
  assert.equal(isDiscordChannelCreatedToday({ createdTimestamp: Date.parse("2026-12-26T00:01:00-05:00") }, now), true);
  assert.equal(isDiscordChannelCreatedToday({ createdTimestamp: Date.parse("2026-12-25T23:59:00-05:00") }, now), false);
  assert.equal(isDiscordChannelCreatedToday({ createdTimestamp: 0 }, now), false);
});

test("server panels are simplified, corrected in place and duplicate Bixie panels are removed", () => {
  const source = fs.readFileSync(new URL("../bixieServerSetup.js", import.meta.url), "utf8");
  assert.match(source, /slice\(0, 2\)/);
  assert.match(source, /deletedDuplicatePanels/);
  assert.match(source, /duplicate\.delete\("Bixie · eliminar panel duplicado/);
  assert.match(source, /name: "🎫│SOPORTE"/);
  assert.match(source, /colors: \{ primaryColor: definition\.color \}/);
});

test("old empty channels and categories are cleaned by Bogota date without deleting member content or tickets", () => {
  const source = fs.readFileSync(new URL("../bixieServerSetup.js", import.meta.url), "utf8");
  assert.match(source, /cleanupOldEmptyChannelsAndCategories/);
  assert.match(source, /isDiscordChannelCreatedToday\(channel\)/);
  assert.match(source, /String\(channel\.topic \|\| ""\)\.startsWith\("Ticket #"/);
  assert.match(source, /canSafelyRemoveManagedTextChannel\(channel, guild, results/);
  assert.match(source, /canonicalChannelIds\.has/);
  assert.match(source, /canonicalCategoryIds\.has/);
});
