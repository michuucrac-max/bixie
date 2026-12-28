export const BIXIE_IMAGE_CHANNEL_ID = "1578097808995782769";

export const BIXIE_IMAGE_ASSETS = Object.freeze({
  profileAvatar: Object.freeze({
    attachmentId: "1586470260763005029",
    fallbackUrl: "https://cdn.discordapp.com/attachments/1578097808995782769/1586470260763005029/Animacion_de_gatita_kawaii_en_movimiento.gif?ex=6b316b11&is=6b301991&hm=5349308cb0c993e5fb521d7eaec1e7e44dda9c649c39f4446491f147cb22fbb6&"
  }),
  profileBanner: Object.freeze({
    attachmentId: "1586470292425806035",
    fallbackUrl: "https://cdn.discordapp.com/attachments/1578097808995782769/1586470292425806035/Storyboard_de_pesca_submarina_animada.gif?ex=6b316b18&is=6b301998&hm=a77d4fc2a5c533c57dc8b5bffe4847319ec78511fe3b5428d2e8005eb997e3b0&"
  }),
  bumpReminder: Object.freeze({
    attachmentId: "1585747731933307062",
    fallbackUrl: "https://cdn.discordapp.com/attachments/1578097808995782769/1585747731933307062/Gato_chibi_anuncia_un_Bixie_bump.png?ex=6b2eca29&is=6b2d78a9&hm=cce1d0e793eabbf0d5d5d140336e195affbedbfd70f35998b4f6367971c53ce1&"
  }),
  bumpThanks: Object.freeze({
    attachmentId: "1585747732310659153",
    fallbackUrl: "https://cdn.discordapp.com/attachments/1578097808995782769/1585747732310659153/Gatito_kawaii_agradeciendo_a_la_comunidad.png?ex=6b2eca29&is=6b2d78a9&hm=aa38c3c09f3b6f75add225cf1c939e823bfebad0ffda8baf601a3ada9986b0dc&"
  }),
  invitationBanner: Object.freeze({
    attachmentId: "1586004263509958656",
    fallbackUrl: "https://cdn.discordapp.com/attachments/1578097808995782769/1586004263509958656/805a289c-d4d9-4610-98f4-dcd8834ea705.png?ex=6b2fb912&is=6b2e6792&hm=1c83e0969a43095ac0f177a9299f3883f4007a69fefa098a9789f43e4110c008&"
  }),
  shopBanner: Object.freeze({
    attachmentId: "1586004660932837476",
    fallbackUrl: "https://cdn.discordapp.com/attachments/1578097808995782769/1586004660932837476/38bb7431-a928-40f6-b69b-a008f6acb77d.png?ex=6b2fb971&is=6b2e67f1&hm=88950c7be70b017b5c730d6dd98d141ec6275fc1d0bab4476afb5070a786bb4b&"
  }),
  workBanner: Object.freeze({
    attachmentId: "1586006190423539764",
    fallbackUrl: "https://cdn.discordapp.com/attachments/1578097808995782769/1586006190423539764/43d473ba-3b36-467c-9578-84fc24a6b30f.png?ex=6b2fbade&is=6b2e695e&hm=a3a6ae572da8b5150df84f93f4fc30c3c691d704d1155ad87699980b301a861f&"
  }),
  honeypot: Object.freeze({
    attachmentId: "1585747732692467753",
    legacyAttachmentIds: Object.freeze(["1585645749721505974", "1585057676994412644"]),
    fallbackUrl: "https://cdn.discordapp.com/attachments/1578097808995782769/1585747732692467753/Gatita_sonando_con_miel.png?ex=6b2eca29&is=6b2d78a9&hm=21bc4d4334d6c48b358d3a489569c9b3012b6493df20ac8d84174651aac020e6&"
  })
});

