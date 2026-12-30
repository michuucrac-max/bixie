import fs from "node:fs";
import test from "node:test";
import { localizeSlashCommand } from "../spanishCommands.js";
import assert from "node:assert/strict";
import { PermissionFlagsBits } from "discord.js";
import {
    collectMatadorDashboardText,
    handleMatadorDashboardTextForm,
    pendingMatadorDashboardInputCount
} from "../matadorDashboardInput.js";
import {
    buildMatadorCommandCatalog,
    createMatadorInteractionFacade,
    createMatadorMemberFacade,
    MATADOR_PERMISSION_BITS,
    MATADOR_PERMISSION_REFERENCE,
    resolveMatadorDmChannelId,
    createMatadorPermissionView,
    loadMatadorCommandCatalog,
    getMatadorInteractionKind,
    resolveMatadorOverflowSelection,
    resolveMatadorCategorySelection,
    validateMatadorRouteArguments,
    createMatadorMessageFacade,
    toMatadorPayload,
    stripMatadorEmojis,
    translateMatadorCopy
} from "../matadorCommandBridge.js";
import {
    MATADOR_COMMAND_MANIFEST,
    MATADOR_COMMAND_SECTIONS,
    MATADOR_DASHBOARD_ROUTED_COMMANDS,
    MATADOR_PERSONAL_COMMAND_MODULES,
    MATADOR_STANDALONE_COMMAND_NAMES
} from "../platforms/matador/command-registry.js";

test("publishes Spanish command, subcommand, option and choice descriptions", () => {
    const command = localizeSlashCommand({
        name: "race",
        description: "Descripción provisional.",
        options: [{
            type: 1,
            name: "roll",
            description: "Descripción provisional.",
            options: [
                { type: 4, name: "amount", description: "Cantidad de giros (1–5).", required: true }
            ]
        }, {
            type: 1,
            name: "catalog",
            description: "Descripción provisional."
        }, {
            type: 3,
            name: "type",
            description: "Dato que quieres contabilizar.",
            choices: [{ name: "Público", value: "public" }]
        }]
    });

    assert.equal(command.description, "Consulta tu raza, descubre otras y administra tu colección de razas.");
    assert.equal(command.options[0].description, "Realiza giros para descubrir razas; los duplicados pueden convertirse en esencia.");
    assert.equal(command.options[0].options[0].description, "Cantidad de giros que quieres realizar, entre 1 y 5.");
    assert.equal(command.options[1].description, "Consulta las razas disponibles, su rareza, probabilidades y habilidades.");
    assert.equal(command.options[2].choices[0].name, "Público");
    const allDescriptions = [
        command.description,
        ...command.options.flatMap(option => [option.description, ...(option.options || []).map(child => child.description)])
    ];
    assert.ok(allDescriptions.every(value => typeof value === "string" && value.length > 0));
    assert.ok(allDescriptions.some(value => /[áéíóúñ¿¡]/i.test(value)));
});

test("loads a separate British English Matador command and route manifest", () => {
    assert.equal(MATADOR_COMMAND_MANIFEST.language, "en-GB");
    assert.equal(MATADOR_COMMAND_SECTIONS.length, 10);
    assert.equal(MATADOR_COMMAND_MANIFEST.dashboardRouteCount, MATADOR_DASHBOARD_ROUTED_COMMANDS.size);
    assert.equal(MATADOR_COMMAND_MANIFEST.standaloneCommandCount, MATADOR_STANDALONE_COMMAND_NAMES.size);
    assert.ok(MATADOR_STANDALONE_COMMAND_NAMES.has("security"));
    assert.ok(MATADOR_STANDALONE_COMMAND_NAMES.has("emoji"));
    assert.ok(MATADOR_STANDALONE_COMMAND_NAMES.has("ping"));
    assert.ok(MATADOR_PERSONAL_COMMAND_MODULES.includes("tts"));
    assert.equal(MATADOR_STANDALONE_COMMAND_NAMES.has("discord-only-command"), false);
});

test("keeps standard Matador interface copy in Spanish without rewriting custom text", () => {
    assert.equal(translateMatadorCopy("Selecciona una opción"), "Selecciona una opción");
    assert.equal(translateMatadorCopy("No se pudo completar la acción."), "No se pudo completar la acción.");
    assert.equal(translateMatadorCopy("My own server greeting"), "My own server greeting");
    assert.deepEqual(toMatadorPayload({
        content: "No hay resultados.",
        buttons: [{ id: "panel:open", label: "Abrir" }]
    }), {
        content: "No hay resultados.",
        buttons: [{ id: "panel:open", label: "⁠Abrir" }]
    });
});

test("keeps native Matador buttons and menus in Spanish", () => {
    const payload = toMatadorPayload({
        content: "No hay resultados.",
        buttons: [{ id: "panel:open", label: "Abrir" }],
        menus: [{
            id: "panel:select",
            hint: "Selecciona una opción",
            choices: [{ value: "one", label: "Opción" }]
        }]
    });
    assert.equal(payload.content, "No hay resultados.");
    assert.equal(payload.buttons[0].label, "⁠Abrir");
    assert.equal(payload.menus[0].hint, "Selecciona una opción");
    assert.equal(payload.menus[0].choices[0].label, "Opción");
    assert.equal(payload.menus[0].id, "panel:select");
});

test("includes the exact Matador permission indices and decimal values", () => {
    const expected = [
        [0, 1], [1, 2], [2, 4], [3, 8], [4, 16], [5, 32], [6, 64], [7, 128],
        [8, 256], [9, 512], [10, 1024], [11, 2048], [13, 8192], [14, 16384],
        [15, 32768], [16, 65536], [17, 131072], [18, 262144], [19, 524288],
        [20, 1048576], [21, 2097152], [22, 4194304], [23, 8388608],
        [24, 16777216], [25, 33554432], [26, 67108864]
    ];
    assert.deepEqual(MATADOR_PERMISSION_REFERENCE.map(item => [item.index, item.value]), expected);
    assert.equal([...MATADOR_PERMISSION_BITS.values()].includes(4096n), false, "bit 12 remains intentionally unmapped");
});

test("recognises Matador DM IDs in plain and wrapped response shapes", () => {
    assert.equal(resolveMatadorDmChannelId("dm-plain"), "dm-plain");
    assert.equal(resolveMatadorDmChannelId({ id: "dm-1" }), "dm-1");
    assert.equal(resolveMatadorDmChannelId({ channel_id: "dm-2" }), "dm-2");
    assert.equal(resolveMatadorDmChannelId({ channel: { id: "dm-3" } }), "dm-3");
    assert.equal(resolveMatadorDmChannelId({ channel: "dm-4" }), "dm-4");
    assert.equal(resolveMatadorDmChannelId({ dm: { id: "dm-5" } }), "dm-5");
    assert.equal(resolveMatadorDmChannelId({ dm: "dm-6" }), "dm-6");
    assert.equal(resolveMatadorDmChannelId({ data: { channel: "dm-7" } }), "dm-7");
    assert.equal(resolveMatadorDmChannelId({ data: { dm_channel_id: "dm-8" } }), "dm-8");
    assert.equal(resolveMatadorDmChannelId([{ conversation: { id: "dm-9" } }]), "dm-9");
});

test("creates a native Matador member facade from a server-scoped event snapshot", () => {
    const client = {
        bot: { id: "bixie-bot" },
        readyData: {
            servers: [{
                id: "server-1",
                name: "Test server",
                channels: [],
                categories: [],
                roles: [{ id: "server-1", name: "@everyone", permissions: "1024" }],
                members: [{ id: "member-1", user: { id: "member-1", username: "Example" }, roles: [] }]
            }]
        },
        request: async () => ({ ok: true })
    };
    const member = createMatadorMemberFacade(
        "server-1",
        { id: "member-1", user: { id: "member-1", username: "Example" }, roles: [] },
        client
    );
    assert.equal(member.id, "member-1");
    assert.equal(member.guild.id, "server-1");
    assert.equal(member.user.id, "member-1");
});

test("recognizes component custom IDs when Matador omits the interaction kind", () => {
    assert.equal(getMatadorInteractionKind({
        type: "component",
        data: { custom_id: "dashboard:open" }
    }), "button");
    assert.equal(getMatadorInteractionKind({
        data: { custom_id: "dashboard:open" }
    }), "button");
    assert.equal(getMatadorInteractionKind({
        type: "chat",
        name: "dashboard",
        data: { custom_id: "not-a-component-command" }
    }), "chat");
});


test("publishes Discord subcommands as native Matador commands with typed selector options", () => {
    const source = {
        name: "mod",
        description: "Herramientas de moderación.",
        type: 1,
        options: [{
            type: 1,
            name: "warn",
            description: "Advierte a un miembro.",
            options: [
                { type: 6, name: "user", description: "Miembro", required: true },
                { type: 3, name: "reason", description: "Motivo", required: true }
            ]
        }]
    };

    const catalog = buildMatadorCommandCatalog([[source]]);
    const command = catalog.commands.find(item => item.name === "mod-warn");
    const route = catalog.routes.get("mod-warn");

    assert.ok(command);
    assert.equal(command.kind, undefined, "normal commands must omit context-menu kind");
    assert.deepEqual(command.options.map(option => option.name), ["user", "reason"]);
    assert.equal(route.commandName, "mod");
    assert.equal(route.subcommand, "warn");
    assert.deepEqual(command.options.map(option => option.kind), ["person", "text"]);
    assert.equal(command.options[0].required, true);
});

