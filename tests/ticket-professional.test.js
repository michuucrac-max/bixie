import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const source = fs.readFileSync(new URL("../ticketFeatures.js", import.meta.url), "utf8");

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


test("tickets publish a fast-report button and accept reports with optional Discord file uploads", () => {
  assert.match(source, /bixie_quick_report/);
  assert.match(source, /FileUploadBuilder/);
  assert.match(source, /getUploadedFiles\("attachments"\)/);
  assert.match(source, /reportChannelId/);
  assert.match(source, /files: accepted/);
  assert.match(source, /No se ha creado ningún ticket/);
});


test("quick reports limit repeat submissions and keep a short per-user cooldown", () => {
  assert.match(source, /cooldownSeconds/);
  assert.match(source, /const cooldownMs=Math\.max\(30,Math\.min\(86400/);
  assert.match(source, /quickReportPending\.has\(reportKey\)/);
  assert.match(source, /quickReportCooldowns\.set\(reportKey/);
  assert.match(source, /finally \{\s*quickReportPending\.delete\(reportKey\)/);
  assert.match(source, /quickReportRow\(cfg\)/);
  assert.match(source, /attachmentsEnabled/);
  assert.match(source, /maxAttachments/);
});


test("ticket creator supports custom categories while preserving the five default categories", () => {
  assert.match(source, /const DEFAULT_TYPES =/);
  assert.match(source, /const nextTypes = structuredClone\(DEFAULT_TYPES\)/);
  assert.match(source, /Object\.keys\(nextTypes\)\.length > 25/);
  assert.match(source, /nextTypes\[key\]\.emoji/);
  assert.match(source, /quickReport: \{ \.\.\.cfg\.quickReport \}/);
});

test("quick report settings personalize the modal, evidence upload and staff confirmation", () => {
  assert.match(source, /DEFAULT_QUICK_REPORT/);
  assert.match(source, /settings\.fieldLabel/);
  assert.match(source, /settings\.fieldDescription/);
  assert.match(source, /settings\.placeholder/);
  assert.match(source, /settings\.minLength/);
  assert.match(source, /settings\.successMessage/);
  assert.match(source, /No se ha creado ningún ticket/);
});
