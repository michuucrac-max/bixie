import test from "node:test";
import assert from "node:assert/strict";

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

test("Bixie Web controls require an explicit web target", async () => {
    const replies = [];
    const message = {
        author: { id: "0" },
        reply: async content => {
            replies.push(content);
            return { edit: async () => {} };
        }
    };

    const handled = await handleBixieWebControlPrefix(message, "iniciar", ["matator"]);

    assert.equal(handled, true);
    assert.equal(replies.length, 1);
    assert.match(replies[0], /b;iniciar web/i);
});
