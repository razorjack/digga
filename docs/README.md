# Digga documentation

## Using Digga

[Install Digga and start listening](user/README.md). The user guide walks you
through downloading the catalogue, picking styles and finding a record again.

| I want to…                                   | Guide                                   |
| -------------------------------------------- | --------------------------------------- |
| Play a track, mark a moment or undo a choice | [Keyboard shortcuts](user/shortcuts.md) |
| Import my collection or update my wantlist   | [Connect to Discogs](user/discogs.md)   |
| Compare copies from a seller                 | [Shop](user/shopping.md)                |
| Find my files or restore a backup            | [Library and backups](user/library.md)  |
| Load a file or run an import from a terminal | [Command line](user/cli.md)             |

## Working on Digga

Start with [development setup](development/README.md) for a disposable library,
platform notes and local checks.

- [Architecture](development/architecture.md) follows a record from the catalogue to the player.
- [Data model](development/data-model.md) explains how decisions survive imports and restores.
- The [integration guide](development/integrations.md) covers requests to Discogs and YouTube.
- [Interface conventions](development/interface.md) cover keyboard behavior, focus and accessibility.
- [End-to-end testing](e2e/README.md) explains how to run Playwright and find a scenario.

Maintainers can [build a release](development/desktop.md#releases),
[refresh the style census](development/census.md), [capture screenshots](development/screenshots.md)
or [update the website](development/website.md).
