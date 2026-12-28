import test from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { attachDiscordRestDiagnostics } from "../discordRestDiagnostics.js";

function makeLogger() {
    const entries = [];
    return {
        entries,
        info(...args) { entries.push(["info", ...args]); },
        warn(...args) { entries.push(["warn", ...args]); },
        error(...args) { entries.push(["error", ...args]); }
    };
}

test("routine shared-route 429 retries do not write repeated console warnings", () => {
    const rest = new EventEmitter();
    const logger = makeLogger();
    attachDiscordRestDiagnostics(rest, { logger });

    const message = [
        "Encountered unexpected 429 rate limit",
        "Global: false",
        "Method: PATCH",
        "Bucket: /channels/:id/messages/:id",
        "Retry After: 1050ms",
        "Sublimit: 1050ms",
        "Scope: shared"
    ].join("\n");

    for (let index = 0; index < 8; index++) rest.emit("restDebug", message);
    assert.equal(logger.entries.length, 0);
});

test("global Discord rate limits are logged at most once every 30 seconds", () => {
    const rest = new EventEmitter();
    const logger = makeLogger();
    let clock = 1_000;
    attachDiscordRestDiagnostics(rest, { logger, now: () => clock });

    const message = [
        "Encountered unexpected 429 rate limit",
        "Global: true",
        "Method: POST",
        "Bucket: /api/v1/example",
        "Retry After: 2000ms",
        "Sublimit: 0ms",
        "Scope: global"
    ].join("\n");

    rest.emit("restDebug", message);
    rest.emit("restDebug", message);
    assert.equal(logger.entries.filter(entry => entry[0] === "warn").length, 1);

    clock += 30_000;
    rest.emit("restDebug", message);
    assert.equal(logger.entries.filter(entry => entry[0] === "warn").length, 2);
});
