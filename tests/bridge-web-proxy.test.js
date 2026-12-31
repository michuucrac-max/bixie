import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import express from "express";
import { once } from "node:events";

import {
    createBridgeWebProxy,
    isBridgeWebHost
} from "../controllers/bridgeWebProxy.js";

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

test("Bridge hostname matching is exact and accepts a normal host port suffix", () => {
    assert.equal(isBridgeWebHost("BIXIE-BRIDGE.GO.ALTARE.GLOBAL:443"), true);
    assert.equal(isBridgeWebHost("bixie.go.altare.global"), false);
    assert.equal(isBridgeWebHost("evil-bixie-bridge.go.altare.global"), false);
    assert.equal(isBridgeWebHost("bixie-bridge.go.altare.global.attacker.test"), false);
    assert.equal(isBridgeWebHost("bixie-bridge.go.altare.global", "bridge.example.test"), false);
});

test("Untrusted Forwarded headers cannot redirect main Bixie traffic to Bridge", async () => {
    const app = express();
    app.use(createBridgeWebProxy({
        publicHost: "bridge.example.test",
        upstreamPort: 12345,
        isRunning: () => false
    }));
    app.use((_req, res) => res.status(204).end());
    const server = http.createServer(app);
    const port = await listen(server);
    try {
        const response = await request({
            port,
            host: "bixie.go.altare.global",
            headers: { forwarded: 'for=192.0.2.60;host="bridge.example.test";proto=https' }
        });
        assert.equal(response.status, 204);
    } finally {
        await closeServer(server);
    }
});

test("Bridge hostname is routed using X-Forwarded-Host when the ingress rewrites Host", async () => {
    const app = express();
    app.set("trust proxy", 1);
    app.use(createBridgeWebProxy({
        publicHost: "bridge.example.test",
        upstreamPort: 12345,
        isRunning: () => false
    }));
    app.use((_req, res) => res.status(204).end());
    const server = http.createServer(app);
    const port = await listen(server);
    try {
        const response = await request({
            port,
            host: "bixie.go.altare.global",
            headers: { "x-forwarded-host": "bridge.example.test", "x-forwarded-proto": "https" },
            path: "/"
        });
        assert.equal(response.status, 503);
        assert.match(response.body.toString("utf8"), /b;iniciar bridge/);
    } finally {
        await closeServer(server);
    }
});

test("Bridge hostname is also recognized from the trusted standard Forwarded header", async () => {
    const app = express();
    app.set("trust proxy", 1);
    app.use(createBridgeWebProxy({
        publicHost: "bridge.example.test",
        upstreamPort: 12345,
        isRunning: () => false
    }));
    app.use((_req, res) => res.status(204).end());
    const server = http.createServer(app);
    const port = await listen(server);
    try {
        const response = await request({
            port,
            host: "bixie.go.altare.global",
            headers: { forwarded: 'for=192.0.2.60;host="bridge.example.test";proto=https' }
        });
        assert.equal(response.status, 503);
        assert.match(response.body.toString("utf8"), /b;iniciar bridge/);
    } finally {
        await closeServer(server);
    }
});

test("Bridge subdomain returns a clear 503 page while the child process is stopped", async () => {
    const app = express();
    app.use(createBridgeWebProxy({
        publicHost: "bridge.example.test",
        upstreamPort: 12345,
        isRunning: () => false
    }));
    app.use((_req, res) => res.status(204).end());
    const server = http.createServer(app);
    const port = await listen(server);
    try {
        const response = await request({ port, host: "bridge.example.test", path: "/healthz" });
        assert.equal(response.status, 503);
        assert.match(response.body.toString("utf8"), /b;iniciar bridge/);
        assert.equal(response.headers["retry-after"], "30");
    } finally {
        await closeServer(server);
    }
});

test("Bridge proxy streams uploads and preserves the public Host and Origin", async () => {
    let upstreamRequest = null;
    const upstreamServer = http.createServer((req, res) => {
        const chunks = [];
        req.on("data", chunk => chunks.push(chunk));
        req.on("end", () => {
            upstreamRequest = {
                host: req.headers.host,
                origin: req.headers.origin,
                forwardedHost: req.headers["x-forwarded-host"],
                forwardedProto: req.headers["x-forwarded-proto"],
                forwardedFor: req.headers["x-forwarded-for"],
                path: req.url,
                body: Buffer.concat(chunks).toString("utf8")
            };
            res.writeHead(200, { "content-type": "application/json" });
            res.end(JSON.stringify(upstreamRequest));
        });
    });
    const upstreamPort = await listen(upstreamServer);

    const app = express();
    app.use(createBridgeWebProxy({
        publicHost: "bridge.example.test",
        upstreamHost: "127.0.0.1",
        upstreamPort,
        isRunning: () => true
    }));
    const server = http.createServer(app);
    const port = await listen(server);
    const body = Buffer.from("multipart-form-body-with-zip-data");
    try {
        const response = await request({
            port,
            host: "bridge.example.test",
            path: "/api/projects?mode=upload",
            method: "POST",
            headers: {
                origin: "https://bridge.example.test",
                "content-type": "multipart/form-data; boundary=bixie-test",
                "content-length": String(body.length)
            },
            body
        });
        assert.equal(response.status, 200);
        const result = JSON.parse(response.body.toString("utf8"));
        assert.equal(result.host, "bridge.example.test");
        assert.equal(result.origin, "https://bridge.example.test");
        assert.equal(result.forwardedHost, "bridge.example.test");
        assert.equal(result.forwardedProto, "http");
        assert.equal(result.path, "/api/projects?mode=upload");
        assert.equal(result.body, body.toString("utf8"));
        assert.ok(result.forwardedFor);
        assert.deepEqual(upstreamRequest, result);
    } finally {
        await Promise.all([closeServer(server), closeServer(upstreamServer)]);
    }
});

test("Requests for the main Bixie hostname continue through the normal Express routes", async () => {
    const app = express();
    app.use(createBridgeWebProxy({
        publicHost: "bridge.example.test",
        upstreamPort: 12345,
        isRunning: () => true
    }));
    app.use((_req, res) => res.status(204).end());
    const server = http.createServer(app);
    const port = await listen(server);
    try {
        const response = await request({ port, host: "bixie.go.altare.global", path: "/" });
        assert.equal(response.status, 204);
    } finally {
        await closeServer(server);
    }
});