test("publishes English Matador selectors and maps them back to legacy handler keys", () => {
    const source = {
        name: "mod",
        description: "Moderation tools.",
        type: 1,
        options: [{
            type: 1,
            name: "advertir",
            description: "Register a warning.",
            options: [
                { type: 6, name: "usuario", description: "Member to warn.", required: true },
                { type: 3, name: "motivo", description: "Reason for the warning.", required: true }
            ]
        }]
    };

    const catalog = buildMatadorCommandCatalog([[source]]);
    const command = catalog.commands.find(item => item.name === "mod-warn");
    const route = catalog.routes.get("mod-warn");

    assert.ok(command);
    assert.deepEqual(command.options.map(option => option.name), ["user", "reason"]);
    assert.equal(route.subcommand, "warn");
    assert.deepEqual(route.optionAliases, { user: "usuario", reason: "motivo" });

    const interaction = createMatadorInteractionFacade({
        id: "interaction-english-options",
        token: "token",
        kind: "chat",
        user: { id: "actor-1", username: "Moderator" },
        options: {
            user: { id: "member-2", username: "Member" },
            reason: "Repeated messages"
        }
    }, route, { bot: { id: "matador-bot", name: "Bixie" }, readyData: { servers: [] } });

    assert.equal(interaction.options.getUser("usuario").id, "member-2");
    assert.equal(interaction.options.getString("motivo"), "Repeated messages");
});

test("converts supported Discord option types and keeps Matador command names within 32 characters", () => {
    const catalog = buildMatadorCommandCatalog([[
        {
            name: "very-long-command-name-that-needs-to-be-shortened",
            description: "Prueba",
            type: 1,
            options: [
                { type: 5, name: "enabled", description: "Activar" },
                { type: 10, name: "amount", description: "Cantidad" },
                { type: 3, name: "mode", description: "Modo", choices: [{ name: "Pink", value: "pink" }] }
            ]
        }
    ]]);

    const command = catalog.commands.find(item => item.name !== "ping");
    const route = catalog.routes.get(command.name);
    assert.ok(command.name.length <= 32);
    assert.deepEqual(command.options.map(option => option.kind), ["flag", "number", "text"]);
    assert.deepEqual(command.options[2].choices, ["pink"]);
    assert.equal(route.commandName, "very-long-command-name-that-needs-to-be-shortened");
});

test("maps channel, person and role arguments to native Matador selectors", () => {
    const catalog = buildMatadorCommandCatalog([[
        {
            name: "admin",
            description: "Administración",
            type: 1,
            options: [{
                type: 1,
                name: "configure",
                description: "Configura una acción administrativa.",
                options: [
                    { type: 7, name: "channel", description: "Canal destino", required: true },
                    { type: 6, name: "member", description: "Miembro objetivo", required: true },
                    { type: 8, name: "role", description: "Rol que se asignará", required: true }
                ]
            }]
        }
    ]]);

    const command = catalog.commands.find(item => item.name === "admin-configure");
    assert.ok(command);
    assert.deepEqual(command.options.map(option => option.kind), ["channel", "person", "role"]);
    assert.ok(command.options.every(option => option.required === true));
});

test("adds a health-check command when Discord has no /ping", () => {
    const catalog = buildMatadorCommandCatalog([[]]);
    assert.ok(catalog.commands.some(command => command.name === "ping"));
    assert.equal(catalog.commands.find(command => command.name === "ping")?.kind, undefined,
        "normal commands use the SDK default kind");
    assert.equal(catalog.routes.get("ping").synthetic, true);
});

test("converts embeds, buttons, menus and private replies to Matador payloads", () => {
    const result = toMatadorPayload({
        content: "Listo",
        ephemeral: true,
        embeds: [{
            title: "Bixie",
            description: "Conectada",
            color: 0xA78BFA,
            fields: [{ name: "Estado", value: "Online" }]
        }],
        components: [{
            components: [
                { type: 2, custom_id: "bixie:ok", label: "Aceptar", style: 1 },
                {
                    type: 3,
                    custom_id: "bixie:choice",
                    placeholder: "Elige",
                    options: [{ label: "Norte", value: "north" }]
                }
            ]
        }]
    });

    assert.equal(result.content, "Listo");
    assert.equal(result.private, true);
    assert.equal(result.cards[0].title, "Bixie");
    assert.equal(result.cards[0].color, "#a78bfa");
    assert.deepEqual(result.buttons, [{ label: "\u2060Aceptar", id: "bixie:ok", main: true }]);
    assert.deepEqual(result.menus[0].choices, [{ label: "Norte", value: "north" }]);
});

test("builds a Discord-shaped interaction facade and sends replies through Matador", async () => {
    const calls = [];
    const client = {
        bot: { id: "matador-bot" },
        async replyInteraction(id, token, payload, options) {
            calls.push({ method: "POST", id, token, payload, options });
            return { ok: true };
        },
        async editInteraction(id, token, payload) {
            calls.push({ method: "PATCH", id, token, payload });
            return { ok: true };
        },
        async retractInteraction() {
            return { ok: true };
        }
    };

    const interaction = createMatadorInteractionFacade({
        id: "interaction-1",
        token: "short-lived-interaction-token",
        type: "chat",
        user: { id: "user-1", username: "Tester" },
        server_id: "server-1",
        channel_id: "channel-1",
        options: [{ name: "question", value: "¿Todo bien?" }]
    }, {
        commandName: "poll",
        subcommand: "create"
    }, client);

    assert.equal(interaction.commandName, "poll");
    assert.equal(interaction.options.getSubcommand(), "create");
    assert.equal(interaction.options.getString("question"), "¿Todo bien?");
    await interaction.reply({ content: "Sí" });
    await interaction.editReply({ content: "Respuesta actualizada" });

    assert.equal(calls.length, 2);
    assert.equal(calls[0].method, "POST");
    assert.deepEqual(calls[0].payload, { content: "Sí" });
    assert.equal(calls[1].method, "PATCH");
    assert.deepEqual(calls[1].payload, { content: "Respuesta actualizada" });
});

test("adapts live Matador server snapshots to role, channel and member command operations", async () => {
    const calls = [];
    const client = {
        bot: { id: "matador-bot", name: "Bixie" },
        permissionMap: { manage_messages: "4", kick_members: "8" },
        readyData: {
            servers: [{
                id: "server-1",
                name: "Bixie on Matador",
                member_count: 8,
                roles: [{ id: "role-1", name: "Staff", color: "#aa55cc", permissions: "0", position: 2 }],
                channels: [{ id: "channel-1", name: "general", kind: "text", position: 1 }],
                members: [{ id: "member-1", username: "Tester", roles: ["role-1"] }]
            }]
        },
        async request(path, options = {}) {
            calls.push({ path, method: options.method || "GET", body: options.body });
            if (path === "channels/channel-1/messages?limit=5") {
                return [
                    { id: "message-2", created_at: new Date().toISOString() },
                    { id: "message-3", created_at: new Date(Date.now() - 15 * 24 * 60 * 60 * 1000).toISOString() }
                ];
            }
            if (path.endsWith("/messages")) return { id: "message-1", content: "Hello" };
            if (path === "servers/server-1/roles" && options.method === "POST") {
                return { id: "role-new", ...options.body };
            }
            return { ok: true };
        },
        async replyInteraction() { return { ok: true }; },
        async editInteraction() { return { ok: true }; },
        async retractInteraction() { return { ok: true }; }
    };
    const interaction = createMatadorInteractionFacade({
        id: "interaction-1",
        token: "interaction-token",
        type: "chat",
        user: { id: "member-1", username: "Tester" },
        member: { id: "member-1", roles: ["role-1"] },
        server_id: "server-1",
        channel_id: "channel-1",
        server: { name: "Bixie on Matador" },
        options: [
            { name: "role", value: "role-1" },
            { name: "channel", value: "channel-1" }
        ]
    }, { commandName: "role-test" }, client);

    assert.equal(interaction.guild.roles.cache.find(role => role.name === "Staff").id, "role-1");
    assert.equal(interaction.options.getRole("role").name, "Staff");
    assert.equal(interaction.options.getChannel("channel").name, "general");
    assert.equal(interaction.guild.members.cache.get("member-1").roles.cache.first().name, "Staff");

    const sent = await interaction.channel.send("Hello Matador");
    assert.equal(sent.id, "message-1");
    const recentMessages = await interaction.channel.messages.fetch({ limit: 5 });
    assert.equal(recentMessages.size, 2);
    const deletedMessages = await interaction.channel.bulkDelete([...recentMessages.values()], true);
    assert.equal(deletedMessages.size, 1);
    assert.equal(deletedMessages.first().id, "message-2");
    assert.ok(calls.some(call => call.path === "channels/channel-1/messages/message-3" && call.method === "DELETE") === false);
    assert.ok(calls.some(call => call.path === "channels/channel-1/messages?limit=5"));
    assert.ok(calls.some(call => call.path === "channels/channel-1/messages/message-2" && call.method === "DELETE"));
    await interaction.member.roles.remove("role-1");
    await interaction.guild.roles.cache.get("role-1").edit({ name: "Support", color: 0x123456 });
    const createdRole = await interaction.guild.roles.create({
        name: "Moderator",
        permissions: { toArray: () => ["ManageMessages", "KickMembers"] }
    });
    assert.equal(createdRole.id, "role-new");
    assert.equal(calls.find(call => call.path === "servers/server-1/roles" && call.method === "POST").body.permissions, "12");

    assert.ok(calls.some(call => call.path === "channels/channel-1/messages" && call.method === "POST"));
    assert.ok(calls.some(call => call.path === "servers/server-1/members/member-1/roles/role-1" && call.method === "DELETE"));
    assert.ok(calls.some(call => call.path === "servers/server-1/roles/role-1" && call.method === "PATCH"));
});

