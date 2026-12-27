import { createHash } from "node:crypto";
import { getStoredJson, setStoredJson } from "./database.js";
import { resolveBixieImageAsset } from "./discordImageAssets.js";

const BRANDING_STORAGE_KEY = "bixie-global-branding.json";
const MAX_GIF_BYTES = 10 * 1024 * 1024;
const DEFAULT_ASSETS = Object.freeze({
  avatar: "https://cdn.discordapp.com/attachments/1578097808995782769/1586470260763005029/Animacion_de_gatita_kawaii_en_movimiento.gif?ex=6b316b11&is=6b301991&hm=5349308cb0c993e5fb521d7eaec1e7e44dda9c649c39f4446491f147cb22fbb6&",
  banner: "https://cdn.discordapp.com/attachments/1578097808995782769/1586470292425806035/Storyboard_de_pesca_submarina_animada.gif?ex=6b316b18&is=6b301998&hm=a77d4fc2a5c533c57dc8b5bffe4847319ec78511fe3b5428d2e8005eb997e3b0&"
});

const sha256 = value => createHash("sha256").update(value).digest("hex");

export function getBixieBrandingSource(name, env = process.env) {
  if (!Object.hasOwn(DEFAULT_ASSETS, name)) throw new Error("Recurso de identidad desconocido.");
  const key = name === "avatar" ? "BIXIE_PROFILE_AVATAR_URL" : "BIXIE_PROFILE_BANNER_URL";
  return String(env[key] || DEFAULT_ASSETS[name]).trim();
}

export function readGifDimensions(value) {
  const buffer = Buffer.isBuffer(value) ? value : Buffer.from(value || []);
  if (buffer.length < 10) return null;
  const signature = buffer.subarray(0, 6).toString("ascii");
  if (signature !== "GIF87a" && signature !== "GIF89a") return null;
  return { width: buffer.readUInt16LE(6), height: buffer.readUInt16LE(8) };
}

export function validateBixieGif(value, name = "imagen") {
  const buffer = Buffer.isBuffer(value) ? value : Buffer.from(value || []);
  if (!buffer.length) throw new Error("El GIF de " + name + " está vacío.");
  if (buffer.length > MAX_GIF_BYTES) throw new Error("El GIF de " + name + " supera el límite de 10 MB.");
  const dimensions = readGifDimensions(buffer);
  if (!dimensions) throw new Error("El recurso de " + name + " no es un GIF válido.");
  if (dimensions.width < 1 || dimensions.height < 1) {
    throw new Error("El GIF de " + name + " tiene dimensiones inválidas.");
  }
  // 680×240 is a recommended canvas size, not a local upload requirement.
  // Let Discord validate the original GIF instead of rejecting smaller valid files.
  const recommendedBannerDimensions = name !== "banner" ||
    (dimensions.width >= 680 && dimensions.height >= 240);
  return { buffer, dimensions, recommendedBannerDimensions };
}

function validateDiscordCdnUrl(value) {
  let url;
  try { url = new URL(String(value || "")); }
  catch { throw new Error("La URL del GIF no es válida."); }
  if (url.protocol !== "https:" || url.hostname.toLowerCase() !== "cdn.discordapp.com" ||
      !/^\/attachments\/[0-9]{17,20}\/[0-9]{17,20}\//.test(url.pathname)) {
    throw new Error("La imagen debe estar alojada como adjunto en cdn.discordapp.com.");
  }
  return url;
}

export function getBixieBrandingDownloadCandidates(value) {
  // Discord attachment URLs are signed. Removing ex/is/hm causes HTTP 404,
  // so keep the complete URL and refresh its signature through Discord's API.
  return [validateDiscordCdnUrl(value).href];
}

export function getBixieBrandingSourceIdentity(value) {
  const source = validateDiscordCdnUrl(value);
  source.search = "";
  source.hash = "";
  return source.href;
}

/** Refresh the signed URL directly; the second ID in an attachment URL is an attachment ID, not a message ID. */
export async function refreshBixieAttachmentUrl(client, value) {
  const source = validateDiscordCdnUrl(value);
  if (typeof client?.rest?.post !== "function") {
    throw new Error("El cliente REST de Discord no está disponible para renovar el enlace del GIF.");
  }
  const response = await client.rest.post("/attachments/refresh-urls", {
    body: { attachment_urls: [source.href] }
  });
  const refreshedEntry = Array.isArray(response?.refreshed_urls)
    ? response.refreshed_urls.find(entry => entry?.original === source.href) || response.refreshed_urls[0]
    : null;
  if (!refreshedEntry?.refreshed) {
    throw new Error("Discord no devolvió una URL renovada para el GIF.");
  }
  const refreshed = validateDiscordCdnUrl(refreshedEntry.refreshed);
  if (refreshed.pathname !== source.pathname) {
    throw new Error("Discord devolvió un adjunto distinto al GIF solicitado.");
  }
  return refreshed.href;
}

