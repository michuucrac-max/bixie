# Building Matador bots with Bixie

This guide explains how to build a Matador bot, adapt a Discord project and work with the Node.js adapter used by Bixie. It separates confirmed Matador behaviour from Bixie's implementation choices.

**Community credits:** Theo shared the link to the first Matador documentation page. **el pana XD thats Me :3** contributed the app-checked Matador permission table, Python command-creation examples and the `STAFF` / `SAFE` permission-policy masks. The Python SDK reference contains the full table and annotated code.

For the Python SDK interface, see [MATADOR_SDK_REFERENCE.md](MATADOR_SDK_REFERENCE.md). For deployment and current integration limits, see [MATADOR_SETUP.md](MATADOR_SETUP.md).

## Before you start: SDK, API and adapter

There are three different things to keep separate:

1. The **Python SDK** documented at [matador.bjarnos.dev/matador.html](https://matador.bjarnos.dev/matador.html). It exposes a Bot class and decorators such as @bot.command.
2. The **Matador HTTP API and Gateway**, which an application can use directly with an HTTP client and WebSocket connection.
3. **Bixie's Node.js adapter**, which implements the HTTP and Gateway connection and converts supported Matador payloads into a limited interface that existing Bixie handlers can use.

The shared reference is for Python. It does not define an official JavaScript SDK with Discord.js-compatible classes. Do not copy Python decorators into JavaScript, and do not assume that a Discord route or permission exists on Matador.

## 1. Create an application and prepare credentials

Create a bot application in the Matador developer portal. Use the bot token issued for that application.

For local development, keep credentials in an environment file that is not committed:

~~~env
MATADOR_TOKEN=your_matador_bot_token
MATADOR_APP_ID=your_application_id
MATADOR_URL=https://matador.chat
MATADOR_TEST_SERVER_ID=your_test_server_id
~~~

For Bixie's combined Altare deployment, see [MATADOR_SETUP.md](MATADOR_SETUP.md) for the full environment list. Discord's TOKEN and Matador's MATADOR_TOKEN are separate credentials.

Never expose bot tokens, interaction tokens or Authorization headers in logs, screenshots or public issue reports.

## 2. The platform model

Discord and Matador have different clients, events, command registries, components and permission systems. Shared business rules can be reused, but platform requests and data objects need separate adapters.

A suitable layout for a Node.js bot is:

~~~text
src/
  platforms/
    matador/
      client.js
      gateway.js
      commands.js
      interactions.js
      permissions.js
    discord/
      client.js
      commands.js
      interactions.js
  features/
    moderation.js
    community.js
    profiles.js
~~~

The features layer should receive the minimum data it needs. It should not depend directly on Discord.js or on Matador's raw Gateway object.

### Keep server data isolated

For a multi-server bot:

- Preserve the server_id from each event and interaction.
- Store each server's configuration under its own server ID.
- Check the caller's permissions in the server where the command was used.
- Do not combine channels, roles or member snapshots from different servers.
- Treat missing information as unknown, not as permission.
- Never use the official server's structure as a template for unrelated communities.

Bixie's official server is used only for explicitly configured official-server operations. Other Matador servers keep their own roles and channels.

## 3. First API request with cURL

The Bixie adapter authenticates requests with the bot token in the Authorization header. A basic bot identity request can be tested with:

~~~bash
curl https://matador.chat/api/v1/bot \
  -H "Authorization: Bot $MATADOR_TOKEN" \
  -H "Accept: application/json"
~~~

Keep the token in an environment variable. Do not paste a real token into a terminal transcript that will be shared.

A successful identity request confirms HTTP authentication. It does not prove that the Gateway is connected, commands are registered or a bot can use every API resource.

## 4. Node.js without an official JavaScript SDK

A minimal Node.js client needs three pieces:

- an authenticated HTTP client;
- a WebSocket connection to the Gateway;
- a dispatcher that routes events to application handlers.

The following is a structural example, not an official Matador package:

~~~js
import WebSocket from "ws";

const baseUrl = process.env.MATADOR_URL || "https://matador.chat";
const token = process.env.MATADOR_TOKEN;

async function request(route, options = {}) {
  if (!token) throw new Error("MATADOR_TOKEN is missing");

  const response = await fetch(new URL("/api/v1/" + route, baseUrl), {
    method: options.method || "GET",
    headers: {
      Authorization: "Bot " + token,
      Accept: "application/json",
      ...(options.body ? { "Content-Type": "application/json" } : {})
    },
    ...(options.body ? { body: JSON.stringify(options.body) } : {})
  });

  const body = await response.text();
  const data = body ? JSON.parse(body) : null;

  if (!response.ok) {
    const error = new Error(data?.message || "Matador request failed");
    error.status = response.status;
    error.code = data?.code || "matador_api_error";
    throw error;
  }

  return data;
}

const socketUrl = new URL("/api/v1/gateway", baseUrl);
socketUrl.protocol = socketUrl.protocol === "https:" ? "wss:" : "ws:";

const socket = new WebSocket(socketUrl, {
  headers: { Authorization: "Bot " + token }
});

socket.on("message", raw => {
  const packet = JSON.parse(raw.toString());
  const type = packet?.t;
  const data = packet?.d;

  if (type === "READY") {
    console.log("Matador Gateway ready");
  } else if (type === "MESSAGE_CREATE") {
    console.log("Message received:", data?.id, data?.channel_id);
  }
});
~~~

This example demonstrates the separation of HTTP and Gateway. It is not a complete reconnecting production client. Bixie's adapter adds bounded rate-limit retries, media uploads, interaction responses, cache updates and reconnection handling.

## 5. Python SDK

The shared Python reference documents:

~~~python
from matador import Bot

bot = Bot(
    token="YOUR_BOT_TOKEN",
    app="YOUR_APP_ID",
    test_server="YOUR_TEST_SERVER_ID"
)

@bot.command("ping", "Check the bot connection")
async def ping(interaction):
    await interaction.reply("Pong.", private=True)

bot.run()
~~~

Use a test server while developing. The SDK reference warns that starting a bot replaces the application's full command list. Do not run an incomplete test bot against the production application.

For installation, option types, component handlers, forms and response timing, use [MATADOR_SDK_REFERENCE.md](MATADOR_SDK_REFERENCE.md).

## 6. Commands and command catalogues

The documented Python decorator is:

~~~python
@bot.command(name, about=None, *, options=(), **fields)
~~~

The SDK documents the following option types:

| Type | Use |
|---|---|
| text | Text input |
| number | Numeric input |
| flag | Boolean input |
| person | Member or user selector |
| channel | Channel selector |
| role | Role selector |

An omitted optional value arrives as None, unless the handler sets its own default.

Matador has a maximum of 100 application commands. Discord's nested command groups do not map directly to Matador's command structure. Bixie's current compatibility bridge flattens nested routes into names such as /mod-warn and provides /bixie-more with autocomplete for overflow routes.

### Do not publish a partial command list

Command registration replaces the application's list. Before making a catalogue change:

1. Build the complete list.
2. Check names, descriptions and option schemas.
3. Check that every command has a dispatcher route.
4. Test the catalogue on a test server or application.
5. Publish the complete list, not a partial feature group.

### Bixie's current catalogue migration status

Matador has its own sections and route allowlist in `platforms/matador/command-manifest.json` and `platforms/matador/command-registry.js`. Its production command definitions are maintained directly in `platforms/matador/command-catalogue.json`. The live runtime reads that native catalogue and does not import Discord's command registry, query Discord's registered commands or load Discord feature command builders.

The JSON catalogue is Matador's source of truth. Edit it when adding or changing a Matador command, option, selector or route; update the Matador manifest when changing the allowed root commands. The runtime validates both the catalogue structure and its route coverage against Matador's own allowlist. The current catalogue contains 100 native commands covering 192 routes, including 93 additional routes behind `/bixie-more`. Run the Matador command-bridge tests after changing it. Never use Discord's command catalogue as an automatic source for Matador.

## 7. Messages, cards and components

Do not assume that Discord's EmbedBuilder, ActionRowBuilder or component payloads can be sent unchanged to Matador.

Bixie's adapter converts the supported portions of a Discord-shaped payload into Matador fields:

- message content;
- cards;
- buttons;
- menus;
- forms;
- private responses;
- media URLs and uploaded attachments.

A component identifier is a stable key between the published message and its handler. Keep IDs separate from the visible label, and validate all values received from buttons and menus.

### Buttons

The Python SDK documents @bot.button(id). A handler registered for "vote" can also receive IDs such as "vote:yes". The suffix is exposed as interaction.argument.

Use interaction.update() when the original component message needs to change. Use reply() when a separate response is required.

### Menus

The SDK documents @bot.menu(id). Selected values arrive in interaction.values. Validate them against an allow-list on the server; the visible menu is not an authorisation boundary.

### Forms

The SDK documents @bot.form(id) and interaction.show_form(id, title, fields). Submitted values arrive in interaction.options.

Bixie's Matador dashboard text editor uses native forms to collect text. It does not depend on Discord message collectors. Keep form field IDs stable and validate the submitted content and length.

### Private and long-running responses

Use private=True for a private response. The SDK documents an initial five-second interaction window. For longer work, call wait() first, then use edit() to send the result within the documented follow-up window.

## 8. Gateway events

The Matador SDK reference documents events including:

- READY
- MESSAGE_CREATE and MESSAGE_UPDATE
- MEMBER_JOIN, MEMBER_LEAVE and MEMBER_UPDATE
- USER_UPDATE
- CHANNEL_CREATE and CHANNEL_DELETE
- SERVER_CREATE, SERVER_UPDATE and SERVER_DELETE
- REACTION_ADD and REACTION_REMOVE
- VOICE, VOICE_END and VOICE_MOVE

### Member event payloads

The documented member event fields used by Bixie's adapter are:

| Event | Fields |
|---|---|
| MEMBER_JOIN | server_id, member |
| MEMBER_UPDATE | server_id, member |
| MEMBER_LEAVE | server_id, user_id |

Join and update events contain the member information. A leave event may only identify the user, so a bot that needs to send a farewell must retain the previous member snapshot until the event has been dispatched.

Bixie connects these events to its welcome, farewell and member-update handlers. Boost-role automation still needs live confirmation that Matador's update payload exposes a reliable before-and-after boost state.

### READY is a snapshot, not a complete database

Treat READY as the initial state Matador has supplied to the bot. Do not assume it contains every member, role or channel. Apply later events only to the server identified by the event, and merge partial updates without discarding unrelated cached fields.

## 9. Direct messages

The Python SDK exposes bot.dms.open(users=[user_id]), which maps to POST /dms. The returned conversation is used as the channel for sending a message.

The public API audit reviewed by Bixie marks bot DM creation as not refused, but not completed in its test. The route is therefore implemented, but delivery needs a live test with the actual bot application.

Bixie's verification flow attempts to send the challenge through a direct message. If Matador rejects that request, Bixie attempts a private interaction response. It does not reveal the challenge in the public verification channel. If both private routes fail, the user receives an error and the challenge is not disclosed.

## 10. Multi-server isolation

Always use the server ID received with the event or interaction. Do not use a configured home-server ID as a filter or as a substitute for the current server.

For each action:

1. Resolve the current server ID.
2. Resolve the member, channel or role within that server.
3. Check the caller's permissions in the same server.
4. Pass that server ID to the native API operation.
5. Update only that server's local cache.

An unknown server or missing identifier should result in a rejected or skipped operation, not a guessed match.

## 11. Channels, categories and private permissions

The shared SDK reference lists resources such as channels, roles, members and servers, but it does not specify every method or response shape. Confirm an operation before depending on it.

Private channels require a supported permission overwrite and complete permission mapping. Never convert unknown permission bits into broader access.

## 12. Matador's native permissions

Matador permissions are a separate bitfield; Discord permission values must never be reused here. A bit index is converted to its decimal mask using `1 << bit_index`. Combine masks with `|` and test them with `&`.

The app-checked mapping supplied by **el pana XD thats Me :3**, including the decimal masks, unmapped bit 12 and the Python `STAFF` / `SAFE` policies, is maintained in [MATADOR_SDK_REFERENCE.md — Permissions](MATADOR_SDK_REFERENCE.md). Use that section as the canonical copy rather than creating a second, potentially divergent permission table.

The contributor's `STAFF` grouping is a local policy for recognising members who should be protected from other moderators and AutoMod. It is not a Matador role type. The `SAFE` mask is a conservative allow-list for roles the bot may grant; any unlisted or unknown bit is rejected. Do not expand that allow-list until a permission has been identified and checked in Matador.

Bixie's adapter keeps Matador's native permission mapping isolated in `platforms/matador/command-bridge.js`. Discord permission flags are converted only at the adapter boundary, and missing or unknown Matador bits are not treated as broader access.

## 13. Media, files and GIFs

The adapter can upload supported image files and replace attachment:// references with returned media URLs. Matador cards need public media URLs. A local path or a Discord-only attachment reference is not a public Matador media URL.

The SDK source documents media upload separately from sending a message. Upload success does not, on its own, publish the media to a channel.

## 14. Errors and diagnostics

The documented ApiError exposes status, code and message. Log those fields with the route, event type and server ID where appropriate.

Do not log bot tokens, interaction tokens, authorisation headers, private message content or full callback URLs.

A 403 usually requires a permissions review; repeating the same request will not grant access. Respect Matador's rate-limit responses and back off rather than creating repeated requests.

## 15. Bixie integration audit — 28 December 2026

### Community tests

The /community test route must be handled as its own command path. A test command should use the selected event and current server; it must not infer a Discord-only event payload for Matador.

### Member events

The Matador adapter handles MEMBER_JOIN, MEMBER_LEAVE and MEMBER_UPDATE and routes them to the shared community handlers. Every event is scoped to its own server ID. The leave handler uses the retained member snapshot.

Boost transitions still need a live gateway test to confirm the before-and-after state in Matador's update payload.

### Verification DMs

Bixie calls POST /dms through the Matador adapter and posts the verification challenge to the returned conversation. The public API audit did not complete the bot DM test, so a real application test remains necessary.

If the DM route fails, Bixie uses Matador's private interaction response. It does not post the challenge publicly. If both delivery methods fail, the challenge is not disclosed.

### Interactions, forms and selectors

The adapter supports Matador button, menu and form events and maps their payloads to supported Bixie component handlers. It also provides a native form for dashboard text entry.

This does not mean every Discord component is available on Matador. Unsupported context-menu targets or control types must remain unavailable until their native event schema is confirmed.

### Command and catalogue status

Matador's production command source is the native `command-catalogue.json` file. `command-sources.js` loads and validates only that file and Matador's own allowlist. There is no runtime or build-time dependency on Discord command builders.

### What a successful startup proves

A log showing HTTP authentication, Gateway connection, READY and a registered catalogue proves that those startup steps completed. It does not prove that every handler, private DM, form, selector, media upload or administrative API operation has been tested against Matador.

## 16. What to reuse and what to rewrite

| Discord bot component | Recommendation |
|---|---|
| Business rules and calculations | Reuse where they do not depend on platform objects. |
| Database models and application state | Reuse with an explicit platform and server context where needed. |
| Handlers that depend directly on Discord.js | Extract the business logic and keep platform calls in the Discord adapter. |
| Discord Slash catalogue | Keep it separate from the generated Matador-native snapshot and registry. |
| Embeds and components | Convert to Matador cards, buttons, menus and forms. |
| Permissions and overwrites | Rebuild the mapping; never copy Discord bitfields. |
| Guild, role, channel and member cache | Rebuild from Matador snapshots and events. |
| Command registration and dispatch | Keep separate per platform. |
| Logs and telemetry | Share the log format but include platform, server, event and route. |

## 17. Tests before production

1. Use a test application and server.
2. Test the bot identity request.
3. Connect the Gateway and wait for READY.
4. Test MESSAGE_CREATE.
5. Run a fast command and a private response.
6. Test one button, menu and form.
7. Test a card with an image and a GIF.
8. Test an administrative operation in a server where changes can be reverted.
9. Check private-channel permissions with an account that should not have access.
10. Simulate a rate limit and Gateway disconnect.
11. Confirm that test command registration does not alter the production catalogue.

Run Bixie's Matador suite with:

~~~bash
npm run test:matador
~~~

Automated tests check the local adapter contract and simulated API responses. They do not replace live checks using a Matador bot token or prove that every API route is available.

## 18. Community credits

- **Theo** — shared the link to the first Matador SDK documentation page.
- **el pana XD thats Me :3** — supplied the app-checked permission mapping, Python command-creation examples and conservative `STAFF` / `SAFE` role-policy masks.

See [MATADOR_SDK_REFERENCE.md](MATADOR_SDK_REFERENCE.md) for the full permission table and Python implementation.

## Repository references

- platforms/matador/adapter.js: HTTP API, Gateway, interaction responses and cache updates.
- platforms/matador/command-bridge.js: command conversion, message payloads, permissions and platform facades.
- platforms/matador/command-dispatcher.js: command, component and member-event routing.
- platforms/matador/command-manifest.json: Matador-owned command sections and routes.
- platforms/matador/command-registry.js: validation and access to Matador's own route sets.
- platforms/matador/runtime.js: startup, events, reconnect, registration and status.
- platforms/matador/server-sync.js: structure utilities, limited to explicitly requested official-server operations.
- MATADOR_SETUP.md: Altare setup and current integration limits.
- MATADOR_SDK_REFERENCE.md: Python SDK reference.
- examples/matador/node-bot.mjs: standalone Node.js example.
- examples/matador/python-bot.py: Python example using the documented SDK.

Keep three evidence levels separate: the Python SDK interface in the shared reference; the HTTP routes and Gateway events used by Bixie's own adapter; and Bixie's architecture decisions. The Python reference is not an OpenAPI specification. When a route, permission, field or signature is undocumented, inspect or confirm it and test it on a test server. Do not enable it in production based on guesswork.
