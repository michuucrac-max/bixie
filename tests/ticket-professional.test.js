import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const source = fs.readFileSync(new URL("../ticketFeatures.js", import.meta.url), "utf8");
const portal = fs.readFileSync(new URL("../controllers/webPortal.js", import.meta.url), "utf8");
const index = fs.readFileSync(new URL("../index.js", import.meta.url), "utf8");

test("tickets provide participant invitations, support assignment, closure reasons and a category migration helper", () => {
  assert.match(source, /moveOpenTicketsToConfiguredCategory/);
  assert.match(source, /molly_ticket_add_member:/);
  assert.match(source, /molly_ticket_add_member_select:/);
  assert.match(source, /setMaxValues\(10\)/);
  assert.match(source, /molly_ticket_close_reason:/);
  assert.match(source, /setMinLength\(5\)\.setMaxLength\(500\)/);
});

test("closing tickets removes participant access and transcripts preserve closure details", () => {
  const closeStart = source.indexOf("async function closeTicket");
  const reopenStart = source.indexOf("async function reopenTicket", closeStart);
  assert.ok(closeStart >= 0 && reopenStart > closeStart);
  const closeBody = source.slice(closeStart, reopenStart);
  assert.match(closeBody, /record\.closureReason = String\(closureReason/);
  assert.match(closeBody, /record\.participantIds/);
  assert.match(closeBody, /ViewChannel: false, SendMessages: false/);
  assert.match(source, /Motivo de cierre:/);
  assert.match(source, /Participantes autorizados:/);
});

test("reopening tickets restores authorized participants and the claimed ticket keeps its controls", () => {
  const reopenStart = source.indexOf("async function reopenTicket");
  const setupStart = source.indexOf("const setupOptions", reopenStart);
  const reopenBody = source.slice(reopenStart, setupStart);
  assert.match(reopenBody, /ViewChannel: true, SendMessages: true, ReadMessageHistory: true/);
  assert.match(reopenBody, /molly_ticket_add_member:/);
  assert.match(source, /molly_ticket_close_reason:/);
  assert.match(source, /setLabel\("Añadir"\)/);
});

test("ticket panels no longer publish or handle the obsolete quick-report form", () => {
  assert.doesNotMatch(source, /\bLabelBuilder\b/);
  for (const legacy of [
    "DEFAULT_QUICK_REPORT",
    "quickReportRow",
    "quickReportCooldowns",
    "quickReportPending",
    "FileUploadBuilder",
    "getUploadedFiles"
  ]) {
    assert.doesNotMatch(source, new RegExp(legacy.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  }
  assert.match(source, /components: \[panelRow\(cfg\)\]/);
  assert.match(source, /async function cleanupLegacyQuickReportPanels/);
  assert.match(source, /message\.edit\(\{ components: rows \}\)/);
  assert.match(source, /"bixie_quick_report"/);
  assert.doesNotMatch(source, /\.setCustomId\(["']bixie_quick_report["']/);
  assert.doesNotMatch(source, /if\s*\(interaction\.isButton\(\)\s*&&\s*interaction\.customId\s*===\s*["']bixie_quick_report["']/);
});

test("ticket settings remove obsolete quick-report fields from stored data and the website API", () => {
  assert.match(source, /delete cfg\.quickReport/);
  assert.match(source, /delete cfg\.reportChannelId/);
  assert.doesNotMatch(source, /patch\.quickReport|quickReportRow|DEFAULT_QUICK_REPORT/);
  const ticketApiStart = portal.indexOf('app.put("/api/dashboard/:guildId/tickets"');
  const ticketApiEnd = portal.indexOf('app.post("/api/dashboard/:guildId/tickets/publish"', ticketApiStart);
  assert.ok(ticketApiStart >= 0 && ticketApiEnd > ticketApiStart);
  const ticketApi = portal.slice(ticketApiStart, ticketApiEnd);
  assert.doesNotMatch(ticketApi, /quickReport|reportChannelId/);
});

test("ticket embed editor imports and uses the shared text collector", () => {
  assert.match(source, /import \{ collectDashboardText, collectDashboardFields \} from "\.\/dashboardInput\.js";/);
  assert.match(source, /customId\.startsWith\("molly_ticket_dash_embed_field:"\)/);
  assert.match(source, /await collectDashboardText\(interaction,/);
  assert.match(source, /await interaction\.editReply\(\{embeds:\[ticketDashboardEmbed/);
});

test("ticket panel publishing acknowledges Discord interactions before network requests", () => {
  const start = source.indexOf("async function publishTicketPanel(interaction)");
  const end = source.indexOf("export async function handleTicketsInteraction", start);
  assert.ok(start >= 0 && end > start);
  const body = source.slice(start, end);
  const defer = body.indexOf("interaction.deferReply");
  const channelFetch = body.indexOf("interaction.guild.channels.fetch");
  assert.ok(defer >= 0 && channelFetch > defer);
  assert.doesNotMatch(body, /interaction\.reply\(/);
  assert.match(body, /interaction\.editReply\(/);
});

test("ticket embed editing uses the shared text collector and saves into the selected embed", () => {
  const start = source.indexOf('interaction.customId.startsWith("molly_ticket_dash_embed_field:")');
  const end = source.indexOf('interaction.customId.startsWith("molly_ticket_dash_embed_action:")', start);
  assert.ok(start >= 0 && end > start);
  const handler = source.slice(start, end);
  assert.ok(handler.indexOf("interaction.deferUpdate()") < handler.indexOf("collectDashboardText(interaction,"));
  assert.match(handler, /cfg\[key\]=\{\.\.\.current,/);
  assert.match(handler, /await save\(\)/);
  assert.match(handler, /interaction.editReply\(/);
});

test("ticket dashboard selections acknowledge before Discord fetches and storage writes", () => {
  for (const [customId, endMarker] of [
    ['molly_ticket_dash_channel:', 'molly_ticket_dash_role:'],
    ['molly_ticket_dash_role:', 'molly_ticket_dash_format'],
    ['molly_ticket_dash_format', 'molly_ticket_dash_embed:'],
    ['molly_ticket_dash_embed:', 'molly_ticket_dash_type']
  ]) {
    const start = source.indexOf('interaction.customId' + (customId.endsWith(":") ? '.startsWith("' : ' === "') + customId);
    assert.ok(start >= 0, "Missing ticket editor handler: " + customId);
    const handlerEnd = source.indexOf(endMarker, start + customId.length + 1);
    const handler = source.slice(start, handlerEnd > start ? handlerEnd : start + 1800);
    assert.ok(handler.indexOf("interaction.deferUpdate()") >= 0, "The handler must acknowledge before slow work: " + customId);
  }
});

test("legacy quick-report cleanup is called during ticket storage initialisation", () => {
  assert.match(source, /async function cleanupLegacyQuickReportPanels\(client\)/);
  assert.match(source, /channel\.messages\.fetch\(String\(cfg\.panelMessageId\)\)/);
  assert.match(source, /const candidates = new Map\(\)/);
  assert.match(source, /cleanupLegacyQuickReportPanels\(client\)\.catch/);
  assert.match(source, /message\.edit\(\{ components: rows \}\)/);
  assert.match(index, /\["tickets",\s*\(\)\s*=>\s*initializeTicketStorage\(readyClient\)\]/);
});