test("reads native permission masks from Matador READY metadata", () => {
    const client = {
        bot: { id: "matador-bot" },
        readyData: {
            permission_map: { manage_messages: "4", kick_members: "8" },
            servers: [{
                id: "server-1",
                roles: [{ id: "role-staff", name: "Staff", position: 5, permissions: "0" }],
                channels: [],
                members: [{ id: "member-1", permissions: "12", roles: ["role-staff"] }]
            }]
        },
        replyInteraction: async () => ({ ok: true }),
        editInteraction: async () => ({ ok: true }),
        retractInteraction: async () => ({ ok: true })
    };
    const interaction = createMatadorInteractionFacade({
        id: "permission-test",
        token: "permission-token",
        type: "chat",
        user: { id: "member-1", username: "Staff" },
        member: { id: "member-1" },
        server_id: "server-1",
        channel_id: "channel-1"
    }, { commandName: "security" }, client);

    assert.equal(interaction.memberPermissions.has(PermissionFlagsBits.ManageMessages), true);
    assert.equal(interaction.memberPermissions.has(PermissionFlagsBits.KickMembers), true);
    assert.equal(interaction.memberPermissions.has(PermissionFlagsBits.Administrator), false);
    assert.equal(interaction.member.roles.cache.first().name, "Staff",
        "partial interaction member data must not erase READY role metadata");
});

test("decodes Matador native permission bits without a configured map and exposes server-scoped channels", async () => {
    const nativePermissions = ((1n << 1n) | (1n << 10n) | (1n << 11n) | (1n << 13n) | (1n << 14n)).toString();
    const client = {
        bot: { id: "matador-bot" },
        readyData: {
            servers: [{
                id: "server-1",
                roles: [{ id: "role-staff", name: "Staff", position: 5, permissions: nativePermissions }],
                channels: [{ id: "channel-1", name: "general", kind: "text" }],
                members: [{ id: "member-1", username: "Staff", roles: ["role-staff"], permissions: nativePermissions }]
            }]
        },
        request: async () => ({ id: "message-created" }),
        replyInteraction: async () => ({ ok: true }),
        editInteraction: async () => ({ ok: true }),
        retractInteraction: async () => ({ ok: true })
    };
    const interaction = createMatadorInteractionFacade({
        id: "native-permissions",
        token: "native-permissions-token",
        type: "chat",
        user: { id: "member-1", username: "Staff" },
        member: { id: "member-1" },
        server_id: "server-1",
        channel_id: "channel-1"
    }, { commandName: "embed" }, client);

    assert.equal(interaction.memberPermissions.has(PermissionFlagsBits.ManageGuild), true);
    assert.equal(interaction.memberPermissions.has(PermissionFlagsBits.ViewChannel), true);
    assert.equal(interaction.memberPermissions.has(PermissionFlagsBits.SendMessages), true);
    assert.equal(interaction.memberPermissions.has(PermissionFlagsBits.ManageMessages), true);
    assert.equal(interaction.memberPermissions.has(PermissionFlagsBits.EmbedLinks), true);
    assert.equal(interaction.memberPermissions.has(PermissionFlagsBits.CreatePrivateThreads), false);

    const channel = await interaction.client.channels.fetch("channel-1");
    assert.equal(channel.id, "channel-1");
    assert.equal(channel.guildId, "server-1");
    assert.equal(channel.isTextBased(), true);
    assert.equal(channel.permissionsFor(interaction.member).has(PermissionFlagsBits.EmbedLinks), true);
});


test("preserves effective caller and bot permissions when Matador splits them across READY and interaction data", () => {
    const manageRolesBit = (1n << 2n).toString();
    const client = {
        bot: { id: "matador-bot", username: "Bixie" },
        readyData: {
            servers: [{
                id: "server-1",
                roles: [],
                channels: [],
                // Matador can put the bot's permission bitfield on the server
                // even when its member row exists but has no permission field.
                bot_permissions: manageRolesBit,
                members: [
                    { id: "member-1", username: "Staff", roles: [] },
                    { id: "matador-bot", username: "Bixie", roles: [] }
                ]
            }]
        }
    };
    const interaction = createMatadorInteractionFacade({
        id: "split-permissions",
        token: "split-permissions-token",
        type: "chat",
        user: { id: "member-1", username: "Staff" },
        member: { id: "member-1", roles: [] },
        // Effective caller permissions arrive on the interaction envelope,
        // not on READY's cached member object.
        member_permissions: manageRolesBit,
        server_id: "server-1"
    }, { commandName: "roles" }, client);

    assert.equal(interaction.memberPermissions.has(PermissionFlagsBits.ManageRoles), true);
    assert.equal(interaction.member.permissions.has(PermissionFlagsBits.ManageRoles), true);
    assert.equal(interaction.guild.members.me.permissions.has(PermissionFlagsBits.ManageRoles), true);
    assert.equal(interaction.guild.client.matadorNative, true);
    assert.equal(interaction.guild.matadorNative, true);
});

test("supplements partial native Matador permission maps without creating bit collisions", () => {
    const client = {
        bot: { id: "matador-bot" },
        permissionMap: { "View channels": String(1n << 10n) },
        readyData: {
            servers: [{
                id: "server-1",
                roles: [],
                channels: [],
                members: [{
                    id: "member-1",
                    username: "Member",
                    roles: [],
                    permissions: ((1n << 10n) | (1n << 11n)).toString()
                }]
            }]
        }
    };
    const interaction = createMatadorInteractionFacade({
        id: "partial-permission-map",
        token: "partial-permission-map-token",
        type: "chat",
        user: { id: "member-1", username: "Member" },
        member: { id: "member-1" },
        server_id: "server-1"
    }, { commandName: "test" }, client);

    assert.equal(interaction.memberPermissions.has(PermissionFlagsBits.ViewChannel), true);
    assert.equal(interaction.memberPermissions.has(PermissionFlagsBits.SendMessages), true,
        "missing known native bits should be supplemented when no external entry claims them");
    assert.equal(interaction.memberPermissions.has(PermissionFlagsBits.Administrator), false,
        "a reused external bit must never also decode as Administrator");
});

test("exposes Matador form values through the Discord modal fields facade", () => {
    const client = {
        replyInteraction: async () => ({ ok: true }),
        editInteraction: async () => ({ ok: true }),
        retractInteraction: async () => ({ ok: true })
    };
    const interaction = createMatadorInteractionFacade({
        id: "form-1",
        token: "form-token",
        type: "form",
        options: [{ name: "reason", value: "Se necesita ayuda." }]
    }, {}, client);

    assert.equal(interaction.isModalSubmit(), true);
    assert.equal(interaction.fields.getTextInputValue("reason"), "Se necesita ayuda.");
    assert.deepEqual(interaction.fields.getField("reason"), { value: "Se necesita ayuda." });
});

test("normalizes Matador's nested button, select-menu and form interaction envelopes", async () => {
    const interactionCalls = [];
    const client = {
        bot: { id: "matador-bot" },
        replyInteraction: async (id, token, payload) => {
            interactionCalls.push({ id, token, payload });
            return { ok: true };
        },
        editInteraction: async () => ({ ok: true }),
        retractInteraction: async () => ({ ok: true })
    };

    const button = createMatadorInteractionFacade({
        id: "button-1",
        token: "button-token",
        type: "component",
        data: {
            kind: "button",
            custom_id: "molly_dashboard_return:123",
            component_type: 2,
            user: { id: "user-1", username: "Tester" },
            server_id: "server-1",
            channel_id: "channel-1"
        }
    }, {}, client);
    assert.equal(getMatadorInteractionKind({ type: "component", data: { kind: "button" } }), "button");
    assert.equal(button.isButton(), true);
    assert.equal(button.customId, "molly_dashboard_return:123");
    assert.equal(button.guildId, "server-1");
    assert.equal(button.channelId, "channel-1");

    const menu = createMatadorInteractionFacade({
        id: "menu-1",
        token: "menu-token",
        type: "component",
        data: {
            kind: "menu",
            custom_id: "molly_dash_server_action",
            component_type: 3,
            values: [{ value: "bot_profile" }],
            message: {
                id: "message-1",
                buttons: [{ id: "molly_dashboard_return:123", label: "Volver", main: true }],
                menus: [{ id: "molly_dash_server_action", hint: "Elige una acción", choices: [{ label: "Perfil", value: "bot_profile" }] }],
                cards: [{ title: "Bixie", text: "Panel principal", color: "#a78bfa" }]
            }
        }
    }, {}, client);
    assert.equal(menu.isStringSelectMenu(), true);
    assert.deepEqual(menu.values, ["bot_profile"]);
    assert.equal(menu.message.id, "message-1");
    assert.equal(menu.message.components.length, 2);
    assert.equal(menu.message.components[0].components[0].customId, "molly_dashboard_return:123");
    assert.equal(menu.message.components[1].components[0].type, 3);
    assert.equal(menu.message.embeds[0].description, "Panel principal");

    const form = createMatadorInteractionFacade({
        type: "component",
        data: {
            id: "form-1",
            token: "form-token",
            kind: "form",
            custom_id: "bixie_ticket_description:123",
            fields: [{ name: "description", value: "Necesito ayuda." }]
        }
    }, {}, client);
    assert.equal(form.isModalSubmit(), true);
    assert.equal(form.isChatInputCommand(), false);
    assert.equal(form.id, "form-1");
    assert.equal(form.token, "form-token");
    assert.equal(form.customId, "bixie_ticket_description:123");
    assert.equal(form.fields.getTextInputValue("description"), "Necesito ayuda.");

    await form.reply({ content: "Recibido" });
    assert.equal(form.replied, true);
    assert.equal(interactionCalls[0].id, "form-1");
    assert.equal(interactionCalls[0].token, "form-token");
});

