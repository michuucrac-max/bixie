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

test("Bixie and Bixie Web expose their actual Git revisions in health diagnostics", async () => {
    const [manager, index, launcher] = await Promise.all([
        readFile(new URL("bixieWebRepositoryManager.js", root), "utf8"),
        readFile(new URL("index.js", root), "utf8"),
        readFile(new URL("launcher.js", root), "utf8")
    ]);

    assert.ok(manager.includes('rev-parse", "--short=12", "HEAD"'));
    assert.ok(manager.includes('log", "-1", "--format=%cI"'));
    assert.ok(manager.includes('setRepositoryStatus("cached"'));
    assert.ok(manager.includes("Serving a verified cached website checkout because the update failed"));
    assert.ok(index.includes("webRepository: getBixieWebRepositoryStatus()"));
    assert.ok(index.includes('const BUILD_MARKER = String(process.env.BIXIE_BUILD_SHA || "unknown").slice(0, 12);'));
    assert.ok(index.includes("buildDate: BUILD_COMMIT_DATE"));
    assert.ok(!index.includes("bixie-discord-only-0.59.0-2026-12-29"));
    assert.ok(launcher.includes('spawnSync("git", ["log", "-1", "--format=%H%n%cI"]'));
    assert.ok(launcher.includes("BIXIE_BUILD_SHA"));
    assert.ok(launcher.includes("BIXIE_BUILD_COMMIT_DATE"));
    assert.ok(launcher.includes('spawnSync("git", ["log", "-1", "--format=%H%n%cI"]'));
    assert.ok(!launcher.includes("if (!process.env.BIXIE_BUILD_SHA || !process.env.BIXIE_BUILD_COMMIT_DATE)"));
    assert.ok(index.includes('path.extname(filePath).toLowerCase() === ".html"'));
});


test("Bixie exposes its current Discord avatar through a stable public favicon endpoint", async () => {
    const index = await readFile(new URL("index.js", root), "utf8");
    assert.ok(index.includes('app.get("/api/public-favicon"'));
    assert.ok(index.includes('client.user.displayAvatarURL({ extension: "png", size: 256 })'));
    assert.ok(index.includes("res.redirect(302, faviconUrl)"));
});
