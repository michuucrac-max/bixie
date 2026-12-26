import test from "node:test";
import assert from "node:assert/strict";
import {
  getBixieBrandingSource,
  readGifDimensions,
  validateBixieGif,
  BIXIE_BRANDING_LIMITS,
  getBixieBrandingDownloadCandidates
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


test("Bixie branding retries an expired signed attachment URL through its canonical CDN path", () => {
  const signed = "https://cdn.discordapp.com/attachments/123456789012345678/123456789012345679/banner.gif?ex=1&is=2&hm=abc";
  assert.deepEqual(getBixieBrandingDownloadCandidates(signed), [
    signed,
    "https://cdn.discordapp.com/attachments/123456789012345678/123456789012345679/banner.gif"
  ]);
  assert.throws(() => getBixieBrandingDownloadCandidates("https://example.com/banner.gif"), /cdn.discordapp.com/);
});
