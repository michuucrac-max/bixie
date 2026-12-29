// ─────────────────────────────────────────────────────────────
// BIXIE · CATÁLOGO DE COMANDOS
// Carga y valida las secciones JSON al iniciar el proceso.
// ─────────────────────────────────────────────────────────────

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const COMMANDS_DIR = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(COMMANDS_DIR, "..");

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

const manifest = readJson(path.join(COMMANDS_DIR, "manifest.json"));
if (manifest.schemaVersion !== 1 || manifest.platform !== "discord" || !Array.isArray(manifest.sections)) {
  throw new Error("[BIXIE][COMMANDS] commands/manifest.json does not use a supported schema.");
}

export const COMMAND_SECTIONS = Object.freeze(manifest.sections.map(entry => {
  const filePath = path.join(COMMANDS_DIR, "sections", entry.file);
  if (!fs.existsSync(filePath)) {
    throw new Error("[BIXIE][COMMANDS] Missing section file: " + entry.file);
  }
  const section = readJson(filePath);
  if (section.schemaVersion !== 1 || section.id !== entry.id) {
    throw new Error("[BIXIE][COMMANDS] La sección " + entry.id + " does not match its manifest.");
  }
  if (!section.commands || !Array.isArray(section.commands.dashboardRoutes) ||
      !Array.isArray(section.commands.standalone) || !Array.isArray(section.commands.personalModules) ||
      !Array.isArray(section.controllers)) {
    throw new Error("[BIXIE][COMMANDS] Incomplete section structure in " + entry.file);
  }
  for (const controller of section.controllers) {
    const controllerPath = path.resolve(PROJECT_ROOT, controller);
    if (!controllerPath.startsWith(PROJECT_ROOT + path.sep) || !fs.existsSync(controllerPath)) {
      throw new Error("[BIXIE][COMMANDS] Controller not found for " + entry.id + ": " + controller);
    }
  }
  return Object.freeze(section);
}));

function makeUniqueSet(values, label) {
  const clean = values.map(value => String(value || "").trim().toLowerCase());
  if (clean.some(value => !value)) throw new Error("[BIXIE][COMMANDS] Empty command name in " + label + ".");
  const duplicates = clean.filter((value,index) => clean.indexOf(value) !== index);
  if (duplicates.length) throw new Error("[BIXIE][COMMANDS] Duplicate command names in " + label + ": " + [...new Set(duplicates)].join(", "));
  return new Set(clean);
}

export const DASHBOARD_ROUTED_COMMANDS = makeUniqueSet(
  COMMAND_SECTIONS.flatMap(section => section.commands.dashboardRoutes),
  "dashboardRoutes"
);

export const CORE_STANDALONE_COMMAND_NAMES = makeUniqueSet(
  COMMAND_SECTIONS.flatMap(section => section.commands.standalone),
  "standalone"
);

export const PERSONAL_COMMAND_MODULES = Object.freeze(
  [...new Set(COMMAND_SECTIONS.flatMap(section => section.commands.personalModules))]
);
