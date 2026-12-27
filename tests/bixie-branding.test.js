import test from "node:test";
import assert from "node:assert/strict";
import {
  getBixieBrandingSource,
  readGifDimensions,
  validateBixieGif,
  BIXIE_BRANDING_LIMITS,
  getBixieBrandingDownloadCandidates,
  getBixieBrandingSourceIdentity,
  refreshBixieAttachmentUrl,
  getFreshBixieAttachmentUrlFromMessage
} from "../bixieBranding.js";

function fakeGif(width, height) {
  const buffer = Buffer.alloc(10);
  buffer.write("GIF89a", 0, "ascii");
  buffer.writeUInt16LE(width, 6);
  buffer.writeUInt16LE(height, 8);
  return buffer;
}

test("Bixie branding defaults use the supplied Discord CDN GIFs and allow environment overrides", () => {
  assert.match(getBixieBrandingSource("avatar", {}), /Animacion_de_gatita_kawaii_en_movimiento\.gif/);
  assert.match(getBixieBrandingSource("banner", {}), /Storyboard_de_pesca_submarina_animada\.gif/);
  assert.equal(getBixieBrandingSource("avatar", { BIXIE_PROFILE_AVATAR_URL: "https://cdn.discordapp.com/attachments/123456789012345678/123456789012345679/new.gif" }),
    "https://cdn.discordapp.com/attachments/123456789012345678/123456789012345679/new.gif");
});

test("Bixie branding validates GIF signatures and image dimensions", () => {
  const avatar = fakeGif(256, 256);
  assert.deepEqual(readGifDimensions(avatar), { width: 256, height: 256 });
  assert.equal(validateBixieGif(avatar, "avatar").dimensions.width, 256);
  assert.throws(() => validateBixieGif(Buffer.from("not a gif"), "avatar"), /GIF válido/);
  assert.throws(() => validateBixieGif(fakeGif(640, 220), "banner"), /680 × 240/);
  assert.equal(BIXIE_BRANDING_LIMITS.maxGifBytes, 10 * 1024 * 1024);
});

test("Bixie global banner supports Discord's minimum profile dimensions", () => {
  const banner = validateBixieGif(fakeGif(1024, 512), "banner");
  assert.equal(banner.dimensions.width, 1024);
  assert.equal(banner.dimensions.height, 512);
});


test("Bixie branding keeps signed Discord CDN URLs intact instead of stripping the signature", () => {
  const signed = "https://cdn.discordapp.com/attachments/123456789012345678/123456789012345679/banner.gif?ex=1&is=2&hm=abc";
  assert.deepEqual(getBixieBrandingDownloadCandidates(signed), [signed]);
  assert.equal(
    getBixieBrandingSourceIdentity(signed),
    "https://cdn.discordapp.com/attachments/123456789012345678/123456789012345679/banner.gif"
  );
  assert.throws(() => getBixieBrandingDownloadCandidates("https://example.com/banner.gif"), /cdn.discordapp.com/);
});

test("Bixie asks Discord to refresh an expired attachment URL and verifies the returned resource", async () => {
  const signed = "https://cdn.discordapp.com/attachments/123456789012345678/123456789012345679/banner.gif?ex=1&is=2&hm=abc";
  const refreshed = "https://cdn.discordapp.com/attachments/123456789012345678/123456789012345679/banner.gif?ex=3&is=2&hm=def";
  const calls = [];
  const client = {
    rest: {
      async post(route, options) {
        calls.push({ route, options });
        return { refreshed_urls: [{ original: signed, refreshed }] };
      }
    }
  };
  assert.equal(await refreshBixieAttachmentUrl(client, signed), refreshed);
  assert.equal(calls[0].route, "/attachments/refresh-urls");
  assert.deepEqual(calls[0].options.body, { attachment_urls: [signed] });
  await assert.rejects(
    refreshBixieAttachmentUrl({ rest: { post: async () => ({ refreshed_urls: [{ refreshed: "https://example.com/banner.gif" }] }) } }, signed),
    /cdn.discordapp.com/
  );
});


test("Bixie prefers a fresh attachment URL fetched from the exact source Discord message", async () => {
  const stale = "https://cdn.discordapp.com/attachments/123456789012345678/123456789012345679/banner.gif?ex=1&is=2&hm=abc";
  const fresh = "https://cdn.discordapp.com/attachments/123456789012345678/123456789012345679/banner.gif?ex=3&is=4&hm=def";
  const calls = [];
  const client = {
    channels: {
      async fetch(channelId) {
        calls.push(["channel", channelId]);
        return {
          messages: {
            async fetch(messageId) {
              calls.push(["message", messageId]);
              return {
                attachments: new Map([["a", { url: fresh }]])
              };
            }
          }
        };
      }
    }
  };
  assert.equal(await getFreshBixieAttachmentUrlFromMessage(client, stale), fresh);
  assert.deepEqual(calls, [
    ["channel", "123456789012345678"],
    ["message", "123456789012345679"]
  ]);
  assert.equal(await refreshBixieAttachmentUrl(client, stale), fresh);
});