test("creates a Bixie-compatible message facade from Matador MESSAGE_CREATE", async () => {
    const calls = [];
    const client = {
        bot: { id: "bixie-bot", name: "Bixie" },
        readyData: {
            servers: [{
                id: "server-1",
                roles: [],
                channels: [{ id: "channel-1", name: "general", kind: "text" }]
            }]
        },
        request: async (path, options = {}) => {
            calls.push({ path, options });
            return { id: "sent-1", channel_id: "channel-1" };
        }
    };
    const message = createMatadorMessageFacade({
        id: "message-1",
        server_id: "server-1",
        channel_id: "channel-1",
        content: "b;hug <@user-2>",
        author: { id: "user-1", username: "Tester", bot: false },
        mentions: [{ id: "user-2", username: "Target", bot: false }]
    }, client);

    assert.ok(message);
    assert.equal(message.id, "message-1");
    assert.equal(message.guild.id, "server-1");
    assert.equal(message.channelId, "channel-1");
    assert.equal(message.author.id, "user-1");
    assert.equal(message.mentions.users.get("user-2").username, "Target");

    await message.reply("Hola desde Matador");
    assert.equal(calls[0].path, "channels/channel-1/messages");
    assert.equal(calls[0].options.method, "POST");
    assert.equal(calls[0].options.body.content, "Hola desde Matador");
});

test("resolves category actions and validates required fields, types and choices", () => {
    const warnRoute = {
        commandName: "mod",
        subcommand: "warn",
        options: [
            { name: "user", kind: "person", required: true },
            { name: "reason", kind: "text", required: true },
            { name: "severity", kind: "text", required: false, choices: ["low", "high"] }
        ]
    };
    const routes = new Map([["mod-warn", warnRoute]]);
    const selected = resolveMatadorCategorySelection({
        type: "chat",
        data: {
            options: [
                { name: "action", value: "mod-warn" },
                { name: "arguments", value: "{\"user\":\"123\",\"reason\":\"Test\",\"severity\":\"high\"}" }
            ]
        }
    }, routes);

    assert.equal(selected.selectedName, "mod-warn");
    assert.equal(selected.targetRoute, warnRoute);
    assert.deepEqual(selected.argumentValues, { user: "123", reason: "Test", severity: "high" });
    assert.equal(selected.error, null);

    assert.equal(resolveMatadorCategorySelection({ options: { action: "mod-warn", arguments: "{" } }, routes).error, "invalid_json");
    assert.equal(resolveMatadorCategorySelection({ options: { action: "mod-warn", arguments: "[]" } }, routes).error, "invalid_shape");
    assert.equal(resolveMatadorCategorySelection({ options: { action: "mod-warn", arguments: "{}" } }, routes).error, "missing_required");
    assert.equal(resolveMatadorCategorySelection({ options: { action: "mod-warn", arguments: "{\"user\":\"123\",\"reason\":true}" } }, routes).error, "invalid_type");
    assert.equal(resolveMatadorCategorySelection({ options: { action: "mod-warn", arguments: "{\"user\":\"123\",\"reason\":\"Test\",\"severity\":\"medium\"}" } }, routes).error, "invalid_choice");
    assert.equal(resolveMatadorCategorySelection({ options: { action: "mod-warn", arguments: "{\"user\":\"123\",\"reason\":\"Test\",\"extra\":1}" } }, routes).error, "unknown_options");
    assert.deepEqual(resolveMatadorCategorySelection({ options: {} }, routes, { commandName: "security" }).targetRoute, { commandName: "security" });

    assert.deepEqual(validateMatadorRouteArguments({ options: [] }, {}), null);
});

test("preserves already-native Matador buttons and menus when updating a message", () => {
    const payload = toMatadorPayload({
        content: "Panel",
        buttons: [{ label: "Volver", id: "panel:back", main: true }],
        menus: [{ id: "panel:select", hint: "Elige", choices: [{ label: "A", value: "a" }] }]
    });

    assert.deepEqual(payload.buttons, [{ label: "\u2060Volver", id: "panel:back", main: true }]);
    assert.deepEqual(payload.menus, [{
        id: "panel:select",
        hint: "Elige",
        choices: [{ label: "A", value: "a" }]
    }]);
});

test("converts Discord channel, role and user select components to Matador choice menus", () => {
    const payload = toMatadorPayload({
        components: [{
            components: [
                { type: 8, custom_id: "admin:channel", placeholder: "Elige un canal", channel_types: [0, 2] },
                { type: 6, custom_id: "admin:role", placeholder: "Elige un rol" },
                { type: 5, custom_id: "admin:member", placeholder: "Elige una persona" }
            ]
        }]
    }, {
        channels: new Map([
            ["text-1", { id: "text-1", name: "general", type: 0 }],
            ["voice-1", { id: "voice-1", name: "reunión", type: 2 }],
            ["category-1", { id: "category-1", name: "Community", type: 4 }]
        ]),
        roles: new Map([["role-1", { id: "role-1", name: "Moderación" }]]),
        members: new Map([["member-1", { id: "member-1", displayName: "Nachi", user: { id: "member-1", username: "nachi" } }]])
    });

    assert.deepEqual(payload.menus.map(menu => menu.id), ["admin:channel", "admin:role", "admin:member"]);
    assert.deepEqual(payload.menus[0].choices.map(choice => choice.value), ["text-1", "voice-1"]);
    assert.deepEqual(payload.menus[0].choices.map(choice => choice.label), ["# general", "# reunión"]);
    assert.deepEqual(payload.menus[1].choices, [{ value: "role-1", label: "@ Moderación" }]);
    assert.deepEqual(payload.menus[2].choices, [{ value: "member-1", label: "Nachi" }]);
});

test("restores the original Discord selector type when Matador returns a generic menu event", () => {
    toMatadorPayload({
        components: [{
            components: [
                { type: 8, custom_id: "admin:choose-channel", placeholder: "Canal" },
                { type: 6, custom_id: "admin:choose-role", placeholder: "Rol" },
                { type: 5, custom_id: "admin:choose-user", placeholder: "Persona" },
                { type: 7, custom_id: "admin:choose-target", placeholder: "Persona o rol" }
            ]
        }]
    }, {
        channels: [{ id: "channel-1", name: "general", type: 0 }],
        roles: [{ id: "role-1", name: "Staff" }],
        members: [{ id: "member-1", displayName: "Nachi" }]
    });

    const client = {
        replyInteraction: async () => ({ ok: true }),
        editInteraction: async () => ({ ok: true }),
        retractInteraction: async () => ({ ok: true })
    };
    const makeMenu = customId => createMatadorInteractionFacade({
        id: "menu-" + customId,
        token: "menu-token",
        kind: "menu",
        custom_id: customId,
        values: ["selected-id"]
    }, {}, client);

    assert.equal(makeMenu("admin:choose-channel").isChannelSelectMenu(), true);
    assert.equal(makeMenu("admin:choose-role").isRoleSelectMenu(), true);
    assert.equal(makeMenu("admin:choose-user").isUserSelectMenu(), true);
    assert.equal(makeMenu("admin:choose-target").isMentionableSelectMenu(), true);
});

test("Matador interaction replies populate Discord entity selectors from its own server snapshot", async () => {
    let sentPayload = null;
    const client = {
        bot: { id: "bixie-bot" },
        readyData: {
            servers: [{
                id: "matador-server",
                channels: [{ id: "matador-channel", name: "anuncios", kind: "text" }],
                roles: [{ id: "matador-role", name: "Equipo" }],
                members: [{ id: "matador-user", username: "moderator", display_name: "Moderación" }]
            }]
        },
        replyInteraction: async (_id, _token, payload) => { sentPayload = payload; return { ok: true }; },
        editInteraction: async () => ({ ok: true }),
        retractInteraction: async () => ({ ok: true })
    };
    const interaction = createMatadorInteractionFacade({
        id: "interaction-selector",
        token: "selector-token",
        type: "chat",
        server_id: "matador-server",
        user: { id: "matador-user", username: "moderator" }
    }, { commandName: "dashboard" }, client);

    await interaction.reply({
        content: "Elige dónde publicar:",
        components: [{ components: [{
            type: 8,
            custom_id: "bixie:admin-channel",
            placeholder: "Canal de anuncios",
            channel_types: [0]
        }] }]
    });

    assert.deepEqual(sentPayload.menus[0].choices, [{ value: "matador-channel", label: "# anuncios" }]);
});

test("accepts the documented Matador button Interaction shape (kind, name and argument)", () => {
    const client = {
        replyInteraction: async () => ({ ok: true }),
        editInteraction: async () => ({ ok: true }),
        retractInteraction: async () => ({ ok: true })
    };
    const interaction = createMatadorInteractionFacade({
        id: "sdk-button-1",
        token: "sdk-button-token",
        kind: "button",
        name: "molly_dash_open_section:security",
        argument: "security",
        user: { id: "member-1", username: "moderator" },
        server_id: "server-1",
        channel_id: "channel-1"
    }, {}, client);

    assert.equal(getMatadorInteractionKind({
        id: "sdk-button-1", token: "sdk-button-token", kind: "button",
        name: "molly_dash_open_section:security", argument: "security"
    }), "button");
    assert.equal(interaction.isButton(), true);
    assert.equal(interaction.customId, "molly_dash_open_section:security");
    assert.equal(interaction.argument, "security");
    assert.equal(interaction.id, "sdk-button-1");
    assert.equal(interaction.token, "sdk-button-token");
});

