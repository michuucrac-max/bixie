import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { getStoredJson, setStoredJson, isDatabaseReady } from "./database.js";

const STORAGE_KEY = "bixie-donation-messages.json";
const LOCAL_FILE = path.resolve("./.molly-data/donation-messages.json");
const MAX_MESSAGES = 500;
const MESSAGE_COOLDOWN_MS = 6 * 60 * 60 * 1000;
let stateCache = null;
let stateLoading = null;
let writeQueue = Promise.resolve();

function cleanText(value, max = 180) {
  return String(value ?? "")
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .replace(/@everyone/gi, "everyone")
    .replace(/@here/gi, "here")
    .replace(/<@!?\d{17,20}>/g, "[usuario]")
    .replace(/<@&\d{17,20}>/g, "[rol]")
    .replace(/<#\d{17,20}>/g, "[canal]")
    .trim()
    .slice(0, max);
}

function normalizeState(value = {}) {
  const messages = (Array.isArray(value.messages) ? value.messages : [])
    .filter(item => item && /^[0-9]{17,20}$/.test(String(item.userId || "")))
    .map(item => ({
      id: cleanText(item.id, 80) || randomUUID(),
      userId: String(item.userId),
      username: cleanText(item.username, 80) || "Community",
      message: cleanText(item.message, 180),
      createdAt: Math.max(0, Number(item.createdAt) || 0)
    }))
    .filter(item => item.message && item.createdAt > 0)
    .sort((a, b) => a.createdAt - b.createdAt)
    .slice(-MAX_MESSAGES);
  return { messages };
}

function readLocal() {
  try { return normalizeState(JSON.parse(fs.readFileSync(LOCAL_FILE, "utf8"))); }
  catch { return normalizeState(); }
}

async function loadState() {
  if (stateCache) return stateCache;
  if (stateLoading) return stateLoading;
  stateLoading = (async () => {
    let stored = null;
    let storedReadFailed = false;
    const databaseReady = isDatabaseReady();
    if (databaseReady) {
      stored = await getStoredJson(STORAGE_KEY, null).catch(error => {
        storedReadFailed = true;
        console.warn("[BIXIE][DONATE] No se pudo leer el almacenamiento global:", error.message);
        return null;
      });
    }
    const local = readLocal();
    const merged = new Map();
    for (const item of [...(stored?.messages || []), ...(local.messages || [])]) {
      if (item?.id) merged.set(String(item.id), item);
    }
    stateCache = normalizeState({ messages: [...merged.values()] });
    if (databaseReady && !stored && !storedReadFailed && stateCache.messages.length) {
      await setStoredJson(STORAGE_KEY, stateCache).catch(error =>
        console.warn("[BIXIE][DONATE] No se pudo recuperar el respaldo local:", error.message)
      );
    }
    return stateCache;
  })();
  try { return await stateLoading; }
  finally { stateLoading = null; }
}

async function persistState() {
  const snapshot = structuredClone(stateCache || normalizeState());
  const databaseReady = isDatabaseReady();
  if (databaseReady) await setStoredJson(STORAGE_KEY, snapshot);
  try {
    fs.mkdirSync(path.dirname(LOCAL_FILE), { recursive: true });
    const temporary = LOCAL_FILE + ".tmp";
    fs.writeFileSync(temporary, JSON.stringify(snapshot, null, 2));
    fs.renameSync(temporary, LOCAL_FILE);
  } catch (error) {
    if (!databaseReady) throw error;
    console.warn("[BIXIE][DONATE] La copia local no se pudo actualizar:", error.message);
  }
}

function enqueue(operation) {
  const next = writeQueue.then(operation, operation);
  writeQueue = next.catch(() => {});
  return next;
}

export async function getDonationMessages(limit = 18) {
  const state = await loadState();
  const count = Math.max(1, Math.min(40, Math.floor(Number(limit) || 18)));
  return state.messages.slice(-count).reverse().map(item => ({
    id: item.id, username: item.username, message: item.message, createdAt: item.createdAt
  }));
}

export async function addDonationMessage({ userId, username, message, now = Date.now() } = {}) {
  return enqueue(async () => {
    const id = String(userId || "");
    const cleanMessage = cleanText(message, 180);
    if (!/^[0-9]{17,20}$/.test(id) || !cleanMessage) return { ok: false, error: "invalid_message" };
    const state = await loadState();
    const timestamp = Number.isFinite(Number(now)) ? Number(now) : Date.now();
    const previous = state.messages.filter(item => item.userId === id).at(-1);
    const remainingMs = previous ? Math.max(0, MESSAGE_COOLDOWN_MS - (timestamp - previous.createdAt)) : 0;
    if (remainingMs > 0) return { ok: false, error: "cooldown", remainingMs };
    const item = {
      id: randomUUID(),
      userId: id,
      username: cleanText(username, 80) || "Community",
      message: cleanMessage,
      createdAt: timestamp
    };
    const old = state.messages;
    state.messages = [...old, item].slice(-MAX_MESSAGES);
    try { await persistState(); }
    catch (error) { state.messages = old; throw error; }
    return {
      ok: true,
      message: { id: item.id, username: item.username, message: item.message, createdAt: item.createdAt }
    };
  });
}
