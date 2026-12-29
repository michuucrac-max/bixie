import test from "node:test";
import assert from "node:assert/strict";
import {
  BIXIE_COLORS,
  buildBixieLoadingEmbed,
  buildBixieProgressEmbed,
  buildBixieFooterPayload,
  getBixieAnimatedMediaUrls,
  installBixieDeferredReplyFeedback
} from "../bixiePresentation.js";
import { buildEmbedFromTemplate } from "../embedStorage.js";

test("progress embed shows only the real current stage", () => {
  const embed = buildBixieProgressEmbed({
    title: "Setting up verification",
    description: "Checking the settings.",
    steps: [
      { label: "Check permissions", status: "done" },
      { label: "Save settings", status: "active" },
      { label: "Publish the panel", status: "pending" }
    ]
  }).toJSON();

  assert.match(embed.title, /Setting up verification/);
  assert.match(embed.description, /Check permissions/);
  assert.match(embed.description, /Save settings/);
  assert.match(embed.description, /Publish the panel/);
  assert.equal(embed.color, BIXIE_COLORS.loading);
  assert.doesNotMatch(embed.description, /100%|\d+%/);
});

test("loading embed uses a friendly title for verification setup", () => {
  const interaction = {
    commandName: "verification",
    isChatInputCommand: () => true,
    options: {
      getSubcommandGroup: () => null,
      getSubcommand: () => "setup"
    }
  };
  const embed = buildBixieLoadingEmbed(interaction).toJSON();
  assert.match(embed.title, /Preparando la verificación/);
  assert.match(embed.description, /Your request has been received/);
});

test("deferred interactions receive one loading card and can replace it", async () => {
  const calls = [];
  const interaction = {
    commandName: "embed",
    isChatInputCommand: () => true,
    options: { getSubcommandGroup: () => null, getSubcommand: () => null },
    deferReply: async options => { calls.push(["defer", options]); return "deferred"; },
    editReply: async payload => { calls.push(["edit", payload]); return payload; }
  };

  assert.equal(installBixieDeferredReplyFeedback(interaction), true);
  assert.equal(await interaction.deferReply({ ephemeral: true }), "deferred");
  assert.equal(interaction.__bixieLoadingFeedbackShown, true);
  assert.equal(calls.length, 2);
  assert.equal(calls[0][0], "defer");
  assert.equal(calls[1][0], "edit");
  assert.match(calls[1][1].embeds[0].toJSON().title, /embed editor/i);

  await interaction.editReply({ content: "Terminado", embeds: [] });
  assert.equal(calls.length, 3);
  await interaction.editReply({ content: "Respuesta normal del comando" });
  assert.equal(calls.length, 4);
  assert.deepEqual(calls[3][1].embeds, []);
  assert.equal(calls[3][1].content, "Respuesta normal del comando");
});


test("Bixie footers use plain British English text without emoji icons", () => {
  const staticFooter = buildBixieFooterPayload(
    "<:bixie_star:1590000000000000001> Bixie · Hecho con cariño",
    "general"
  );
  assert.equal(staticFooter.text, "Bixie · Made with care");
  assert.equal(staticFooter.iconURL, undefined);

  const animatedFooter = buildBixieFooterPayload(
    "<a:bixie_wave:1590000000000000002> Bixie · Comunidad",
    "community"
  );
  assert.equal(animatedFooter.text, "Bixie · Community");
  assert.equal(animatedFooter.iconURL, undefined);
});

test("Bixie footer fallback is plain and translated", () => {
  const footer = buildBixieFooterPayload("Bixie · Herramientas", "tools");
  assert.equal(footer.text, "Bixie · Tools");
  assert.equal(footer.iconURL, undefined);
});


test("saved embed footers remove custom emoji markup and do not add emoji icons", () => {
  const embed = buildEmbedFromTemplate({
    title: "Aviso",
    footer: "<a:bixie_wave:1590000000000000002> Bixie · Comunidad"
  }).toJSON();
  assert.equal(embed.footer.text, "Bixie · Community");
  assert.equal(embed.footer.icon_url, undefined);
});

test("custom footer icon takes precedence and emoji markup is removed from footer text", () => {
  const embed = buildEmbedFromTemplate({
    footer: "<:bixie_star:1590000000000000001> Bixie · Soporte",
    footerIcon: "https://cdn.example.com/custom-footer.png"
  }).toJSON();
  assert.equal(embed.footer.text, "Bixie · Support");
  assert.equal(embed.footer.icon_url, "https://cdn.example.com/custom-footer.png");
});


test("embed templates preserve object footers and their configured icon", () => {
  const embed = buildEmbedFromTemplate({
    footer: { text: "<:bixie_star:1590000000000000001> Bixie · Plantilla", iconURL: "https://cdn.example.com/saved-footer.png" }
  }).toJSON();
  assert.equal(embed.footer.text, "Bixie · Template");
  assert.equal(embed.footer.icon_url, "https://cdn.example.com/saved-footer.png");
});


test("Bixie profile media keeps GIF extensions for animated avatar and banner hashes", () => {
  const user = {
    avatar: "a_animated-avatar",
    banner: "a_animated-banner",
    displayAvatarURL: options => "https://cdn.discordapp.com/avatars/user/avatar." + options.extension + "?size=" + options.size,
    bannerURL: options => "https://cdn.discordapp.com/banners/user/banner." + options.extension + "?size=" + options.size
  };
  const media = getBixieAnimatedMediaUrls(user, { avatarSize: 128, bannerSize: 1024 });
  assert.match(media.avatarUrl, /avatar\.gif\?size=128$/);
  assert.match(media.bannerUrl, /banner\.gif\?size=1024$/);
});

test("Bixie profile media uses PNG for non-animated avatar and banner hashes", () => {
  const user = {
    avatar: "static-avatar",
    banner: "static-banner",
    displayAvatarURL: options => "https://cdn.discordapp.com/avatars/user/avatar." + options.extension,
    bannerURL: options => "https://cdn.discordapp.com/banners/user/banner." + options.extension
  };
  const media = getBixieAnimatedMediaUrls(user);
  assert.equal(media.avatarUrl, "https://cdn.discordapp.com/avatars/user/avatar.png");
  assert.equal(media.bannerUrl, "https://cdn.discordapp.com/banners/user/banner.png");
});
