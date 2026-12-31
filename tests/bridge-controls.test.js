import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

import {
    handleBridgeControlPrefix,
    resolveBridgeControlAction
} from "../controllers/bridgeControls.js";

test("Bridge prefix controls resolve to start, stop and status actions", () => {
    assert.equal(resolveBridgeControlAction("iniciar"), "start");
    assert.equal(resolveBridgeControlAction("ejecutar"), "start");
    assert.equal(resolveBridgeControlAction("start"), "start");
    assert.equal(resolveBridgeControlAction("apagar"), "stop");
    assert.equal(resolveBridgeControlAction("shutdown"), "stop");
    assert.equal(resolveBridgeControlAction("stop"), "stop");
    assert.equal(resolveBridgeControlAction("estado"), "status");
    assert.equal(resolveBridgeControlAction("status"), "status");
    assert.equal(resolveBridgeControlAction("reload"), null);
    assert.equal(resolveBridgeControlAction(""), null);
});

test("Bridge process controls are reserved for verified Bixie developers", async () => {
    const replies = [];
    const message = {
        author: { id: "0" },
        reply: async content => {
            replies.push(content);
            return { edit: async () => {} };
        }
    };

    const handled = await handleBridgeControlPrefix(message, "iniciar", ["bridge"]);

    assert.equal(handled, true);
    assert.equal(replies.length, 1);
    assert.match(replies[0], /desarrolladores verificados/i);
});

test("Bridge control does not consume unrelated targets or commands", async () => {
    const message = {
        author: { id: "0" },
        reply: async () => ({ edit: async () => {} })
    };
    assert.equal(await handleBridgeControlPrefix(message, "about", ["bridge"]), false);
    assert.equal(await handleBridgeControlPrefix(message, "iniciar", ["matator"]), false);
    assert.equal(await handleBridgeControlPrefix(message, "iniciar", ["web"]), false);
});

test("Bridge is dispatched before Matator's shared start/stop aliases", async () => {
    const source = await readFile(new URL("../index.js", import.meta.url), "utf8");
    const bridgeDispatch = source.indexOf("if (await handleBridgeControlPrefix(message, commandName, args)) return;");
    const matatorDispatch = source.indexOf("if (await handleMatatorControlPrefix(message, commandName, args)) return;");
    assert.notEqual(bridgeDispatch, -1);
    assert.notEqual(matatorDispatch, -1);
    assert.ok(bridgeDispatch < matatorDispatch);
});

test("Bridge proxy is mounted before Bixie's website routes and child is stopped on host shutdown", async () => {
    const source = await readFile(new URL("../index.js", import.meta.url), "utf8");
    const proxyMount = source.indexOf("mountBridgeWebProxy(app);");
    const portalMount = source.indexOf("mountWebPortal(app, client);");
    const childStop = source.indexOf('runStep("Bixie Bridge", () => stopBridgeProcess({ shutdown: true }), 11_000)');
    const shutdownMarker = source.indexOf("async function gracefulShutdown(signal)");
    assert.notEqual(proxyMount, -1);
    assert.notEqual(portalMount, -1);
    assert.notEqual(childStop, -1);
    assert.ok(proxyMount < portalMount);
    assert.ok(shutdownMarker > -1);
    assert.ok(childStop < source.indexOf("const flushTasks = ["));
});
