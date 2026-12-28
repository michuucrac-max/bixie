import test from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { ChannelType, PermissionFlagsBits } from "discord.js";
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
            const role = { id: "role-" + this.nextId++, ...body };
            const server = this.readyData?.servers?.[0];
            server?.roles?.push(role);
            return role;
        }
        if (method === "PATCH" && /\/roles\/[^/]+$/.test(path)) {
            const id = path.split("/").at(-1);
            const role = this.readyData?.servers?.[0]?.roles?.find(item => item.id === id);
            if (role) Object.assign(role, body);
            return role || { ok: true };
        }
        if (method === "POST" && path.endsWith("/channels")) {
            const channel = { id: "channel-" + this.nextId++, ...body, overwrites: [] };
            const server = this.readyData?.servers?.[0];
            server?.channels?.push(channel);
            return channel;
        }
        if (method === "PATCH" && /^channels\/[^/]+$/.test(path)) {
            const id = path.split("/").at(-1);
            const channel = this.readyData?.servers?.[0]?.channels?.find(item => item.id === id);
            if (channel) Object.assign(channel, body);
            return channel || { ok: true };
        }
        if (method === "PUT" && path.includes("/overwrites/")) {
            const parts = path.split("/");
            const channelId = parts[1];
            const channel = this.readyData?.servers?.[0]?.channels?.find(item => item.id === channelId);
            if (channel) channel.overwrites.push(body);
            return { ok: true };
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

test("all Bixie routes beyond Matador's native command cap remain searchable through /bixie-more", async () => {
    const client = new FakeMatadorClient();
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
    const commands = new Map(Array.from({ length: 110 }, (_, index) => {
        const name = "extra-" + String(index).padStart(3, "0");
        return [name, { name, type: 1, description: "Comando adicional " + index, options: [] }];
    }));
    const discordClient = {
        application: { commands: { fetch: async () => commands } },
        guilds: { cache: { get: () => ({ commands: { fetch: async () => new Map() } }) } }
    };

    const result = await runtime.registerDiscordCommands(discordClient);
    assert.equal(result.count, 100);
    assert.equal(result.covered, result.count + result.overflow - 1);
    assert.ok(result.overflow > 0);
    const router = client.registerCalls[0].commands.find(command => command.name === "bixie-more");
    assert.ok(router);
    assert.equal(router.options.find(option => option.name === "command").suggest, true);

    client.emit("INTERACTION", {
        kind: "suggest",
        name: "bixie-more",
        id: "suggestion-1",
        token: "suggestion-token",
        options: [{ name: "command", value: "extra-10", focused: true }]
    });
    await new Promise(resolve => setImmediate(resolve));

    assert.equal(client.replies.length, 1);
    assert.ok(client.replies[0].payload.choices.some(choice => choice.value.startsWith("extra-10")));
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

test("syncs current Discord roles, categories, channels and mapped role access without using the retired template", async () => {
    const client = new FakeMatadorClient();
    const server = {
        id: "130868429702823936",
        name: "Bixie Matador",
        member_count: 42,
        roles: [],
        channels: []
    };
    client.readyData = { servers: [server] };
    const env = {
        MATADOR_TOKEN: "test-token",
        MATADOR_APP_ID: "matador-app-1",
        MATADOR_SERVER_ID: "130868429702823936",
        BIXIE_HOME_GUILD_ID: "official-guild"
    };
    const runtime = createMatadorRuntime({
        env,
        logger: createLogger(),
        clientFactory: () => client
    });

    const sourceRoles = new Map([
        ["member-role", { id: "member-role", name: "Member", color: 0x335577, position: 1, hoist: false, mentionable: false, managed: false, permissions: { bitfield: 0n } }],
        ["staff-role", { id: "staff-role", name: "Staff", color: 0xAA55CC, position: 3, hoist: true, mentionable: false, managed: false, permissions: { bitfield: 0n } }]
    ]);
    const emptyOverwrites = { cache: new Map() };
    const privateOverwrites = { cache: new Map([
        ["everyone", { id: "official-guild", type: 0, allow: 0n, deny: PermissionFlagsBits.ViewChannel }],
        ["staff-role", { id: "staff-role", type: 0, allow: PermissionFlagsBits.ViewChannel | PermissionFlagsBits.SendMessages, deny: 0n }]
    ]) };
    const sourceChannels = new Map([
        ["public-category", { id: "public-category", name: "CURRENT COMMUNITY", type: ChannelType.GuildCategory, position: 0, permissionOverwrites: emptyOverwrites }],
        ["welcome", { id: "welcome", name: "welcome-now", type: ChannelType.GuildText, topic: "Current topic", parentId: "public-category", position: 1, permissionOverwrites: emptyOverwrites }],
        ["private-category", { id: "private-category", name: "CURRENT STAFF", type: ChannelType.GuildCategory, position: 2, permissionOverwrites: privateOverwrites }],
        ["staff-chat", { id: "staff-chat", name: "staff-only-now", type: ChannelType.GuildText, parentId: "private-category", position: 3, permissionOverwrites: emptyOverwrites }]
    ]);
    const guild = {
        id: "official-guild",
        name: "Bixie Official Live Server",
        roles: { cache: sourceRoles, fetch: async () => sourceRoles },
        channels: { cache: sourceChannels, fetch: async () => sourceChannels }
    };
    const discordClient = {
        guilds: {
            cache: { get: id => id === guild.id ? guild : null },
            fetch: async id => id === guild.id ? guild : null
        }
    };

    const first = await runtime.syncOfficialServerStructure(discordClient);
    assert.equal(first.sourceGuildName, "Bixie Official Live Server");
    assert.equal(first.sourceRoles, 2);
    assert.equal(first.createdRoles, 2);
    assert.equal(first.createdCategories, 1);
    assert.equal(first.createdChannels, 1);
    assert.ok(first.restrictedChannelsSkipped >= 2);
    assert.equal(first.permissionMapConfigured, false);
    assert.ok(server.roles.some(role => role.name === "Staff" && role.color === "#aa55cc" && role.hoist === true));
    assert.equal(server.channels.some(channel => channel.name === "CURRENT STAFF"), false, "private category is not exposed without Matador permission mapping");
    assert.equal(server.channels.some(channel => channel.name === "CURRENT COMMUNITY"), true);

    env.MATADOR_PERMISSION_MAP = JSON.stringify({ view_channel: "4", send_messages: "8" });
    const staffRole = server.roles.find(role => role.name === "Staff");
    // Matador must already have a private category with the everyone-view deny.
    // The synchronizer can then update its permissions and create child channels.
    server.channels.push({
        id: "private-category-existing",
        name: "CURRENT STAFF",
        kind: "category",
        position: 2,
        overwrites: [
            { target: server.id, member: false, allow: "0", deny: "4" },
            { target: staffRole.id, member: false, allow: "12", deny: "0" }
        ]
    });
    const second = await runtime.syncOfficialServerStructure(discordClient);
    assert.equal(second.createdCategories, 0);
    assert.ok(second.createdChannels >= 1);
    assert.ok(second.appliedRoleOverwrites >= 2);
    assert.equal(second.permissionMapConfigured, true);
    assert.ok(server.channels.some(channel => channel.name === "staff-only-now" && channel.parent_id === "private-category-existing"));
    const privateOverwriteWrites = client.apiCalls.filter(call =>
        call.method === "PUT" && call.path.startsWith("channels/private-category-existing/overwrites/")
    );
    assert.ok(privateOverwriteWrites.some(call => call.path.endsWith("/" + staffRole.id) && call.body.allow === "12"));

    const roleCount = server.roles.length;
    const channelCount = server.channels.length;
    const third = await runtime.syncOfficialServerStructure(discordClient);
    assert.equal(third.createdRoles, 0);
    assert.equal(third.createdCategories, 0);
    assert.equal(third.createdChannels, 0);
    assert.equal(server.roles.length, roleCount);
    assert.equal(server.channels.length, channelCount);

    const mirrored = await runtime.mirrorDiscordMessage({
        id: "discord-message-1",
        guild: { id: "official-guild" },
        author: { id: "discord-bot" },
        client: { user: { id: "discord-bot" } },
        channelId: "welcome",
        channel: { id: "welcome", name: "welcome-now" },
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
        channelId: "welcome",
        channel: { id: "welcome", name: "welcome-now" },
        content: "No se debe copiar"
    });
    const privateMessage = await runtime.mirrorDiscordMessage({
        id: "discord-message-3",
        guild: { id: "official-guild" },
        author: { id: "discord-bot" },
        client: { user: { id: "discord-bot" } },
        channelId: "staff-chat",
        channel: { id: "staff-chat", name: "staff-only-now" },
        content: "No se debe copiar"
    });
    assert.equal(memberMessage, false);
    assert.equal(privateMessage, false);
    assert.equal(runtime.getStatus().members, 42);
    assert.equal(runtime.getStatus().mirroredMessages, 1);
    assert.ok(runtime.getStatus().coveredCommands >= 0);
});
