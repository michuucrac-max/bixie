import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const DEVELOPERS_FILE = path.join(ROOT, "developers.json");

function readDeveloperRecords() {
  try {
    const parsed = JSON.parse(fs.readFileSync(DEVELOPERS_FILE, "utf8"));
    return Array.isArray(parsed?.developers) ? parsed.developers : [];
  } catch {
    return [];
  }
}

export function getBixieDeveloperIds() {
  return [...new Set(readDeveloperRecords()
    .filter(item => item && item.verified === true)
    .map(item => String(item.id || "").trim())
    .filter(id => /^[0-9]{17,20}$/.test(id)))];
}

export function isBixieDeveloper(userId) {
  const id = String(userId || "").trim();
  return Boolean(id && getBixieDeveloperIds().includes(id));
}
