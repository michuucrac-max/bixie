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
        this.apiCalls = [];
        this.commandDefinitions = [];
        this.readyData = null;
        this.bot = { id: "bixie-test", name: "Bixie" };
        this.nextId = 1;
    }

    async start() {
        this.startCalls += 1;
        return { id: "bixie-test" };
    }

    async registerCommands(commands, options) {
        this.registerCalls.push({ commands, options });
        return { ok: true };
    }

    async request(path, options = {}) {
        const method = options.method || "GET";
        const body = options.body || {};
        this.apiCalls.push({ path, method, body });
        if (method === "GET" && /^apps\/.+\/commands$/.test(path)) return this.commandDefinitions;
        if (method === "DELETE" && path.includes("/commands/")) return { ok: true };
        if (method === "POST" && path.endsWith("/roles")) {
            const role = { id: "role-" + this.nextId++, name: body.name, permissions: body.permissions };
            const server = this.readyData?.servers?.[0];
            server?.roles?.push(role);
            return role;
        }
        if (method === "POST" && path.endsWith("/channels")) {
            const channel = { id: "channel-" + this.nextId++, name: body.name, kind: body.kind, parent_id: body.parent_id };
            const server = this.readyData?.servers?.[0];
            server?.channels?.push(channel);
            return channel;
        }
        if (method === "POST" && path.includes("/messages")) return { id: "message-" + this.nextId++ };
        return { ok: true };
    }
    async replyInteraction(id, token, payload) {
        this.replies.push({ id, token, payload });
        return { ok: true };
    }

    async editInteraction(id, token, payload) {
        this.replies.push({ id, token, payload, method: "PATCH" });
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

test("normal Bixie startup starts Matador without replacing commands immediately", async () => {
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

test("the Matador /ping command replies through its interaction token before catalog sync", async () => {
    const client = new FakeMatadorClient();
    const runtime = createMatadorRuntime({
        env: { MATADOR_TOKEN: "test-token" },
        logger: createLogger(),
        clientFactory: () => client
    });

    client.emit("INTERACTION", {
        type: "chat",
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

test("full Discord catalog is translated and synchronized to Matador", async () => {
    const client = new FakeMatadorClient();
    const dispatched = [];
    const runtime = createMatadorRuntime({
        env: {
            MATADOR_TOKEN: "test-token",
            MATADOR_APP_ID: "matador-app-1",
            MATADOR_SERVER_ID: "130868429702823936",
            BIXIE_HOME_GUILD_ID: "official-guild",
            MATADOR_REGISTER_PING: "true"
        },
        logger: createLogger(),
        clientFactory: () => client,
        onInteraction: async (interaction, route) => dispatched.push({ interaction, route })
    });

    await runtime.start();
    assert.equal(client.registerCalls.length, 0, "startup must not replace the list with /ping only");

    const globalCommands = new Map([
        ["ping", { name: "ping", type: 1, description: "Comprueba Bixie.", options: [] }],
        ["mod", {
            name: "mod",
            type: 1,
            description: "Moderación.",
            options: [{
                type: 1,
                name: "warn",
                description: "Advierte.",
                options: [{ type: 6, name: "user", description: "Miembro", required: true }]
            }]
        }]
    ]);
    const officialGuildCommands = new Map([["official-admin", {
        name: "official-admin", type: 1, description: "Comando del servidor oficial.", options: []
    }]]);
    const discordClient = {
        application: { commands: { fetch: async () => globalCommands } },
        guilds: { cache: {
            get: id => id === "official-guild" ? { commands: { fetch: async () => officialGuildCommands } } : null,
            first: () => null
        } }
    };

    client.commandDefinitions = [
        { id: "old-global", name: "old", server_id: null },
        { id: "other-server-command", name: "foreign", server_id: "another-server" }
    ];
    const result = await runtime.registerDiscordCommands(discordClient);
    assert.equal(result.count, 3);
    assert.equal(result.clearedGlobalCommands, 1);
    assert.ok(client.apiCalls.some(call => call.method === "DELETE" && call.path.endsWith("/old-global")));
    assert.equal(client.apiCalls.some(call => call.method === "DELETE" && call.path.endsWith("/other-server-command")), false);
    assert.equal(result.serverId, "130868429702823936");
    assert.deepEqual(client.registerCalls[0].options, { appId: "matador-app-1", serverId: "130868429702823936" });
    assert.deepEqual(client.registerCalls[0].commands.map(command => command.name), ["ping", "mod-warn", "official-admin"]);

    const fakeInteraction = {
        type: "chat",
        name: "mod-warn",
        id: "interaction-456",
        token: "interaction-secret"
    };
    client.emit("INTERACTION", fakeInteraction);
    await new Promise(resolve => setImmediate(resolve));

    assert.equal(dispatched.length, 1);
    assert.equal(dispatched[0].route.commandName, "mod");
    assert.equal(dispatched[0].route.subcommand, "warn");
});

test("sync can be disabled explicitly", async () => {
    const client = new FakeMatadorClient();
    const runtime = createMatadorRuntime({
        env: { MATADOR_TOKEN: "test-token", MATADOR_SYNC_COMMANDS: "false" },
        logger: createLogger(),
        clientFactory: () => client
    });

    await runtime.start();
    const result = await runtime.registerDiscordCommands({
        application: { commands: { fetch: async () => new Map() } }
    });

    assert.equal(result.skipped, true);
    assert.equal(client.registerCalls.length, 0);
});

test("missing app ID blocks catalog synchronization but not Matador authentication", async () => {
    const client = new FakeMatadorClient();
    const runtime = createMatadorRuntime({
        env: { MATADOR_TOKEN: "test-token" },
        logger: createLogger(),
        clientFactory: () => client
    });

    await runtime.start();
    assert.equal(client.startCalls, 1);
    await assert.rejects(runtime.registerDiscordCommands({
        application: { commands: { fetch: async () => new Map() } }
    }), /Falta MATADOR_APP_ID/);
});

test("creates the Matador server structure once and mirrors only public official bot messages", async () => {
    const client = new FakeMatadorClient();
    const server = {
        id: "130868429702823936",
        name: "Bixie Matador",
        member_count: 42,
        roles: [],
        channels: []
    };
    client.readyData = { servers: [server] };
    const runtime = createMatadorRuntime({
        env: {
            MATADOR_TOKEN: "test-token",
            MATADOR_APP_ID: "matador-app-1",
            MATADOR_SERVER_ID: "130868429702823936",
            BIXIE_HOME_GUILD_ID: "official-guild"
        },
        logger: createLogger(),
        clientFactory: () => client
    });

    const first = await runtime.syncOfficialServerStructure();
    assert.ok(first.createdRoles > 0);
    assert.ok(first.createdCategories > 0);
    assert.ok(first.createdChannels > 0);
    assert.ok(first.skippedRestrictedChannels > 0);
    const initialRoleCount = server.roles.length;
    const initialChannelCount = server.channels.length;

    const second = await runtime.syncOfficialServerStructure();
    assert.equal(second.createdRoles, 0);
    assert.equal(second.createdCategories, 0);
    assert.equal(second.createdChannels, 0);
    assert.equal(server.roles.length, initialRoleCount);
    assert.equal(server.channels.length, initialChannelCount);

    const mirrored = await runtime.mirrorDiscordMessage({
        id: "discord-message-1",
        guild: { id: "official-guild" },
        author: { id: "discord-bot" },
        client: { user: { id: "discord-bot" } },
        channel: { name: "👋│bienvenida" },
        content: "🌷 Hola Matador"
    });
    assert.equal(mirrored, true);
    const sendCall = client.apiCalls.find(call => call.path.startsWith("channels/") && call.path.endsWith("/messages"));
    assert.ok(sendCall);
    assert.equal(sendCall.body.content, "Hola Matador");

    const memberMessage = await runtime.mirrorDiscordMessage({
        id: "discord-message-2",
        guild: { id: "official-guild" },
        author: { id: "regular-member" },
        client: { user: { id: "discord-bot" } },
        channel: { name: "👋│bienvenida" },
        content: "No se debe copiar"
    });
    const privateMessage = await runtime.mirrorDiscordMessage({
        id: "discord-message-3",
        guild: { id: "official-guild" },
        author: { id: "discord-bot" },
        client: { user: { id: "discord-bot" } },
        channel: { name: "💬│chat-del-equipo" },
        content: "No se debe copiar"
    });
    assert.equal(memberMessage, false);
    assert.equal(privateMessage, false);
    assert.equal(runtime.getStatus().members, 42);
    assert.equal(runtime.getStatus().mirroredMessages, 1);
});
