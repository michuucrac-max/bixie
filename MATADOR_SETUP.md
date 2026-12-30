# Bixie on Matador

Bixie can connect to Discord and Matador from the same Node.js process. Discord keeps its existing client and event flow. Matador uses a separate token, HTTP client, Gateway connection, command dispatcher and per-server cache.

**Community credits:** Theo shared the link to the first Matador SDK documentation page. **el pana XD thats Me :3** supplied the app-checked permission table and Python command examples. The detailed permission policies are documented in `MATADOR_SDK_REFERENCE.md`.

For a developer guide and SDK details, see [MATADOR_DEVELOPERS.md](MATADOR_DEVELOPERS.md) and [MATADOR_SDK_REFERENCE.md](MATADOR_SDK_REFERENCE.md).

## Separate platform architecture

The combined Altare process uses `npm start`. The platform-specific entry points are:

```bash
npm run start:discord
npm run start:matador
npm start
```

- `npm run start:discord` starts Discord without the Matador Gateway.
- `npm run start:matador` starts Matador without creating a Discord client.
- `npm start` starts both platforms in Altare's combined process.

Discord and Matador keep separate clients, event listeners, command dispatchers, component handlers, permission adapters and command route maps. Shared business logic may be reused through a platform adapter; platform-specific objects and payloads must not cross those boundaries.

### Command catalogue status

Matador has its own section and route allowlist in `platforms/matador/command-manifest.json`, validated by `platforms/matador/command-registry.js`. Its live runtime loads `platforms/matador/command-catalogue.json` through `platforms/matador/command-sources.js`. It does not load Discord's command registry or Discord feature builders to register Matador commands.

The native Matador catalogue is maintained independently and currently contains 100 native commands covering 192 feature routes, including the 93 additional routes served by `/bixie-more`. Matador replaces the full application command list when registering, so never publish a partial list. Edit the Matador catalogue and its manifest directly, then run `npm run test:matador`.

## Altare environment variables

Configure these values under Altare → Bixie → Environment:

- `MATADOR_TOKEN`: the Matador bot token.
- `MATADOR_URL`: `https://matador.chat`.
- `MATADOR_APP_ID`: the Matador application ID.
- `BIXIE_HOME_GUILD_ID`: `1578155596480249927`, the official Discord server used only for explicitly requested Discord-side operations and status context. It is not used to source Matador command definitions, and its structure is not copied to Matador.
- `MATADOR_SYNC_COMMANDS`: set to `true` to register the application command list.
- `MATADOR_TEST_SERVER_ID`: leave empty in production; use it only to scope a test registration.
- `MATADOR_SERVER_ID`: the official Matador server shown on the status page. It does not enable role or channel changes.
- `MATADOR_PERMISSION_MAP`: optional JSON map for overriding native permission values when a specific installation requires it.

Do not reuse Discord's `TOKEN` as `MATADOR_TOKEN`. Never store either token in Git, screenshots or public logs.

`MATADOR_REGISTER_PING` is obsolete. It previously registered only `/ping` and could replace the rest of the Matador command list. Do not enable it.

## Startup

Keep Altare's combined process:

```bash
git pull --ff-only origin main && npm start
```

When `MATADOR_TOKEN` is configured, Bixie:

1. Starts Discord using the existing `TOKEN`.
2. Authenticates with Matador using `Authorization: Bot <token>`.
3. Opens the Matador Gateway at `/api/v1/gateway`.
4. Waits for Matador's `READY` snapshot.
5. Registers the current global Matador command catalogue.
6. Keeps Matador's own route map and per-server cache.
7. Leaves Matador roles, channels, categories and permission overwrites untouched during startup.

If the Matador token is absent, Bixie runs on Discord only. A Matador connection or registration error is logged without cancelling Discord startup.

## Commands and selectors

Matador supports up to 100 native commands per application. Bixie publishes high-priority commands individually and uses `/bixie-more` with autocomplete for overflow routes. The build-time exporter flattens source subcommands into Matador-native command names because Matador does not expose the same nested command structure. Runtime registration reads the flattened snapshot.

People, channels and roles are represented by Matador's native selectors where the source command provides those option types. Selectors are populated from the server that owns the interaction, not from the official Discord server. A selector can show only resources present in the Matador snapshot; it must not invent missing members, channels or roles.

The generated Matador-native snapshot uses one application-wide registration in production. `MATADOR_TEST_SERVER_ID` is reserved for isolated tests. Do not register a partial test catalogue against the production application, because registration replaces the entire list.

## Member events and community automation

Matador's documented Gateway events `MEMBER_JOIN`, `MEMBER_LEAVE` and `MEMBER_UPDATE` are connected to Bixie's shared community handlers.

- `MEMBER_JOIN` updates the member snapshot and calls `handleGuildMemberAdd`, which runs the configured welcome flow and entry actions.
- `MEMBER_LEAVE` retains the previous member snapshot long enough to call `handleGuildMemberRemove` and send the configured farewell.
- `MEMBER_UPDATE` supplies previous and current member snapshots to `handleGuildMemberUpdate`, which processes supported member changes.

Every event is scoped to its own `server_id`. Events without a known server or member ID are ignored and logged; a member from one server is never inserted into another server's cache.

Boost announcements still need a live test confirming that Matador's update payload contains the before-and-after boost state. The event bridge is connected, but that specific payload detail is not yet confirmed.

## Verification messages and DMs

Bixie opens a private conversation through Matador's documented `POST /dms` operation with a `users` array, then sends the challenge to the returned channel.

