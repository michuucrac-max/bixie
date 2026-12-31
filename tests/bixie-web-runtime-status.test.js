import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { getBixieWebRepositoryStatus } from "../bixieWebRepositoryManager.js";

const root = new URL("../", import.meta.url);

test("Bixie Web exposes a safe startup status without revealing local paths", () => {
    const status = getBixieWebRepositoryStatus();
    assert.deepEqual(status, {
        status: "not-started",
        enabled: false,
        revision: null,
        commitDate: null,
        lastError: null,
        updatedAt: null
    });
    assert.ok(!JSON.stringify(status).includes("BIXIE_WEB_HOME"));
    assert.ok(!JSON.stringify(status).includes("/tmp/"));
});

test("Bixie Web revision metadata comes from Git and is exposed through health endpoints", async () => {
    const [manager, index] = await Promise.all([
        readFile(new URL("bixieWebRepositoryManager.js", root), "utf8"),
        readFile(new URL("index.js", root), "utf8")
    ]);
    assert.match(manager, /rev-parse", "--short=12", "HEAD"/);
    assert.match(manager, /log", "-1", "--format=%cI"/);
    assert.match(manager, /setRepositoryStatus\("cached"/);
    assert.match(manager, /Serving a verified cached website checkout because the update failed/);
    assert.match(index, /webRepository: getBixieWebRepositoryStatus\(\)/);
    assert.match(index, /getBixieWebRepositoryStatus/);
});
