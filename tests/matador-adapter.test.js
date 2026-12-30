import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
import { WebSocketServer } from "ws";
import { MatadorClient, normalizeMatadorGatewayPacket, normalizeMatadorReadySnapshot } from "../platforms/matador/adapter.js";
import { MATADOR_ATTACHMENT_FILES, toMatadorPayload } from "../matadorCommandBridge.js";

test("normalises Matador Gateway event envelopes without breaking the t/d form", () => {
    assert.deepEqual(normalizeMatadorGatewayPacket({
        t: "READY",
        d: { servers: [{ id: "server-a" }] }
    }), {
        type: "READY",
        data: { servers: [{ id: "server-a" }] }
    });
    assert.deepEqual(normalizeMatadorGatewayPacket({
        type: "READY",
        data: { servers: [{ id: "server-b" }] }
    }), {
        type: "READY",
        data: { servers: [{ id: "server-b" }] }
    });
    assert.deepEqual(normalizeMatadorGatewayPacket({
        event: { type: "READY", data: { servers: [{ id: "server-c" }] } }
    }), {
        type: "READY",
        data: { servers: [{ id: "server-c" }] }
    });
    assert.deepEqual(normalizeMatadorGatewayPacket({
        type: "EVENT",
        data: {
            type: "READY",
            data: { servers: [{ id: "server-d" }] }
        }
    }), {
        type: "READY",
        data: { servers: [{ id: "server-d" }] }
    });
});

test("unwraps Matador READY data/result envelopes and guild collections", () => {
    assert.deepEqual(
        normalizeMatadorReadySnapshot({ data: { result: { guilds: { "server-a": { id: "server-a" } } } } }),
        { guilds: { "server-a": { id: "server-a" } }, servers: { "server-a": { id: "server-a" } } }
    );
    assert.deepEqual(
        normalizeMatadorReadySnapshot({ servers: [{ id: "server-b" }], bot: { id: "bixie" } }),
        { servers: [{ id: "server-b" }], bot: { id: "bixie" } }
    );
});

