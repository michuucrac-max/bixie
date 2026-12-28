import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
import { WebSocketServer } from "ws";
import { MatadorClient } from "../matadorAdapter.js";
import { MATADOR_ATTACHMENT_FILES, toMatadorPayload } from "../matadorCommandBridge.js";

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
    assert.equal(Number.isFinite(client.lastLatencyMs), true);
    assert.equal(seen.url, "https://matador.chat/api/v1/bot");
    assert.equal(seen.method, "GET");
    assert.equal(seen.authorization, "Bot unit-test-token");
});

test("exposes native Matador member actions with the server ID supplied by each interaction", async t => {
    const originalFetch = globalThis.fetch;
    t.after(() => { globalThis.fetch = originalFetch; });
    const calls = [];
    globalThis.fetch = async (url, init) => {
        calls.push({ url: String(url), method: init.method, body: init.body });
        return new Response(JSON.stringify({ ok: true }), { status: 200 });
    };
    const client = new MatadorClient({ token: "unit-test-token" });
    await client.members.ban("server-7", "user-8", { reason: "rule violation" });
    await client.members.kick("server-7", "user-9");
    await client.members.unban("server-7", "user-10");
    await client.members.addRole("server-7", "user-11", "role-12");
    await client.members.removeRole("server-7", "user-13", "role-14");
    assert.deepEqual(calls.map(call => [new URL(call.url).pathname, call.method]), [
        ["/api/v1/servers/server-7/bans/user-8", "PUT"],
        ["/api/v1/servers/server-7/members/user-9", "DELETE"],
        ["/api/v1/servers/server-7/bans/user-10", "DELETE"],
        ["/api/v1/servers/server-7/members/user-11/roles/role-12", "PUT"],
        ["/api/v1/servers/server-7/members/user-13/roles/role-14", "DELETE"]
    ]);
    assert.deepEqual(JSON.parse(calls[0].body), { reason: "rule violation" });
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
    const commands = [{ name: "ping", about: "Comprueba Bixie", options: [] }];

    const result = await client.registerCommands(commands, { serverId: "server-test" });

    assert.deepEqual(result, { ok: true });
    assert.equal(
        seen.url,
        "https://matador.chat/api/v1/apps/130655162413875200/commands?server=server-test"
    );
    assert.equal(seen.method, "PUT");
    assert.deepEqual(seen.body, commands);
});

test("registerCommands rejects duplicate names and enforces Matador limits before replacing the catalogue", async t => {
    const originalFetch = globalThis.fetch;
    t.after(() => { globalThis.fetch = originalFetch; });

    let calls = 0;
    globalThis.fetch = async () => {
        calls += 1;
        return new Response(JSON.stringify({ ok: true }), { status: 200 });
    };

    const client = new MatadorClient({ token: "unit-test-token", appId: "app-1" });
    await assert.rejects(
        client.registerCommands([
            { name: "ping", options: [] },
            { name: "ping", options: [{ name: "duplicate" }] },
            { name: "help", options: [] }
        ]),
        /nombres de comandos duplicados: ping/
    );
    await assert.rejects(
        client.registerCommands(Array.from({ length: 101 }, (_, index) => ({ name: "cmd-" + index }))),
        /como máximo 100 comandos/
    );
    await assert.rejects(
        client.registerCommands([{ name: "x".repeat(33), options: [] }]),
        /excede 32 caracteres/
    );
    assert.equal(calls, 0, "invalid catalogs must not reach the full-list PUT endpoint");
});

test("uploads generated GIF attachments and replaces attachment URLs before sending", async t => {
    const originalFetch = globalThis.fetch;
    t.after(() => { globalThis.fetch = originalFetch; });

    const calls = [];
    globalThis.fetch = async (url, init) => {
        const route = new URL(String(url)).pathname;
        calls.push({ route, method: init.method, contentType: init.headers["Content-Type"], body: init.body });
        if (route === "/api/v1/media") {
            assert.equal(init.method, "POST");
            assert.equal(init.headers["Content-Type"], "image/gif");
            return new Response(JSON.stringify({ url: "https://cdn.matador.test/interaction.gif" }), { status: 200 });
        }
        return new Response(JSON.stringify({ id: "message-1" }), { status: 200 });
    };

    const client = new MatadorClient({ token: "unit-test-token" });
    const payload = toMatadorPayload({
        embeds: [{ title: "Hug", image: { url: "attachment://molly-interaction.gif" } }],
        files: [{
            name: "molly-interaction.gif",
            contentType: "image/gif",
            attachment: Buffer.from("GIF89a")
        }]
    });
    assert.ok(payload[MATADOR_ATTACHMENT_FILES]);

    await client.request("channels/channel-1/messages", { method: "POST", body: payload });

    assert.deepEqual(calls.map(call => call.route), ["/api/v1/media", "/api/v1/channels/channel-1/messages"]);
    const sent = JSON.parse(calls[1].body);
    assert.equal(sent.cards[0].image, "https://cdn.matador.test/interaction.gif");
});

test("emoji sanitization preserves component IDs and option values containing colon segments", async t => {
    const originalFetch = globalThis.fetch;
    t.after(() => { globalThis.fetch = originalFetch; });

    let body;
    globalThis.fetch = async (_url, init) => {
        body = JSON.parse(init.body);
        return new Response(JSON.stringify({ ok: true }), { status: 200 });
    };

    const client = new MatadorClient({ token: "unit-test-token" });
    await client.replyInteraction("interaction-1", "interaction-token", {
        content: "✨ Seguridad",
        menus: [{
            id: "molly_dash_security_subtarget:captcha:default",
            hint: "🌷 Selecciona una opción",
            choices: [{
                value: "captcha:default:verification_roles",
                label: "✅ Roles de verificación"
            }]
        }],
        buttons: [{
            id: "molly_embed_page:123456789012345678:next:0",
            label: "\u2060➡️Siguiente"
        }]
    });

    assert.equal(body.content, "Seguridad");
    assert.equal(body.menus[0].id, "molly_dash_security_subtarget:captcha:default");
    assert.equal(body.menus[0].choices[0].value, "captcha:default:verification_roles");
    assert.equal(body.menus[0].hint, "Selecciona una opción");
    assert.equal(body.menus[0].choices[0].label, "Roles de verificación");
    assert.equal(body.buttons[0].id, "molly_embed_page:123456789012345678:next:0");
    assert.equal(body.buttons[0].label, "\u2060Siguiente");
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
