import test from "node:test";
import assert from "node:assert/strict";

import {
    formatGitbotInstallList,
    handleGitbotInstallPrefix,
    resolveGitbotInstallRequest,
    runGitbotInstallPlan
} from "../controllers/gitbotInstallControls.js";

test("Gitbot lists the complete supported install catalogue and the all command", () => {
    const list = formatGitbotInstallList();
    for (const item of ["Bixie Web", "Bixie Commands", "Bixie Bridge", "Matator"]) {
        assert.ok(list.includes(item), "Missing installer target: " + item);
    }
    for (const command of ["b;iniciar web", "b;iniciar commands", "b;iniciar bridge", "b;iniciar matator", "b;iniciar all", "b;gitbot list"]) {
        assert.ok(list.includes(command), "Missing installer command: " + command);
    }
});

test("Gitbot parses list, all and individual install requests without taking over other commands", () => {
    assert.deepEqual(resolveGitbotInstallRequest("gitbot", ["list"]), { action: "list" });
    assert.deepEqual(resolveGitbotInstallRequest("iniciar", ["all"]), { action: "install", target: "all" });
    assert.deepEqual(resolveGitbotInstallRequest("iniciar", ["todo"]), { action: "install", target: "all" });
    assert.deepEqual(resolveGitbotInstallRequest("ejecutar", ["bridge"]), { action: "install", target: "bridge" });
    assert.deepEqual(resolveGitbotInstallRequest("iniciar", ["matator"]), { action: "install", target: "matator" });
    assert.equal(resolveGitbotInstallRequest("reload", ["all"]), null);
    assert.equal(resolveGitbotInstallRequest("iniciar", ["unknown"]), null);
});

test("install all runs each independent service sequentially and applies the commands catalogue", async () => {
    const calls = [];
    const progress = [];
    let appliedCatalog = null;
    const services = {
        web: async () => { calls.push("web"); return { status: "already-running" }; },
        commands: async () => { calls.push("commands"); return { status: "started", catalog: { version: "test" } }; },
        bridge: async () => { calls.push("bridge"); return { status: "started" }; },
        matator: async () => { calls.push("matator"); return { status: "started" }; }
    };

    const result = await runGitbotInstallPlan({
        services,
        onProgress: async item => progress.push(item.name + ":" + item.phase),
        onCommandsCatalog: async catalog => { appliedCatalog = catalog; }
    });

    assert.deepEqual(calls, ["web", "commands", "bridge", "matator"]);
    assert.deepEqual(result.map(item => item.status), ["already-running", "started", "started", "started"]);
    assert.deepEqual(appliedCatalog, { version: "test" });
    assert.equal(progress.filter(item => item.endsWith(":starting")).length, 4);
    assert.equal(progress.filter(item => item.endsWith(":finished")).length, 4);
});

test("one failed installer does not prevent the remaining services from starting", async () => {
    const calls = [];
    const services = {
        web: async () => { calls.push("web"); return { status: "started" }; },
        commands: async () => { calls.push("commands"); throw new Error("worker failed"); },
        bridge: async () => { calls.push("bridge"); return { status: "started" }; },
        matator: async () => { calls.push("matator"); return { status: "started" }; }
    };
    const result = await runGitbotInstallPlan({ services });
    assert.deepEqual(calls, ["web", "commands", "bridge", "matator"]);
    assert.equal(result[1].status, "failed");
    assert.match(result[1].error, /worker failed/);
    assert.equal(result[3].status, "started");
});

test("a specific installer only runs its selected service", async () => {
    const calls = [];
    const services = Object.fromEntries(["web", "commands", "bridge", "matator"].map(name => [
        name,
        async () => { calls.push(name); return { status: "started" }; }
    ]));
    const result = await runGitbotInstallPlan({ target: "bridge", services });
    assert.deepEqual(calls, ["bridge"]);
    assert.equal(result.length, 1);
    assert.equal(result[0].name, "bridge");
});

test("Gitbot installer controls remain restricted to verified Bixie developers", async () => {
    const replies = [];
    const message = {
        author: { id: "0" },
        reply: async content => {
            replies.push(content);
            return { edit: async () => {} };
        }
    };
    const handled = await handleGitbotInstallPrefix(message, "gitbot", ["list"]);
    assert.equal(handled, true);
    assert.equal(replies.length, 1);
    assert.match(replies[0], /desarrolladores verificados/i);
});
