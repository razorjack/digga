# Command line

Follow the [source setup](../../README.md#run-from-source) through `npm ci`.
You can skip launching Electron. In PowerShell, use `npm.cmd` if
script execution is blocked. See [Windows setup](../development/README.md#windows-development).

Run these commands from the repository root. The CLI uses your desktop library.
Quit the app and stop the server before importing, downloading, loading or restoring.
You can run `stats` and `backup` while the app is open.

| Command                                               | What it does                                                      |
| ----------------------------------------------------- | ----------------------------------------------------------------- |
| `npm run digga -- help`                               | List all commands and options.                                    |
| `npm run digga -- stats`                              | Show how far you’ve got and how many records remain.              |
| `npm run digga -- dump update`                        | Download and load the latest catalogue.                           |
| `npm run digga -- dump download`                      | Download the latest catalogue for later.                          |
| `npm run digga -- dump load /path/to/releases.xml.gz` | Load a file you already have.                                     |
| `npm run digga -- import collection`                  | Import your collection.                                           |
| `npm run digga -- import wantlist`                    | Import your wantlist.                                             |
| `npm run digga -- import list`                        | Import the Maybe list you chose in Settings.                      |
| `npm run digga -- import seller <username>`           | Load a shop to browse with `/` in Triage or `V` then `3` in Shop. |
| `npm run digga -- backup`                             | Back up the database and your decisions now.                      |
| `npm run digga -- serve --port 3457`                  | Start the server on a different port.                             |

For recovery, see [restore commands](library.md#restore-a-backup). A database
restore replaces the library’s database. A decisions restore merges history.

The CLI cannot read a token encrypted by the desktop app. Set `DISCOGS_TOKEN`
in the environment for [authenticated imports](discogs.md#token-storage).

## Load an existing catalogue

Replace the example path with the name of your file. Use quotes for paths with
spaces. The first command counts matches without adding releases. The second
loads them.

```sh
npm run digga -- dump load "/path/to/releases.xml.gz" --dry-run
npm run digga -- dump load "/path/to/releases.xml.gz"
```

The loader accepts gzip, uncompressed XML and plain XML on standard input
(`dump load -`). Use `--limit N` to stop after N matches. A scan that stops
early skips the extra coverage pass.

## Configuration

Set these variables in the environment or in a `.env` file in the directory you run Digga from.
The environment wins. See [the example file](../../.env.example).

- `DIGGA_DATA_DIR` selects a library. By default, its downloads go in `dumps/` inside that folder.
- `DIGGA_DUMPS_DIR` puts downloads on another drive and overrides any folder chosen during setup.
- `DIGGA_CONFIG_FILE` selects a different settings file.

To edit [the configuration](../../digga.config.example.json) by hand, quit Digga first.
`universe.styles` uses exact Discogs names. `universe.loadYears` accepts a pair of years or `null`
for all years. With `universe.coverage` enabled, Digga can include other styles from artists and
labels in your collection or wantlist. At least a third of their releases in the selected years
must match your styles, with at most 500 others. The `filters` section narrows the queue.
`discogs.username` selects the account for imports.
