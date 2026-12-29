import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { MATADOR_COMMAND_AUTHORING_SOURCES } from "../platforms/matador/command-authoring-sources.js";
import { buildMatadorCommandCatalog } from "../platforms/matador/command-bridge.js";
import {
    MATADOR_DASHBOARD_ROUTED_COMMANDS,
    MATADOR_PERSONAL_COMMAND_MODULES,
    MATADOR_STANDALONE_COMMAND_NAMES
} from "../platforms/matador/command-registry.js";

const allowedRoots = new Set([
    ...MATADOR_STANDALONE_COMMAND_NAMES,
    ...MATADOR_DASHBOARD_ROUTED_COMMANDS,
    ...MATADOR_PERSONAL_COMMAND_MODULES.filter(name => name === "tts" || name === "interactions")
]);
const filterRoots = collection => (collection || []).filter(item => {
    const source = item && typeof item.toJSON === "function" ? item.toJSON() : item;
    const root = String(source?.name || "").trim().toLowerCase();
    return root && allowedRoots.has(root);
});
const collections = [
    filterRoots(MATADOR_COMMAND_AUTHORING_SOURCES.features),
    filterRoots(MATADOR_COMMAND_AUTHORING_SOURCES.base),
    filterRoots(MATADOR_COMMAND_AUTHORING_SOURCES.auxiliary)
].filter(collection => collection.length);

if (!collections.length) {
    throw new Error("[BIXIE][MATADOR][CATALOGUE] No allowed command definitions were found.");
}

const catalogue = buildMatadorCommandCatalog(collections, { maxCommands: 100 });
if (!catalogue.commands.length || catalogue.commands.length > 100) {
    throw new Error("[BIXIE][MATADOR][CATALOGUE] The generated catalogue must contain between 1 and 100 native commands.");
}
if (!catalogue.routes.has("ping")) {
    throw new Error("[BIXIE][MATADOR][CATALOGUE] The native health-check route is missing.");
}

const routes = [...catalogue.routes.entries()].map(([name, route]) => [
    name,
    {
        ...route,
        ...(route.overflowRoutes instanceof Map
            ? { overflowRoutes: [...route.overflowRoutes.entries()] }
            : {})
    }
]);
const snapshot = {
    schemaVersion: 1,
    platform: "matador",
    language: "es-CO",
    generatedBy: "scripts/build-matador-command-catalogue.mjs",
    counts: {
        nativeCommands: catalogue.commands.length,
        availableRoutes: catalogue.availableCount,
        directRoutes: catalogue.directCount,
        overflowRoutes: catalogue.overflowCount,
        duplicateDefinitions: catalogue.duplicateCount,
        unsupportedContextCommands: catalogue.unsupportedContextCount,
        overflowCommandName: catalogue.overflowCommandName
    },
    commands: catalogue.commands,
    routes
};

const here = path.dirname(fileURLToPath(import.meta.url));
const destination = path.resolve(here, "../platforms/matador/command-catalogue.json");
fs.writeFileSync(destination, JSON.stringify(snapshot, null, 2) + "\n", "utf8");
console.info("[BIXIE][MATADOR][CATALOGUE] Wrote " + catalogue.commands.length +
    " native commands covering " + catalogue.availableCount + " routes to " + destination);
process.exit(0);
