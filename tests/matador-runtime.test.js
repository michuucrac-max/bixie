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
            const serverId = decodeURIComponent(path.split("/")[1] || "");
            const server = this.readyData?.servers?.find(item => String(item.id) === serverId);
            server?.roles?.push(role);
            return role;
        }
        if (method === "PATCH" && /\/roles\/[^/]+$/.test(path)) {
            const [serverId, , id] = path.split("/").slice(1);
            const server = this.readyData?.servers?.find(item => String(item.id) === decodeURIComponent(serverId));
            const role = server?.roles?.find(item => item.id === id);
            if (role) Object.assign(role, body);
            return role || { ok: true };
        }
        if (method === "POST" && path.endsWith("/channels")) {
            const channel = { id: "channel-" + this.nextId++, ...body, overwrites: [] };
            const serverId = decodeURIComponent(path.split("/")[1] || "");
            const server = this.readyData?.servers?.find(item => String(item.id) === serverId);
            server?.channels?.push(channel);
            return channel;
        }
        if (method === "DELETE" && /^servers\/[^/]+\/roles\/[^/]+$/.test(path)) {
            const [, serverId, , roleId] = path.split("/");
            const server = this.readyData?.servers?.find(item => String(item.id) === serverId);
            if (server?.roles) server.roles = server.roles.filter(item => String(item.id) !== roleId);
            return { ok: true };
        }
        if (method === "DELETE" && /^channels\/[^/]+$/.test(path)) {
            const channelId = path.split("/").at(-1);
            for (const server of this.readyData?.servers || []) {
                if (server.channels) server.channels = server.channels.filter(item => String(item.id) !== channelId);
            }
            return { ok: true };
        }
        if (method === "PATCH" && /^channels\/[^/]+$/.test(path)) {
            const id = path.split("/").at(-1);
            const channel = this.readyData?.servers?.flatMap(item => item.channels || []).find(item => item.id === id);
            if (channel) Object.assign(channel, body);
            return channel || { ok: true };
        }
        if (method === "PUT" && path.includes("/overwrites/")) {
            const parts = path.split("/");
            const channelId = parts[1];
            const channel = this.readyData?.servers?.flatMap(item => item.channels || []).find(item => item.id === channelId);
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

test("warns when MATADOR_SERVER_ID contains an invite URL instead of a server ID", () => {
    const logger = createLogger();
    const runtime = createMatadorRuntime({
        env: {
            MATADOR_TOKEN: "test-token",
            MATADOR_SERVER_ID: "https://matador.example/invite/abc123"
        },
        logger,
        clientFactory: () => new FakeMatadorClient()
    });
    assert.ok(runtime);
    assert.ok(logger.entries.some(entry => entry.join(" ").includes("parece contener un enlace, no un ID de servidor")));
});

test("routes Matador member cache events to the configured community handler", async () => {
    const client = new FakeMatadorClient();
    const received = [];
    const runtime = createMatadorRuntime({
        env: { MATADOR_TOKEN: "test-token" },
        logger: createLogger(),
        clientFactory: () => client,
        onMemberEvent: async (update, matadorClient) => received.push({ update, matadorClient })
    });

    const update = {
        type: "MEMBER_JOIN",
        action: "join",
        serverId: "server-1",
        userId: "member-1",
        member: { user: { id: "member-1" }, roles: [] }
    };
    client.emit("memberCacheUpdate", update);
    await new Promise(resolve => setImmediate(resolve));

    assert.equal(received.length, 1);
    assert.equal(received[0].update, update);
    assert.equal(received[0].matadorClient, client);
    runtime.stop();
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
            MATADOR_SERVER_ID: "130869014535602177",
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

    const result = await runtime.registerDiscordCommands(discordClient);
    assert.equal(result.count, 3);
    assert.equal(result.scope, "global");
    assert.equal(result.clearedGlobalCommands, 0);
    assert.equal(client.apiCalls.some(call => call.method === "DELETE"), false, "global or other-server commands are never deleted as cleanup");
    assert.equal(result.serverId, "130869014535602177");
    assert.deepEqual(client.registerCalls[0].options, { appId: "matador-app-1" });
    assert.deepEqual(new Set(client.registerCalls[0].commands.map(command => command.name)), new Set(["ping", "mod-warn", "official-admin"]));
    assert.equal(client.registerCalls[0].commands.find(command => command.name === "mod-warn").options[0].kind, "person");

    client.emit("INTERACTION", {
        type: "chat",
        name: "mod-warn",
        id: "interaction-456",
        token: "interaction-secret",
        options: [{ name: "user", value: "member-42" }]
    });
    await new Promise(resolve => setImmediate(resolve));

    assert.equal(dispatched.length, 1);
    assert.equal(dispatched[0].route.commandName, "mod");
    assert.equal(dispatched[0].route.subcommand, "warn");
    assert.equal(dispatched[0].route.options[0].kind, "person");
});

test("publishes dashboard as its own native Matador command", async () => {
    const client = new FakeMatadorClient();
    const dispatched = [];
    const logger = createLogger();
    const runtime = createMatadorRuntime({
        env: {
            MATADOR_TOKEN: "test-token",
            MATADOR_APP_ID: "matador-app-1",
            MATADOR_SERVER_ID: "home-matador",
            BIXIE_HOME_GUILD_ID: "official-discord"
        },
        logger,
        clientFactory: () => client,
        onInteraction: async (interaction, route) => dispatched.push({ interaction, route })
    });
    const discordClient = {
        application: {
            commands: {
                fetch: async () => new Map([
                    ["dashboard", { name: "dashboard", type: 1, description: "Abre el panel", options: [] }]
                ])
            }
        },
        guilds: {
            cache: {
                get: id => id === "official-discord"
                    ? { commands: { fetch: async () => new Map() } }
                    : null
            }
        }
    };
    await runtime.registerDiscordCommands(discordClient);
    assert.equal(client.registerCalls[0].commands.some(command => command.name === "dashboard"), true);

    client.emit("INTERACTION", {
        type: "chat",
        name: "dashboard",
        id: "legacy-dashboard-id",
        token: "legacy-dashboard-token"
    });
    await new Promise(resolve => setImmediate(resolve));

    assert.equal(dispatched.length, 1);
    assert.equal(dispatched[0].route.commandName, "dashboard");
    assert.equal(dispatched[0].route.categoryRouter, undefined);
    assert.equal(logger.entries.some(entry => entry.join(" ").includes("ruta actual de /tools")), false);
});

test("large Discord catalogs keep native commands and use /bixie-more autocomplete for overflow", async () => {
    const client = new FakeMatadorClient();
    const runtime = createMatadorRuntime({
        env: {
            MATADOR_TOKEN: "test-token",
            MATADOR_APP_ID: "matador-app-1",
            MATADOR_SERVER_ID: "130869014535602177",
            BIXIE_HOME_GUILD_ID: "official-guild"
        },
        logger: createLogger(),
        clientFactory: () => client
    });
    const commands = new Map(Array.from({ length: 110 }, (_, index) => {
        const name = "extra-" + String(index).padStart(3, "0");
        const options = index === 109
            ? [{ type: 3, name: "reason", description: "Motivo", required: true }]
            : [];
        return [name, { name, type: 1, description: "Comando adicional " + index, options }];
    }));
    const discordClient = {
        application: { commands: { fetch: async () => commands } },
        guilds: { cache: { get: () => ({ commands: { fetch: async () => new Map() } }) } }
    };

    const result = await runtime.registerDiscordCommands(discordClient);
    assert.equal(result.count, 100);
    assert.equal(result.overflow, 12);
    assert.equal(result.direct, 99);
    const published = client.registerCalls[0].commands;
    assert.equal(published.at(-1).name, "bixie-more");
    assert.equal(published.some(command => command.name === "extra-109"), false);
    assert.ok(published.some(command => command.name === "extra-000"));

    client.emit("INTERACTION", {
        kind: "suggest",
        name: "bixie-more",
        id: "suggestion-1",
        token: "suggestion-token",
        options: [{ name: "command", value: "extra-109", focused: true }]
    });
    await new Promise(resolve => setImmediate(resolve));

    assert.equal(client.replies.length, 1);
    const choices = client.replies[0].payload.choices;
    assert.deepEqual(choices, ["extra-109"]);
    assert.ok(choices.every(choice => typeof choice === "string"),
        "Matador autocomplete choices must be strings, not Discord-style choice objects");
});
test("logs candidate Matador member and boost gateway event types without dumping payloads", () => {
    const client = new FakeMatadorClient();
    const logger = createLogger();
    const runtime = createMatadorRuntime({
        env: { MATADOR_TOKEN: "test-token" },
        logger,
        clientFactory: () => client
    });

    client.emit("event", {
        type: "SERVER_MEMBER_ADD",
        data: { server_id: "server-1", user: { id: "member-1" }, roles: [] }
    });

    const entry = logger.entries.find(item =>
        item[1] === "[BIXIE][MATADOR][COMMUNITY-EVENT-CANDIDATE]"
    );
    assert.ok(entry, "expected a diagnostic entry for a member lifecycle candidate");
    assert.equal(entry[2]?.type, "SERVER_MEMBER_ADD");
    assert.equal(entry[2]?.serverId, "server-1");
    assert.deepEqual(entry[2]?.keys, ["server_id", "user", "roles"]);
    assert.equal(JSON.stringify(entry).includes("member-1"), false,
        "the diagnostic must not log member-identifying payload values");
    runtime.stop();
});

test("routes Matador MESSAGE_CREATE and INTERACTION_CREATE gateway events", async () => {
    const client = new FakeMatadorClient();
    const messages = [];
    const components = [];
    createMatadorRuntime({
        env: { MATADOR_TOKEN: "test-token" },
        logger: createLogger(),
        clientFactory: () => client,
        onMessageCreate: async raw => messages.push(raw),
        onComponentInteraction: async raw => components.push(raw)
    });

    const message = { id: "message-1", channel_id: "channel-1", content: "b;ping" };
    const component = {
        id: "component-1",
        token: "component-token",
        type: "component",
        data: { kind: "button", custom_id: "dashboard:open", component_type: 2 }
    };
    client.emit("MESSAGE_CREATE", message);
    client.emit("INTERACTION_CREATE", component);
    await new Promise(resolve => setImmediate(resolve));

    assert.deepEqual(messages, [message]);
    assert.deepEqual(components, [component]);
});

test("dispatches slash commands wrapped in data.interaction", async () => {
    const client = new FakeMatadorClient();
    const logger = createLogger();
    createMatadorRuntime({
        env: { MATADOR_TOKEN: "test-token" },
        logger,
        clientFactory: () => client
    });

    const raw = {
        data: {
            interaction: {
                id: "nested-command-1",
                token: "nested-command-token",
                kind: "chat",
                name: "ping",
                server_id: "server-1",
                channel_id: "channel-1"
            }
        }
    };
    client.emit("INTERACTION_CREATE", raw);
    await new Promise(resolve => setImmediate(resolve));

    assert.equal(client.replies.length, 1);
    assert.equal(client.replies[0].id, "nested-command-1");
    assert.equal(client.replies[0].token, "nested-command-token");
    assert.match(client.replies[0].payload.content, /Pong/);
    assert.equal(logger.entries.some(entry =>
        entry[0] === "warn" && String(entry[1] || "").includes("sin nombre de comando")
    ), false);
});

test("routes documented Matador button and menu Interaction objects to component dispatch", async () => {
    const client = new FakeMatadorClient();
    const dispatched = [];
    const runtime = createMatadorRuntime({
        env: { MATADOR_TOKEN: "test-token", MATADOR_APP_ID: "app-1" },
        logger: createLogger(),
        clientFactory: () => client,
        onComponentInteraction: async raw => dispatched.push(raw)
    });

    await runtime.start();
    const button = {
        id: "sdk-button-1",
        token: "sdk-button-token",
        kind: "button",
        name: "molly_dash_open_section:security",
        argument: "security"
    };
    const menu = {
        id: "sdk-menu-1",
        token: "sdk-menu-token",
        kind: "menu",
        name: "molly_dash_security_subtarget:captcha:default",
        argument: "captcha:default",
        values: ["verification_roles"]
    };

    client.emit("INTERACTION", button);
    client.emit("INTERACTION_CREATE", { interaction: menu });
    await new Promise(resolve => setImmediate(resolve));

    assert.equal(dispatched.length, 2);
    assert.equal(dispatched[0].name, "molly_dash_open_section:security");
    assert.equal(dispatched[1].interaction.name, menu.name);
    runtime.stop();
});

test("routes nested Matador component events to the component dispatcher", async () => {
    const client = new FakeMatadorClient();
    const dispatched = [];
    createMatadorRuntime({
        env: { MATADOR_TOKEN: "test-token" },
        logger: createLogger(),
        clientFactory: () => client,
        onComponentInteraction: async (interaction, route, matadorClient) => {
            dispatched.push({ interaction, route, matadorClient });
        }
    });

    client.emit("INTERACTION", {
        id: "component-1",
        token: "component-token",
        type: "component",
        data: {
            kind: "button",
            custom_id: "molly_dashboard_return:123",
            component_type: 2,
            user: { id: "user-1" }
        }
    });
    await new Promise(resolve => setImmediate(resolve));

    assert.equal(dispatched.length, 1);
    assert.equal(dispatched[0].interaction.data.custom_id, "molly_dashboard_return:123");
    assert.equal(dispatched[0].matadorClient, client);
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

test("syncs live roles and channels, including private channel overwrites, without using the retired template", async () => {
    const client = new FakeMatadorClient();
    const server = {
        id: "130869014535602177",
        name: "Bixie Matador",
        member_count: 42,
        roles: [],
        channels: []
    };
    client.readyData = { servers: [server] };
    const env = {
        MATADOR_TOKEN: "test-token",
        MATADOR_APP_ID: "matador-app-1",
        MATADOR_SERVER_ID: "130869014535602177",
        BIXIE_HOME_GUILD_ID: "official-guild"
    };
    const runtime = createMatadorRuntime({ env, logger: createLogger(), clientFactory: () => client });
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
    const firstSync = first.primary;
    assert.equal(firstSync.sourceGuildName, "Bixie Official Live Server");
    assert.equal(firstSync.sourceRoles, 2);
    assert.equal(firstSync.createdRoles, 2);
    assert.equal(firstSync.createdCategories, 2, "Matador categories are normal containers, not private categories");
    assert.equal(firstSync.createdChannels, 2, "the public channel and private channel are created with the built-in Matador permission masks");
    assert.equal(firstSync.restrictedChannelsSkipped, 0);
    assert.equal(firstSync.permissionMapConfigured, true);
    assert.ok(server.roles.some(role => role.name === "Staff" && role.color === "#aa55cc" && role.hoist === true));
    assert.ok(server.channels.some(channel => channel.name === "CURRENT STAFF"), "category is kept as a normal container");

    client.readyData.permission_map = { "View channels": "4", "Send messages": "8" };
    const second = await runtime.syncOfficialServerStructure(discordClient);
    assert.equal(second.primary.createdCategories, 0);
    assert.equal(second.primary.createdChannels, 0, "the private child channel already exists after the first native-mask sync");
    assert.ok(second.primary.appliedRoleOverwrites >= 2);
    assert.equal(second.primary.permissionMapConfigured, true);
    const staffCategory = server.channels.find(channel => channel.name === "CURRENT STAFF");
    const staffChannel = server.channels.find(channel => channel.name === "staff-only-now");
    assert.ok(staffChannel);
    assert.equal(staffChannel.parent_id, staffCategory.id);
    const privateOverwriteWrites = client.apiCalls.filter(call =>
        call.method === "PUT" && call.path.startsWith("channels/" + staffChannel.id + "/overwrites/")
    );
    assert.ok(privateOverwriteWrites.some(call => call.path.endsWith("/" + server.id) && call.body.deny === "4"));
    assert.ok(privateOverwriteWrites.some(call => call.path.endsWith("/" + server.roles.find(role => role.name === "Staff").id) && call.body.allow === "12"));

    const roleCount = server.roles.length;
    const channelCount = server.channels.length;
    const third = await runtime.syncOfficialServerStructure(discordClient);
    assert.equal(third.primary.createdRoles, 0);
    assert.equal(third.primary.createdCategories, 0);
    assert.equal(third.primary.createdChannels, 0);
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

test("uses native Matador role permission masks without a configured map", async () => {
    const client = new FakeMatadorClient();
    const existingRole = {
        id: "matador-staff",
        name: "Staff",
        permissions: "12345",
        color: "#aa55cc",
        position: 3,
        hoist: true,
        mentionable: false
    };
    client.readyData = {
        servers: [{
            id: "official-matador",
            roles: [existingRole],
            channels: []
        }]
    };
    const sourceRole = {
        id: "discord-staff",
        name: "Staff",
        color: 0xaa55cc,
        position: 3,
        hoist: true,
        mentionable: false,
        managed: false,
        permissions: { bitfield: PermissionFlagsBits.ManageRoles }
    };
    const sourceGuild = {
        id: "official-discord",
        name: "Bixie Official",
        roles: { cache: new Map([[sourceRole.id, sourceRole]]), fetch: async () => new Map([[sourceRole.id, sourceRole]]) },
        channels: { cache: new Map(), fetch: async () => new Map() }
    };
    const runtime = createMatadorRuntime({
        env: {
            MATADOR_TOKEN: "test-token",
            MATADOR_APP_ID: "app-1",
            MATADOR_SERVER_ID: "official-matador",
            BIXIE_HOME_GUILD_ID: "official-discord"
        },
        logger: createLogger(),
        clientFactory: () => client
    });
    const discordClient = {
        guilds: {
            cache: { get: id => id === "official-discord" ? sourceGuild : null },
            fetch: async id => id === "official-discord" ? sourceGuild : null
        }
    };

    const result = await runtime.syncOfficialServerStructure(discordClient);
    const rolePatch = client.apiCalls.find(call =>
        call.method === "PATCH" && call.path === "servers/official-matador/roles/matador-staff"
    );

    assert.equal(result.primary.permissionMapConfigured, true);
    assert.ok(rolePatch);
    assert.equal(rolePatch.body.permissions, "4",
        "Manage roles maps to Matador native bit 2 when no external permission map exists");
    assert.equal(existingRole.permissions, "4");
});

test("registers a single global command catalogue for every Matador server", async () => {
    const client = new FakeMatadorClient();
    client.readyData = { servers: [
        { id: "server-a", name: "A", roles: [], channels: [] },
        { id: "server-b", name: "B", roles: [], channels: [] }
    ] };
    const runtime = createMatadorRuntime({
        env: {
            MATADOR_TOKEN: "test-token",
            MATADOR_APP_ID: "app-global",
            MATADOR_SERVER_ID: "server-a",
            BIXIE_HOME_GUILD_ID: "official-discord"
        },
        logger: createLogger(), clientFactory: () => client
    });
    const discordClient = {
        application: { commands: { fetch: async () => new Map([["ping", { name: "ping", description: "Ping", type: 1, options: [] }]]) } },
        guilds: { cache: { get: id => id === "official-discord" ? { commands: { fetch: async () => new Map() } } : null } }
    };
    const result = await runtime.registerDiscordCommands(discordClient);
    assert.equal(result.scope, "global");
    assert.deepEqual(client.registerCalls[0].options, { appId: "app-global" });
    assert.deepEqual(client.registerCalls.slice(1).map(call => call.options), [
        { appId: "app-global", serverId: "server-a" },
        { appId: "app-global", serverId: "server-b" }
    ]);
    assert.ok(client.registerCalls.slice(1).every(call => call.commands.length === 0),
        "legacy server-scoped overrides are emptied so the global catalogue is the only active catalogue");
    assert.equal(result.clearedLegacyServerScopes, 2);
    assert.equal(runtime.getStatus().guildCount, 2);
});

test("warns when production Matador commands are scoped to a test server", async () => {
    const client = new FakeMatadorClient();
    const logger = createLogger();
    const runtime = createMatadorRuntime({
        env: {
            MATADOR_TOKEN: "test-token",
            MATADOR_APP_ID: "app-global",
            MATADOR_SERVER_ID: "home-server",
            MATADOR_TEST_SERVER_ID: "test-server",
            BIXIE_HOME_GUILD_ID: "official-discord"
        },
        logger,
        clientFactory: () => client
    });
    const discordClient = {
        application: { commands: { fetch: async () => new Map([
            ["ping", { name: "ping", type: 1, description: "Ping", options: [] }]
        ]) } },
        guilds: { cache: { get: id => id === "official-discord" ? { commands: { fetch: async () => new Map() } } : null } }
    };

    const result = await runtime.registerDiscordCommands(discordClient);
    assert.equal(result.scope, "server");
    assert.deepEqual(client.registerCalls[0].options, { appId: "app-global", serverId: "test-server" });
    assert.equal(client.registerCalls.length, 1, "explicit test scope must not clean server overrides");
    assert.ok(logger.entries.some(entry => entry.join(" ").includes("MATADOR_TEST_SERVER_ID está definido")));
});

test("reports aggregated Matador status for every connected server", async () => {
    const client = new FakeMatadorClient();
    client.readyData = { servers: [
        {
            id: "server-a",
            name: "Bixie home",
            member_count: 10,
            roles: [{ id: "role-a" }],
            categories: [{
                id: "category-a",
                name: "Community",
                channels: [
                    { id: "channel-a", name: "general", kind: "text", overwrites: [] },
                    { id: "private-a", name: "staff", kind: "text", overwrites: [{ id: "@everyone" }] }
                ]
            }],
            channels: [
                { id: "category-a", name: "Community", kind: "category" },
                { id: "channel-a", name: "general", kind: "text" },
                { id: "private-a", name: "staff", kind: "text", overwrites: [{ id: "@everyone" }] }
            ]
        },
        {
            id: "server-b",
            name: "Community",
            members_count: 5,
            roles: [{ id: "role-b1" }, { id: "role-b2" }],
            channels: [
                { id: "category-b", name: "Information", kind: "category" },
                { id: "channel-b", name: "rules", kind: "text" }
            ]
        }
    ] };
    const runtime = createMatadorRuntime({
        env: {
            MATADOR_TOKEN: "test-token",
            MATADOR_APP_ID: "app-global",
            MATADOR_SERVER_ID: "server-a",
            BIXIE_HOME_GUILD_ID: "official-discord"
        },
        logger: createLogger(),
        clientFactory: () => client
    });
    const discordClient = {
        application: { commands: { fetch: async () => new Map([["ping", { name: "ping", description: "Ping", type: 1, options: [] }]]) } },
        guilds: {
            cache: { get: id => id === "official-discord" ? { commands: { fetch: async () => new Map() } } : null }
        }
    };
    await runtime.registerDiscordCommands(discordClient);

    const status = runtime.getStatus();
    assert.equal(status.guildCount, 2);
    assert.equal(status.memberCount, 15);
    assert.equal(status.uptimeSeconds >= 0, true);
    assert.equal(status.latencyMs, null);
    assert.equal(status.members, 15);
    assert.equal(status.channels, 3);
    assert.equal(status.categories, 2);
    assert.equal(status.roles, 3);
    assert.equal(status.privateChannels, 1);
    assert.equal(status.homeServer.present, true);
    assert.equal(status.structureSyncStatus, "disabled");
    assert.equal(status.servers[0].channels, 2);
    assert.equal(status.servers[0].categories, 1);
    assert.equal(status.servers[0].privateChannels, 1);
    assert.equal(status.servers[1].channels, 1);
    assert.equal(status.servers[1].categories, 1);
    assert.equal(status.servers[0].commands, status.commands);
    assert.equal(status.servers[1].commands, status.commands);
    assert.equal(status.commandScope, "global");
});

test("recognizes Matador READY servers indexed by their server ID", () => {
    const client = new FakeMatadorClient();
    client.readyData = {
        servers: {
            "server-indexed-by-id": {
                name: "Bixie official",
                member_count: 23,
                roles: [{ id: "role-1" }],
                channels: [{ id: "channel-1", name: "general", kind: "text" }]
            }
        }
    };
    const runtime = createMatadorRuntime({
        env: {
            MATADOR_TOKEN: "test-token",
            MATADOR_APP_ID: "app-global",
            MATADOR_SERVER_ID: "server-indexed-by-id",
            BIXIE_HOME_GUILD_ID: "official-discord"
        },
        logger: createLogger(),
        clientFactory: () => client
    });

    const status = runtime.getStatus();
    assert.equal(status.guildCount, 1);
    assert.equal(status.homeServer.present, true);
    assert.equal(status.homeServer.id, "server-indexed-by-id");
    assert.equal(status.homeServer.name, "Bixie official");
    assert.equal(status.memberCount, 23);
    assert.equal(status.structureSyncStatus, "disabled");
});

test("reuses Matador READY categories delivered separately from channels", async () => {
    const client = new FakeMatadorClient();
    const server = {
        id: "130869014535602177",
        roles: [],
        categories: [{
            id: "mat-category-1",
            name: "COMMUNITY",
            kind: "category",
            position: 0
        }],
        channels: [{
            id: "mat-channel-1",
            name: "general",
            kind: "text",
            parent_id: "mat-category-1",
            position: 1
        }]
    };
    client.readyData = { servers: [server] };
    const emptyOverwrites = { cache: new Map() };
    const sourceChannels = new Map([
        ["source-category", {
            id: "source-category",
            name: "community",
            type: ChannelType.GuildCategory,
            position: 0,
            permissionOverwrites: emptyOverwrites
        }],
        ["source-general", {
            id: "source-general",
            name: "general",
            type: ChannelType.GuildText,
            parentId: "source-category",
            position: 1,
            permissionOverwrites: emptyOverwrites
        }]
    ]);
    const sourceGuild = {
        id: "official-guild",
        name: "Bixie Official",
        roles: { cache: new Map() },
        channels: { cache: sourceChannels }
    };
    const discordClient = {
        guilds: {
            cache: { get: id => id === sourceGuild.id ? sourceGuild : null },
            fetch: async id => id === sourceGuild.id ? sourceGuild : null
        }
    };
    const runtime = createMatadorRuntime({
        env: {
            MATADOR_TOKEN: "test-token",
            MATADOR_SERVER_ID: "130869014535602177",
            BIXIE_HOME_GUILD_ID: "official-guild"
        },
        logger: createLogger(),
        clientFactory: () => client
    });

    const result = await runtime.syncOfficialServerStructure(discordClient);
    assert.equal(result.primary.createdCategories, 0);
    assert.equal(result.primary.createdChannels, 0);
    assert.equal(result.primary.updatedCategories, 1);
    assert.equal(result.primary.updatedChannels, 1);
    assert.equal(server.categories.filter(category => category.name === "community").length, 1);
    assert.equal(server.channels.filter(channel => channel.name === "general").length, 1);
    assert.equal(server.channels.find(channel => channel.name === "general").parent_id, "mat-category-1");
});

test("does not reuse one Matador channel for same-named channels in different categories", async () => {
    const client = new FakeMatadorClient();
    const server = {
        id: "130869014535602177",
        roles: [],
        channels: [
            { id: "target-category-a", name: "COMMUNITY A", kind: "category", position: 0 },
            { id: "target-category-b", name: "COMMUNITY B", kind: "category", position: 1 },
            { id: "target-general-a", name: "general", kind: "text", parent_id: "target-category-a", position: 0 }
        ]
    };
    client.readyData = { servers: [server] };
    const emptyOverwrites = { cache: new Map() };
    const sourceChannels = new Map([
        ["source-category-a", {
            id: "source-category-a",
            name: "COMMUNITY A",
            type: ChannelType.GuildCategory,
            position: 0,
            permissionOverwrites: emptyOverwrites
        }],
        ["source-category-b", {
            id: "source-category-b",
            name: "COMMUNITY B",
            type: ChannelType.GuildCategory,
            position: 1,
            permissionOverwrites: emptyOverwrites
        }],
        ["source-general-a", {
            id: "source-general-a",
            name: "general",
            type: ChannelType.GuildText,
            parentId: "source-category-a",
            position: 0,
            permissionOverwrites: emptyOverwrites
        }],
        ["source-general-b", {
            id: "source-general-b",
            name: "general",
            type: ChannelType.GuildText,
            parentId: "source-category-b",
            position: 0,
            permissionOverwrites: emptyOverwrites
        }]
    ]);
    const sourceGuild = {
        id: "official-guild",
        name: "Bixie Official",
        roles: { cache: new Map() },
        channels: { cache: sourceChannels }
    };
    const discordClient = {
        guilds: {
            cache: { get: id => id === sourceGuild.id ? sourceGuild : null },
            fetch: async id => id === sourceGuild.id ? sourceGuild : null
        }
    };
    const runtime = createMatadorRuntime({
        env: {
            MATADOR_TOKEN: "test-token",
            MATADOR_SERVER_ID: "130869014535602177",
            BIXIE_HOME_GUILD_ID: "official-guild"
        },
        logger: createLogger(),
        clientFactory: () => client
    });

    const result = await runtime.syncOfficialServerStructure(discordClient);
    const generalChannels = server.channels.filter(channel => channel.name === "general");
    assert.equal(result.primary.createdChannels, 1);
    assert.equal(generalChannels.length, 2);
    assert.equal(new Set(generalChannels.map(channel => channel.id)).size, 2);
    assert.equal(generalChannels.find(channel => channel.id === "target-general-a").parent_id, "target-category-a");
    assert.equal(generalChannels.some(channel => channel.parent_id === "target-category-b"), true);
});

test("keeps automatic structure sync exclusive to Bixie's official Matador server", async () => {
    const client = new FakeMatadorClient();
    client.readyData = { servers: [
        {
            id: "130869014535602177", name: "Bixie official Matador", member_count: 5,
            roles: [
                { id: "old-members-1", name: "Members", color: "#445566", position: 1 },
                { id: "old-members-2", name: "Members", color: "#445566", position: 1 }
            ],
            channels: [
                { id: "old-welcome-1", name: "welcome", kind: "text", position: 0 },
                { id: "old-welcome-2", name: "welcome", kind: "text", position: 0 }
            ]
        },
        { id: "matador-community-2", name: "Community server", roles: [], channels: [], member_count: 7 }
    ] };
    const sourceRole = { id: "discord-member-role", name: "Members", color: 0x445566, position: 1, managed: false, permissions: { bitfield: 0n } };
    const sourceChannel = {
        id: "discord-welcome-channel", name: "welcome", type: ChannelType.GuildText, position: 0,
        permissionOverwrites: { cache: new Map() }
    };
    const officialDiscordGuild = {
        id: "1578155596480249927",
        name: "Bixie official Discord",
        roles: { cache: new Map([[sourceRole.id, sourceRole]]), fetch: async () => {} },
        channels: { cache: new Map([[sourceChannel.id, sourceChannel]]), fetch: async () => {} }
    };
    const discordClient = {
        guilds: {
            cache: { get: id => id === officialDiscordGuild.id ? officialDiscordGuild : null },
            fetch: async id => id === officialDiscordGuild.id ? officialDiscordGuild : null
        }
    };
    const runtime = createMatadorRuntime({
        env: {
            MATADOR_TOKEN: "test-token",
            MATADOR_APP_ID: "matador-app",
            MATADOR_SERVER_ID: "130869014535602177",
            MATADOR_DEDUPLICATE: "true",
            BIXIE_HOME_GUILD_ID: "1578155596480249927"
        },
        logger: createLogger(), clientFactory: () => client
    });

    const result = await runtime.syncOfficialServerStructure(discordClient);
    assert.equal(result.serverCount, 1);
    assert.equal(result.targetServerId, "130869014535602177");
    const officialTarget = client.readyData.servers.find(server => server.id === "130869014535602177");
    assert.ok(officialTarget.channels.some(channel => channel.name === "welcome"));
    assert.equal(officialTarget.channels.filter(channel => channel.name === "welcome").length, 1,
        "duplicate official mirror channels are reconciled");
    assert.equal(officialTarget.roles.filter(role => role.name === "Members").length, 1,
        "duplicate official mirror roles are reconciled");
    assert.equal(result.servers[0].duplicatesRemoved, 2);
    assert.equal(client.readyData.servers.find(server => server.id === "matador-community-2").channels.length, 0,
        "other Matador communities keep their own structure and are not copied from Bixie's Discord");
});


test("preserves existing Matador role permissions when Discord roles contain unsupported flags", async () => {
    const client = new FakeMatadorClient();
    const existingRole = {
        id: "staff-target",
        name: "Staff",
        permissions: "99",
        color: "#aa55cc",
        position: 2,
        hoist: true,
        mentionable: false
    };
    client.readyData = {
        permission_map: { "View channels": "4" },
        servers: [{
            id: "official-matador",
            roles: [existingRole],
            channels: []
        }]
    };
    const sourceRole = {
        id: "staff-source",
        name: "Staff",
        color: 0xaa55cc,
        position: 2,
        hoist: true,
        mentionable: false,
        managed: false,
        permissions: {
            bitfield: PermissionFlagsBits.ViewChannel | PermissionFlagsBits.ManageThreads
        }
    };
    const sourceGuild = {
        id: "official-discord",
        name: "Bixie Official",
        roles: { cache: new Map([[sourceRole.id, sourceRole]]), fetch: async () => new Map([[sourceRole.id, sourceRole]]) },
        channels: { cache: new Map(), fetch: async () => new Map() }
    };
    const runtime = createMatadorRuntime({
        env: {
            MATADOR_TOKEN: "test-token",
            MATADOR_APP_ID: "app-1",
            MATADOR_SERVER_ID: "official-matador",
            BIXIE_HOME_GUILD_ID: "official-discord"
        },
        logger: createLogger(),
        clientFactory: () => client
    });
    const discordClient = {
        guilds: {
            cache: { get: id => id === "official-discord" ? sourceGuild : null },
            fetch: async id => id === "official-discord" ? sourceGuild : null
        }
    };

    await runtime.syncOfficialServerStructure(discordClient);
    const patch = client.apiCalls.find(call =>
        call.method === "PATCH" && call.path === "servers/official-matador/roles/staff-target"
    );
    assert.ok(patch);
    assert.equal(Object.hasOwn(patch.body, "permissions"), false,
        "a partial translation must not overwrite the existing role permissions when ManageThreads is unsupported");
    assert.equal(existingRole.permissions, "99");
});
