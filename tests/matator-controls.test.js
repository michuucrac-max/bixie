import test from "node:test";
import assert from "node:assert/strict";

import {
    handleMatatorControlPrefix,
    resolveMatatorControlAction
} from "../controllers/matatorControls.js";

test("Matator prefix controls resolve to their independent process actions", () => {
    assert.equal(resolveMatatorControlAction("ejecutar"), "start");
    assert.equal(resolveMatatorControlAction("reload"), "reload");
    assert.equal(resolveMatatorControlAction("apagar"), "stop");
    assert.equal(resolveMatatorControlAction("shutdown"), "stop");
    assert.equal(resolveMatatorControlAction("stop"), "stop");
    assert.equal(resolveMatatorControlAction("about"), null);
    assert.equal(resolveMatatorControlAction(""), null);
});

test("Matator controls are reserved for verified Bixie developers", async () => {
    const replies = [];
    const message = {
        author: { id: "0" },
        reply: async content => {
            replies.push(content);
            return { edit: async () => {} };
        }
    };

    const handled = await handleMatatorControlPrefix(message, "reload", ["matator"]);

    assert.equal(handled, true);
    assert.equal(replies.length, 1);
    assert.match(replies[0], /verified Bixie developers/i);
});
