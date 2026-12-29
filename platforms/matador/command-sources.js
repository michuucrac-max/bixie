import fs from "node:fs";
import { fileURLToPath } from "node:url";

const SNAPSHOT_PATH = fileURLToPath(new URL("./command-catalogue.json", import.meta.url));
const snapshot = JSON.parse(fs.readFileSync(SNAPSHOT_PATH, "utf8"));

if (snapshot?.schemaVersion !== 1 ||
    snapshot?.platform !== "matador" ||
    snapshot?.language !== "es-CO" ||
    !Array.isArray(snapshot.commands) ||
    !Array.isArray(snapshot.routes) ||
    !snapshot.counts || typeof snapshot.counts !== "object") {
    throw new Error("[BIXIE][MATADOR][COMMANDS] The generated native command snapshot is missing or invalid.");
}

if (snapshot.commands.length < 1 || snapshot.commands.length > 100) {
    throw new Error("[BIXIE][MATADOR][COMMANDS] The native catalogue must contain between 1 and 100 commands.");
}

const commandNames = snapshot.commands.map(command => String(command?.name || "").trim().toLowerCase());
if (commandNames.some(name => !name || name.length > 32) ||
    new Set(commandNames).size !== commandNames.length) {
    throw new Error("[BIXIE][MATADOR][COMMANDS] Native command names must be unique and no longer than 32 characters.");
}

const routeNames = snapshot.routes.map(entry => String(entry?.[0] || "").trim().toLowerCase());
if (snapshot.routes.some(entry => !Array.isArray(entry) || entry.length !== 2 || !entry[1] || typeof entry[1] !== "object") ||
    routeNames.some(name => !name) || new Set(routeNames).size !== routeNames.length) {
    throw new Error("[BIXIE][MATADOR][COMMANDS] Native route entries must have unique names and valid definitions.");
}

const overflowEntry = snapshot.routes.find(entry => String(entry?.[0] || "") === String(snapshot.counts.overflowCommandName || ""));
const overflowRouteCount = Array.isArray(overflowEntry?.[1]?.overflowRoutes)
    ? overflowEntry[1].overflowRoutes.length
    : 0;
const calculatedAvailableRoutes = snapshot.routes.length - (overflowEntry ? 1 : 0) + overflowRouteCount;

if (Number(snapshot.counts.nativeCommands) !== snapshot.commands.length ||
    snapshot.routes.length !== snapshot.commands.length ||
    Number(snapshot.counts.availableRoutes) !== calculatedAvailableRoutes ||
    Number(snapshot.counts.directRoutes) !== snapshot.routes.length - (overflowEntry ? 1 : 0) ||
    Number(snapshot.counts.overflowRoutes) !== overflowRouteCount) {
    throw new Error("[BIXIE][MATADOR][COMMANDS] Snapshot counts do not match its native commands and expanded routes.");
}

function freezeTree(value) {
    if (!value || typeof value !== "object" || Object.isFrozen(value)) return value;
    for (const child of Object.values(value)) freezeTree(child);
    return Object.freeze(value);
}

// This module is the production Matador command source. It reads only the
// generated Matador-native snapshot; Discord builders and feature command
// definitions are consumed by the build-time exporter, never by this runtime.
export const MATADOR_COMMAND_SOURCES = freezeTree({
    commands: snapshot.commands,
    routes: snapshot.routes,
    counts: snapshot.counts,
    language: snapshot.language
});
