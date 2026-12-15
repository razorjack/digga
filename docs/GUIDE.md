# Digga user guide

[First steps and screenshots](../README.md#get-started) · [Keyboard shortcuts](KEYMAP.md) · [Commands](#use-the-command-line) · [Backups](#back-up-and-restore-your-library)

## Install the desktop app

Check [GitHub Releases](https://github.com/razorjack/digga/releases) for a build for your computer.
Each release includes a `SHA256SUMS` file for checking the downloads. You only need Node.js if
you [run from source](../README.md#run-from-source) or use the [command line](#use-the-command-line).

### macOS on Apple silicon

Open the `.dmg` and drag Digga to Applications. The app is ad-hoc signed and hasn’t been notarized
by Apple. The following steps for macOS 15 and later still need testing with a downloaded release.

If macOS blocks Digga on first launch, choose **Done**. If you trust the copy you downloaded, open
**System Settings → Privacy & Security**, find Digga under Security and choose **Open Anyway**.
Confirm when prompted.

When you save or use a Discogs token, macOS may ask for access to **Digga Safe Storage** in
Keychain. A new build may ask again. If you decline, Digga can’t read the saved token.

### Windows x64

1. Download `Digga-<version>-windows-x64.exe` and `SHA256SUMS` from the **same**
   [Digga release](https://github.com/razorjack/digga/releases). You don't need Node.js or administrator access.
2. In the download folder, open PowerShell and run the commands below. Replace `0.1.0` with the
   version in the filename. The two hashes should match, ignoring letter case. If they differ or
   the second command finds no entry, stop and check the download.

   ```powershell
   $file = 'Digga-0.1.0-windows-x64.exe'
   (Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash
   Select-String -LiteralPath .\SHA256SUMS -SimpleMatch $file
   ```

3. If you trust the release, double-click the installer. It installs Digga for your Windows
   account and opens it. Next time, find **Digga** in Start. You can pin it to the taskbar.

**The installer is unsigned.** The hash checks your file against the release. Windows still
shows an unverified publisher and [SmartScreen or Smart App Control](https://learn.microsoft.com/windows/apps/package-and-deploy/smartscreen-reputation)
may warn or block installation. Leave protection enabled. If installation is blocked, see
[running from source](#windows-development) or ask the administrator of a managed PC.

Drag the space between the page buttons and Settings to move the window. Double-click it to
maximise or restore. Press **?** for the current keys. **Ctrl+1**, **Ctrl+2** and **Ctrl+3**
switch views, **Ctrl+,** opens Settings and **Ctrl+/** opens Keys, even from a text field.

**Updating and removing Digga.** Let any catalogue job finish, close Digga and run the new
installer. Updates are manual. To uninstall, find Digga under **Settings → Apps → Installed apps**.
Uninstalling leaves your [library and downloads](#find-your-files) in place, including the saved
token. To remove the token, use **Settings → Discogs → Remove token** in Digga before uninstalling.

### Linux x64

Download the `.AppImage`. In the download folder, replace `<version>` with the version you downloaded.

```sh
chmod +x "Digga-<version>-linux-x64.AppImage"
./"Digga-<version>-linux-x64.AppImage"
```

If the app reports that FUSE 2 is missing, the package is `fuse-libs` on Fedora, `libfuse2` on
Debian or older Ubuntu releases, and `libfuse2t64` on Ubuntu 24.04. You can also run the AppImage
with `--appimage-extract-and-run`.

## Choose what to hear

**Settings → Digging** changes what comes up next. **Settings → Library** changes which releases
Digga keeps next time you load a catalogue. Narrowing the years in Library leaves existing records
in place.

For example, if you picked 1998–2002 during setup, Digga normally loads 1995–2005. You can start
listening to 1997 by changing the filter in Digging. To go back to 1990, extend the range in Library,
save it and load the catalogue again.

- **Hear one label or artist.** Press `/` in Triage and search by name. Press `Esc` to return to the
  full queue. Your filters still apply while you’re listening to a single label or artist.
- **Hide a label.** Press `/`, choose **Hide label…** and confirm the label. Press `Z` to undo, or remove it from
  **Hidden labels** in Digging.
- **Catch a track you missed.** Press `K` for the previous track. Use `←` and `→` to jump ten
  seconds at a time. You can change the jump length and starting position in Digging.
- **Set aside records with missing audio.** Press `U`. Later, open **No audio** in Twelves, press
  `Y` to search YouTube and paste a video link to put the record back in the queue.

Discogs groups pressings of the same record under a master. Digga gives you one decision for the
group and can play videos from other pressings. A release without a master gets its own decision.

### Refresh the catalogue

Discogs publishes a [releases file](https://data.discogs.com/) each month. In **Settings → Library**,
choose **Update the catalogue** to get the latest file, verify it and load matching releases.
Digga reuses a file you already downloaded. **Download only** saves it for later. **Load** reads
a file you specify by name or full path.

You can delete a downloaded file after loading it. Your library stays intact. Keep the file if you
plan to try other styles soon, so you can load them without another download.

## Connect to Discogs

Open **Settings → Discogs**. Enter a username to import a public collection or wantlist. To import
private records or add wants from Digga, generate a
[personal access token](https://www.discogs.com/settings/developers) and save it in Settings.

### What changes on Discogs

- **Want and Grail** add a pressing to your wantlist as soon as Digga saves the verdict. The
  wantlist note can include track positions marked Keep or Grail and your note on the record,
  up to 255 characters. Undoing or changing the verdict can remove the pressing again.
- **Alternative pressings** are optional. In Settings, choose whether to add matching white labels,
  promos or test pressings automatically. To review tracklists first, use **Add alternative
  pressings** in Twelves.
- **Maybe** stays in Digga. Choose a Discogs list in Settings to enable `M`. To add a maybe to
  the list, press `O` in Twelves, choose **Add to list** on Discogs, then choose **Check the list again**
  in Twelves.
- **Shop** saves your shortlist locally. It doesn’t reserve a copy or add anything to a cart.
  Digga can load up to 10,000 listings per seller. For larger shops, you’ll see how many listings
  it checked. See [shopping from one seller](SHOPPING.md) for how prices and availability work.

If a wantlist update fails, the verdict stays in Digga. Digga retries temporary failures. If a
record is still missing, select it in Twelves and press its original key, `A` for Want or `G` for
Grail. If Discogs refuses your token, check the account and token in Settings first.

### Requests and token storage

Digga downloads the catalogue separately from your account. It checks your account and lists when
you connect or open Settings. Imports and shop refreshes read records in pages of up to 100. Price
checks, video refreshes and alternative pressings also use the Discogs API. Digga spaces requests
at least 1.1 seconds apart and pauses when Discogs asks it to slow down.

Digga leaves your collection and custom lists unchanged. It doesn’t read orders or messages.
You can revoke your token on Discogs.

The desktop app uses Windows DPAPI, the macOS Keychain or a Linux keyring to encrypt the token in `secrets.env`. Without
a keyring, and when you save a token in the browser version, Digga stores it as plain text.
Settings shows how your token is stored. The CLI can’t decrypt a token saved by the desktop app.
For those imports, set `DISCOGS_TOKEN` in your environment. It takes precedence over the saved token.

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

### Use another library or drive

Set these variables in the environment or in a `.env` file in the directory you run Digga from.
The environment wins. See [the example file](../.env.example).

- `DIGGA_DATA_DIR` selects a library. By default, its downloads go in `dumps/` inside that folder.
- `DIGGA_DUMPS_DIR` puts downloads on another drive and overrides any folder chosen during setup.
- `DIGGA_CONFIG_FILE` selects a different settings file.

To edit [the configuration](../digga.config.example.json) by hand, quit Digga first.
`universe.styles` uses exact Discogs names. `universe.loadYears` accepts a pair of years or `null`
for all years. With `universe.coverage` enabled, Digga can include other styles from artists and
labels in your collection or wantlist. At least a third of their releases in the selected years
must match your styles, with at most 500 others. The `filters` section narrows the queue.
`discogs.username` selects the account for imports.

## Back up and restore your library

Open **Settings → Backups** to see the folder, check the latest backups or choose **Back up now**.
You can also export verdicts and track marks as JSON or CSV. Backups share a drive with your
library by default, so keep a copy elsewhere too.

| File                           | When to use it                                                                    | Copies kept |
| ------------------------------ | --------------------------------------------------------------------------------- | ----------- |
| `digga-YYYY-MM-DD.sqlite`      | Restore the whole database to an earlier date.                                    | 2           |
| `decisions-YYYY-MM-DD.json.gz` | Bring your history into a rebuilt library. Days with no changes don’t use a slot. | 30          |
| `checkpoint-*.json.gz`         | Recover recent changes. Digga checks every 15 minutes and on quit.                | 48          |

A decisions backup includes your verdicts, marks, notes, listens, attached links, sessions,
shopping choices, imported memberships and settings. Digga can look up the release details again
by Discogs ID. To inspect a file, run `gunzip -c decisions-YYYY-MM-DD.json.gz`. The first line is a
header. Each following line is a JSON record. A key beginning with `m:` identifies a Discogs master
and `r:` identifies a release.

### Restore a backup

Use the [source checkout](../README.md#run-from-source) for these commands. Quit the desktop app
and stop the server first. Replace the example filename with a name from the backups folder or the
full path to a file. Digga copies your current database before restoring.

**To go back to an earlier database**, run `npm run digga -- restore digga-YYYY-MM-DD.sqlite`.
This replaces the database. Digga keeps the one it replaced as `before-restore-YYYY-MM-DD-HHMMSS.sqlite`.
You can restore a `before-migration-<version>.sqlite` copy the same way.

**To merge your history into a new library**, load the catalogue first, then quit Digga and run
`npm run digga -- restore decisions-YYYY-MM-DD.json.gz`. Add `--config` to restore your settings too.
Digga keeps the newer verdict or track mark if both copies have one. A merge preserves later
deletions. Refresh your Discogs imports afterward to pick up changes since the backup.

## Use the command line

Run commands in the repository after `npm ci`. Only one process can write to a library at a
time. Quit Digga before importing or loading from the command line. You can run `stats` and
`backup` while the app is open.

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

## Develop Digga

Digga uses Svelte 5, Hono and SQLite. Node runs the server’s TypeScript directly. Vite+ comes with
the project. Set `DIGGA_DATA_DIR` to a temporary directory in `.env` before experimenting. Otherwise
the development server opens your usual library.

Run `npm run serve` and `npm run dev` in separate terminals. Open
[http://localhost:5173](http://localhost:5173). Vite forwards API requests to port 3456.
Run `npm run build` after frontend changes if you use the built app on port 3456.

To try setup with an existing catalogue, run `node tools/dev/fake-services.ts <dump.xml.gz>`.
It prints the three service URLs to set for the catalogue, Discogs API and YouTube oEmbed.
Use a disposable library and downloads folder with the fake token `e2e-token-dj`.

Install Chromium once with `npx playwright install chromium`. Run `npm run verify` for formatting,
lint, types, unit tests, portability, Svelte checks and a browser smoke test.

On Windows x64, macOS or Linux, `npm run electron:dev` builds the frontend and opens the desktop app. If you
launch from a terminal inside another Electron app and no window opens, check whether you need to
unset `ELECTRON_RUN_AS_NODE`. Run `npm run electron:package` to build a local package in `release/`
for the current platform.

### Windows development

Open PowerShell in Windows Terminal. Install Git and the Node.js 24 line, which includes npm.

```powershell
winget install --id Git.Git -e --source winget
winget install --id OpenJS.NodeJS.24 -e --source winget
```

If WinGet cannot find Node 24, use the x64 MSI from the [Node 24 downloads](https://nodejs.org/download/release/latest-v24.x/).
Close Windows Terminal and reopen it to pick up the new PATH. The following commands use
`npm.cmd` so they also work when PowerShell blocks `npm.ps1`. If you already have a checkout, open
PowerShell in its root and skip both `git clone` and `cd digga`.

```powershell
git --version
node --version
npm.cmd --version
git clone https://github.com/razorjack/digga.git
cd digga
npm.cmd ci
$env:DIGGA_DATA_DIR = Join-Path $env:TEMP ("digga-dev-" + [guid]::NewGuid())
npm.cmd run electron:dev
```

The temporary library lasts across launches in this terminal. Close the window and run
`npm.cmd run electron:dev` again after changes. Open a new terminal to use your usual library.
The first launch needs an internet connection to download Electron.

To check the desktop app without using your library, run `npm.cmd run e2e:electron:smoke`.
The test windows open and close automatically with fake services and disposable data.

- For `EBADDEVENGINES`, check that npm is at least 11.16.0 and still on the 11.x line. If needed,
  run `npm.cmd install -g npm@11.16.0` from your home folder and check `npm.cmd --version` again.
- If installation tries to compile `better-sqlite3`, check the npm version and that you are in the
  directory with Digga's `package.json`. Its `allowScripts` setting skips the redundant native build.
  The locked package includes Windows x64, Linux x64 and Apple silicon binaries. Leave other
  install scripts enabled.
- To build the unsigned installer, run `npm.cmd run electron:package`. The health check opens and
  closes a window with a disposable library. Find the installer at `release\Digga-<version>.exe`.

### Further reading

- [Contributor guide](../AGENTS.md) · [End-to-end testing](E2E_TESTING.md) · [Publishing releases](ELECTRON_PLAN.md#github-releases)
- [Architecture](ARCHITECTURE.md) · [Data model](DATA_MODEL.md) · [Discogs and YouTube](DISCOGS_NOTES.md)
- [Design brief](DESIGN_BRIEF.md) · [Decisions](DECISIONS.md) · [Roadmap](ROADMAP.md)
