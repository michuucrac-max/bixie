import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:net";
import { spawnSync } from "node:child_process";
import { runtimeHttpServer, ensureRuntimeHttpListening, setRuntimeHttpHandler } from "../runtimeHttpServer.js";

async function reservePort() {
    const probe = createServer();
    await new Promise((resolve, reject) => {
        probe.once("error", reject);
        probe.listen(0, "127.0.0.1", resolve);
    });
    const port = probe.address().port;
    await new Promise((resolve, reject) => probe.close(error => error ? reject(error) : resolve()));
    return port;
}

function request(port, pathname) {
    return new Promise((resolve, reject) => {
        const req = (awaitImportHttp()).get({
            host: "127.0.0.1",
            port,
            path: pathname,
            agent: false
        }, response => {
            let body = "";
            response.setEncoding("utf8");
            response.on("data", chunk => { body += chunk; });
            response.on("end", () => resolve({ status: response.statusCode, body }));
        });
        req.on("error", reject);
    });
}

function awaitImportHttp() {
    // Keep the test dependency-free and use Node's built-in HTTP client.
    return requireHttp;
}

import * as requireHttp from "node:http";

test("early HTTP listener exposes liveness before Express is mounted", async () => {
    const server = await ensureRuntimeHttpListening(0, "127.0.0.1");
    const address = server.address();
    assert.ok(address && typeof address === "object");
    const port = address.port;

    try {
        const health = await request(port, "/health");
        assert.equal(health.status, 200);
        assert.deepEqual(JSON.parse(health.body), {
            name: "Bixie",
            status: "starting",
            phase: "loading-main-module",
            ready: false
        });

        const readiness = await request(port, "/ready");
        assert.equal(readiness.status, 503);
        assert.equal(JSON.parse(readiness.body).status, "starting");

        setRuntimeHttpHandler((_request, response) => {
            response.writeHead(200, { "content-type": "text/plain; charset=utf-8" });
            response.end("express-mounted");
        });
        const mounted = await request(port, "/health");
        assert.equal(mounted.status, 200);
        assert.equal(mounted.body, "express-mounted");
    } finally {
        server.closeAllConnections?.();
        await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    }
});

test("launcher binds the health port before evaluating the complete Bixie module graph", async () => {
    const port = await reservePort();
    const root = new URL("../", import.meta.url);
    const result = spawnSync(process.execPath, ["launcher.js"], {
        cwd: new URL(".", root),
        encoding: "utf8",
        timeout: 20_000,
        env: {
            ...process.env,
            TOKEN: "",
            PORT: String(port),
            SERVER_PORT: "",
            BIXIE_STORAGE_BACKEND: "discord",
            DATABASE_URL: ""
        }
    });

    const output = String(result.stdout || "") + String(result.stderr || "");
    assert.equal(result.error?.code, undefined, "launcher process must not time out");
    assert.equal(result.status, 1, "missing TOKEN should be the deliberate final failure in this smoke test");
    assert.match(output, /\[BIXIE\]\[BOOT\] Launcher iniciado/);
    assert.match(output, /\[BIXIE\]\[HTTP\] Receptor de salud disponible antes de cargar Bixie/);
    assert.match(output, /Falta la variable de entorno TOKEN/);
    assert.doesNotMatch(output, /ERR_MODULE_NOT_FOUND|SyntaxError|EADDRINUSE|No se pudo cargar index\.js/);
});