async function downloadBixieGif(client, url, name) {
  let refreshedUrl = null;
  try {
    refreshedUrl = await refreshBixieAttachmentUrl(client, url);
  } catch (error) {
    console.warn("[BIXIE][BRANDING] No se pudo renovar la URL firmada del GIF de " + name + ":", error?.message || error);
  }
  const candidates = [...new Set([
    ...(refreshedUrl ? [refreshedUrl] : []),
    ...getBixieBrandingDownloadCandidates(url)
  ])];
  let lastError = null;
  for (let index = 0; index < candidates.length; index++) {
    const candidate = new URL(candidates[index]);
    try {
      const response = await fetch(candidate, {
        redirect: "follow",
        signal: AbortSignal.timeout(20_000),
        headers: { "User-Agent": "Bixie/Discord-Branding" }
      });
      if (!response.ok) {
        const error = new Error("Discord CDN respondió HTTP " + response.status + " al descargar el GIF de " + name + ".");
        if ([401, 403, 404].includes(response.status) && index < candidates.length - 1) {
          lastError = error;
          continue;
        }
        throw error;
      }
      const finalUrl = validateDiscordCdnUrl(response.url || candidate.href);
      if (finalUrl.hostname !== candidate.hostname) throw new Error("La descarga del GIF de " + name + " salió del CDN permitido.");
      const length = Number(response.headers.get("content-length") || 0);
      if (length > MAX_GIF_BYTES) throw new Error("El GIF de " + name + " supera el límite de 10 MB.");
      const buffer = Buffer.from(await response.arrayBuffer());
      return validateBixieGif(buffer, name);
    } catch (error) {
      lastError = error;
      if (index >= candidates.length - 1) break;
    }
  }
  throw lastError || new Error("No se pudo descargar el GIF de " + name + ".");
}

async function loadAppliedState() {
  try {
    const stored = await getStoredJson(BRANDING_STORAGE_KEY, null);
    return stored && typeof stored === "object" && !Array.isArray(stored) ? stored : { assets: {} };
  } catch {
    return { assets: {} };
  }
}

async function persistAppliedState(state) {
  try { await setStoredJson(BRANDING_STORAGE_KEY, state); }
  catch (error) {
    console.warn("[BIXIE][BRANDING] No se pudo guardar el estado de identidad:", error.message);
  }
}

/**
 * Applies the global bot avatar and banner once per source URL.
 * Discord stores the uploaded media on the bot account, so the signed source
 * URLs do not need to remain valid after a successful upload.
 */
export async function applyGlobalBixieBranding(client) {
  console.info("[BIXIE][BRANDING] Iniciando comprobación del avatar y banner globales.");
  if (!client?.user) return { skipped: true, reason: "Discord todavía no está conectado." };
  if (typeof client.user.setAvatar !== "function" || typeof client.user.setBanner !== "function") {
    return { skipped: true, reason: "La versión actual de Discord.js no admite actualizar avatar y banner globales." };
  }

  const state = await loadAppliedState();
  state.assets ||= {};
  const results = {};
  let remoteUser = null;
  try {
    remoteUser = await client.user.fetch(true);
  } catch (error) {
    console.warn("[BIXIE][BRANDING] No se pudo leer el perfil global antes de actualizarlo:", error.message);
  }

  for (const name of ["avatar", "banner"]) {
    const configuredSource = getBixieBrandingSource(name);
    const overrideKey = name === "avatar" ? "BIXIE_PROFILE_AVATAR_URL" : "BIXIE_PROFILE_BANNER_URL";
    let sourceUrl = configuredSource;
    if (!String(process.env[overrideKey] || "").trim()) {
      const assetKey = name === "avatar" ? "profileAvatar" : "profileBanner";
      sourceUrl = await resolveBixieImageAsset(client, assetKey).catch(() => configuredSource);
    }
    const sourceHash = sha256(getBixieBrandingSourceIdentity(sourceUrl));
    const remoteHash = remoteUser?.[name] || "";
    const previous = state.assets[name];
    if (previous?.sourceHash === sourceHash && previous?.applied === true &&
        previous?.discordHash && previous.discordHash === remoteHash) {
      results[name] = { status: "already-applied", discordHash: remoteHash };
      console.info("[BIXIE][BRANDING] El GIF global de " + name + " ya está aplicado y verificado.");
      continue;
    }
    try {
      console.info("[BIXIE][BRANDING] Comprobando recurso global de " + name + ".", { source: getBixieBrandingSourceIdentity(sourceUrl) });
      const { buffer, dimensions, recommendedBannerDimensions } = await downloadBixieGif(client, sourceUrl, name);
      if (name === "banner" && !recommendedBannerDimensions) {
        console.warn("[BIXIE][BRANDING] El GIF del banner mide " + dimensions.width + "×" + dimensions.height +
          "; se recomienda 680×240 o superior, pero se intentará subir el archivo original.");
      }
      if (name === "avatar") await client.user.setAvatar(buffer);
      else await client.user.setBanner(buffer);

      remoteUser = await client.user.fetch(true);
      const discordHash = remoteUser?.[name] || "";
      if (!discordHash) {
        throw new Error("Discord no devolvió el campo " + name + " después de la subida; no se marcará como aplicado.");
      }
      state.assets[name] = {
        sourceHash, discordHash, applied: true, appliedAt: Date.now(),
        width: dimensions.width, height: dimensions.height
      };
      await persistAppliedState(state);
      results[name] = { status: "applied", discordHash, width: dimensions.width, height: dimensions.height };
      console.info("[BIXIE][BRANDING] GIF global de " + name + " verificado en el perfil (" + dimensions.width + "×" + dimensions.height + ", hash " + discordHash + ").");
    } catch (error) {
      results[name] = {
        status: "failed",
        message: String(error?.message || error).slice(0, 500),
        code: error?.code ?? null,
        httpStatus: error?.status ?? error?.httpStatus ?? null
      };
      console.warn("[BIXIE][BRANDING] No se pudo actualizar/verificar el GIF global de " + name + ":", {
        message: error?.message || String(error), code: error?.code ?? null, status: error?.status ?? error?.httpStatus ?? null
      });
    }
  }

  return { skipped: false, results };
}

export const BIXIE_BRANDING_LIMITS = Object.freeze({ maxGifBytes: MAX_GIF_BYTES, recommendedBannerWidth: 680, recommendedBannerHeight: 240 });