test("accepts the documented Matador menu Interaction shape and reads values", () => {
    const client = {
        replyInteraction: async () => ({ ok: true }),
        editInteraction: async () => ({ ok: true }),
        retractInteraction: async () => ({ ok: true })
    };
    const interaction = createMatadorInteractionFacade({
        id: "sdk-menu-1",
        token: "sdk-menu-token",
        kind: "menu",
        name: "molly_embed_field:member-1",
        argument: "member-1",
        values: ["description"],
        user: { id: "member-1", username: "moderator" },
        server_id: "server-1",
        channel_id: "channel-1"
    }, {}, client);

    assert.equal(getMatadorInteractionKind({
        id: "sdk-menu-1", token: "sdk-menu-token", kind: "menu",
        name: "molly_embed_field:member-1", values: ["description"]
    }), "menu");
    assert.equal(interaction.isStringSelectMenu(), true);
    assert.equal(interaction.customId, "molly_embed_field:member-1");
    assert.deepEqual(interaction.values, ["description"]);
    assert.equal(interaction.argument, "member-1");
});

test("unwraps Matador events containing a nested Interaction object", () => {
    const client = {
        replyInteraction: async () => ({ ok: true }),
        editInteraction: async () => ({ ok: true }),
        retractInteraction: async () => ({ ok: true })
    };
    const raw = {
        event_id: "gateway-event-1",
        interaction: {
            id: "nested-menu-1",
            token: "nested-menu-token",
            kind: "menu",
            name: "molly_dash_security_subtarget:captcha:default",
            argument: "captcha:default",
            values: ["verification_roles"],
            user: { id: "member-1", username: "moderator" }
        }
    };
    const interaction = createMatadorInteractionFacade(raw, {}, client);
    assert.equal(getMatadorInteractionKind(raw), "menu");
    assert.equal(interaction.id, "nested-menu-1");
    assert.equal(interaction.token, "nested-menu-token");
    assert.equal(interaction.customId, "molly_dash_security_subtarget:captcha:default");
    assert.deepEqual(interaction.values, ["verification_roles"]);
});

test("restores legacy Matador CAPTCHA and embed pagination component IDs", () => {
    const client = {
        replyInteraction: async () => ({ ok: true }),
        editInteraction: async () => ({ ok: true }),
        retractInteraction: async () => ({ ok: true })
    };

    const captcha = createMatadorInteractionFacade({
        id: "captcha-menu",
        token: "captcha-token",
        kind: "menu",
        custom_id: "molly_dash_security_subtargetdefault",
        user: { id: "member-1", username: "moderator" }
    }, {}, client);
    assert.equal(captcha.customId, "molly_dash_security_subtarget:captcha:default");
    assert.equal(captcha.isStringSelectMenu(), true);

    const page = createMatadorInteractionFacade({
        id: "embed-page",
        token: "embed-token",
        kind: "button",
        custom_id: "molly_embed_pagenext:0",
        user: { id: "member-1", username: "moderator" }
    }, {}, client);
    assert.equal(page.customId, "molly_embed_page:member-1:next:0");
    assert.equal(page.isButton(), true);
});

test("responds to Matador suggestion interactions using the choices field", async () => {
    const calls = [];
    const client = {
        replyInteraction: async (id, token, payload) => {
            calls.push({ id, token, payload });
            return { ok: true };
        },
        editInteraction: async () => ({ ok: true }),
        retractInteraction: async () => ({ ok: true })
    };
    const interaction = createMatadorInteractionFacade({
        id: "suggest-1",
        token: "suggest-token",
        type: "suggest",
        options: [{ name: "mode", value: "pi" }]
    }, {}, client);

    assert.equal(interaction.isAutocomplete(), true);
    await interaction.respond([{ name: "pink", value: "pink" }]);
    assert.deepEqual(calls[0].payload, { choices: ["pink"] });
});

test("publishes up to 99 native commands and an autocomplete overflow command without duplicates", () => {
    const manyCommands = Array.from({ length: 110 }, (_, index) => ({
        name: "extra-" + String(index).padStart(3, "0"),
        description: "Comando adicional " + index,
        type: 1,
        options: []
    }));
    const coreCommands = [
        { name: "hug", description: "Envía un abrazo.", type: 1, options: [{ type: 6, name: "usuario", description: "Destinatario", required: true }] },
        { name: "kiss", description: "Envía un beso.", type: 1, options: [{ type: 6, name: "usuario", description: "Destinatario", required: true }] },
        { name: "cry", description: "Expresa tristeza.", type: 1, options: [] },
        { name: "community", description: "Comunidad", type: 1, options: [{ type: 1, name: "test", description: "Prueba la categoría", options: [] }] },
        { name: "mod", description: "Moderación", type: 1, options: [{ type: 1, name: "warn", description: "Aviso", options: [] }] },
        { name: "balance", description: "Saldo", type: 1, options: [] },
        { name: "ping", description: "Estado", type: 1, options: [] },
        { name: "help", description: "Ayuda", type: 1, options: [] },
        { name: "embed", description: "Creador de embeds", type: 1, options: [] }
    ];
    const catalog = buildMatadorCommandCatalog([manyCommands.concat(coreCommands)]);

    assert.equal(catalog.commands.length, 100);
    assert.equal(catalog.availableCount, 119);
    assert.equal(catalog.directCount, 99);
    assert.equal(catalog.overflowCount, 20);
    assert.equal(catalog.commands.at(-1).name, "bixie-more");
    assert.equal(new Set(catalog.commands.map(command => command.name)).size, catalog.commands.length);
    assert.ok(catalog.commands.every(command => command.kind === undefined));
    assert.ok(catalog.routes.has("community-test"));
    assert.ok(catalog.routes.has("mod-warn"));
    assert.ok(catalog.routes.has("balance"));
    assert.ok(catalog.routes.has("ping"));
    assert.ok(catalog.routes.has("embed"), "the embed editor must keep a direct native command slot");
    assert.ok(catalog.commands.some(command => command.name === "embed"));
    assert.ok(catalog.routes.get("hug"));
    assert.deepEqual(catalog.commands.find(command => command.name === "hug").options.map(option => option.kind), ["person"]);
    assert.ok(catalog.routes.get("bixie-more").overflowRoutes.has("extra-109"));
});
test("never accepts a Matador command cap greater than the platform maximum", () => {
    const commands = Array.from({ length: 105 }, (_, index) => ({
        name: "item-" + index,
        description: "Elemento",
        type: 1,
        options: []
    }));
    const catalog = buildMatadorCommandCatalog([commands], { maxCommands: 500 });
    assert.ok(catalog.commands.length <= 100);
    assert.equal(catalog.directCount, 99);
    assert.equal(catalog.overflowCount, 7);
});


test("maps Matador permission aliases to Discord permission flags without escalating staff", () => {
    const permissions = createMatadorPermissionView(["manage_messages", "kick_users", "timeout_members"]);

    assert.equal(permissions.has(PermissionFlagsBits.ManageMessages), true);
    assert.equal(permissions.has(PermissionFlagsBits.KickMembers), true);
    assert.equal(permissions.has(PermissionFlagsBits.ModerateMembers), true);
    assert.equal(permissions.has(PermissionFlagsBits.ManageGuild), false);
    assert.equal(permissions.has(PermissionFlagsBits.Administrator), false);
    assert.equal(permissions.has([
        PermissionFlagsBits.ManageMessages,
        PermissionFlagsBits.KickMembers
    ]), true);
    assert.equal(permissions.has([
        PermissionFlagsBits.ManageMessages,
        PermissionFlagsBits.ManageGuild
    ]), false);
});

test("reads Matador decimal permission bitfields and nested permission objects", () => {
    const expected = PermissionFlagsBits.ManageGuild | PermissionFlagsBits.ManageMessages;
    const permissions = createMatadorPermissionView({
        effective_permissions: expected.toString()
    });

    assert.equal(permissions.has(PermissionFlagsBits.ManageGuild), true);
    assert.equal(permissions.has(PermissionFlagsBits.ManageMessages), true);
    assert.equal(permissions.has(PermissionFlagsBits.Administrator), false);
});

