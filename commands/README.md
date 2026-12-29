# Bixie command catalogue

This directory contains the editable organisation of Bixie's commands. Each section has its own JSON file in `sections/`; the manifest defines the order and scope of each file.

## Files

- `manifest.json`: lists the sections and their files.
- `../platforms/discord/command-base.json`: the 24 core Discord Slash definitions, grouped under the same ten section keys as `manifest.json`.
- `../platforms/discord/command-catalogue.js`: builds and validates the complete global and per-server Discord catalogues before publication.
- `../platforms/discord/retired-commands.json`: canonical list of legacy root commands that must never be republished.
- `../platforms/discord/command-sources.js`: combines the feature-specific Discord command definitions; it is not imported by Matador.
- `sections/*.json`: one file per dashboard section and personal command group.
- `registry.js`: loads and validates the JSON files, checks that each controller exists, and exposes the sets used by the router.
- `../platforms/discord/command-registration.js`: publishes and reconciles the already-built Discord catalogues through REST. `platforms/discord/index.js` invokes it directly. `communityFeatures.js` no longer aggregates commands or exposes a command-registration facade.
- `../scripts/validate-command-catalog.mjs`: checks that the catalogue remains consistent with the project.

## Editing the catalogue

1. Open only the JSON file for the section you need to change.
2. Add a command to `commands.dashboardRoutes` when it should open a grouped dashboard panel.
3. Add a command to `commands.standalone` when it should remain a direct command.
4. Personal modules belong in `commands.personalModules`. The Tools section keeps `/emoji` as the per-server manager for adding, editing and deleting emojis. Legacy emoji library commands are not part of the catalogue.

The JSON files organise the catalogue, routing, core definitions and retirement rules; they do not contain executable code. Core commands and feature sources use the same ten section IDs, so a definition cannot silently drift into another category. Feature logic remains in the JavaScript controllers listed in `controllers`. For example, economy rules live in `economyFeatures.js`, while their section and direct commands are listed in `sections/economy.json`. This keeps changes to the catalogue separate from feature implementation.

To add a section, create its JSON file, register it in `manifest.json`, and list its controllers. Validation stops startup if a file or controller is missing, or if command names are duplicated.

## Personal command syntax

Alongside the configurable server prefix (default `b;`; `b!` is also accepted), the router accepts `bix <command>`, `bixie <command>`, or a Bixie mention followed by the command. Examples: `b;afk`, `b!afk`, `bix afk`, `bixie afk`, a mention followed by `afk`, or `bix hug @member`. AFK, return and social-interaction replies are excluded from the automatic Exit button.

## Animation selection

The GIF picker keeps a recent history for each category. It avoids the previous two animations when three or more alternatives exist and alternates between them when only two are available. A category with one animation must reuse it. Selection history is shared by prefix commands, Slash commands and button replies.

## Matador integration

This catalogue belongs to Discord. Its application-command publication logic is isolated in `platforms/discord/command-registration.js`. Matador has its own native snapshot, registry and dispatcher under `platforms/matador/`; do not import or reuse the Discord registry when publishing Matador commands. Updating one platform must not delete, replace or overwrite the other platform's commands. See [MATADOR_DEVELOPERS.md](../MATADOR_DEVELOPERS.md) and [MATADOR_SDK_REFERENCE.md](../MATADOR_SDK_REFERENCE.md).
