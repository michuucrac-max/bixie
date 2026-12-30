import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

import {
    handleBixieWebControlPrefix,
    resolveBixieWebControlAction
} from "../controllers/webControls.js";

test("Bixie Web prefix controls resolve to their independent website actions", () => {
    assert.equal(resolveBixieWebControlAction("iniciar"), "start");
    assert.equal(resolveBixieWebControlAction("ejecutar"), "start");
    assert.equal(resolveBixieWebControlAction("start"), "start");
    assert.equal(resolveBixieWebControlAction("reload"), "reload");
    assert.equal(resolveBixieWebControlAction("recargar"), "reload");
    assert.equal(resolveBixieWebControlAction("apagar"), "stop");
    assert.equal(resolveBixieWebControlAction("shutdown"), "stop");
    assert.equal(resolveBixieWebControlAction("stop"), "stop");
    assert.equal(resolveBixieWebControlAction("about"), null);
    assert.equal(resolveBixieWebControlAction(""), null);
});

test("Bixie Web controls are reserved for verified Bixie developers", async () => {
    const replies = [];
    const message = {
        author: { id: "0" },
        reply: async content => {
            replies.push(content);
            return { edit: async () => {} };
        }
    };

    const handled = await handleBixieWebControlPrefix(message, "reload", ["web"]);

    assert.equal(handled, true);
    assert.equal(replies.length, 1);
    assert.match(replies[0], /verified Bixie developers/i);
});

test("Web control dispatch is selected before the Matator reload aliases", async () => {
    const source = await readFile(new URL("../index.js", import.meta.url), "utf8");
    const webTargetDispatch = source.indexOf('if (["web", "website"].includes(controlTarget))');
    const matatorDispatch = source.indexOf("if (await handleMatatorControlPrefix(message, commandName, args)) return;");

    assert.notEqual(webTargetDispatch, -1);
    assert.notEqual(matatorDispatch, -1);
    assert.ok(webTargetDispatch < matatorDispatch);
});

test("Disabling Bixie Web gates page requests but leaves health and API requests available", async () => {
    const source = await readFile(new URL("../index.js", import.meta.url), "utf8");
    const webGateStart = source.indexOf("if (isBixieWebEnabled()) return next();");
    const apiException = source.indexOf('req.path.startsWith("/api/") || ["/health", "/ready"].includes(req.path)');
    const portalMount = source.indexOf("mountWebPortal(app, client);");

    assert.notEqual(webGateStart, -1);
    assert.notEqual(apiException, -1);
    assert.notEqual(portalMount, -1);
    assert.ok(webGateStart < apiException);
    assert.ok(apiException < portalMount);
});
