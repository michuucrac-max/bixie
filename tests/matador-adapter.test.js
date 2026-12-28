import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
import { WebSocketServer } from "ws";
import { MatadorClient } from "../matadorAdapter.js";

test("requires a Matador bot token before making requests", async () => {
    const client = new MatadorClient({ token: "" });
    await assert.rejects(client.getBot(), /Falta MATADOR_TOKEN/);
});

test("GET /api/v1/bot uses the Bot authorization header", async t => {
    const originalFetch = globalThis.fetch;
    t.after(() => { globalThis.fetch = originalFetch; });

    let seen;
    globalThis.fetch = async (url, init) => {
        seen = { url: String(url), method: init.method, authorization: init.headers.Authorization };
        return new Response(JSON.stringify({ id: "bot-1", name: "Bixie" }), {
            status: 200,
            headers: { "Content-Type": "application/json" }
        });
    };

    const client = new MatadorClient({ token: "unit-test-token" });
    const bot = await client.getBot();

    assert.deepEqual(bot, { id: "bot-1", name: "Bixie" });
    assert.equal(seen.url, "https://matador.chat/api/v1/bot");
    assert.equal(seen.method, "GET");
    assert.equal(seen.authorization, "Bot unit-test-token");
});

test("registerCommands sends one complete list with PUT and optional server scope", async t => {
    const originalFetch = globalThis.fetch;
    t.after(() => { globalThis.fetch = originalFetch; });

    let seen;
    globalThis.fetch = async (url, init) => {
        seen = { url: String(url), method: init.method, body: JSON.parse(init.body) };
        return new Response(JSON.stringify({ ok: true }), { status: 200 });
    };

    const client = new MatadorClient({
        token: "unit-test-token",
        appId: "130655162413875200"
    });
    const commands = [{ name: "ping", about: "Comprueba Bixie", kind: "chat", options: [] }];

    const result = await client.registerCommands(commands, { serverId: "server-test" });

    assert.deepEqual(result, { ok: true });
    assert.equal(
        seen.url,
        "https://matador.chat/api/v1/apps/130655162413875200/commands?server=server-test"
    );
    assert.equal(seen.method, "PUT");
    assert.deepEqual(seen.body, commands);
});

test("registerCommands removes duplicate names and enforces the application limit", async t => {
    const originalFetch = globalThis.fetch;
    t.after(() => { globalThis.fetch = originalFetch; });

    let body;
    globalThis.fetch = async (_url, init) => {
        body = JSON.parse(init.body);
        return new Response(JSON.stringify({ ok: true }), { status: 200 });
    };

    const client = new MatadorClient({ token: "unit-test-token", appId: "app-1" });
    const result = await client.registerCommands([
        { name: "ping", kind: "chat", options: [] },
        { name: "ping", kind: "chat", options: [{ name: "duplicate" }] },
        { name: "help", kind: "chat", options: [] }
    ]);

    assert.deepEqual(result, { ok: true });
    assert.deepEqual(body.map(command => command.name), ["ping", "help"]);
    await assert.rejects(
        client.registerCommands(Array.from({ length: 101 }, (_, index) => ({ name: "cmd-" + index }))),
        /como máximo 100 comandos/
    );
});

test("interaction replies POST the response to the interaction token endpoint", async t => {
    const originalFetch = globalThis.fetch;
    t.after(() => { globalThis.fetch = originalFetch; });

    let seen;
    globalThis.fetch = async (url, init) => {
        seen = {
            url: String(url),
            method: init.method,
            authorization: init.headers.Authorization,
            body: JSON.parse(init.body)
        };
        return new Response(JSON.stringify({ ok: true }), { status: 200 });
    };

    const client = new MatadorClient({ token: "unit-test-token" });
    await client.replyInteraction("interaction-1", "interaction-token", { content: "Done" });

    assert.equal(
        seen.url,
        "https://matador.chat/api/v1/interactions/interaction-1/interaction-token"
    );
    assert.equal(seen.method, "POST");
    assert.equal(seen.authorization, "Bot unit-test-token");
    assert.deepEqual(seen.body, { content: "Done" });
});

test("retries Matador slow_down responses after one second", async t => {
    const originalFetch = globalThis.fetch;
    t.after(() => { globalThis.fetch = originalFetch; });

    let calls = 0;
    globalThis.fetch = async () => {
        calls += 1;
        if (calls === 1) {
            return new Response(JSON.stringify({ code: "slow_down", message: "Wait" }), { status: 429 });
        }
        return new Response(JSON.stringify({ ok: true }), { status: 200 });
    };

    const client = new MatadorClient({ token: "unit-test-token" });
    const result = await client.request("bot");

    assert.deepEqual(result, { ok: true });
    assert.equal(calls, 2);
});

test("connects to the Gateway with authorization and emits READY and MESSAGE_CREATE", async t => {
    const server = createServer((req, res) => {
        if (req.url !== "/api/v1/bot") {
            res.writeHead(404).end();
            return;
        }
        if (req.headers.authorization !== "Bot local-test-token") {
            res.writeHead(401).end(JSON.stringify({ code: "unauthorized" }));
            return;
        }
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ id: "bixie-local" }));
    });

    const gateway = new WebSocketServer({ noServer: true });
    server.on("upgrade", (req, socket, head) => {
        if (
            req.url !== "/api/v1/gateway" ||
            req.headers.authorization !== "Bot local-test-token"
        ) {
            socket.destroy();
            return;
        }
        gateway.handleUpgrade(req, socket, head, ws => gateway.emit("connection", ws, req));
    });

    gateway.on("connection", socket => {
        socket.send(JSON.stringify({ t: "READY", d: { bot: { id: "bixie-local" } } }));
        socket.send(JSON.stringify({
            t: "MESSAGE_CREATE",
            d: { id: "message-1", channel_id: "channel-1", content: "hola Bixie" }
        }));
    });

    await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
    let client = null;
    t.after(async () => {
        client?.stop();
        await new Promise(resolve => {
            gateway.close(() => server.close(resolve));
        });
    });

    const address = server.address();
    client = new MatadorClient({
        token: "local-test-token",
        baseUrl: `http://127.0.0.1:${address.port}`
    });

    const readyPromise = once(client, "ready");
    const messagePromise = once(client, "MESSAGE_CREATE");

    await client.start();
    const [ready] = await readyPromise;
    const [message] = await messagePromise;

    assert.deepEqual(ready, { bot: { id: "bixie-local" } });
    assert.equal(message.channel_id, "channel-1");
    assert.equal(message.content, "hola Bixie");
});

 
test("removes emoji from nested Matador API write payloads", async t => {
    const originalFetch = globalThis.fetch;
    t.after(() => { globalThis.fetch = originalFetch; });

    let seen;
    globalThis.fetch = async (url, init) => {
        seen = JSON.parse(init.body);
        return new Response(JSON.stringify({ ok: true }), { status: 200 });
    };

    const client = new MatadorClient({ token: "unit-test-token" });
    await client.request("channels/channel-1/messages", {
        method: "POST",
        body: {
            content: "🌷 Hello <:bixie:123456789012345678> :sparkles:",
            cards: [{ title: "💜 Bixie", fields: [{ name: "✅ Status", value: "Ready" }] }]
        }
    });

    assert.equal(seen.content, "Hello");
    assert.equal(seen.cards[0].title, "Bixie");
    assert.equal(seen.cards[0].fields[0].name, "Status");
});