// Discord attachment URLs are signed and expire. Refresh them from the source
// channel so long-lived embeds never depend on a stale ex/is/hm query string.
export function createDiscordAttachmentAssetResolver({
  channelId = BIXIE_IMAGE_CHANNEL_ID,
  assets = BIXIE_IMAGE_ASSETS,
  cacheTtlMs = 15 * 60_000,
  maxPages = 3
} = {}) {
  let cachedUrls = new Map();
  let expiresAt = 0;
  let refreshPromise = null;

  async function refresh(client) {
    if (!refreshPromise) {
      refreshPromise = (async () => {
        const channel = client?.channels?.cache?.get?.(String(channelId))
          || await client?.channels?.fetch?.(String(channelId));
        if (!channel?.messages?.fetch) {
          throw new Error("El canal de imágenes no está disponible o Bixie no puede leer su historial.");
        }

        const wanted = new Set(Object.values(assets).map(asset => String(asset.attachmentId)));
        for (const asset of Object.values(assets)) {
          for (const legacyId of asset.legacyAttachmentIds || []) wanted.add(String(legacyId));
        }
        const next = new Map();
        let before;
        for (let page = 0; page < Math.max(1, Math.min(5, Number(maxPages) || 3)); page++) {
          const messages = await channel.messages.fetch({ limit: 100, ...(before ? { before } : {}) });
          for (const message of messages.values()) {
            for (const attachment of message.attachments?.values?.() || []) {
              if (wanted.has(String(attachment.id)) && attachment.url) {
                next.set(String(attachment.id), String(attachment.url));
              }
            }
          }
          if ([...wanted].every(id => next.has(id)) || messages.size < 100) break;
          const oldest = [...messages.values()].at(-1);
          if (!oldest?.id || oldest.id === before) break;
          before = oldest.id;
        }
        cachedUrls = next;
        expiresAt = Date.now() + cacheTtlMs;
        return next;
      })().finally(() => { refreshPromise = null; });
    }
    return refreshPromise;
  }

  return async function resolveDiscordAttachmentAsset(client, assetName) {
    const asset = assets[assetName];
    if (!asset) throw new Error("Recurso de imagen de Bixie desconocido: " + assetName);
    if (Date.now() >= expiresAt) {
      try {
        await refresh(client);
      } catch (error) {
        // Retry soon if access was temporarily unavailable; keep the supplied
        // URL as a short-lived fallback instead of breaking the Discord notice.
        expiresAt = Date.now() + 60_000;
        console.warn("[BIXIE][ASSETS] No se pudo renovar el enlace de " + assetName + ":", error?.message || error);
      }
    }
    const current = cachedUrls.get(String(asset.attachmentId));
    if (current) return current;
    for (const legacyId of asset.legacyAttachmentIds || []) {
      const legacy = cachedUrls.get(String(legacyId));
      if (legacy) return legacy;
    }
    return asset.fallbackUrl;
  };
}

export const resolveBixieImageAsset = createDiscordAttachmentAssetResolver();

// Refresh signed Discord attachment links before saving or sending long-lived
// embeds. CDN query strings expire; the attachment ID remains recoverable from
// the source message while that message and channel are still accessible.
const attachmentIndexCache = new Map();

function collectionValues(value) {
  if (Array.isArray(value)) return value;
  if (value && typeof value.values === "function") return [...value.values()];
  if (value && typeof value === "object") return Object.values(value);
  return [];
}

async function loadChannelAttachmentIndex(client, channelId, options = {}) {
  const cacheTtlMs = Math.max(10_000, Number(options.cacheTtlMs) || 120_000);
  const cached = attachmentIndexCache.get(channelId);
  if (cached && cached.expiresAt > Date.now()) return cached.attachments;

  const channel = client?.channels?.cache?.get?.(channelId)
    || await client?.channels?.fetch?.(channelId);
  if (!channel?.messages?.fetch) return null;

  const attachments = new Map();
  const maxPages = Math.max(1, Math.min(10, Number(options.maxPages) || 3));
  let before = null;

  for (let page = 0; page < maxPages; page += 1) {
    const messages = await channel.messages.fetch({
      limit: 100,
      ...(before ? { before } : {})
    });
    const rows = collectionValues(messages);
    for (const message of rows) {
      for (const attachment of collectionValues(message?.attachments)) {
        if (attachment?.id && attachment?.url) {
          attachments.set(String(attachment.id), String(attachment.url));
        }
      }
    }
    if (rows.length < 100) break;
    const oldest = rows.at(-1);
    if (!oldest?.id || String(oldest.id) === String(before || "")) break;
    before = String(oldest.id);
  }

  attachmentIndexCache.set(channelId, {
    attachments,
    expiresAt: Date.now() + cacheTtlMs
  });
  return attachments;
}

export async function refreshDiscordAttachmentUrl(client, value, options = {}) {
  const original = String(value ?? "");
  if (!/^https:\/\/cdn\.discordapp\.com\/attachments\//i.test(original)) return original;

  let parsed;
  try { parsed = new URL(original); } catch { return original; }
  const match = parsed.pathname.match(/^\/attachments\/(\d+)\/(\d+)\/[^/]+$/);
  if (!match) return original;

  const [, channelId, attachmentId] = match;
  try {
    const index = await loadChannelAttachmentIndex(client, channelId, options);
    return index?.get(attachmentId) || original;
  } catch (error) {
    if (options.logErrors === true) {
      console.warn("[BIXIE][ASSETS] No se pudo renovar el adjunto de Discord:", error?.message || error);
    }
    return original;
  }
}

export async function refreshDiscordAttachmentUrls(client, value, options = {}) {
  if (typeof value === "string") return refreshDiscordAttachmentUrl(client, value, options);
  if (value === null || value === undefined || typeof value !== "object") return value;
  if (Buffer.isBuffer(value) || value instanceof Uint8Array || value instanceof ArrayBuffer) return value;
  if (Array.isArray(value)) {
    return Promise.all(value.map(item => refreshDiscordAttachmentUrls(client, item, options)));
  }
  const refreshed = { ...value };
  await Promise.all(Object.entries(value).map(async ([key, entry]) => {
    refreshed[key] = await refreshDiscordAttachmentUrls(client, entry, options);
  }));
  return refreshed;
}