test("requires a Matador bot token before making requests", async () => {
    const client = new MatadorClient({ token: "" });
    await assert.rejects(client.getBot(), /MATADOR_TOKEN is missing/);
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

test("opens a native Matador DM with POST /dms and the users list", async t => {
    const originalFetch = globalThis.fetch;
    t.after(() => { globalThis.fetch = originalFetch; });
    let seen;
    globalThis.fetch = async (url, init) => {
        seen = { url: String(url), method: init.method, body: JSON.parse(init.body) };
        return new Response(JSON.stringify({ id: "dm-channel-9" }), { status: 200 });
    };
    const client = new MatadorClient({ token: "unit-test-token" });
    const result = await client.dms.open({ users: ["member-9"] });
    assert.deepEqual(result, { id: "dm-channel-9" });
    assert.equal(new URL(seen.url).pathname, "/api/v1/dms");
    assert.equal(seen.method, "POST");
    assert.deepEqual(seen.body, { users: ["member-9"] });
});

test("sends a Matador direct message through the opened conversation", async t => {
    const originalFetch = globalThis.fetch;
    t.after(() => { globalThis.fetch = originalFetch; });
    const calls = [];
    globalThis.fetch = async (url, init) => {
        calls.push({
            path: new URL(url).pathname,
            method: init.method,
            body: init.body ? JSON.parse(init.body) : null
        });
        return new Response(JSON.stringify({ id: calls.length === 1 ? "dm-channel-9" : "dm-message-1" }), {
            status: 200,
            headers: { "content-type": "application/json" }
        });
    };

    const client = new MatadorClient({ token: "unit-test-token" });
    const dm = await client.dms.open({ users: ["member-9", "member-9", ""] });
    const message = await client.dms.send(dm.id, { content: "Verification code: 123456" });

    assert.equal(message.id, "dm-message-1");
    assert.deepEqual(calls, [
        { path: "/api/v1/dms", method: "POST", body: { users: ["member-9"] } },
        { path: "/api/v1/channels/dm-channel-9/messages", method: "POST", body: { content: "Verification code: 123456" } }
    ]);
});

test("applies MEMBER_JOIN, MEMBER_UPDATE and MEMBER_LEAVE to the correct server snapshot", () => {
    const client = new MatadorClient({ token: "unit-test-token" });
    client.readyData = {
        servers: [{
            id: "server-a",
            members: [{ user: { id: "member-1", username: "Before" }, roles: ["role-1"] }]
        }]
    };
    const updates = [];
    client.on("memberCacheUpdate", update => updates.push(update));

    assert.equal(client.applyGatewayMemberEvent("MEMBER_JOIN", {
        server_id: "server-a",
        member: { user: { id: "member-2", username: "New member" }, roles: [] }
    }), true);
    assert.equal(client.applyGatewayMemberEvent("MEMBER_UPDATE", {
        server_id: "server-a",
        member: { user: { id: "member-1", username: "After" }, nickname: "Changed", roles: ["role-1"] }
    }), true);
    assert.equal(client.applyGatewayMemberEvent("MEMBER_LEAVE", {
        server_id: "server-a",
        user_id: "member-2"
    }), true);

    const server = client.readyData.servers[0];
    assert.deepEqual(server.members.map(member => member.user.id), ["member-1"]);
    assert.equal(server.members[0].user.username, "After");
    assert.equal(updates.length, 3);
    assert.equal(updates[0].action, "join");
    assert.equal(updates[1].action, "update");
    assert.equal(updates[1].before.user.username, "Before");
    assert.equal(updates[2].action, "leave");
    assert.equal(updates[2].before.user.username, "New member");
    assert.equal(client.applyGatewayMemberEvent("MEMBER_JOIN", {
        server_id: "server-b",
        member: { user: { id: "member-3" }, roles: [] }
    }), false, "events must not be applied to a different server");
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

test("keeps the per-server READY snapshot current after successful role and channel writes", async t => {
    const originalFetch = globalThis.fetch;
    t.after(() => { globalThis.fetch = originalFetch; });
    const calls = [];
    globalThis.fetch = async (url, init) => {
        const path = new URL(url).pathname;
        calls.push({ path, method: init.method });
        let response = { ok: true };
        if (init.method === "POST" && path.endsWith("/servers/server-a/roles")) {
            response = { id: "role-2", name: "New role", permissions: "0" };
        } else if (init.method === "PATCH" && path.endsWith("/servers/server-a/roles/role-1")) {
            response = { id: "role-1", name: "Renamed role" };
        } else if (init.method === "POST" && path.endsWith("/servers/server-a/channels")) {
            response = { id: "channel-2", name: "new-room", kind: "text" };
        } else if (init.method === "PATCH" && path.endsWith("/channels/channel-1")) {
            response = { id: "channel-1", name: "renamed-room", kind: "text" };
        }
        return new Response(JSON.stringify(response), { status: 200 });
    };

    const client = new MatadorClient({ token: "unit-test-token" });
    client.readyData = {
        servers: [
            {
                id: "server-a",
                role_count: 1,
                channel_count: 1,
                roles: [{ id: "role-1", name: "Old role", permissions: "0" }],
                channels: [{ id: "channel-1", name: "old-room", kind: "text" }]
            },
            {
                id: "server-b",
                role_count: 0,
                channel_count: 0,
                roles: [],
                channels: []
            }
        ]
    };

    await client.request("servers/server-a/roles", { method: "POST", body: { name: "New role" } });
    await client.request("servers/server-a/roles/role-1", { method: "PATCH", body: { name: "Renamed role" } });
    await client.request("servers/server-a/channels", { method: "POST", body: { name: "new-room", kind: "text" } });
    await client.request("channels/channel-1", { method: "PATCH", body: { name: "renamed-room" } });
    await client.request("servers/server-a/roles/role-2", { method: "DELETE" });
    await client.request("channels/channel-2", { method: "DELETE" });

    const [serverA, serverB] = client.readyData.servers;
    assert.deepEqual(serverA.roles.map(role => role.id), ["role-1"]);
    assert.equal(serverA.roles[0].name, "Renamed role");
    assert.equal(serverA.role_count, 1);
    assert.deepEqual(serverA.channels.map(channel => channel.id), ["channel-1"]);
    assert.equal(serverA.channels[0].name, "renamed-room");
    assert.equal(serverA.channel_count, 1);
    assert.deepEqual(serverB.roles, []);
    assert.deepEqual(serverB.channels, []);
    assert.deepEqual(calls.map(call => call.method), ["POST", "PATCH", "POST", "PATCH", "DELETE", "DELETE"]);
});

test("applies role and channel Gateway resource events to only their Matador server snapshot", async () => {
    const client = new MatadorClient({ token: "unit-test-token" });
    client.readyData = {
        servers: [
            {
                id: "server-a",
                role_count: 1,
                channel_count: 1,
                roles: [{ id: "role-1", name: "Staff" }],
                categories: [{ id: "category-1", name: "Main", kind: "category", channels: [
                    { id: "channel-nested", name: "before", kind: "text" }
                ] }],
                channels: [{ id: "channel-1", name: "general", kind: "text" }]
            },
            { id: "server-b", roles: [], channels: [] }
        ]
    };
    const updates = [];
    client.on("resourceCacheUpdate", update => updates.push(update));

    assert.equal(client.applyGatewayResourceEvent("SERVER_ROLE_CREATED", {
        server_id: "server-a",
        role: { id: "role-2", name: "Moderator", permissions: "0" }
    }), true);
    assert.equal(client.applyGatewayResourceEvent("ROLE_UPDATE", {
        server_id: "server-a",
        role: { id: "role-1", name: "Administrators" }
    }), true);
    assert.equal(client.applyGatewayResourceEvent("ROLE_DELETE", {
        server_id: "server-a",
        role_id: "role-2"
    }), true);
    assert.equal(client.applyGatewayResourceEvent("CHANNEL_CREATED", {
        server_id: "server-a",
        channel: { id: "channel-2", name: "new-room", kind: "text" }
    }), true);
    assert.equal(client.applyGatewayResourceEvent("CHANNEL_UPDATE", {
        server_id: "server-a",
        channel: { id: "channel-nested", name: "renamed-nested", kind: "text" }
    }), true);
    assert.equal(client.applyGatewayResourceEvent("CHANNEL_DELETE", {
        server_id: "server-a",
        channel_id: "channel-1"
    }), true);

    const [serverA, serverB] = client.readyData.servers;
    assert.deepEqual(serverA.roles.map(role => role.id), ["role-1"]);
    assert.equal(serverA.roles[0].name, "Administrators");
    assert.deepEqual(serverA.channels.map(channel => channel.id), ["channel-2"]);
    assert.equal(serverA.categories[0].channels[0].name, "renamed-nested");
    assert.deepEqual(serverB.roles, []);
    assert.deepEqual(serverB.channels, []);
    assert.equal(updates.length, 6);
    assert.ok(updates.every(update => update.serverId === "server-a"));
    assert.equal(client.applyGatewayResourceEvent("ROLE_CREATE", {
        role: { id: "role-unsafe", name: "No server specified" }
    }), false, "an event without a server ID must not pollute another server");
});

test("preserves existing Matador members when READY stores them in a Map or keyed object", () => {
    for (const initialMembers of [
        new Map([["member-old", { id: "member-old", user: { id: "member-old", username: "Existing" } }]]),
        { "member-old": { id: "member-old", user: { id: "member-old", username: "Existing" } } }
    ]) {
        const client = new MatadorClient({ token: "unit-test-token" });
        client.readyData = { servers: [{ id: "server-a", members: initialMembers }] };
        assert.equal(client.applyGatewayMemberEvent("MEMBER_JOIN", {
            server_id: "server-a",
            member: { id: "member-new", user: { id: "member-new", username: "New" } }
        }), true);
        assert.deepEqual(client.readyData.servers[0].members.map(member => member.user.id), ["member-old", "member-new"]);
    }
});

test("connects to the Gateway with authorization and emits READY and MESSAGE_CREATE", { timeout: 10000 }, async t => {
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
        socket.send(JSON.stringify({ t: "READY", d: {
            bot: { id: "bixie-local" },
            servers: [{ id: "server-1", roles: [], channels: [] }]
        } }));
        socket.send(JSON.stringify({
            t: "MESSAGE_CREATE",
            d: { id: "message-1", channel_id: "channel-1", content: "hola Bixie" }
        }));
        socket.send(JSON.stringify({
            t: "ROLE_CREATE",
            d: { server_id: "server-1", role: { id: "role-live", name: "Live role" } }
        }));
        socket.send(JSON.stringify({
            t: "CHANNEL_UPDATE",
            d: { server_id: "server-1", channel: { id: "channel-live", name: "live-room", kind: "text" } }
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
    const resourceUpdatesPromise = new Promise(resolve => {
        const updates = [];
        const onUpdate = update => {
            updates.push(update);
            if (updates.length === 2) {
                client.off("resourceCacheUpdate", onUpdate);
                resolve(updates);
            }
        };
        client.on("resourceCacheUpdate", onUpdate);
    });

    await client.start();
    const [ready] = await readyPromise;
    const [message] = await messagePromise;
    const resourceUpdates = await resourceUpdatesPromise;

    assert.equal(ready.bot.id, "bixie-local");
    assert.equal(message.channel_id, "channel-1");
    assert.equal(message.content, "hola Bixie");
    assert.deepEqual(resourceUpdates.map(update => update.kind), ["role", "channel"]);
    assert.equal(client.readyData.servers[0].roles[0].name, "Live role");
    assert.equal(client.readyData.servers[0].channels[0].name, "live-room");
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

test("native Matador form replies preserve the documented SDK payload", async t => {
    const originalFetch = globalThis.fetch;
    t.after(() => { globalThis.fetch = originalFetch; });

    let seen;
    globalThis.fetch = async (url, init) => {
        seen = {
            url: String(url),
            method: init.method,
            body: JSON.parse(init.body)
        };
        return new Response(JSON.stringify({ ok: true }), { status: 200 });
    };

    const client = new MatadorClient({ token: "unit-test-token" });
    await client.replyInteraction(
        "interaction-form-1",
        "interaction-token-1",
        {
            form: {
                id: "bixie-text-test-1",
                title: "Edit embed field",
                fields: [{ id: "text", label: "Value" }]
            }
        },
        { skipBixieTranslation: true }
    );

    assert.equal(seen.url, "https://matador.chat/api/v1/interactions/interaction-form-1/interaction-token-1");
    assert.equal(seen.method, "POST");
    assert.deepEqual(seen.body, {
        form: {
            id: "bixie-text-test-1",
            title: "Edit embed field",
            fields: [{ id: "text", label: "Value" }]
        }
    });
});
