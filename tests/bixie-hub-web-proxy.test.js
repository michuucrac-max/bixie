import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import express from "express";
import os from "node:os";
import path from "node:path";
import { mkdtemp, writeFile, rm, mkdir } from "node:fs/promises";
import { once } from "node:events";
import { createBixieHubWebProxy, isBixieHubWebHost } from "../controllers/bixieHubWebProxy.js";

function listen(server) {
    server.listen(0, "127.0.0.1");
    return once(server, "listening").then(() => server.address().port);
}
async function close(server) {
    const done = new Promise(resolve => server.close(resolve));
    server.closeAllConnections?.();
    await done;
}
function request({ port, host, path: requestPath = "/", headers = {} }) {
    return new Promise((resolve, reject) => {
        const outgoing = http.request({
            hostname: "127.0.0.1",
            port,
            path: requestPath,
            headers: { host, ...headers }
        }, response => {
            const chunks = [];
            response.on("data", chunk => chunks.push(chunk));
            response.on("end", () => resolve({
                status: response.statusCode,
                headers: response.headers,
                body: Buffer.concat(chunks).toString("utf8")
            }));
        });
        outgoing.once("error", reject);
        outgoing.end();
    });
}
async function fixture() {
    const root = await mkdtemp(path.join(os.tmpdir(), "bixie-hub-test-"));
    await writeFile(path.join(root, "index.html"), "<!doctype html><title>Hub test</title>");
    await writeFile(path.join(root, "app.css"), "body{color:white}");
    return root;
}

test("Bixie Hub hostname matching is exact and ignores port suffixes", () => {
    assert.equal(isBixieHubWebHost("BIXIEHUB.GO.ALTARE.GLOBAL:443"), true);
    assert.equal(isBixieHubWebHost("bixie.go.altare.global"), false);
    assert.equal(isBixieHubWebHost("evil-bixiehub.go.altare.global"), false);
    assert.equal(isBixieHubWebHost("bixiehub.go.altare.global.attacker.test"), false);
});

test("Bixie Hub returns a clear 503 while its static repository is starting", async () => {
    const root = await fixture();
    const app = express();
    app.use(createBixieHubWebProxy({ publicHost: "hub.example.test", publicDirectory: root, isEnabled: () => false }));
    app.use((_req, res) => res.status(204).end());
    const server = http.createServer(app);
    const port = await listen(server);
    try {
        const response = await request({ port, host: "hub.example.test" });
        assert.equal(response.status, 503);
        assert.match(response.body, /Bixie Hub todavía se está iniciando/);
        assert.equal(response.headers["retry-after"], "30");
    } finally {
        await Promise.all([close(server), rm(root, { recursive: true, force: true })]);
    }
});

test("Bixie Hub serves its own index and static files with revalidation disabled", async () => {
    const root = await fixture();
    const app = express();
    app.use(createBixieHubWebProxy({ publicHost: "hub.example.test", publicDirectory: root, isEnabled: () => true }));
    app.use((_req, res) => res.status(204).end());
    const server = http.createServer(app);
    const port = await listen(server);
    try {
        const page = await request({ port, host: "hub.example.test" });
        assert.equal(page.status, 200);
        assert.match(page.body, /Hub test/);
        const asset = await request({ port, host: "hub.example.test", path: "/app.css" });
        assert.equal(asset.status, 200);
        assert.match(asset.headers["cache-control"], /no-store/);
        const missing = await request({ port, host: "hub.example.test", path: "/missing" });
        assert.equal(missing.status, 404);
    } finally {
        await Promise.all([close(server), rm(root, { recursive: true, force: true })]);
    }
});

test("Bixie Hub uses the trusted forwarded hostname when ingress rewrites Host", async () => {
    const root = await fixture();
    const app = express();
    app.set("trust proxy", 1);
    app.use(createBixieHubWebProxy({ publicHost: "hub.example.test", publicDirectory: root, isEnabled: () => true }));
    app.use((_req, res) => res.status(204).end());
    const server = http.createServer(app);
    const port = await listen(server);
    try {
        const response = await request({
            port,
            host: "internal.example.test",
            headers: { "x-forwarded-host": "hub.example.test", "x-forwarded-proto": "https" }
        });
        assert.equal(response.status, 200);
        assert.match(response.body, /Hub test/);
    } finally {
        await Promise.all([close(server), rm(root, { recursive: true, force: true })]);
    }
});
