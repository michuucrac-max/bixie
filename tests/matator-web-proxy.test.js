import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import express from "express";
import { once } from "node:events";

import {
    createMatatorWebProxy,
    isMatatorWebHost
} from "../controllers/matatorWebProxy.js";

function listen(server) {
    server.listen(0, "127.0.0.1");
    return once(server, "listening").then(() => server.address().port);
}

async function closeServer(server) {
    const closed = new Promise(resolve => server.close(() => resolve()));
    server.closeAllConnections?.();
    await closed;
}

function request({ port, host, path = "/", method = "GET", headers = {}, body = null }) {
    return new Promise((resolve, reject) => {
        const outgoing = http.request({
            hostname: "127.0.0.1",
            port,
            path,
            method,
            headers: { host, ...headers }
        }, response => {
            const chunks = [];
            response.on("data", chunk => chunks.push(chunk));
            response.on("end", () => resolve({
                status: response.statusCode,
                headers: response.headers,
                body: Buffer.concat(chunks)
            }));
        });
        outgoing.once("error", reject);
        if (body) outgoing.write(body);
        outgoing.end();
    });
}

test("Matator hostname matching is exact and ignores port suffixes", () => {
    assert.equal(isMatatorWebHost("BIXIEMATATOR.GO.ALTARE.GLOBAL:443"), true);
    assert.equal(isMatatorWebHost("bixie.go.altare.global"), false);
    assert.equal(isMatatorWebHost("evil-bixiematator.go.altare.global"), false);
    assert.equal(isMatatorWebHost("bixiematator.go.altare.global.attacker.test"), false);
});

test("Matator subdomain returns a clear 503 while the child process is stopped", async () => {
    const app = express();
    app.use(createMatatorWebProxy({
        upstreamPort: 10001,
        isRunning: () => false
    }));
    app.use((_req, res) => res.status(204).end());
    const server = http.createServer(app);
    const port = await listen(server);
    try {
        const response = await request({ port, host: "bixiematator.go.altare.global", path: "/health" });
        assert.equal(response.status, 503);
        assert.match(response.body.toString("utf8"), /Matator está detenido/);
        assert.equal(response.headers["retry-after"], "30");
    } finally {
        await closeServer(server);
    }
});

test("Matator hostname is routed using trusted forwarded host when ingress rewrites Host", async () => {
    const app = express();
    app.set("trust proxy", 1);
    app.use(createMatatorWebProxy({
        publicHost: "matator.example.test",
        upstreamPort: 10001,
        isRunning: () => false
    }));
    app.use((_req, res) => res.status(204).end());
    const server = http.createServer(app);
    const port = await listen(server);
    try {
        const response = await request({
            port,
            host: "bixie.go.altare.global",
            headers: { "x-forwarded-host": "matator.example.test", "x-forwarded-proto": "https" }
        });
        assert.equal(response.status, 503);
    } finally {
        await closeServer(server);
    }
});

test("Matator proxy streams requests and preserves the public host and origin", async () => {
    let upstreamRequest = null;
    const upstreamServer = http.createServer((req, res) => {
        const chunks = [];
        req.on("data", chunk => chunks.push(chunk));
        req.on("end", () => {
            upstreamRequest = {
                host: req.headers.host,
                origin: req.headers.origin,
                forwardedHost: req.headers["x-forwarded-host"],
                path: req.url,
                body: Buffer.concat(chunks).toString("utf8")
            };
            res.writeHead(200, { "content-type": "application/json" });
            res.end(JSON.stringify(upstreamRequest));
        });
    });
    const upstreamPort = await listen(upstreamServer);
    const app = express();
    app.use(createMatatorWebProxy({
        publicHost: "matator.example.test",
        upstreamPort,
        isRunning: () => true
    }));
    const server = http.createServer(app);
    const port = await listen(server);
    const body = Buffer.from("matator-dashboard-request");
    try {
        const response = await request({
            port,
            host: "matator.example.test",
            path: "/api/servers/server-1/dashboard",
            method: "POST",
            headers: {
                origin: "https://matator.example.test",
                "content-type": "application/json",
                "content-length": String(body.length)
            },
            body
        });
        assert.equal(response.status, 200);
        const result = JSON.parse(response.body.toString("utf8"));
        assert.equal(result.host, "matator.example.test");
        assert.equal(result.origin, "https://matator.example.test");
        assert.equal(result.forwardedHost, "matator.example.test");
        assert.equal(result.path, "/api/servers/server-1/dashboard");
        assert.equal(result.body, body.toString("utf8"));
        assert.deepEqual(upstreamRequest, result);
    } finally {
        await Promise.all([closeServer(server), closeServer(upstreamServer)]);
    }
});

test("The main Bixie hostname does not get routed to Matator", async () => {
    const app = express();
    app.use(createMatatorWebProxy({ isRunning: () => true }));
    app.use((_req, res) => res.status(204).end());
    const server = http.createServer(app);
    const port = await listen(server);
    try {
        const response = await request({ port, host: "bixie.go.altare.global" });
        assert.equal(response.status, 204);
    } finally {
        await closeServer(server);
    }
});
