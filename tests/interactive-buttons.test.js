import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeInteractiveButtonState,
  buildPublishedButtonRows,
  questionnaireModalForMember
} from "../interactiveButtons.js";

const guildId = "123456789012345678";
const roleA = "223456789012345678";
const roleB = "323456789012345678";
const channelId = "423456789012345678";

test("normalization keeps one valid button per ID and sanitizes action data", () => {
  const normalized = normalizeInteractiveButtonState({
    guilds: {
      [guildId]: {
        buttons: [
          { id: "button_1", label: " Obtener rol\n", action: "add_roles", roleIds: [roleA, roleB, "invalid", roleA] },
          { id: "button_1", label: "Duplicado", action: "url", url: "https://duplicate.example" },
          { id: "bad id", label: "Inválido", action: "url", url: "https://valid.example" },
          { id: "link_1", label: "Página", action: "url", url: "http://insecure.example" }
        ]
      },
      invalidGuild: { buttons: [{ id: "x", label: "No se conserva" }] }
    }
  });

  const buttons = normalized.guilds[guildId].buttons;
  assert.equal(buttons.length, 2);
  assert.equal(buttons[0].label, "Obtener rol");
  assert.deepEqual(buttons[0].roleIds, [roleA, roleB]);
  assert.equal(buttons[1].url, "");
  assert.equal(normalized.guilds.invalidGuild, undefined);
});

test("published panels support role actions, channel links and web links in Discord rows", () => {
  const buttons = [
    { id: "roles", label: "Obtener roles", action: "add_roles", roleIds: [roleA], style: "success" },
    { id: "remove", label: "Retirar", action: "remove_roles", roleIds: [roleB], style: "danger" },
    { id: "channel", label: "Canal", action: "channel", channelId, style: "primary" },
    { id: "website", label: "Web", action: "url", url: "https://example.com/guide", style: "secondary" }
  ];
  const rows = buildPublishedButtonRows(guildId, buttons);
  assert.equal(rows.length, 1);
  const components = rows[0].toJSON().components;
  assert.equal(components.length, 4);
  assert.equal(components[0].custom_id, "bixie_btn:roles");
  assert.equal(components[1].custom_id, "bixie_btn:remove");
  assert.equal(components[2].url, "https://discord.com/channels/" + guildId + "/" + channelId);
  assert.equal(components[3].url, "https://example.com/guide");
});

test("published panels split more than five buttons into separate Discord rows", () => {
  const buttons = Array.from({ length: 7 }, (_, index) => ({
    id: "form_" + index,
    label: "Botón " + (index + 1),
    action: "form",
    style: "primary",
    form: {
      title: "Formulario",
      questions: [{ id: "q1", prompt: "¿Qué opinas?" }],
      allowImage: false,
      resultChannelId: channelId
    }
  }));
  const rows = buildPublishedButtonRows(guildId, buttons);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].toJSON().components.length, 5);
  assert.equal(rows[1].toJSON().components.length, 2);
});

test("native questionnaire modal contains text questions and an optional image upload", () => {
  const modal = questionnaireModalForMember({
    id: "form_1",
    label: "Enviar propuesta",
    action: "form",
    form: {
      title: "Cuestionario de propuestas",
      description: "Cuéntanos qué te gustaría mejorar.",
      questions: [
        { id: "q1", prompt: "¿Cuál es tu propuesta?" },
        { id: "q2", prompt: "¿Cómo ayudaría?" }
      ],
      allowImage: true,
      resultChannelId: channelId
    }
  }).toJSON();

  assert.equal(modal.custom_id, "bixie_button_questionnaire:form_1");
  assert.equal(modal.components.length, 3);
  assert.ok(modal.components.every(component => component.type === 18));
  assert.equal(modal.components[0].component.type, 4);
  assert.equal(modal.components[1].component.type, 4);
  assert.equal(modal.components[2].component.type, 19);
  assert.equal(modal.components[2].component.required, false);
  assert.deepEqual(modal.components[2].component.file_types, ["image"]);
});

test("native questionnaire can disable image uploads", () => {
  const modal = questionnaireModalForMember({
    id: "form_2",
    label: "Encuesta",
    action: "form",
    form: {
      title: "Encuesta",
      questions: [{ id: "q1", prompt: "¿Qué te pareció?" }],
      allowImage: false,
      resultChannelId: channelId
    }
  }).toJSON();

  assert.equal(modal.components.length, 1);
  assert.equal(modal.components[0].component.type, 4);
});
