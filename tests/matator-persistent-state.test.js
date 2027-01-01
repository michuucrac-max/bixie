import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import {
    getMatatorStateHome,
    migrateMatatorState
} from "../matatorProcessManager.js";

async function withTemporaryDirectory(callback) {
    const root = await mkdtemp(path.join(os.tmpdir(), "bixie-matator-state-"));
    try {
        await callback(root);
    } finally {
        await rm(root, { recursive: true, force: true });
    }
}

test("Matator state home is separate from the temporary repository checkout", async () => {
    const previousRepoHome = process.env.MATATOR_HOME;
    const previousStateHome = process.env.BIXIE_MATATOR_STATE_HOME;
    try {
        await withTemporaryDirectory(async root => {
            const repositoryHome = path.join(root, "checkout");
            const persistentHome = path.join(root, "persistent");
            process.env.MATATOR_HOME = repositoryHome;
            process.env.BIXIE_MATATOR_STATE_HOME = persistentHome;

            assert.equal(getMatatorStateHome(), path.resolve(persistentHome));
            assert.notEqual(getMatatorStateHome(), path.resolve(repositoryHome));

            process.env.BIXIE_MATATOR_STATE_HOME = path.join(repositoryHome, ".state");
            assert.throws(
                () => getMatatorStateHome(),
                /separate from the Matator repository checkout/
            );
        });
    } finally {
        if (previousRepoHome === undefined) delete process.env.MATATOR_HOME;
        else process.env.MATATOR_HOME = previousRepoHome;
        if (previousStateHome === undefined) delete process.env.BIXIE_MATATOR_STATE_HOME;
        else process.env.BIXIE_MATATOR_STATE_HOME = previousStateHome;
    }
});

test("legacy Matator state is copied once without overwriting persistent files", async () => {
    await withTemporaryDirectory(async root => {
        const repositoryHome = path.join(root, "checkout");
        const stateHome = path.join(root, "persistent");
        const legacyState = path.join(repositoryHome, ".state");
        const persistentState = path.join(stateHome, ".state");

        await mkdir(legacyState, { recursive: true });
        await mkdir(persistentState, { recursive: true });
        await writeFile(
            path.join(legacyState, "security.json"),
            JSON.stringify({ servers: { old: { cases: [1] } } }),
            "utf8"
        );
        await writeFile(
            path.join(legacyState, "community.json"),
            JSON.stringify({ servers: { old: { welcome: "saved" } } }),
            "utf8"
        );
        await writeFile(
            path.join(persistentState, "security.json"),
            JSON.stringify({ servers: { current: { cases: [2] } } }),
            "utf8"
        );

        const migrated = await migrateMatatorState(repositoryHome, stateHome);
        assert.equal(migrated, true);
        assert.deepEqual(
            JSON.parse(await readFile(path.join(persistentState, "security.json"), "utf8")),
            { servers: { current: { cases: [2] } } },
            "newer persistent data must never be overwritten"
        );
        assert.deepEqual(
            JSON.parse(await readFile(path.join(persistentState, "community.json"), "utf8")),
            { servers: { old: { welcome: "saved" } } }
        );

        await writeFile(
            path.join(legacyState, "community.json"),
            JSON.stringify({ servers: { stale: { welcome: "stale" } } }),
            "utf8"
        );
        assert.equal(await migrateMatatorState(repositoryHome, stateHome), false);
        assert.deepEqual(
            JSON.parse(await readFile(path.join(persistentState, "community.json"), "utf8")),
            { servers: { old: { welcome: "saved" } } },
            "the one-time migration marker must prevent stale temporary data from returning"
        );
        assert.equal(
            JSON.parse(await readFile(path.join(legacyState, "community.json"), "utf8")).servers.stale.welcome,
            "stale",
            "the old copy remains intact for rollback"
        );
    });
});
