# Electron plan

For the test host, preload and release checks, read the [Electron E2E plan](e2e/ELECTRON.md).

Digga runs in an Electron window on Windows, macOS and Linux, from this repository with
`vp run electron:dev`, which builds the client and starts `electron .`, or packaged with
`vp run electron:package`: an ad-hoc signed app and dmg for Apple silicon on macOS, an AppImage for
x64 on Linux or a per-user NSIS installer for Windows x64 ([Packaging](#packaging)). The main process wraps the server without changing it, and
the app opens the library the browser version uses. The E2E suite runs on it
(`vp run e2e:electron`). [What is left](#what-is-left) lists the rest.

## Main process

`electron/main.ts` is the entry (`main` in `package.json`, with `productName` "Digga", so
userData is `%APPDATA%\Digga` on Windows, `~/Library/Application Support/Digga` on macOS and `~/.config/Digga` on Linux, the
default library folder). In order, it:

1. moves Chromium's session data to `userData/Chromium`, so the library folder holds only
   Digga's files (decision 155), and with `DIGGA_E2E_HOLD=1` then waits for the E2E host to
   prepare it (decision 162, [The packaged app](e2e/ELECTRON.md#the-packaged-app));
2. reads the environment through `readLaunchEnvironment()` in `src/cli/environment.ts`, the
   CLI's code: `DIGGA_DATA_DIR`, `DIGGA_DUMPS_DIR`, `DIGGA_CONFIG_FILE`, `DIGGA_LOG_LEVEL`, the
   three service URLs, and a `.env` in the working directory (decision 151);
3. logs to `userData/digga.log` through `createFileSink()`, and to the terminal as well when
   unpackaged. A log over 10 MB at the start becomes `digga.log.1`, replacing the one there. The
   dump-load and backup workers log through `workerLogger()`, which posts each line to the main
   process's logger, so their lines reach the log of a packaged app too (decision 164);
4. resolves the paths with `resolvePaths()`, loads the config, and creates the secrets with
   `safeStorage` as their encryption (below);
5. calls `createServer({ ..., libraryHolder: "the Digga app", desktop })`, which takes the
   library lock, and starts it on a free port on 127.0.0.1; the `desktop` hears every job change
   ([Desktop](#desktop));
6. sets `nativeTheme.themeSource` from the saved colour scheme, so the first paint uses it; a
   change in Settings reaches it at once through the `desktop` (`colorSchemeChanged()`), so the
   native dialogs, the menus and the buttons drawn over the toolbar on Windows and Linux follow;
7. gives the default session Chrome's user agent without the app's and Electron's tokens
   (`electron/user-agent.ts`), since YouTube refuses some embeds to an unknown browser;
8. denies permission requests and sends downloads through a save dialog (`secureSession()`);
9. sets the menu and opens the window at the server's `localhost` address, where YouTube accepts
   the embeds.

Any error before the window opens shows a dialog and quits. A quit during the start shows none:
it stops the server under the window still loading the app, whose `loadURL()` then fails, and
the dialog used to keep the app from exiting until someone answered it (ELEC-14 tests it). When
the library lock is held, the dialog says another Digga is using the library and names the holder from `digga.lock`, such as
"the Digga server (process 4242, since ...)". Electron's single-instance lock is not used
(decision 156). When `digga.config.json` is not JSON or breaks the schema, the dialog names the
problem and offers "Open the Library Folder", which shows the file in the file manager, and Quit (decision
183).

Quitting waits for `server.stop()` in `before-quit`: running jobs end cancelled with the error
`QUIT_JOB_ERROR` ("Digga quit"), which a Cancel the user pressed does not record, so step 1 can say
that a quit stopped the download and that it starts over. The daily backup being written
finishes, the database closes and the lock is released, and then the app quits.
During a download or load it asks first (decision 166): "Quit while Digga downloads and loads
the catalogue?", where the download stands and that Discogs does not resume it, how far the load
has read and that the releases it kept stay (`quitQuestion()` in `electron/dump-jobs.ts`). Cancel
keeps them running; Quit, the default, stops the server. A second quit while the question is open
or the server stops waits for it. Closing the window quits, on macOS too, through the same
question, so Cancel keeps the window. SIGTERM goes the same way, since Chromium handles it as a
quit.

## Desktop

`createServer` takes an optional `desktop` (`src/server/desktop.ts`, decision 165), which
`electron/desktop.ts` implements and the CLI's server leaves out. The job runner reports each
change of a job to it: its start, every progress report and its end. The main process keeps the
downloads and loads that run (`electron/dump-jobs.ts`), without asking the page, and from them
(decision 167):

- sets the window's progress bar (Windows taskbar or macOS Dock) to how far the load has read while one runs,
  else how much of the download has arrived, indeterminate while the size is unknown, and none
  once neither runs;
- requests `powerSaveBlocker.start("prevent-app-suspension")` from the first
  download or load until none runs, however they end;
- notifies when a load or update finishes or fails while no window of the app is focused, after
  logging the notification ("notification: The catalogue is in: 1,500 releases kept."); clicking
  it shows the window;
- asks before quitting (below).

The server also tells the `desktop` when Settings saves another colour scheme
(`colorSchemeChanged()`), and the main process sets `nativeTheme.themeSource` to it at once
(decision 196).

On Linux the same calls go through the desktop's D-Bus services. A rehearsal on KDE Plasma 6 under
Wayland on 2026-10-18 (an update against the fake services, on a throwaway library) saw the
notification reach `org.freedesktop.Notifications` as "Digga" with its `desktop-entry` hint, and
the blocker hold a "sleep" inhibition at `org.freedesktop.PowerManagement`, which KDE applies about
five seconds after the request, names after the executable and "Electron", and drops when the app
quits. The progress bar goes to the Unity launcher API, which a panel matches to the app through
its desktop entry; it is unchecked on Linux, and an unpackaged run or an AppImage the desktop has
not integrated has no entry to match.

The page reaches the app's native dialogs through `/api/desktop` routes, which only a server with
a `desktop` registers (`src/server/routes/desktop.ts`, decision 168). `GET /api/setup` reports
`desktop: true` there, and only then does the setup offer them; in the browser they are not
there. `POST /api/desktop/dump-file` shows "Use a catalogue file you have", an open dialog for one
`.xml.gz` file, and answers the path, or null when cancelled. `POST /api/desktop/dumps-folder`
shows "Choose a folder for the catalogue" and saves the folder as the dumps folder (decision 169),
unless `DIGGA_DUMPS_DIR` names it or a download or load runs. Digga never creates a chosen folder,
which may be on a disk that is not connected; step 1 says when it or a chosen file is not there.

## Window

`electron/window.ts` opens one `BrowserWindow` with `contextIsolation`, `sandbox`, no
`nodeIntegration` and no preload. The renderer is the browser client: it reaches the server over
HTTP through `src/client/api.ts`, and nothing in it knows it runs in Electron. Switching to IPC
later would mean replacing `createHttpApi()` in that one file.

- **Title bar.** On macOS the page's toolbar is the title bar (decision 173): `titleBarStyle:
  "hidden"` with the traffic lights at (20, 19), centred on the 52 px toolbar, and
  `titleBarOverlay: true`, which gives the page the Window Controls Overlay CSS variables. The
  toolbar's padding reads `env(titlebar-area-x)` and `env(titlebar-area-width)`, whose fallbacks
  add nothing in a browser, so the client has no platform code. The toolbar's empty space is an
  `app-region: drag` area. Links and buttons take clicks. Windows and Linux under KDE Plasma and GNOME use
  buttons Electron draws (decisions 196 and 215). Other Linux desktops keep the system's title
  bar ([below](#title-bar-on-windows-and-linux)). `electron/title-bar.ts` holds each system's
  options.
- **Size and place.** The window opens where it was closed, from `userData/window-state.json`
  (the normal bounds and whether it was maximised), unless no display shows enough of its top
  edge to drag it; then, and on the first start, it opens at 1440 x 900, centred. Its minimum is
  1080 x 680, so Triage keeps two columns and the toolbar one row. On Windows, both the opening size
  and the minimum fit the work area in device-independent pixels. The saved position is brought
  inside that area after undocking or changing scale. Keep `stableBounds` when changing restore
  logic. At 150% scaling Electron reported 1201 × 761 for a 1200 × 760 request, and the width
  grew on every restore. Unchanged dimensions retain their requested values. Under Wayland the compositor
  places windows and tells the app no position, so the state holds x and y 0, and only the size
  and the maximised state carry over; KWin chooses where the window opens.
- **First paint.** The window shows on `ready-to-show`, over the page's ground colour for the
  scheme `nativeTheme` uses, so it never flashes white.

- `window.open` and `target="_blank"` links go to `shell.openExternal` when they are http(s)
  pages elsewhere and are refused otherwise (`electron/links.ts`). The app opens no windows of
  its own.
- Navigation away from the app's origin is refused; an http(s) target opens in the browser.
- Downloads (the exports) ask where to save, starting in Downloads, and the log records where
  they went.
- Every permission request is denied, YouTube's fullscreen included.

## Menu

`electron/menu.ts` builds an app's menus, not a browser's: macOS's application menu with
Settings… (⌘,), the File, Edit and Window roles (Edit gives copy and paste in text fields on
macOS), a View menu and a Library menu. On Windows and Linux, File holds Settings… and Quit.

On Windows and Linux the window hides its menu bar for good (decisions 195 and 215). Every item repeats a key of the
page (`,`, the `V` chooser, `?`), opens a Settings tab, quits, which closing the window does too, or edits
text. The menu stays set, so its shortcuts, Edit's included, still work: real Ctrl+2 and Ctrl+1 key
presses, sent with `ydotool` to the window with its bar hidden, showed Twelves and Triage
(2026-10-18). Alt does not show the bar. `autoHideMenuBar` would show it on a lone Alt press, and
Electron apps that use it are reported to show it after Alt-Tab as well (unverified here). The
Ctrl shortcuts are in [Keyboard shortcuts](KEYMAP.md#navigation). ELEC-19 sends them through
the Windows window, including Ctrl+Z and Ctrl+2 in a focused text field.

- **View** shows Triage (⌘1), Twelves (⌘2) and Shop (⌘3), opens the Keys dialog (⌘/) by dispatching `?` to
  the page, and toggles full screen. Reload and the developer tools are there only in an
  unpackaged run (`!app.isPackaged`); a packaged app has no Reload (decision 173).
- **Right-click** opens a native menu (`electron/context-menu.ts`): Cut, Copy, Paste and Select
  All in a text field, Copy on selected text, and nothing elsewhere.
- **Library**'s items open the Settings tab that starts each job instead of starting it there
  (decision 157):

| Item                  | Opens                | The tab's jobs                            |
| --------------------- | -------------------- | ----------------------------------------- |
| Update the Catalogue… | `#/settings/library` | update, download, load (also from a path) |
| Import from Discogs…  | `#/settings/discogs` | collection, wantlist, Maybe list, seller  |
| Back Up…              | `#/settings/backups` | Back up now                               |

The tab shows the job's progress, Cancel and result, which a job started from the main process
would not reach. Its "From a file" field takes an absolute path, so the dump needs no file dialog.

## Secrets

`createSecrets()` in `src/server/secrets.ts` takes an optional `SecretEncryption`; the app
passes `safeStorage`, as base64 text (decision 152).

- `DISCOGS_TOKEN` in the environment takes precedence, as in the CLI.
- A saved token is `DISCOGS_TOKEN_ENCRYPTED` in the library's `secrets.env` (mode `0600` on POSIX).
  Windows uses DPAPI through Electron and the folder's Windows permissions.
- A token the browser version saved as `DISCOGS_TOKEN` keeps working, and is encrypted when it is
  saved again. Each save replaces both forms.
- Where `safeStorage.isEncryptionAvailable()` is false (Linux without a keyring), the token is
  saved as text in `secrets.env`, as the browser version saves it, and Settings says "saved
  unencrypted".
- On KDE Plasma 6, with the wallet opened at login, `safeStorage` uses KWallet (`kwallet6`)
  without a prompt and encrypts in Chromium's keyring format (`v11`). Its key is the wallet's
  "Chromium Safe Storage" entry in "Chromium Keys", Electron's default name rather than the app's,
  which other Chromium-based apps may share. GNOME's Secret Service is unverified.
- The CLI cannot decrypt the encrypted token; its imports then need `DISCOGS_TOKEN`.
- A saved token that `safeStorage` cannot decrypt counts as none, and Settings asks for it: an
  ad-hoc signature changes with every build, so macOS asks whether the new build may read the
  "Digga Safe Storage" Keychain item, and the user may decline. The token is read once per start,
  so a refusal does not repeat the question for each request, and the library is not touched.
  The next save replaces the encrypted token, encrypted again when `safeStorage` can encrypt and
  as text otherwise. `tests/setup-http.test.ts` covers both. What a declined prompt does to
  `safeStorage.isEncryptionAvailable()` is unverified: the owner checks the prompt across two
  builds.

## Native module and TypeScript

- `better-sqlite3` 13 is a Node-API addon with prebuilt binaries. Electron 44.5.1 (Node 24.21.0,
  Node-API 10) loads the repository's prebuild in the main process and in the dump-load worker,
  so there is no rebuild and no separate install (decision 153). `db.ts` stays the only import.
- Electron's Node strips types like Node 24, so the main process, the server and both workers
  run from the `.ts` sources (decision 154), in the packaged app too, from inside `app.asar`
  (decision 160).
- `saxes`, `hono`, `@hono/node-server` and `zod` are pure JS.

## Running it

```sh
vp run electron:dev    # vp build, then electron . on the library the browser version uses
```

The environment works as for the CLI, so a throwaway library is
`DIGGA_DATA_DIR=/tmp/digga-try vp run electron:dev`. A shell inside another Electron app (such as
an editor's terminal) may export `ELECTRON_RUN_AS_NODE=1`, which makes Electron run as plain Node
and fail with "does not provide an export named 'app'"; unset it first. The
[Manual rehearsals](e2e/FIXTURES.md#manual-rehearsals) section and the
[2026-10-06 rehearsal](e2e/HISTORY.md#the-electron-main-process-electron-unpackaged) show how to
start it against the fake services with the guard loaded.

## Packaging

`vp run electron:package` builds the client and runs `scripts/package-electron.ts`, which calls
electron-builder's `build()` with its configuration in the script (decision 159), once for each
variant, for the system it runs on, and then the release build's health check,
`scripts/electron-health-check.ts`
([Electron E2E plan](e2e/ELECTRON.md#product-integration-requirements)):

- the release build: on macOS `release/Digga-<version>-arm64.dmg` and the app in
  `release/mac-arm64/Digga.app`; on Linux `release/Digga-<version>.AppImage`, with the unpacked app
  in `release/linux-unpacked/` ([Linux](#linux)). Windows x64 builds the per-user NSIS installer
  `release/Digga-<version>.exe` and checks `release/win-unpacked/Digga.exe`;
- the inspectable variant, which the E2E suite runs on: `release/inspectable/mac-arm64/Digga.app`,
  `release/inspectable/win-unpacked/Digga.exe` or `release/inspectable/linux-unpacked/digga`.
  It differs from the release build only
  in the inspect-arguments fuse; both have the same `app.asar`.

- **Contents.** `app.asar` holds `package.json` (whose `main` is still `electron/main.ts`),
  `dist/`, `electron/`, `src/` without `src/client/` (the migrations and the shipped style census
  included, the dump loader in `src/server/dump/` with them), `build/icons/512x512.png` (the Linux icon) and the production
  dependencies. better-sqlite3 goes without its sources and with only the system's prebuild
  (`prebuilds/darwin-arm64.node`, `prebuilds/linux-x64.node`, `prebuilds/win32-x64.node`), and electron-builder unpacks the
  package into `app.asar.unpacked`, since a native module cannot load from an archive. `data/` and
  the tests stay out; a new config starts from the schema defaults.
- **TypeScript.** The main process, the server and both workers run from the `.ts` files inside
  `app.asar`, with no transpile step (decision 160). `distDir`'s default, two folders above
  `src/server/`, is `app.asar/dist`, which the static handler reads through Electron's archive
  support.
- **No rebuild.** `npmRebuild` is off: the repository's prebuild loads in Electron (decision
  153), and a rebuild would replace the binary the CLI, vitest and the web suite load.
- **Fuses** (decision 161), flipped by electron-builder before it signs: `RunAsNode`,
  `EnableNodeOptionsEnvironmentVariable` and `EnableNodeCliInspectArguments` off,
  `OnlyLoadAppFromAsar` and `EnableEmbeddedAsarIntegrityValidation` on; the inspectable variant
  keeps `EnableNodeCliInspectArguments` on. The others keep Electron's defaults. The release
  build ignores `--inspect`, and neither variant honours `-r`. On macOS and Windows the integrity
  check covers `app.asar` only. It does not cover the native module in `app.asar.unpacked`.

### macOS

- **Signing.** Ad-hoc (`identity: "-"`), the native module included, with no hardened runtime
  and no notarization (decision 158). `codesign --verify --deep --strict` accepts the app.
- **Architecture.** arm64 only. An x64 build costs one more target, but Rosetta is not installed
  on the Mac that builds it, so it could not be started there (decision 159).
- **Size.** The app is about 250 MB, the dmg about 118 MB; Electron's framework is most of it.
  Only the English locale is kept.
- **Icon.** `build/icon.icns`: the mole from the waist up in front of a flyer-yellow disc, on the
  app's dark ground with its grain and a faint light rim. It follows Apple's grid, an 824 px body
  with 185 px corners in the 1024 px canvas and the drop shadow macOS's own icons carry; both were
  measured against the system's icons. `node scripts/make-icon.ts` draws it from
  `docs/assets/digga-mole-dark.png` with Playwright's Chromium and converts it with `sips` and
  `iconutil`. On any system it also draws the Windows icon and the Linux icons in `build/icons/`.
  An unpackaged run sets `build/icon.png` as its Dock icon, since it is Electron's
  app otherwise.

**Gatekeeper.** A downloaded copy carries `com.apple.quarantine`, and Gatekeeper refuses it:
`spctl --assess --verbose` answers "rejected" for the app (also without the attribute), and
"rejected, source=no usable signature" for the dmg, which is not signed. `syspolicy_check
distribution` names the ad-hoc signature and the missing notarization ticket. A user opens it
through "Open Anyway" in System Settings > Privacy & Security, or removes the attribute with
`xattr -dr com.apple.quarantine`; the README has the steps, as a draft until the owner has seen
the dialogs.

Never open a packaged build from Finder or with `open` while testing, nor run the AppImage or
`linux-unpacked/digga` as it is: with `productName` "Digga" it runs on the owner's library. Start
it with `--user-data-dir` and every `DIGGA_*` path in a throwaway folder.

### Windows

The x64 installer installs for the current account and opens Digga. It adds a Start shortcut,
leaves desktop shortcuts to the user and preserves the library on uninstall. Updates use the
same installer and app ID. See [Windows installation](GUIDE.md#windows-x64) for download checks.

- **Identity.** Keep `APP_ID` in `electron/identity.ts` stable. NSIS uses it for the Start shortcut
  and upgrade identity. Electron calls `app.setAppUserModelId` before the first window so the
  taskbar and [notifications](https://www.electronjs.org/docs/latest/tutorial/notifications)
  have the same identity. An unpackaged run uses a separate `.dev` suffix.
- **Resources.** `win.signExecutable: false` keeps the app, installer and uninstaller unsigned.
  Keep resource editing enabled. The packaged window gets the icon embedded in Digga.exe,
  and `package.json` supplies author and product metadata. Disabling resource editing leaves
  Electron's defaults in Explorer. File metadata does not verify the publisher.
- **Tests.** Run `npm.cmd run electron:package`, then
  `npx.cmd playwright test --config tests/e2e/playwright.packaged.config.ts --workers 2`.
  The former checks the fused executable with an isolated home, library and fake services.
  The latter uses the inspectable variant. Only run the installer lifecycle on a disposable
  Windows account or VM. NSIS writes to the actual profile even with a custom install folder.

### Linux

The release build is an AppImage for x64, which runs on any distribution without installing and
needs no package metadata (decision 191). electron-builder's rpm and deb targets would also need
an author email address in `package.json`, which the owner has not chosen.

- **Desktop entry.** `package.json`'s `desktopName`, `io.github.razorjack.digga.desktop`, is the
  window's app ID (`io.github.razorjack.digga`, the Wayland `app_id` and the X11 `WM_CLASS`), and
  `linux.syncDesktopName` names the AppImage's entry after it, with a matching `StartupWMClass`,
  `Icon=digga` and the hicolor icons from `build/icons/` (decision 192). An AppImage installs
  nothing: until a tool such as Gear Lever or AppImageLauncher integrates it, the desktop has no
  entry, so the window carries the icon itself.
- **Sandbox.** electron-builder's AppRun adds `--no-sandbox` when unprivileged user namespaces are
  unavailable, as Ubuntu 24.04 restricts them for apps without an AppArmor profile; by default it also wrote
  `Exec=AppRun --no-sandbox` into the entry, which would turn Chromium's sandbox off everywhere, so
  `appImage.executableArgs` is empty. On Fedora 44 the renderers run in their own user namespace.
- **FUSE.** The AppImage runtime loads `libfuse.so.2`: `fuse-libs` on Fedora, `libfuse2` (or
  `libfuse2t64`) on Debian and Ubuntu. Without it, `--appimage-extract-and-run` runs it.
- **Fuses.** As on macOS, but Electron validates the archive's integrity only on macOS and
  Windows: a copy whose `app.asar` had a changed byte still ran on Linux.
- **Size.** The AppImage is about 121 MB, the unpacked app 286 MB.
- **Quitting.** The AppImage's first process becomes the app, and its child serves the mounted
  archive. SIGTERM to the first quits the app through `before-quit`, as the health check does; a
  signal to the child unmounts the archive under the running app.

## GitHub releases

[The release workflow](../.github/workflows/release.yml) runs when a tag starting with `v` is
pushed. It validates the tag, runs the existing CI checks and full web suite, and packages on
macOS 15 ARM64, Ubuntu 24.04 x64 and Windows Server 2025 x64. Each platform runs a release
health check. The inspectable variant runs the full suite on all three platforms. The disposable
Windows runner then installs the actual NSIS artifact silently (`/S` skips auto-launch), checks the
Start shortcut, runs the same isolated health check on its target and uninstalls it. Both Windows
health checks close the main window through PowerShell so the app can stop its server and close
SQLite. Linux uses Xvfb and FUSE 2. The ephemeral runner allows unprivileged user namespaces for
Electron's sandbox. Every test still uses a throwaway library and fake services.

**Rehearse before tagging.** In GitHub Actions, choose **Release → Run workflow** and select
the branch. This runs the checks above, including the Windows install and uninstall, with
version `0.0.0-preview`. The installers stay in the run's artifacts for seven days. A manual
run skips publication and creates no tag.

Refresh the [style census](STYLE_CENSUS.md#refreshing-the-shipped-census) when Discogs has a newer
dump, and the [website's screenshots](SCREENSHOTS.md#website) when `vp run screenshots:check` names
some.

To release the current commit after the workflow is committed:

```sh
git tag -a v0.1.0 -m "Digga v0.1.0"
git push origin v0.1.0
```

Use `vMAJOR.MINOR.PATCH`, optionally followed by a prerelease suffix such as `-beta.1`.
Short tags such as `v0.1` also work and package version `0.1.0`; use only one spelling for a
version. Tags with a prerelease suffix publish a GitHub prerelease. Build metadata (`+...`) is
not supported. Invalid tags fail before checks or packaging start.

The tag supplies the app version: the packaging jobs update `package.json` and
`package-lock.json` in their checkouts without committing or creating another tag. The source
version may stay `0.0.0` for local development. The release keeps the original tag as its title
and contains:

- `Digga-<version>-macos-arm64.dmg`, ad-hoc signed and not notarized;
- `Digga-<version>-linux-x64.AppImage`;
- `Digga-<version>-windows-x64.exe`, an unsigned NSIS installer;
- `SHA256SUMS`, covering all three installers.

Only the publish job has `contents: write`, using GitHub's built-in token. No Apple credentials
or personal access token are needed. It creates a draft with generated release notes, uploads
all three installers and the checksums, then publishes it. A failed upload leaves a draft that a
rerun can finish. A published release is never overwritten; fixes get a new version tag.
The inspectable variant is for tests only and is not uploaded.

The workflow can be checked locally, but its first tag run still needs to confirm packaging and
tests on GitHub's runners. Installation of a downloaded macOS copy remains an owner check
([below](#what-is-left)); building on GitHub does not change the existing Gatekeeper behavior.

## What is left

Before the first release:

- **The owner's checks** on a downloaded copy: the Gatekeeper dialogs and the README's install
  steps, which are a draft until then, and the Keychain prompt after a second build, declined and
  allowed (decision 158).
- **The first release run** on GitHub's macOS, Windows and Linux runners. The version comes from its tag.
- **The ×10 burn-in** of the Electron configuration on a quiet machine ([PLAN](e2e/PLAN.md#electron)).

Later:

- **Other packages:** x64 for Intel Macs (one more target, once a Mac with Rosetta or an Intel
  Mac can start it), Windows code signing if a free service qualifies, Linux on
  arm64, and rpm and deb beside the AppImage once `package.json` names an author
  with an email address, each with its better-sqlite3 prebuild, checked to load in the packaged
  app, and the E2E suite on each. Node does not strip types from files under `node_modules`, which
  matters only if the app moves there.
- **ELEC-03,** the token in a real keychain, on a runner with an unlocked keychain
  ([PLAN](e2e/PLAN.md#electron)).
- **Auto-update.**

### Title bar on Windows and Linux

Read this before Windows or Linux work on the window. On macOS the app's toolbar is the title bar:
the window hides macOS's bar, the traffic lights sit inside the toolbar, and the page keeps clear
of them through the Window Controls Overlay CSS variables (`env(titlebar-area-x)`,
`env(titlebar-area-width)`, `env(titlebar-area-height)`), which `titleBarOverlay` enables. The
page has no platform code: in a browser, or under a system title bar, the variables are unset and
their fallbacks give no inset. Each platform's window options belong in `titleBarOptions()` in
`electron/title-bar.ts`.

**Windows uses the toolbar as the title bar.** `titleBarStyle: "hidden"` with
`titleBarOverlay: { color, symbolColor, height }` lets Electron draw the minimise, maximise and
close buttons on the right. Keep the system frame for window management. On Windows
`titlebar-area-x` is 0 and the width stops before the caption controls.

- The button colours follow the scheme, as on Linux (below): the server tells the `desktop` when
  Settings saves another scheme, the `desktop` sets `nativeTheme.themeSource`, and the window
  calls `setTitleBarOverlay()` on `nativeTheme`'s `updated` event. Both use a transparent
  ground and `--fg` symbols.
- The overlay and toolbar are 52 px high. The buttons took 137 logical pixels at 150% scaling.
  Keep the inset dynamic. The toolbar's container query measures the space left after padding
  and keeps secondary counts accessible when they no longer fit next to the controls.
- No Mica or Acrylic (`backgroundMaterial`). They are Windows' vibrancy and clash with the
  photocopy look for the same reason vibrancy does on macOS.

**Linux: the toolbar is the title bar under KDE Plasma and GNOME** (decision 196). Where
`XDG_CURRENT_DESKTOP` (read in `src/cli/environment.ts`) names KDE or GNOME, the window uses
`titleBarStyle: "hidden"` and `titleBarOverlay: { color, symbolColor, height: 52 }`. Elsewhere
it keeps the system's title bar: tiling window managers draw none, and a hidden
one would leave buttons in the toolbar.

- Electron draws the buttons with the GTK theme and takes which ones to show from the desktop's
  GTK settings, which KDE keeps in step with its own (`gtk-decoration-layout`, and GSettings'
  `button-layout`). With the owner's KDE Plasma 6 settings they are Breeze's minimise, maximise
  and close chevrons on the right, as in KDE's own windows. A run with GTK's defaults, from an
  empty `XDG_CONFIG_HOME`, showed GNOME's single round close button instead (2026-10-18). Buttons
  on the left were not tried.
- The ground is transparent (`#00000000`), so the toolbar shows under the buttons, its bottom rule
  included; the symbols take `--fg` for the scheme in use and change at once when Settings saves
  another scheme, or the system's changes under "system".
- The window keeps rounded corners and a shadow under KWin on Wayland. The toolbar takes the
  window title's place; KWin's window menu stays on Alt+F3.

Under a system title bar the toolbar still reads as an app's toolbar.

**Check in the Windows and Linux sessions:**

- Alt and Alt+Tab leave the Windows menu hidden, with Ctrl shortcuts still available;
- whether Windows 11's Snap Layouts flyout appears on hovering maximise with the overlay;
- that a double-click on the toolbar maximises the window, that dragging empty toolbar space
  moves it, and that the window's edges resize it on Windows and KDE under Wayland and X11;
- buttons on the left, set in the desktop's settings;
- how the buttons look in a GNOME session, and on Windows after an Appearance change.

### Icon on Windows and Linux

Read this before packaging for Windows or Linux. `build/icon.icns` follows Apple's grid: the body
fills 824 px of the 1024 px canvas, and the margin holds a drop shadow. Neither Windows nor Linux
masks or shadows app icons, so the same image there would make Digga about a fifth smaller than
its neighbours, with a shadow no other icon has. `scripts/make-icon.ts` draws a second master
for Linux from the same layers (dark ground, flyer-yellow disc, the mole from the waist up, the
grain, the rim), scaled with the plate, and writes `build/icons/` from it with Chromium.
The Windows master places the same layers on a slightly larger plate.

- **Keep the plate.** Neither platform prescribes a shape, and an icon cut to the mole's outline
  is a common choice there. Digga's mole is dark, so without the dark ground and the yellow disc
  it disappears on a dark taskbar or panel. Use a rounded square with smaller corners than
  macOS's, about an eighth of the size, and no shadow.
- **Fill the canvas.** About 4% margin on each side for Windows, whose taskbar and Start menu
  show icons nearly edge to edge. The Linux master keeps 64 px of 1024 (6.25%) on each side, with
  112 px corners: on Fedora 44 the app icons in `/usr/share/icons/hicolor/256x256/apps` keep about
  6% (Firefox, 1Password) to 9% (Ghostty, kitty). GNOME's app icon template was not checked.
- **Windows files.** `node scripts/make-icon.ts --windows` regenerates only `build/icon.ico`
  with Playwright's Chromium. The ICO includes 16, 20, 24, 30, 32, 36, 40, 48, 64, 96, 128 and
  256 px images for multiple scales. Pass it to `win.icon`, `nsis.installerIcon` and
  `nsis.uninstallerIcon` together.
- **Linux files.** PNGs at 16, 22, 24, 32, 48, 64, 128, 256 and 512 px for the hicolor theme, in
  `build/icons/`, named by size (`512x512.png`) as electron-builder's `linux.icon` takes them; it
  writes the `.desktop` entry, and an AppImage uses the largest.
- **Unpackaged runs.** On Linux, and on Windows before packaging, the window and the taskbar show
  Electron's icon unless the `BrowserWindow` gets an `icon`. `windowIcon()` in
  `electron/main.ts` supplies `build/icon.ico` on Windows and `build/icons/512x512.png` on Linux.
  KWin shows it under Wayland too. A packaged Linux app takes its icon from its desktop entry, which the
  window's app ID names: Electron uses `package.json`'s `desktopName`,
  `io.github.razorjack.digga.desktop`, so the ID is `io.github.razorjack.digga`, and the entry has
  that name. Without it the ID was `Digga`, which no entry has, and KWin drew its generic icon.
- **Small sizes.** At 16 px the mole is a dark shape; the yellow disc on the dark ground is what
  identifies the app. On macOS, tighter crops for 16 and 32 px only made a darker blob, so one
  drawing serves every size. Windows' 16 and 24 px taskbar sizes may still need a simpler drawing
  (the disc and the mole's head) if they read badly on a real taskbar.

**Check in the Windows and Linux sessions:** the icon on the taskbar, in Alt-Tab and in the Start
menu at 100% and 150% scaling, in light and dark themes; in GNOME's dash and KDE's panel, in
light and dark themes; and the installer's icon. On KDE Plasma 6 under Wayland, KWin shows the
window's icon in its title bar, from an unpackaged run and from the AppImage (2026-10-18); the
panel, Alt-Tab and GNOME are unchecked.

**macOS later.** macOS 26 added layered icons made with Icon Composer (`.icon`), which the system
renders in its Liquid Glass style with dark, tinted and clear appearances. An `.icns` that fills
the rounded square, as Digga's does, is shown unchanged; one that does not is put on a grey plate.
Digga's layers map onto an `.icon` directly (ground, disc, mole), but check that electron-builder
can package one before trying.

## What would break each rule

| rule                             | regression to watch for                                                                                                         |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Server is a function             | starting the server at module import time, reading argv in `server.ts`, binding to `0.0.0.0`                                    |
| One transport seam               | a page or store calling `fetch`, `EventSource` or `WebSocket` directly                                                          |
| One place for paths              | `path.resolve('data')`, `__dirname` for user data, `process.cwd()` outside the CLI, `serveStatic({ root: './dist' })`           |
| One place for secrets            | `process.env.DISCOGS_TOKEN` read in the client, a job or `electron/`                                                            |
| Jobs are library functions       | job logic inside a Hono handler, the CLI switch or a menu item                                                                  |
| Heavy work off the server thread | running the loader inline in a route, synchronous file scans in handlers                                                        |
| Frontend environment-agnostic    | `window.location.pathname`, `localStorage` of absolute URLs, `import.meta.env` reads for paths, non-hash routing                |
| Native modules isolated          | importing `better-sqlite3` in an importer or test helper                                                                        |
| Logging through logger           | `console.log` in server modules or `electron/`                                                                                  |
| Server free of Electron          | an `electron` import in `src/`, `tools/` or `scripts/`; server code that tells the app from the CLI other than by its `desktop` |
| Enforce it                       | skipping `vp run check:portability` before commit                                                                               |
