import fs from "node:fs";
import { fileURLToPath } from "node:url";
import {
    MATADOR_DASHBOARD_ROUTED_COMMANDS,
    MATADOR_PERSONAL_COMMAND_MODULES,
    MATADOR_STANDALONE_COMMAND_NAMES
} from "./command-registry.js";

const CATALOGUE_PATH = fileURLToPath(new URL("./command-catalogue.json", import.meta.url));
const catalogue = JSON.parse(fs.readFileSync(CATALOGUE_PATH, "utf8"));

if (catalogue?.schemaVersion !== 1 ||
    catalogue?.platform !== "matador" ||
    catalogue?.language !== "es-CO" ||
    !Array.isArray(catalogue.commands) ||
    !Array.isArray(catalogue.routes) ||
    !catalogue.counts || typeof catalogue.counts !== "object") {
    throw new Error("[BIXIE][MATADOR][COMMANDS] The Matador-native command catalogue is missing or invalid.");
}

if (catalogue.commands.length < 1 || catalogue.commands.length > 100) {
    throw new Error("[BIXIE][MATADOR][COMMANDS] The Matador-native catalogue must contain between 1 and 100 commands.");
}

const commandNames = catalogue.commands.map(command => String(command?.name || "").trim().toLowerCase());
if (commandNames.some(name => !name || name.length > 32) ||
    new Set(commandNames).size !== commandNames.length) {
    throw new Error("[BIXIE][MATADOR][COMMANDS] Native command names must be unique and no longer than 32 characters.");
}

const routeNames = catalogue.routes.map(entry => String(entry?.[0] || "").trim().toLowerCase());
if (catalogue.routes.some(entry => !Array.isArray(entry) || entry.length !== 2 || !entry[1] || typeof entry[1] !== "object") ||
    routeNames.some(name => !name) || new Set(routeNames).size !== routeNames.length) {
    throw new Error("[BIXIE][MATADOR][COMMANDS] Native route entries must have unique names and valid definitions.");
}

const overflowEntry = catalogue.routes.find(entry =>
    String(entry?.[0] || "") === String(catalogue.counts.overflowCommandName || "")
);
const overflowRouteCount = Array.isArray(overflowEntry?.[1]?.overflowRoutes)
    ? overflowEntry[1].overflowRoutes.length
    : 0;
const calculatedAvailableRoutes = catalogue.routes.length - (overflowEntry ? 1 : 0) + overflowRouteCount;

if (Number(catalogue.counts.nativeCommands) !== catalogue.commands.length ||
    catalogue.routes.length !== catalogue.commands.length ||
    Number(catalogue.counts.availableRoutes) !== calculatedAvailableRoutes ||
    Number(catalogue.counts.directRoutes) !== catalogue.routes.length - (overflowEntry ? 1 : 0) ||
    Number(catalogue.counts.overflowRoutes) !== overflowRouteCount) {
    throw new Error("[BIXIE][MATADOR][COMMANDS] Catalogue counts do not match its native commands and expanded routes.");
}

// Matador's own allowlist is authoritative. A command root absent from its
// manifest cannot be published merely because shared feature logic supports it.
const allowedRoots = new Set([
    ...MATADOR_STANDALONE_COMMAND_NAMES,
    ...MATADOR_DASHBOARD_ROUTED_COMMANDS,
    ...MATADOR_PERSONAL_COMMAND_MODULES
]);
for (const [nativeName, route] of catalogue.routes) {
    if (route?.overflow === true) continue;
    const rootName = String(route?.commandName || "").trim().toLowerCase();
    if (!allowedRoots.has(rootName)) {
        throw new Error("[BIXIE][MATADOR][COMMANDS] Native route " + nativeName +
            " is not present in the Matador allowlist: " + rootName);
    }
}
if (overflowEntry) {
    for (const [overflowName, route] of overflowEntry[1].overflowRoutes || []) {
        const rootName = String(route?.commandName || "").trim().toLowerCase();
        if (!allowedRoots.has(rootName)) {
            throw new Error("[BIXIE][MATADOR][COMMANDS] Overflow route " + overflowName +
                " is not present in the Matador allowlist: " + rootName);
        }
    }
}

function freezeTree(value) {
    if (!value || typeof value !== "object" || Object.isFrozen(value)) return value;
    for (const child of Object.values(value)) freezeTree(child);
    return Object.freeze(value);
}

// This is Matador's production command source. Its definitions are maintained
// in the Matador-owned JSON catalogue, independently from Discord's registry.
export const MATADOR_COMMAND_SOURCES = freezeTree({
    commands: catalogue.commands,
    routes: catalogue.routes,
    counts: catalogue.counts,
    language: catalogue.language
});