test("keeps Matador runtime command sources independent from Discord feature builders", () => {
    const source = fs.readFileSync(new URL("../platforms/matador/command-sources.js", import.meta.url), "utf8");
    assert.match(source, /command-catalogue\.json/);
    assert.doesNotMatch(source, /economyFeatures\.js|moderationFeatures\.js|SlashCommandBuilder|from ["']discord\.js["']/);
});
 
test("loads a complete Matador-native snapshot without reading Discord command registries", async () => {
    const catalog = await loadMatadorCommandCatalog();

    assert.equal(catalog.source, "matador-native-snapshot");
    assert.equal(catalog.language, "es-CO");
    assert.equal(catalog.commands.length, 100);
    assert.equal(catalog.availableCount, 192);
    assert.equal(catalog.directCount, 99);
    assert.equal(catalog.overflowCount, 93);
    assert.equal(catalog.duplicateCount, 0);
    assert.equal(catalog.unsupportedContextCount, 0);
    assert.ok(catalog.routes instanceof Map);
    assert.equal(catalog.routes.size, 100);
    assert.ok(catalog.routes.has("security"));
    assert.ok(catalog.routes.has("verification-setup"));
    assert.ok(catalog.commands.some(command => command.name === "verification-setup"));
    assert.ok(catalog.commands.find(command => command.name === "verification-setup").options.some(option => option.name === "channel" && option.kind === "channel"));
    assert.equal(catalog.routes.has("official-admin"), false);
    assert.equal(catalog.routes.has("wrong"), false);

    const overflow = catalog.routes.get("bixie-more");
    assert.ok(overflow?.overflow === true);
    assert.ok(overflow.overflowRoutes instanceof Map);
    assert.equal(overflow.overflowRoutes.size, 93);
    assert.ok(overflow.overflowRoutes.has("celebrate"));
});

test("does not publish unsupported user/message context-menu commands", () => {
    const catalog = buildMatadorCommandCatalog([[
        { name: "Inspect user", description: "User context", type: 2, options: [] },
        { name: "Quote message", description: "Message context", type: 3, options: [] },
        { name: "status", description: "Status", type: 1, options: [] }
    ]]);

    assert.equal(catalog.unsupportedContextCount, 2);
    assert.equal(catalog.commands.some(command => command.name === "inspect-user"), false);
    assert.equal(catalog.commands.some(command => command.name === "quote-message"), false);
    assert.equal(catalog.routes.has("status"), true);
});

test("removes Unicode and Discord custom emoji from every Matador-visible string", () => {
    assert.equal(stripMatadorEmojis("🌷 Hello <:bixie:123456789012345678> :sparkles:"), "Hello");
    const payload = toMatadorPayload({
        content: "🌷 Announcement <:bixie:123456789012345678>",
        embeds: [{
            title: "💜 Bixie",
            description: "✨ Update available",
            fields: [{ name: "🌸 Status", value: "✅ Ready" }],
            footer: { text: "🌷 Bixie" }
        }],
        components: [{
            components: [{ type: 2, custom_id: "bixie:open", label: "💜 Open" }]
        }]
    });

    assert.equal(payload.content, "Announcement");
    assert.equal(payload.cards[0].title, "Bixie");
    assert.equal(payload.cards[0].text, "Update available");
    assert.deepEqual(payload.cards[0].fields, [{ name: "Status", value: "Ready" }]);
    assert.equal(payload.cards[0].footer, "Bixie");
    assert.equal(payload.buttons[0].label.replace(/^\u2060/, ""), "Open");
});

test("deduplicates different Discord routes that collapse to the same Matador command name", () => {
    const catalog = buildMatadorCommandCatalog([[
        { name: "🌷help", description: "Help menu", type: 1, options: [] },
        { name: "help", description: "Help menu", type: 1, options: [] }
    ]]);

    assert.equal(catalog.commands.filter(command => command.name === "help").length, 1);
    assert.equal(catalog.routes.has("help"), true);
    assert.equal(catalog.duplicateCount, 1);
    assert.equal(catalog.commands.some(command => /\p{Extended_Pictographic}/u.test(command.name)), false);
});


test("preserves animated GIF and attachment image URLs in Matador cards", () => {
    const result = toMatadorPayload({
        embeds: [{
            title: "Bixie banner",
            image: { url: "https://cdn.example.test/bixie-banner.gif" },
            thumbnail: { url: "https://cdn.example.test/bixie-avatar.webp" }
        }]
    });
    assert.equal(result.cards[0].image, "https://cdn.example.test/bixie-banner.gif");
    assert.equal(result.cards[0].thumbnail, "https://cdn.example.test/bixie-avatar.webp");
});

test("resolves attachment:// GIF banners and keeps Matador component forms", () => {
    const result = toMatadorPayload({
        embeds: [{ image: { url: "attachment://banner.gif" } }],
        form: {
            id: "bixie-settings",
            title: "Ajustes",
            fields: [{ id: "name", label: "Nombre" }]
        }
    }, {
        attachments: [{ name: "banner.gif", url: "https://cdn.example.test/banner.gif" }]
    });
    assert.equal(result.cards[0].image, "https://cdn.example.test/banner.gif");
    assert.deepEqual(result.form, {
        id: "bixie-settings",
        title: "Ajustes",
        fields: [{ id: "name", label: "Nombre" }]
    });
});

test("limits Matador forms to the documented ten-field schema", () => {
    const fields = Array.from({ length: 12 }, (_, index) => ({
        id: "field-" + index,
        label: "Field " + index,
        long: index % 2 === 0,
        required: false,
        placeholder: "Not part of the native schema"
    }));
    const result = toMatadorPayload({
        form: { id: "test-form", title: "Test form", fields }
    });
    assert.equal(result.form.fields.length, 10);
    assert.deepEqual(Object.keys(result.form.fields[0]).sort(), ["id", "label", "long"]);
    assert.deepEqual(result.form.fields[0], { id: "field-0", label: "Field 0", long: true });
    const shortForm = toMatadorPayload({
        form: { id: "short-form", title: "Short form", fields: [{ id: "name", label: "Name", long: false }] }
    });
    assert.deepEqual(shortForm.form.fields[0], { id: "name", label: "Name" });
    assert.throws(() => toMatadorPayload({
        form: { id: "empty-form", title: "Empty form", fields: [] }
    }), /between 1 and 10 valid fields/);
});

test("finishes the interaction when Matador rejects a dashboard form", async () => {
    const replies = [];
    const started = collectMatadorDashboardText({
        __matador: true,
        user: { id: "user-form-error" },
        guildId: "server-form-error",
        async show_form() {
            throw new Error("Forms need an id, a title and 1 to 10 fields");
        },
        async reply(payload) {
            replies.push(payload);
            return { ok: true };
        }
    }, "Enter an embed title", 256);

    await new Promise(resolve => setImmediate(resolve));
    assert.equal(await started, null);
    assert.equal(pendingMatadorDashboardInputCount(), 0);
    assert.equal(replies.length, 1);
    assert.equal(replies[0].private, true);
    assert.match(replies[0].content, /Nothing was changed/);
});

test("routes native Matador dashboard form submissions back to the waiting text collector", async () => {
    let openedForm = null;
    const started = collectMatadorDashboardText({
        __matador: true,
        user: { id: "user-1" },
        guildId: "server-1",
        async show_form(id, title, fields) {
            openedForm = { id, title, fields };
            return { ok: true };
        }
    }, "Escribe el título del embed", 256);

    await new Promise(resolve => setImmediate(resolve));
    assert.ok(openedForm);
    assert.equal(openedForm.title, "Edit embed field");
    assert.match(openedForm.id, /^bixie-text-[a-z0-9]+-[a-z0-9]+$/);
    assert.equal(openedForm.fields[0].id, "text");
    assert.equal(Object.hasOwn(openedForm.fields[0], "required"), false);
    assert.equal(Object.hasOwn(openedForm.fields[0], "long"), false);
    assert.equal(pendingMatadorDashboardInputCount(), 1);

    const replies = [];
    const form = createMatadorInteractionFacade({
        id: "form-submit-1",
        token: "form-submit-token",
        kind: "form",
        custom_id: openedForm.id,
        server_id: "server-1",
        user: { id: "user-1" },
        options: [{ id: "text", value: "Título de prueba" }]
    }, {}, {
        bot: { id: "matador-bot" },
        readyData: { servers: [{ id: "server-1", roles: [], channels: [], members: [] }] },
        replyInteraction: async (id, token, payload) => {
            replies.push({ id, token, payload });
            return { ok: true };
        },
        editInteraction: async () => ({ ok: true }),
        retractInteraction: async () => ({ ok: true })
    });

    assert.equal(form.formId, openedForm.id);
    assert.equal(await handleMatadorDashboardTextForm(form), true);
    assert.equal(await started, "Título de prueba");
    assert.equal(pendingMatadorDashboardInputCount(), 0);
    assert.equal(replies.length, 1);
    assert.match(replies[0].payload.content, /Respuesta recibida/);
});

test("reads button, menu, and modal interactions from Matador kind", () => {
    const client = {
        replyInteraction: async () => ({ ok: true }),
        editInteraction: async () => ({ ok: true }),
        retractInteraction: async () => ({ ok: true })
    };
    const button = createMatadorInteractionFacade({
        id: "button-1", token: "token", kind: "button", name: "bixie:open",
        user: { id: "user-1" }
    }, {}, client);
    const menu = createMatadorInteractionFacade({
        id: "menu-1", token: "token", kind: "menu", name: "bixie:pick",
        values: ["one"], user: { id: "user-1" }
    }, {}, client);
    const form = createMatadorInteractionFacade({
        id: "form-1", token: "token", kind: "form", name: "bixie:submit",
        options: [{ name: "reason", value: "ready" }], user: { id: "user-1" }
    }, {}, client);
    assert.equal(button.isButton(), true);
    assert.equal(menu.isStringSelectMenu(), true);
    assert.deepEqual(menu.values, ["one"]);
    assert.equal(form.isModalSubmit(), true);
    assert.equal(form.fields.getTextInputValue("reason"), "ready");
});

test("uses Matador native member, ban, DM, channel-message and slowmode routes", async () => {
    const calls = [];
    const client = {
        bot: { id: "matador-bot", name: "Bixie" },
        permissionMap: JSON.stringify({ view_channel: "4", send_messages: "8" }),
        readyData: {
            servers: [{
                id: "server-1",
                name: "Server",
                default_role_id: "everyone",
                roles: [
                    { id: "everyone", name: "@everyone", position: 0, permissions: "0" },
                    { id: "staff", name: "Staff", position: 5, permissions: "0" }
                ],
                channels: [{ id: "channel-1", name: "general", kind: "text", position: 1 }],
                members: [{ id: "actor-1", username: "Admin", roles: ["staff"], permission_names: ["manage_messages"] }]
            }]
        },
        async request(path, options = {}) {
            calls.push({ path, method: options.method || "GET", body: options.body });
            if (path === "dms") return { id: "dm-channel-1" };
            if (path.startsWith("channels/channel-1/messages") && (options.method || "GET") === "GET") {
                return [{ id: "message-1", content: "Latest" }];
            }
            if (path.endsWith("/messages")) return { id: "message-2" };
            return { ok: true };
        },
        async replyInteraction() { return { ok: true }; },
        async editInteraction() { return { ok: true }; },
        async retractInteraction() { return { ok: true }; }
    };
    const interaction = createMatadorInteractionFacade({
        id: "interaction-1", token: "token", kind: "chat",
        user: { id: "actor-1", username: "Admin" },
        member: { id: "actor-1", roles: ["staff"], permission_names: ["manage_messages"] },
        server_id: "server-1", channel_id: "channel-1"
    }, {}, client);

    const target = await interaction.guild.members.fetch("target-1");
    await target.kick();
    await interaction.guild.members.ban("target-2", { reason: "Rule" });
    await interaction.guild.members.unban("target-2");
    await target.user.send("Bixie aviso");
    const verificationDm = await interaction.user.createDM();
    assert.equal(verificationDm.id, "dm-channel-1");
    await verificationDm.send("Código de verificación");
    const channel = await interaction.guild.channels.fetch("channel-1");
    const messages = await channel.messages.fetch({ limit: 10 });
    assert.equal(messages.first().id, "message-1");
    await channel.setRateLimitPerUser(30, "Slowmode");
    await channel.permissionOverwrites.edit(interaction.guild.roles.everyone, { ViewChannel: false });

    assert.ok(calls.some(call => call.path === "servers/server-1/members/target-1" && call.method === "DELETE"));
    assert.ok(calls.some(call => call.path === "servers/server-1/bans/target-2" && call.method === "PUT"));
    assert.ok(calls.some(call => call.path === "servers/server-1/bans/target-2" && call.method === "DELETE"));
    assert.ok(calls.filter(call => call.path === "dms" && call.method === "POST").length >= 2,
        "member.user.send() and interaction.user.createDM() should both open native Matador DMs");
    assert.ok(calls.some(call => call.path === "channels/dm-channel-1/messages" && call.method === "POST"));
    assert.ok(calls.some(call => call.path === "channels/channel-1/messages?limit=10" && call.method === "GET"));
    assert.ok(calls.some(call => call.path === "channels/channel-1" && call.body.rate_limit_per_user === 30));
    assert.ok(calls.some(call => call.path === "channels/channel-1/overwrites/everyone" && call.method === "PUT"));
});


test("creates a Matador emoji through its media upload and server emoji endpoints", async () => {
    const calls = [];
    const client = {
        bot: { id: "matador-bot", name: "Bixie" },
        readyData: { servers: [{
            id: "server-1",
            roles: [],
            channels: [],
            emojis: []
        }] },
        async uploadMedia(bytes, contentType) {
            calls.push({ path: "media", contentType, size: bytes.length });
            return "u-gif-picture";
        },
        async request(path, options = {}) {
            calls.push({ path, method: options.method || "GET", body: options.body });
            if (path === "servers/server-1/emoji" && options.method === "POST") return { id: "emoji-1", name: options.body.name };
            return { ok: true };
        },
        async replyInteraction() { return { ok: true }; },
        async editInteraction() { return { ok: true }; },
        async retractInteraction() { return { ok: true }; }
    };
    const interaction = createMatadorInteractionFacade({
        id: "interaction-emoji", token: "token", kind: "chat",
        user: { id: "user-1" }, server_id: "server-1", channel_id: "channel-1"
    }, {}, client);
    const emoji = await interaction.guild.emojis.create(Buffer.from("GIFDATA"), "Bixie_Cute");
    assert.equal(emoji.id, "emoji-1");
    assert.equal(emoji.name, "bixie_cute");
    assert.deepEqual(calls[0], { path: "media", contentType: "image/png", size: 7 });
    assert.ok(calls.some(call => call.path === "servers/server-1/emoji" && call.body.picture === "u-gif-picture"));
    await interaction.guild.emojis.delete("emoji-1");
    assert.ok(calls.some(call => call.path === "servers/server-1/emoji/emoji-1" && call.method === "DELETE"));
});



test("preserves numeric Matador option choices and validates their native types", () => {
    const catalog = buildMatadorCommandCatalog([[
        {
            name: "measure",
            description: "Selecciona una medida",
            type: 1,
            options: [{
                type: 4,
                name: "level",
                description: "Nivel numérico",
                choices: [
                    { name: "Uno", value: 1 },
                    { name: "Dos", value: 2 },
                    { name: "Tres", value: 3 }
                ]
            }]
        }
    ]]);

    const route = catalog.routes.get("measure");
    assert.deepEqual(route.options[0].choices, [1, 2, 3]);
    assert.equal(validateMatadorRouteArguments(route, { level: 2 }), null);
    assert.equal(validateMatadorRouteArguments(route, { level: 4 }).code, "invalid_choice");
    assert.equal(validateMatadorRouteArguments(route, { level: "2" }).code, "invalid_type");
});

test("maps the SDK private flag to Matador's private message field", () => {
    assert.deepEqual(
        toMatadorPayload({ content: "Solo tú puedes ver esto.", private: true }),
        { content: "Solo tú puedes ver esto.", private: true }
    );
    assert.deepEqual(
        toMatadorPayload({ content: "Respuesta diferida privada", wait: true, private: true }),
        { content: "Respuesta diferida privada", wait: true, private: true }
    );
});

test("exposes the documented native Interaction fields and response helpers", async () => {
    const calls = [];
    const client = {
        bot: { id: "matador-bot" },
        async replyInteraction(id, token, payload, options) {
            calls.push({ method: "POST", id, token, payload, options });
            return { ok: true, id: "reply-1" };
        },
        async editInteraction(id, token, payload) {
            calls.push({ method: "PATCH", id, token, payload });
            return { ok: true, id: "reply-1" };
        },
        async retractInteraction(id, token) {
            calls.push({ method: "DELETE", id, token });
            return { ok: true };
        },
        async request(path, options = {}) {
            calls.push({ method: options.method || "GET", path, body: options.body });
            return { id: "message-followup", channel_id: "channel-1" };
        }
    };
    const interaction = createMatadorInteractionFacade({
        id: "interaction-native",
        token: "interaction-token",
        kind: "button",
        name: "vote:yes",
        channel_id: "channel-1",
        user: { id: "user-1" },
        options: [{ name: "note", value: "hello" }]
    }, {}, client);

    assert.equal(interaction.kind, "button");
    assert.equal(interaction.name, "vote:yes");
    assert.equal(interaction.argument, "yes");
    assert.equal(interaction.channel_id, "channel-1");
    assert.equal(interaction.bot, client);
    assert.equal(interaction.options.note, "hello");

    await interaction.wait({ content: "Un momento…", private: true });
    assert.deepEqual(calls[0].payload, { content: "Un momento…", wait: true, private: true });
    assert.equal(interaction.deferred, true);

    await interaction.edit("Listo.");
    assert.equal(calls[1].method, "PATCH");
    assert.deepEqual(calls[1].payload, { content: "Listo." });
    assert.equal(interaction.deferred, false);

    const formInteraction = createMatadorInteractionFacade({
        id: "interaction-form-native",
        token: "form-token",
        kind: "chat",
        name: "feedback",
        channel_id: "channel-1",
        user: { id: "user-1" }
    }, {}, client);
    await formInteraction.show_form("feedback", "Enviar opinión", [
        { id: "comment", label: "Comentario", long: true }
    ]);
    assert.deepEqual(calls[2].payload, {
        form: {
            id: "feedback",
            title: "Enviar opinión",
            fields: [{ id: "comment", label: "Comentario", long: true }]
        }
    });
    assert.deepEqual(calls[2].options, { skipBixieTranslation: true });

    const suggestionInteraction = createMatadorInteractionFacade({
        id: "interaction-suggest-native",
        token: "suggest-token",
        kind: "suggest",
        name: "lookup",
        channel_id: "channel-1",
        user: { id: "user-1" }
    }, {}, client);
    await suggestionInteraction.suggest(["Uno", "Dos"]);
    assert.deepEqual(calls[3].payload, {
        choices: ["Uno", "Dos"]
    });

    await interaction.delete();
    assert.equal(calls[4].method, "DELETE");
});

test("automatically sends wait before the Matador five-second interaction deadline", async () => {
    const calls = [];
    const client = {
        interactionAckTimeoutMs: 10,
        async replyInteraction(id, token, payload) {
            calls.push({ method: "POST", id, token, payload });
            return { ok: true, id: "deferred-reply" };
        },
        async editInteraction(id, token, payload) {
            calls.push({ method: "PATCH", id, token, payload });
            return { ok: true, id: "deferred-reply" };
        },
        async retractInteraction() { return { ok: true }; }
    };
    const interaction = createMatadorInteractionFacade({
        id: "slow-interaction",
        token: "slow-token",
        kind: "chat",
        name: "slow-command",
        channel_id: "channel-1",
        user: { id: "user-1" }
    }, {}, client);

    await new Promise(resolve => setTimeout(resolve, 25));
    assert.equal(calls.length, 1);
    assert.deepEqual(calls[0].payload, {
        content: "Bixie está procesando tu solicitud…",
        wait: true
    });
    assert.equal(interaction.deferred, true);

    await interaction.edit("Operación terminada.");
    assert.equal(calls[1].method, "PATCH");
    assert.deepEqual(calls[1].payload, { content: "Operación terminada." });
});

test("followUp sends a separate channel message instead of editing the interaction reply", async () => {
    const calls = [];
    const client = {
        replyInteraction: async (...args) => {
            calls.push({ method: "POST", args });
            return { ok: true };
        },
        editInteraction: async (...args) => {
            calls.push({ method: "PATCH", args });
            return { ok: true };
        },
        retractInteraction: async () => ({ ok: true }),
        request: async (path, options = {}) => {
            calls.push({ method: options.method || "GET", path, body: options.body });
            return { id: "followup-1", channel_id: "channel-1" };
        }
    };
    const interaction = createMatadorInteractionFacade({
        id: "interaction-followup",
        token: "token",
        kind: "chat",
        name: "ping",
        channel_id: "channel-1",
        user: { id: "user-1" }
    }, {}, client);

    await interaction.reply({ content: "Primera respuesta" });
    const followup = await interaction.followUp({ content: "Mensaje adicional" });

    assert.equal(followup.id, "followup-1");
    assert.deepEqual(calls.map(call => call.method), ["POST", "POST"]);
    assert.equal(calls[1].path, "channels/channel-1/messages");
    assert.deepEqual(calls[1].body, { content: "Mensaje adicional" });
    await assert.rejects(
        interaction.followUp({ content: "No publicar", private: true }),
        /no documenta respuestas privadas adicionales/
    );
});


test("classifies Matador dashboard CAPTCHA action menus as string selectors", () => {
    const interaction = createMatadorInteractionFacade({
        id: "captcha-actions-1",
        token: "token",
        kind: "menu",
        name: "molly_dash_captcha_actions:default",
        values: ["toggle"],
        user: { id: "admin-1" },
        server_id: "server-1"
    }, {}, {
        readyData: { servers: [{ id: "server-1", roles: [], channels: [] }] },
        replyInteraction: async () => ({ ok: true }),
        editInteraction: async () => ({ ok: true })
    });

    assert.equal(interaction.isAnySelectMenu(), true);
    assert.equal(interaction.isStringSelectMenu(), true);
    assert.deepEqual(interaction.values, ["toggle"]);
});

test("channel facade includes nested category channels and calculates effective permissions", async () => {
    const permissionMap = {
        view_channel: "1",
        send_messages: "2",
        embed_links: "4",
        manage_roles: "8"
    };
    const client = {
        bot: { id: "bot-1", name: "Bixie" },
        permissionMap: JSON.stringify(permissionMap),
        readyData: {
            servers: [{
                id: "server-1",
                default_role_id: "everyone",
                roles: [
                    { id: "everyone", name: "@everyone", permissions: "0" },
                    { id: "staff", name: "Staff", permissions: "8", position: 5 }
                ],
                categories: [{
                    id: "staff-category",
                    name: "STAFF",
                    kind: "category",
                    channels: [{
                        id: "private-channel",
                        name: "staff-chat",
                        kind: "text",
                        overwrites: [
                            { target: "everyone", member: false, type: 0, allow: "0", deny: "1" },
                            { target: "staff", member: false, type: 0, allow: "7", deny: "0" }
                        ]
                    }]
                }],
                channels: [],
                members: [{
                    id: "bot-1",
                    user: { id: "bot-1", username: "Bixie", bot: true },
                    roles: ["staff"],
                    permissions: []
                }]
            }]
        },
        request: async () => ({ ok: true }),
        replyInteraction: async () => ({ ok: true }),
        editInteraction: async () => ({ ok: true })
    };
    const interaction = createMatadorInteractionFacade({
        id: "channel-permissions-1",
        token: "token",
        kind: "button",
        name: "test:open",
        user: { id: "bot-1", bot: true },
        member: { id: "bot-1", roles: ["staff"] },
        server_id: "server-1",
        channel_id: "private-channel"
    }, {}, client);

    const channel = await interaction.guild.channels.fetch("private-channel");
    assert.equal(channel.guildId, "server-1");
    assert.equal(channel.parentId, "staff-category");
    assert.equal(channel.permissionsFor(interaction.guild.members.me).has([
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.EmbedLinks,
        PermissionFlagsBits.ManageRoles
    ]), true);
    assert.equal(channel.permissionsFor(interaction.guild.members.me).has(PermissionFlagsBits.Administrator), false);
});

test("deferUpdate waits locally and editReply updates the original Matador component message", async () => {
    const calls = [];
    const client = {
        async replyInteraction(id, token, payload, options) {
            calls.push({ method: "POST", id, token, payload, options });
            return { ok: true };
        },
        async editInteraction(id, token, payload) {
            calls.push({ method: "PATCH", id, token, payload });
            return { ok: true };
        },
        async retractInteraction() { return { ok: true }; }
    };
    const interaction = createMatadorInteractionFacade({
        id: "component-update-1",
        token: "component-token",
        kind: "menu",
        name: "molly_dash_channel:verification_channel:default",
        values: ["channel-1"],
        user: { id: "admin-1" }
    }, {}, client);

    await interaction.deferUpdate();
    assert.equal(calls.length, 0, "deferUpdate must not send the undocumented wait(update=true) shape");
    await interaction.editReply({ content: "Canal guardado" });
    assert.equal(calls.length, 1);
    assert.equal(calls[0].method, "POST");
    assert.deepEqual(calls[0].payload, {
        content: "Canal guardado",
        update: true
    });
});


test("maps Matador's complete role permission labels to Bixie capabilities without inventing absent thread permissions", () => {
    const permissions = createMatadorPermissionView([
        "View channels",
        "Manage channels",
        "Manage roles",
        "View audit log",
        "Manage server",
        "Manage events",
        "Manage webhooks",
        "Create invites",
        "Manage nicknames",
        "Time out members",
        "Kick members",
        "Ban members",
        "Send messages",
        "Read history",
        "Attach files",
        "Embed links",
        "Use app commands",
        "Add reactions",
        "Mention everyone",
        "Manage messages",
        "Connect",
        "Speak",
        "Share screen and camera",
        "Mute members",
        "Move members"
    ]);

    const supported = [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.ManageChannels,
        PermissionFlagsBits.ManageRoles,
        PermissionFlagsBits.ViewAuditLog,
        PermissionFlagsBits.ManageGuild,
        PermissionFlagsBits.ManageEvents,
        PermissionFlagsBits.ManageWebhooks,
        PermissionFlagsBits.CreateInstantInvite,
        PermissionFlagsBits.ManageNicknames,
        PermissionFlagsBits.ModerateMembers,
        PermissionFlagsBits.KickMembers,
        PermissionFlagsBits.BanMembers,
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.ReadMessageHistory,
        PermissionFlagsBits.AttachFiles,
        PermissionFlagsBits.EmbedLinks,
        PermissionFlagsBits.UseApplicationCommands,
        PermissionFlagsBits.AddReactions,
        PermissionFlagsBits.MentionEveryone,
        PermissionFlagsBits.ManageMessages,
        PermissionFlagsBits.Connect,
        PermissionFlagsBits.Speak,
        PermissionFlagsBits.Stream,
        PermissionFlagsBits.MuteMembers,
        PermissionFlagsBits.MoveMembers
    ];
    for (const permission of supported) {
        assert.equal(permissions.has(permission), true, "Matador permission should map: " + permission.toString());
    }

    // Matador's supplied list has no individual emoji permission. In Matador,
    // Manage server is the only available gate for the Emoji settings area.
    assert.equal(permissions.has(PermissionFlagsBits.ManageGuildExpressions), true);
    assert.equal(permissions.has(PermissionFlagsBits.CreateGuildExpressions), true);

    // Thread-specific permissions are absent and must not be silently granted
    // by Manage channels or Send messages.
    assert.equal(permissions.has(PermissionFlagsBits.ManageThreads), false);
    assert.equal(permissions.has(PermissionFlagsBits.CreatePublicThreads), false);
    assert.equal(permissions.has(PermissionFlagsBits.CreatePrivateThreads), false);
    assert.equal(permissions.has(PermissionFlagsBits.SendMessagesInThreads), false);
});


test("resolves Matador DM channels from nested API response envelopes", () => {
    assert.equal(resolveMatadorDmChannelId({ data: { id: "dm-data-1" } }), "dm-data-1");
    assert.equal(resolveMatadorDmChannelId({ result: { channel: { channel_id: "dm-result-2" } } }), "dm-result-2");
    assert.equal(resolveMatadorDmChannelId({ data: { dm_channel: { id: "dm-nested-3" } } }), "dm-nested-3");
    assert.equal(resolveMatadorDmChannelId({ conversation: { conversation_id: "dm-conversation-4" } }), "dm-conversation-4");
    assert.equal(resolveMatadorDmChannelId({ data: { user: { id: "not-a-channel" } } }), "");
});

test("does not auto-defer the Matador embed field menu before opening its form", async () => {
    const calls = [];
    const client = {
        interactionAckTimeoutMs: 10,
        bot: { id: "matador-bot", name: "Bixie" },
        readyData: { servers: [{ id: "server-1", roles: [], channels: [], members: [] }] },
        async replyInteraction(id, token, payload, options) {
            calls.push({ method: "POST", id, token, payload, options });
            return { ok: true };
        },
        async editInteraction(id, token, payload) {
            calls.push({ method: "PATCH", id, token, payload });
            return { ok: true };
        },
        async retractInteraction() { return { ok: true }; }
    };
    const interaction = createMatadorInteractionFacade({
        id: "embed-field-menu-1",
        token: "embed-field-token",
        kind: "menu",
        name: "molly_embed_field:user-1",
        values: ["title"],
        user: { id: "user-1" },
        server_id: "server-1",
        channel_id: "channel-1"
    }, {}, client);

    await new Promise(resolve => setTimeout(resolve, 25));
    assert.equal(calls.length, 0, "the watchdog must not acknowledge a form-opening menu first");

    await interaction.show_form("bixie-text-test-1", "Edit embed field", [
        { id: "text", label: "Value" }
    ]);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].method, "POST", "the native form must be the first interaction response");
    assert.deepEqual(calls[0].payload, {
        form: {
            id: "bixie-text-test-1",
            title: "Edit embed field",
            fields: [{ id: "text", label: "Value" }]
        }
    });
    assert.deepEqual(calls[0].options, { skipBixieTranslation: true });
});