There is an important limitation: the public API audit we reviewed marks bot DM creation as not refused, but not completed in its test. A live DM delivery test with Bixie's actual Matador application is still required.

Verification does not expose the challenge in the public channel when that DM request fails. Bixie instead attempts to show the challenge in the original interaction using Matador's `private: true` response field. If Matador rejects both private routes, the user receives an error and the challenge is not posted publicly.

## Native Matador permissions

Bixie uses Matador's own permission bitfield. Discord permission values are not interchangeable with Matador's. The bit positions and decimal masks below were supplied by **el pana XD thats Me :3** and checked in the Matador app. The `matador-chat` library is an unofficial reference, so Bixie's adapter isolates these values and permits overrides through `READY` metadata or `MATADOR_PERMISSION_MAP`.

| Permission | Bit index | Decimal value |
|---|---:|---:|
| Administrator | 0 | 1 |
| Manage server | 1 | 2 |
| Manage roles | 2 | 4 |
| Manage channels | 3 | 8 |
| Create invites | 4 | 16 |
| Kick members | 5 | 32 |
| Ban members | 6 | 64 |
| Time out members | 7 | 128 |
| View audit log | 8 | 256 |
| Manage webhooks | 9 | 512 |
| View channel | 10 | 1,024 |
| Send messages | 11 | 2,048 |
| Unmapped — no confirmed name | 12 | 4,096 (unmapped) |
| Manage messages | 13 | 8,192 |
| Embed links | 14 | 16,384 |
| Attach files | 15 | 32,768 |
| Read history | 16 | 65,536 |
| Mention everyone | 17 | 131,072 |
| Add reactions | 18 | 262,144 |
| Use app commands | 19 | 524,288 |
| Connect | 20 | 1,048,576 |
| Speak | 21 | 2,097,152 |
| Share screen and camera | 22 | 4,194,304 |
| Mute members | 23 | 8,388,608 |
| Move members | 24 | 16,777,216 |
| Manage events | 25 | 33,554,432 |
| Manage nicknames | 26 | 67,108,864 |

Bit 12 has no confirmed name in the supplied mapping; 4,096 is shown only as the mathematical mask for that position, not as a usable permission. Thread permissions are not invented or mapped to broader capabilities. Emoji management uses **Manage server** as its local authorisation gate because the published list has no separate emoji permission.

See [matador-chat/permissions.py](https://github.com/Bjarnos/matador-chat/blob/main/matador/permissions.py). PyPI identifies this library as unofficial and unaffiliated with Matador. Verify any future bitfield change against a current `READY` snapshot or with Matador support.

## Official server structure

Bixie does not import or reconcile Discord structure into Matador during startup. It does not create, edit, reorder or delete Matador roles, categories, channels or permission overwrites. This is intentional: every Matador community keeps its own structure and manages it through Matador or its native tools.

The official Matador server ID is used for the status page and for explicitly requested structural operations only. Other Matador servers receive the global command catalogue but keep their own channels and roles.

## Messages and media

The message mirror is limited to public posts created by Bixie itself in mapped channels. It does not copy member messages, staff conversations, tickets or private logs.

The adapter converts supported cards, buttons, menus, forms and images. Local files are uploaded through Matador media endpoints and `attachment://` references are replaced with the returned media URL.

## Current limits

- A Gateway snapshot is not a complete list of every member, role or channel.
- The bot API does not document a general GET endpoint for fetching any member.
- Boost-state details still need live verification.
- Bot DM creation is implemented from the documented SDK operation but still needs a live test.
- Matador voice-room management is not enabled until the required native voice and member-move operations are confirmed.
- Context-menu targets are not published until their event payload and handler are verified.
- Private channel overwrites require complete permission mappings.

When a required resource is missing, Bixie must report it rather than fabricate a successful result.

## Project files

- `platforms/matador/adapter.js`: HTTP API, interaction responses and Gateway WebSocket.
- `platforms/matador/command-bridge.js`: option, payload and member/role/channel adapters.
- `platforms/matador/command-dispatcher.js`: Matador command, component and member-event dispatch.
- `platforms/matador/runtime.js`: connection, reconnect, command registration and status.
- `platforms/matador/index.js`: standalone Matador process entry point.
- `PLATFORM_ARCHITECTURE.md`: platform boundaries and remaining catalogue migration.

## Credits

- **Theo** — shared the link to the first Matador SDK documentation page.
- **el pana XD thats Me :3** — supplied the permission map checked in the app, Python command examples and the `STAFF` / `SAFE` role-policy masks.

For the full permission table and Python policy code, see [MATADOR_SDK_REFERENCE.md](MATADOR_SDK_REFERENCE.md).

## Tests

Run the Matador suite with:

```bash
npm run test:matador
```

The suite covers authentication, Gateway connection and reconnect, command and component adaptation, autocomplete, prefix messages, media uploads, official-server-only structure sync, per-server cache updates, DM route handling, member lifecycle events and permission mappings.

Automated tests do not replace live checks in Matador. After deployment, test `/embed`, a button, a menu, a form, a moderated action, a real verification DM and the private-interaction fallback.

## Staff access

Bixie translates Matador permission names to the capabilities expected by its controllers. For example, `manage_server` maps to `ManageGuild`, `manage_messages` to `ManageMessages`, `moderate_members` or `timeout_members` to `ModerateMembers`, and `kick_users` / `ban_users` to the matching moderation permissions.

This does not turn every staff member into an administrator. Each action retains its own permission check. Moderation tools require the relevant moderation capability; server security and configuration remain restricted to people who can manage the server.
