import test from "node:test";
import assert from "node:assert/strict";
import { BIXIE_COLORS } from "../bixiePresentation.js";
import {
  migrateBixieManagedEmbed,
  migrateBixieMessageContent
} from "../bixieMessageVisualMigration.js";

test("visual migration ignores embeds without the Bixie footer signature", () => {
  assert.equal(migrateBixieManagedEmbed({
    title: "Panel personalizado",
    description: "Texto configurado por una persona administradora.",
    color: 0x123456,
    footer: { text: "Mi comunidad · Avisos" }
  }), null);
});

test("visual migration removes emoji decoration and preserves Spanish Bixie footer copy", () => {
  const result = migrateBixieManagedEmbed({
    title: "<:bixie_star:1590000000000000001> Aviso de comunidad",
    description: "Content to preserve.",
    color: 0xD9B5F5,
    footer: { text: "<:bixie_star:1590000000000000001> Bixie · Comunidad" },
    fields: [{ name: "🌱 Invitaciones", value: "12" }]
  });
  assert.ok(result);
  assert.equal(result.title, "Aviso de comunidad");
  assert.equal(result.description, "Content to preserve.");
  assert.equal(result.color, BIXIE_COLORS.brand);
  assert.equal(result.footer.text, "Bixie · Comunidad");
  assert.equal(result.footer.icon_url, undefined);
  assert.equal(result.fields[0].name, "Invitaciones");
  assert.equal(result.fields[0].value, "12");
});

test("visual migration preserves custom colours on Bixie-labelled embeds", () => {
  const result = migrateBixieManagedEmbed({
    title: "<:bixie_star:1590000000000000001> Panel especial",
    description: "Text",
    color: 0x123456,
    footer: { text: "Bixie · Aviso" }
  });
  assert.ok(result);
  assert.equal(result.title, "Panel especial");
  assert.equal(result.color, 0x123456);
});

test("plain Bixie messages are edited only when they contain emoji tokens", () => {
  assert.equal(migrateBixieMessageContent("Normal text without tokens."), null);
  const resolved = migrateBixieMessageContent("State: {emoji:success} ready.");
  assert.ok(resolved);
  assert.doesNotMatch(resolved, /\{emoji:success\}/);
});
