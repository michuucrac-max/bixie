# Bixie platform architecture

Bixie shares business logic where it is useful, but Discord and Matador have separate platform layers. A Matador interaction must not be turned into a Discord interaction merely to satisfy a library. Each platform keeps its own entry point, connection, events, components, client and permission adapter.

## Entry points and processes

| Entry point | Responsibility |
|---|---|
| `index.js` | Altare's combined launcher. Starts Discord and Matador in one process. |
| `platforms/discord/index.js` | Discord client, Gateway, commands, components, events and shutdown. |
| `platforms/matador/index.js` | Matador runtime, Gateway, commands, components, forms, events and shutdown. |
| `platforms/matador/state.js` | Minimal bridge allowing the web portal and combined launcher to read Matador runtime status. |

Available npm commands:

```bash
npm start
npm run start:discord
npm run start:matador
```

Altare should keep `npm start` for the full service. `npm run start:discord` starts Discord only. `npm run start:matador` starts the Matador Gateway and dispatcher without creating a Discord client.

**Command registration is now native and independent.** Standalone Matador reads the generated command snapshot and its route map without importing Discord's command registry or querying Discord's application commands. Do not run two instances with the same Discord or Matador token.

## Matador layers

- `platforms/matador/adapter.js`: HTTP client, Gateway and native operations.
- `platforms/matador/runtime.js`: connection lifecycle, reconnection, command registration and event routing.
- `platforms/matador/command-bridge.js`: adapts Matador data to a limited facade for compatible shared business logic.
- `platforms/matador/command-dispatcher.js`: Matador command, component and member-event dispatch.
- `platforms/matador/command-manifest.json`: Matador-owned sections and route allowlist.
- `platforms/matador/command-catalogue.json`: generated native command definitions, option schemas and routes.
- `platforms/matador/command-sources.js`: runtime loader for the generated snapshot; no feature-builder imports.
- `platforms/matador/command-authoring-sources.js`: build-only authoring source, isolated from runtime registration.
- `scripts/build-matador-command-catalogue.mjs`: native snapshot generator.
- `platforms/matador/command-registry.js`: manifest validation and Matador route sets.
- `platforms/matador/dashboard-input.js`: text input through native Matador forms.
- `platforms/matador/server-sync.js`: structural synchronisation utilities, disabled during normal startup.

The Matador files at the repository root are compatibility re-exports from `platforms/matador/`. New code should import from the platform directory.

The Matador role and channel cache combines the `READY` snapshot, successful REST writes and Gateway resource events. Each update is scoped to the server ID supplied by that response or event. It does not copy structure between servers. Partial snapshots are merged; channel deletion also removes entries nested within categories.

## Command catalogues

Discord and Matador have separate dispatchers and route maps. Updating the Discord catalogue must not overwrite Matador's route map, and updating Matador must not change Discord's command definitions.

**Discord command registration is now platform-owned.** `commands/manifest.json` identifies its catalogue as `platform: discord`, and `commands/registry.js` validates its sections and route allowlist. The remote Slash publication, global/server scope split, obsolete-command cleanup and post-publish verification live in `platforms/discord/command-registration.js`. `communityFeatures.js` retains dashboard routing and feature behaviour, then delegates registration with the Discord feature definitions.
The 29 core Discord command definitions are stored in `platforms/discord/command-base.json`. Feature-specific definitions continue to come from their own Discord feature modules and are passed to the registration module through the `registerDashboard` facade. The Discord and Matador command catalogues can therefore be maintained and synchronised independently.

**The route registry is now Matador-owned.** The dispatcher reads `platforms/matador/command-manifest.json` through `platforms/matador/command-registry.js`; it no longer imports the Discord `commands/registry.js`. The manifest contains all ten Bixie sections, the dashboard route set, standalone commands and personal modules.

**Matador's production definitions are a separate native snapshot.** `command-sources.js` loads the generated JSON catalogue and hydrates its direct and overflow routes. Discord's live global/guild command collections are never consulted by Matador registration. Feature command builders are imported only by the build-time authoring source to keep option schemas and business routes in parity while the snapshot is regenerated.

The snapshot currently contains 100 native commands covering 192 routes: 99 direct routes plus the `/bixie-more` selector covering the remaining 93 routes. Native options preserve Matador's `text`, `number`, `flag`, `person`, `channel` and `role` selector kinds. The overflow route map is serialised as entries in the snapshot and restored as a `Map` at runtime.

After changing a command definition, run `npm run build:matador-catalogue` and `npm run test:matador`. The `Build Matador native command catalogue` GitHub Actions workflow also regenerates and commits the snapshot when a tracked source definition changes. Do not hand-edit `command-catalogue.json` or register a partial list.

## Interactions and forms

Discord uses Discord.js events and components. Matador uses its own interaction types: `button`, `menu`, `form` and `suggest`.

The Matador embed editor collects text through a native form. It must not depend on Discord-only methods such as `awaitMessages`, `createMessageCollector` or channel message deletion.

Shared business functions should receive an explicit minimum interface. They must not assume that a Matador interaction has Discord methods which are not implemented by the adapter.

## Member events

Matador's documented Gateway events `MEMBER_JOIN`, `MEMBER_LEAVE` and `MEMBER_UPDATE` are handled by the adapter and dispatched to Bixie's shared community handlers.

- Join events update the correct server snapshot and invoke the welcome flow.
- Leave events retain the previous member snapshot while the farewell handler runs.
- Update events pass the previous and current member snapshots to the member-update handler.

Events are ignored when their server or member ID is missing or cannot be matched. A member from one server must never be inserted into another server's cache.

Boost automation still requires a live confirmation that the Matador member update payload exposes a reliable before-and-after boost state.

## Private verification messages

Bixie attempts to open a conversation using Matador's documented `POST /dms` operation and then sends the challenge to the returned channel. The public API audit we reviewed did not complete a bot DM test, so live delivery still needs to be confirmed with the deployed application.

When the DM operation fails, Bixie attempts to send the challenge through Matador's `private: true` interaction response. The challenge is not posted in the public verification channel. If both private routes fail, the member receives an error and the challenge remains undisclosed.

## Permissions and security

- The caller's permissions are checked in the context of the platform where the action was requested.
- Discord bot permissions can be checked locally through Discord.js.
- A partial Matador `READY` snapshot is not proof that a permission is absent. Native Matador operations must be allowed to confirm whether the bot can perform the action; real API errors should be reported as such.
- Missing data never grants access. Bixie must not manufacture administrator permissions or allow a user to bypass their own requirements.
- Matador roles, channels, categories and permission overwrites are not reconciled automatically at startup.
- Do not implement HTTP routes or permissions that have not been documented or verified.

Matador's permission bitfield is separate from Discord's. The adapter keeps its own mapping, including the documented decimal values and bit positions. Bit 12 remains unmapped. See [MATADOR_SETUP.md](MATADOR_SETUP.md) for the reference table.

## Features that require confirmed native API support

Temporary voice rooms are not enabled on Matador until the required native voice-channel and member-move operations have been documented and verified. The same rule applies to any feature without a confirmed method or route: mark it as unsupported rather than claiming that it succeeded.
