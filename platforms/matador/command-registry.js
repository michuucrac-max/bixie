import fs from "node:fs";
import { fileURLToPath } from "node:url";

const MANIFEST_PATH = fileURLToPath(new URL("./command-manifest.json", import.meta.url));
const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, "utf8"));

if (manifest.schemaVersion !== 1 || manifest.platform !== "matador" ||
    !Array.isArray(manifest.sections)) {
    throw new Error("[BIXIE][MATADOR][COMMANDS] The Matador command manifest is invalid.");
}

function makeNameSet(values, label) {
    const names = values.map(value => String(value ?? "").trim().toLowerCase());
    if (names.some(name => !name)) {
        throw new Error("[BIXIE][MATADOR][COMMANDS] Empty command name in " + label + ".");
    }
    const duplicates = names.filter((name, index) => names.indexOf(name) !== index);
    if (duplicates.length) {
        throw new Error("[BIXIE][MATADOR][COMMANDS] Duplicate command names in " + label + ": " +
            [...new Set(duplicates)].join(", "));
    }
    return new Set(names);
}

const sectionIds = manifest.sections.map(section => String(section?.id || "").trim());
if (sectionIds.some(id => !id) || new Set(sectionIds).size !== sectionIds.length) {
    throw new Error("[BIXIE][MATADOR][COMMANDS] Section IDs must be present and unique.");
}

for (const section of manifest.sections) {
    if (!Array.isArray(section.dashboardRoutes) || !Array.isArray(section.standalone) ||
        !Array.isArray(section.personalModules)) {
        throw new Error("[BIXIE][MATADOR][COMMANDS] Invalid command section: " + section.id);
    }
}

export const MATADOR_COMMAND_SECTIONS = Object.freeze(manifest.sections.map(section =>
    Object.freeze({
        ...section,
        dashboardRoutes: Object.freeze([...section.dashboardRoutes]),
        standalone: Object.freeze([...section.standalone]),
        personalModules: Object.freeze([...section.personalModules])
    })
));

export const MATADOR_DASHBOARD_ROUTED_COMMANDS = makeNameSet(
    MATADOR_COMMAND_SECTIONS.flatMap(section => section.dashboardRoutes),
    "dashboardRoutes"
);

export const MATADOR_STANDALONE_COMMAND_NAMES = makeNameSet(
    MATADOR_COMMAND_SECTIONS.flatMap(section => section.standalone),
    "standalone"
);

export const MATADOR_PERSONAL_COMMAND_MODULES = Object.freeze(
    [...new Set(MATADOR_COMMAND_SECTIONS.flatMap(section => section.personalModules))]
);

export const MATADOR_COMMAND_MANIFEST = Object.freeze({
    language: String(manifest.language || "en-GB"),
    title: String(manifest.title || "Bixie Matador command catalogue"),
    description: String(manifest.description || ""),
    sectionCount: MATADOR_COMMAND_SECTIONS.length,
    dashboardRouteCount: MATADOR_DASHBOARD_ROUTED_COMMANDS.size,
    standaloneCommandCount: MATADOR_STANDALONE_COMMAND_NAMES.size,
    personalModuleCount: MATADOR_PERSONAL_COMMAND_MODULES.length
});
