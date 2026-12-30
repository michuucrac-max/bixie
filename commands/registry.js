// ─────────────────────────────────────────────────────────────
// MOLLY · CATÁLOGO DE COMANDOS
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
if (manifest.schemaVersion !== 1 || !Array.isArray(manifest.sections)) {
  throw new Error("[MOLLY][COMMANDS] commands/manifest.json no tiene un esquema compatible.");
}

export const COMMAND_SECTIONS = manifest.sections.map(entry => {
  const filePath = path.join(COMMANDS_DIR, "sections", entry.file);
  if (!fs.existsSync(filePath)) {
    throw new Error("[MOLLY][COMMANDS] Falta el archivo de sección: " + entry.file);
  }
  const section = readJson(filePath);
  if (section.schemaVersion !== 1 || section.id !== entry.id) {
    throw new Error("[MOLLY][COMMANDS] La sección " + entry.id + " no coincide con su manifiesto.");
  }
  if (!section.commands || !Array.isArray(section.commands.dashboardRoutes) ||
      !Array.isArray(section.commands.standalone) || !Array.isArray(section.commands.personalModules) ||
      !Array.isArray(section.controllers)) {
    throw new Error("[MOLLY][COMMANDS] Estructura incompleta en " + entry.file);
  }
  for (const controller of section.controllers) {
    const controllerPath = path.resolve(PROJECT_ROOT, controller);
    if (!controllerPath.startsWith(PROJECT_ROOT + path.sep) || !fs.existsSync(controllerPath)) {
      throw new Error("[MOLLY][COMMANDS] Controlador no encontrado para " + entry.id + ": " + controller);
    }
  }
  return Object.freeze(section);
});

function makeUniqueSet(values, label) {
  const clean = values.map(value => String(value || "").trim().toLowerCase());
  if (clean.some(value => !value)) throw new Error("[MOLLY][COMMANDS] Hay un nombre vacío en " + label + ".");
  const duplicates = clean.filter((value,index) => clean.indexOf(value) !== index);
  if (duplicates.length) throw new Error("[MOLLY][COMMANDS] Nombres duplicados en " + label + ": " + [...new Set(duplicates)].join(", "));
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

export const PERSONAL_COMMAND_MODULES = [
  ...new Set(COMMAND_SECTIONS.flatMap(section => section.commands.personalModules))
];

export const BASE_SLASH_COMMANDS = readJson(path.join(COMMANDS_DIR, "base-commands.json"));

function replaceNamesInSet(target, values, label) {
  const next = makeUniqueSet(values, label);
  target.clear();
  for (const value of next) target.add(value);
}

export function applyExternalCommandCatalog(catalog) {
  if (!catalog || catalog.schemaVersion !== 1 ||
      !Array.isArray(catalog.sections) ||
      !Array.isArray(catalog.dashboardRoutes) ||
      !Array.isArray(catalog.standalone) ||
      !Array.isArray(catalog.personalModules) ||
      !Array.isArray(catalog.baseCommands)) {
    throw new Error("[BIXIE][COMMANDS] External catalog has an unsupported structure.");
  }

  const sectionIds = makeUniqueSet(catalog.sections.map(section => section?.id), "external section ids");
  const nextSections = catalog.sections.map((section, index) => {
    if (!section || section.schemaVersion !== 1 ||
        !section.title || !section.description ||
        !section.commands ||
        !Array.isArray(section.commands.dashboardRoutes) ||
        !Array.isArray(section.commands.standalone) ||
        !Array.isArray(section.commands.personalModules) ||
        !Array.isArray(section.controllers)) {
      throw new Error("[BIXIE][COMMANDS] Invalid external section: " + String(section?.id));
    }

    const sectionRoot = path.resolve(PROJECT_ROOT);
    for (const controller of section.controllers) {
      if (typeof controller !== "string" || !controller.trim()) {
        throw new Error("[BIXIE][COMMANDS] Invalid controller name in " + sectionIds[index]);
      }
      const controllerPath = path.resolve(sectionRoot, controller);
      if (!controllerPath.startsWith(sectionRoot + path.sep) || !fs.existsSync(controllerPath)) {
        throw new Error("[BIXIE][COMMANDS] Controller not found for " + sectionIds[index] + ": " + controller);
      }
    }
    makeUniqueSet(section.commands.dashboardRoutes, sectionIds[index] + ".dashboardRoutes");
    makeUniqueSet(section.commands.standalone, sectionIds[index] + ".standalone");
    return Object.freeze(structuredClone(section));
  });

  const baseNames = makeUniqueSet(catalog.baseCommands.map(command => command?.name), "base command names");
  for (const command of catalog.baseCommands) {
    if (!command || typeof command.description !== "string" ||
        !command.description.trim() || command.description.length > 100) {
      throw new Error("[BIXIE][COMMANDS] Invalid base Slash definition: " + String(command?.name));
    }
  }

  const nextPersonalModules = [...new Set(catalog.personalModules.map(value => String(value || "").trim()).filter(Boolean))];
  const nextDashboard = makeUniqueSet(catalog.dashboardRoutes, "dashboardRoutes");
  const nextStandalone = makeUniqueSet(catalog.standalone, "standalone");

  COMMAND_SECTIONS.splice(0, COMMAND_SECTIONS.length, ...nextSections);
  DASHBOARD_ROUTED_COMMANDS.clear();
  for (const name of nextDashboard) DASHBOARD_ROUTED_COMMANDS.add(name);
  CORE_STANDALONE_COMMAND_NAMES.clear();
  for (const name of nextStandalone) CORE_STANDALONE_COMMAND_NAMES.add(name);
  BASE_SLASH_COMMANDS.splice(0, BASE_SLASH_COMMANDS.length, ...structuredClone(catalog.baseCommands));
  PERSONAL_COMMAND_MODULES.splice(0, PERSONAL_COMMAND_MODULES.length, ...nextPersonalModules);

  return {
    version: String(catalog.version || "0.0.0"),
    sections: Array.isArray(catalog.sections) ? catalog.sections.length : 0,
    baseCommands: baseNames.size,
    standaloneCommands: nextStandalone.size,
    dashboardRoutes: nextDashboard.size
  };
}
