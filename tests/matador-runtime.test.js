import test from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { createMatadorRuntime } from "../matadorRuntime.js";

class FakeMatadorClient extends EventEmitter {
    constructor() {
        super();
        this.startCalls = 0;
        this.stopCalls = 0;
        this.registerCalls = [];
        this.replies = [];
    }

    async start() {
        this.startCalls += 1;
        return { id: "bixie-test" };
    }

    async registerCommands(commands, options) {
        this.registerCalls.push({ commands, options });
        return { ok: true };
    }

    async replyInteraction(id, token, payload) {
        this.replies.push({ id, token, payload });
        return { ok: true };
    }

    stop() {
        this.stopCalls += 1;
    }
}

function createLogger() {
    const entries = [];
    return {
        entries,
        info(...args) { entries.push(["info", ...args]); },
        warn(...args) { entries.push(["warn", ...args]); },
        error(...args) { entries.push(["error", ...args]); }
    };
}

test("Matador stays disabled when MATADOR_TOKEN is not configured", () => {
    assert.equal(createMatadorRuntime({ env: {} }), null);
});

test("normal Bixie startup starts Matador without replacing existing commands", async () => {
    const client = new FakeMatadorClient();
    const logger = createLogger();
    const runtime = createMatadorRuntime({
        env: { MATADOR_TOKEN: "test-token" },
        logger,
        clientFactory: () => client
    });

    await runtime.start();

    assert.equal(client.startCalls, 1);
    assert.deepEqual(client.registerCalls, []);
    assert.ok(logger.entries.some(entry => entry.join(" ").includes("Autenticación HTTP correcta")));

    runtime.stop();
    assert.equal(client.stopCalls, 1);
});

test("the Matador /ping command replies through its interaction token", async () => {
    const client = new FakeMatadorClient();
    const runtime = createMatadorRuntime({
        env: { MATADOR_TOKEN: "test-token" },
        logger: createLogger(),
        clientFactory: () => client
    });

    client.emit("INTERACTION", {
        name: "ping",
        id: "interaction-123",
        token: "interaction-secret"
    });
    await new Promise(resolve => setImmediate(resolve));

    assert.equal(client.replies.length, 1);
    assert.deepEqual(client.replies[0], {
        id: "interaction-123",
        token: "interaction-secret",
        payload: { content: "🌷 ¡Pong! Bixie está conectada correctamente a Matador." }
    });
});

test("test command registration is opt-in and replaces commands only when explicitly enabled", async () => {
    const client = new FakeMatadorClient();
    const runtime = createMatadorRuntime({
        env: {
            MATADOR_TOKEN: "test-token",
            MATADOR_APP_ID: "matador-app-1",
            MATADOR_REGISTER_PING: "true"
        },
        logger: createLogger(),
        clientFactory: () => client
    });

    await runtime.start();

    assert.equal(client.registerCalls.length, 1);
    assert.deepEqual(client.registerCalls[0].options, { appId: "matador-app-1" });
    assert.deepEqual(client.registerCalls[0].commands, [{
        name: "ping",
        about: "Comprueba si Bixie está conectada a Matador.",
        kind: "chat",
        options: []
    }]);
});

test("missing app ID prevents test registration without stopping the Discord process", async () => {
    const client = new FakeMatadorClient();
    const runtime = createMatadorRuntime({
        env: {
            MATADOR_TOKEN: "test-token",
            MATADOR_REGISTER_PING: "true"
        },
        logger: createLogger(),
        clientFactory: () => client
    });

    await assert.rejects(runtime.start(), /requiere MATADOR_APP_ID/);
    assert.equal(client.startCalls, 0);
});
