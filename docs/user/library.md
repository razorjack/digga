# Library and backups

Open **Settings → Backups** to see where Digga keeps your backups and when it last
made one. Choose **Back up now** before a move or a major change. Copy the files to
another drive so you can recover them if the original drive fails.

## Back up and restore your library

| File                           | What you can recover                                                   | Copies kept |
| ------------------------------ | ---------------------------------------------------------------------- | ----------- |
| `digga-YYYY-MM-DD.sqlite`      | The entire database at the time of the copy, including loaded releases | 2           |
| `decisions-YYYY-MM-DD.json.gz` | Your history and settings, even if you rebuild the catalogue           | 30          |
| `checkpoint-*.json.gz`         | Recent changes in the same format as a decisions backup                | 48          |

Digga checks for daily backups at startup and every 15 minutes while running. It also
checks for a new checkpoint before quitting. Unchanged decisions don’t use up a daily
slot. A manual backup replaces that day’s copies.

A decisions backup includes verdicts, marks, notes, listens, attached videos, sessions,
shopping choices and imported Discogs memberships. It omits the catalogue and your
token. The JSON and CSV **exports** in Settings are for reading your verdicts and
track marks in other apps. Use a backup for recovery.

### Restore a backup

Restoring requires the [command line](cli.md), even if you use the desktop app.
Quit Digga and stop any running server. Check which library the command will open,
especially if you set `DIGGA_DATA_DIR`. Use a filename from its `backups` folder
or a full path in quotes. Replace the sample dates below with yours.

**Before restoring, copy any backups you want to keep to another folder.**
Merging a decisions file writes a new SQLite backup under today’s date.
That replaces an earlier database copy from today and can rotate out an older one.

**To recover decisions in a new library**, load the catalogue for your styles first,
then close Digga. Run the following command with a decisions backup or checkpoint.

```sh
npm run digga -- restore decisions-YYYY-MM-DD.json.gz
```

Digga backs up the current database, then merges the history. For verdicts and
track marks, the more recent change wins, including a deletion. Add `--config` to
restore the saved settings too. Digga keeps the previous settings beside the file
as `digga.config.json.before-restore`. Check the account and refresh your imports
afterward. Refresh a saved shop to check which copies are still available.

**To undo changes since a full database backup**, restore the SQLite file instead.

```sh
npm run digga -- restore digga-YYYY-MM-DD.sqlite
```

This replaces the entire database, including more recent decisions. Digga saves the
database it replaces as `backups/before-restore-YYYY-MM-DD-HHMMSS.sqlite`. You can
also restore a `before-migration-<version>.sqlite` copy. Your settings file stays
in place. Neither kind of restore changes your account on Discogs.

## Find your files

The library folder holds `digga.sqlite`, `digga.config.json`, `secrets.env` and `backups/`.
Downloaded catalogue files live separately by default. The CLI calls them _dumps_.

| System      | Library                               | Catalogue downloads                |
| ----------- | ------------------------------------- | ---------------------------------- |
| macOS       | `~/Library/Application Support/Digga` | `~/Library/Caches/Digga/dumps`     |
| Linux       | `~/.config/Digga`                     | `~/.cache/Digga/dumps`             |
| Windows x64 | `%APPDATA%\Digga`                     | `%LOCALAPPDATA%\Digga\Cache\dumps` |

Linux respects `XDG_CONFIG_HOME` and `XDG_CACHE_HOME`. If the download won’t fit, the desktop
setup lets you choose another folder. Digga remembers it in `dumps-folder.json`.

See [configuration and storage overrides](cli.md#configuration) to use another drive
or a separate library.
